import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Download,
  FileDown,
  FolderOpen,
  Info,
  Layers,
  LoaderCircle,
  Lock,
  LockOpen,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { BrandSeal } from '../components/Brand';
import { LookImage } from '../components/LookImage';
import { Segmented } from '../components/Segmented';
import { Sheet } from '../components/Sheet';
import { CATEGORY_LABELS, CATEGORY_ORDER, RECIPES, RECIPE_BY_ID } from '../data/recipes';
import { LUT_DEF_BY_ID, LUT_PACKS, PRO_PRICE_LABEL } from '../data/lutPacks';
import { SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import { downloadLutCube, downloadSdPack } from '../data/lutTransfer';
import { makeCubeFileName, getCubeTextForLut, prettyLutLabel } from '../data/lutRuntime';
import { cubeFromLook } from '../data/lutRepository';
import { parseCube } from '../engine/cube';
import { useLutRuntime } from '../hooks/useLutRuntime';
import { haptic } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import type { CustomRecipe, InstalledLut, LutPack, Recipe } from '../types';

/* ---------------- recipe cards ---------------- */
function recipeCacheKey(recipe: Recipe, sampleId: string): string {
  return `recipe:${recipe.id}:${sampleId}`;
}

function FeatureRecipe({
  recipe,
  onApply,
  onInfo,
}: {
  recipe: Recipe;
  onApply: () => void;
  onInfo: () => void;
}) {
  const sample = SAMPLE_BY_ID[recipe.coverSample];
  return (
    <article className="recipe-feature">
      <button type="button" className="recipe-feature-btn" onClick={onApply} aria-label={`套用配方 ${recipe.name}`}>
        <LookImage
          src={sampleUrl(sample.file)}
          alt={`${recipe.name} 样片：${sample.title}`}
          cacheKey={recipeCacheKey(recipe, sample.id)}
          look={recipe.look}
          intensity={recipe.look.intensity ?? 0.92}
          grain={recipe.look.grain ?? 0.28}
          vignette={recipe.look.vignette ?? 0.22}
          seed={`${recipe.id}:${sample.id}`}
          maxWidth={980}
          eager
          className="rf-media"
          objectPosition="center 30%"
        />
        <div className="rf-shade" aria-hidden="true" />
        <div className="rf-top">
          <span className="pill pill-paper pill-mono">
            <Sparkles size={10} /> {recipe.badge ?? '编辑精选'}
          </span>
          <span className="rf-author mono">{recipe.author}</span>
        </div>
        <div className="rf-bottom">
          <div>
            <div className="rf-en">{recipe.en}</div>
            <div className="rf-name">{recipe.name}</div>
            <div className="rf-tagline">{recipe.tagline}</div>
          </div>
          <span className="rf-cta">
            试色 <ArrowUpRight size={15} />
          </span>
        </div>
      </button>
      <button type="button" className="rf-info" onClick={onInfo} aria-label={`查看 ${recipe.name} 的配方故事`}>
        <Info size={15} strokeWidth={1.8} />
      </button>
    </article>
  );
}

function RecipeCard({
  recipe,
  onApply,
  onInfo,
}: {
  recipe: Recipe;
  onApply: () => void;
  onInfo: () => void;
}) {
  const sample = SAMPLE_BY_ID[recipe.coverSample];
  return (
    <article className="recipe-card">
      <button type="button" className="rc-media" onClick={onApply} aria-label={`用 ${recipe.name} 试色`}>
        <LookImage
          src={sampleUrl(sample.file)}
          alt={`${recipe.name} 样片：${sample.title}`}
          cacheKey={recipeCacheKey(recipe, sample.id)}
          look={recipe.look}
          intensity={recipe.look.intensity ?? 0.92}
          grain={recipe.look.grain ?? 0.28}
          vignette={recipe.look.vignette ?? 0.22}
          seed={`${recipe.id}:${sample.id}`}
          maxWidth={640}
          className="rc-img"
          objectPosition="center 32%"
        />
        <div className="rc-shade" aria-hidden="true" />
        {recipe.badge ? <span className="pill pill-paper pill-mono rc-badge">{recipe.badge}</span> : null}
        <span className="rc-try">
          试色 <ArrowUpRight size={13} />
        </span>
      </button>
      <button
        type="button"
        className="rc-info"
        onClick={onInfo}
        aria-label={`${recipe.name} 的故事与机内参数`}
      >
        <Info size={13} strokeWidth={1.8} />
      </button>
      <div className="rc-body">
        <button type="button" className="rc-title" onClick={onInfo}>
          <span className="rc-cn">{recipe.name}</span>
          <span className="rc-en">{recipe.en}</span>
        </button>
        <p className="rc-tagline">{recipe.tagline}</p>
        <div className="rc-meta">
          <span className="rc-palette" aria-hidden="true">
            {recipe.palette.slice(0, 3).map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </span>
          <span>{recipe.author}</span>
          <span className="rc-dot">·</span>
          <span>{recipe.categories.map((c) => CATEGORY_LABELS[c]).join(' / ')}</span>
        </div>
      </div>
    </article>
  );
}

/* ---------------- pack card ---------------- */
function PackCard({ pack, onOpen }: { pack: LutPack; onOpen: () => void }) {
  const installed = useAppStore((s) => s.installedLuts);
  const proUnlocked = useAppStore((s) => s.proUnlocked);
  const sample = SAMPLE_BY_ID[pack.coverSample];
  const first = pack.luts[0];
  const installedCount = pack.luts.filter((l) => installed[l.id]).length;
  const isPro = pack.price === 'pro';
  return (
    <button type="button" className="pack-card" onClick={onOpen} aria-label={`查看 LUT 包 ${pack.name}`}>
      <div className="pack-media">
        <LookImage
          src={sampleUrl(sample.file)}
          alt={`${pack.name} 样片`}
          cacheKey={`pack:${pack.id}:${first.id}:${sample.id}`}
          look={first.look}
          intensity={first.look.intensity ?? 0.92}
          grain={first.look.grain ?? 0.28}
          vignette={first.look.vignette ?? 0.22}
          seed={`pack:${pack.id}`}
          maxWidth={900}
          eager
          objectPosition="center 36%"
        />
        <div className="pack-shade" aria-hidden="true" />
        <div className="pack-top">
          <span className={`pill pill-mono ${isPro ? 'pill-accent' : 'pill-paper'}`}>
            {isPro ? <Lock size={10} /> : <Sparkles size={10} />}
            {isPro ? `PRO · ${PRO_PRICE_LABEL}` : 'FREE PACK'}
          </span>
          <span className="pack-count mono">{pack.luts.length} LUTs</span>
        </div>
        <div className="pack-title-wrap">
          <div className="pack-en">{pack.en}</div>
          <div className="pack-name">{pack.name}</div>
        </div>
      </div>
      <div className="pack-info">
        <div className="pack-info-left">
          <p>{pack.tagline}</p>
          <span className="pack-author">
            {pack.author} · 33³ .cube
          </span>
        </div>
        <div className="pack-info-right">
          {installedCount > 0 ? (
            <span className="pack-status is-installed">
              <CircleCheck size={13} /> {installedCount}/{pack.luts.length} 已安装
            </span>
          ) : isPro && !proUnlocked ? (
            <span className="pack-status is-pro">
              <Lock size={12} /> 体验解锁
            </span>
          ) : (
            <span className="pack-status">
              查看 <ArrowRight size={13} />
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/* ---------------- my LUT rows ---------------- */
function InstalledLutRow({
  item,
  onApply,
  onExport,
  onDelete,
}: {
  item: InstalledLut;
  onApply: () => void;
  onExport: () => void;
  onDelete: () => void;
}) {
  const { runtime } = useLutRuntime(item.id);
  const sample = SAMPLE_BY_ID[runtime?.coverSample ?? item.coverSample] ?? SAMPLE_BY_ID['s01'];
  return (
    <div className="lut-row">
      <button type="button" className="lut-thumb" onClick={onApply} disabled={!runtime} aria-label={`套用 ${item.name}`}>
        {runtime ? (
          <LookImage
            src={sampleUrl(sample.file)}
            alt={item.name}
            cacheKey={`mylut:${item.id}:${sample.id}`}
            look={runtime.look}
            baseLut={runtime.baseLut}
            intensity={runtime.intensity}
            grain={runtime.grain}
            vignette={runtime.vignette}
            seed={`mylut:${item.id}`}
            maxWidth={260}
            eager
          />
        ) : (
          <span className="look-skeleton img-shell" />
        )}
      </button>
      <div className="lut-row-copy">
        <div className="lut-row-name">
          {item.name}
          {item.en ? <span>{item.en}</span> : null}
        </div>
        <div className="lut-row-meta">
          {item.source === 'import' ? '导入 LUT' : 'LUT 市场'} · {item.size ?? 33}³ .cube
        </div>
      </div>
      <div className="lut-row-actions">
        <button type="button" className="btn btn-ink btn-xs" onClick={onApply} disabled={!runtime}>
          套用
        </button>
        <button type="button" className="icon-btn" onClick={onExport} aria-label={`导出 ${item.name} 的 .cube`}>
          <FileDown size={15} strokeWidth={1.7} />
        </button>
        <button type="button" className="icon-btn danger" onClick={onDelete} aria-label={`移除 ${item.name}`}>
          <Trash2 size={15} strokeWidth={1.7} />
        </button>
      </div>
    </div>
  );
}

function CustomRecipeRow({
  recipe,
  onApply,
  onExport,
  onDelete,
}: {
  recipe: CustomRecipe;
  onApply: () => void;
  onExport: () => void;
  onDelete: () => void;
}) {
  const { runtime } = useLutRuntime(recipe.lutId);
  const sample = SAMPLE_BY_ID[recipe.coverSample] ?? SAMPLE_BY_ID['s01'];
  return (
    <div className="lut-row">
      <button type="button" className="lut-thumb" onClick={onApply} disabled={!runtime} aria-label={`套用 ${recipe.name}`}>
        {runtime ? (
          <LookImage
            src={sampleUrl(sample.file)}
            alt={recipe.name}
            cacheKey={`myrecipe:${recipe.id}:${sample.id}`}
            look={runtime.look}
            baseLut={runtime.baseLut}
            intensity={runtime.intensity}
            grain={runtime.grain}
            vignette={runtime.vignette}
            seed={`myrecipe:${recipe.id}`}
            maxWidth={260}
            eager
          />
        ) : (
          <span className="look-skeleton img-shell" />
        )}
      </button>
      <div className="lut-row-copy">
        <div className="lut-row-name">
          {recipe.name}
          <span>My Recipe</span>
        </div>
        <div className="lut-row-meta">
          基于「{recipe.baseLabel}」· 颗粒 {Math.round(recipe.grain * 100)} · 暗角 {Math.round(recipe.vignette * 100)}
        </div>
      </div>
      <div className="lut-row-actions">
        <button type="button" className="btn btn-ink btn-xs" onClick={onApply} disabled={!runtime}>
          套用
        </button>
        <button type="button" className="icon-btn" onClick={onExport} aria-label={`导出 ${recipe.name} 的 .cube`}>
          <FileDown size={15} strokeWidth={1.7} />
        </button>
        <button type="button" className="icon-btn danger" onClick={onDelete} aria-label={`删除 ${recipe.name}`}>
          <Trash2 size={15} strokeWidth={1.7} />
        </button>
      </div>
    </div>
  );
}

/* ---------------- main screen ---------------- */
export function ColorScreen() {
  const colorTab = useUiStore((s) => s.colorTab);
  const category = useUiStore((s) => s.category);
  const setColorTab = useUiStore((s) => s.setColorTab);
  const setCategory = useUiStore((s) => s.setCategory);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openEditor = useUiStore((s) => s.openEditor);
  const pushToast = useUiStore((s) => s.pushToast);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);
  const installed = useAppStore((s) => s.installedLuts);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const proUnlocked = useAppStore((s) => s.proUnlocked);
  const removeInstalledLut = useAppStore((s) => s.removeInstalledLut);
  const removeCustomRecipe = useAppStore((s) => s.removeCustomRecipe);
  const installImportedLut = useAppStore((s) => s.installImportedLut);

  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [importing, setImporting] = useState(false);
  const [sdBusy, setSdBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'lut' | 'custom'; id: string; name: string } | null>(null);

  const installedList = Object.values(installed).sort((a, b) => b.installedAt - a.installedAt);
  const filtered = category === 'all' ? RECIPES : RECIPES.filter((r) => r.categories.includes(category));
  const showFeature = category === 'all' && filtered.length > 0;
  const feature = filtered[0];
  const gridRecipes = showFeature ? filtered.slice(1) : filtered;
  const mineCount = installedList.length + customRecipes.length;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [colorTab]);

  const applyRecipe = (recipe: Recipe) => {
    void haptic('medium');
    touchLastRecipe(recipe.id);
    openEditor({ sourceRef: { kind: 'sample', sampleId: recipe.coverSample }, recipeId: recipe.id });
  };

  const applyLut = (lutId: string, coverSample: string, customId?: string) => {
    void haptic('medium');
    openEditor({ sourceRef: { kind: 'sample', sampleId: coverSample }, lutId, customRecipeId: customId });
  };

  const handleCubeFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.cube$/i.test(file.name)) {
      pushToast('请选择 .cube 格式的 3D LUT 文件', 'error');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      pushToast('LUT 文件超过 12MB，请选择 17 / 33 点的 .cube', 'error');
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = parseCube(text);
      const name = file.name.replace(/\.cube$/i, '').trim() || '我的 LUT';
      await installImportedLut({ name, lutText: text, sourceName: file.name });
      pushToast(`已导入「${name}」· ${parsed.size}³`, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '无法解析该 .cube 文件', 'error');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExportCube = async (lutId: string) => {
    try {
      const result = await downloadLutCube(lutId, installed, customRecipes, prettyLutLabel(lutId, installed, customRecipes));
      pushToast(result.mode === 'download' ? `已下载 ${makeCubeFileName(lutId)}` : result.message, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导出 .cube 失败', 'error');
    }
  };

  const handleExportSd = async (lutIds: string[], labelFor: (id: string) => string) => {
    if (!lutIds.length) {
      pushToast('还没有可导出的 LUT，先去下载或导入一枚', 'error');
      return;
    }
    setSdBusy(true);
    try {
      const { result, count } = await downloadSdPack(lutIds, installed, customRecipes, labelFor);
      pushToast(
        result.mode === 'download'
          ? `已生成 SD 卡 LUT 包 · ${count} 枚 .cube`
          : `已生成 SD 卡 LUT 包（${count} 枚），请保存到「文件」`,
        'success',
      );
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '生成 SD 卡包失败', 'error');
    } finally {
      setSdBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'lut') {
      await removeInstalledLut(deleteTarget.id);
      pushToast(`已移除「${deleteTarget.name}」`);
    } else {
      await removeCustomRecipe(deleteTarget.id);
      pushToast(`已删除配方「${deleteTarget.name}」`);
    }
    setDeleteTarget(null);
  };

  return (
    <div className="screen color-screen">
      <div className="screen-scroll hide-scrollbar" ref={scrollRef}>
        <header className="color-head page">
          <div className="color-head-row">
            <div>
              <span className="eyebrow">
                <span className="dot" /> Color Studio · 12 Recipes
              </span>
              <h1 className="page-title">
                给照片，
                <br />
                <span className="title-accent">一种情绪</span>。
              </h1>
            </div>
            <BrandSeal size={46} variant="outline" className="color-seal" />
          </div>
          <p className="page-lede">
            每枚配方都有两条路：在 App 里套用 LUT、微调后导出；或照着机内参数，在 α6700 里调出接近的直出色彩。
          </p>
        </header>

        <div className="color-tabs-wrap page">
          <Segmented
            ariaLabel="色彩工作室分区"
            options={[
              { value: 'recipes', label: '配方', count: RECIPES.length },
              { value: 'market', label: 'LUT 市场', count: Object.keys(LUT_DEF_BY_ID).length },
              { value: 'mine', label: '我的', count: mineCount },
            ]}
            value={colorTab}
            onChange={(v) => {
              void haptic('light');
              setColorTab(v);
            }}
          />
        </div>

        {colorTab === 'recipes' ? (
          <div className="color-recipes">
            <div className="cat-row hide-scrollbar">
              <button
                type="button"
                className={`cat-chip ${category === 'all' ? 'active' : ''}`}
                onClick={() => setCategory('all')}
              >
                全部 <span>{RECIPES.length}</span>
              </button>
              {CATEGORY_ORDER.map((c) => {
                const count = RECIPES.filter((r) => r.categories.includes(c)).length;
                if (!count) return null;
                return (
                  <button
                    key={c}
                    type="button"
                    className={`cat-chip ${category === c ? 'active' : ''}`}
                    onClick={() => setCategory(c)}
                  >
                    {CATEGORY_LABELS[c]} <span>{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="color-list-note page">
              <span>
                {filtered.length} 枚配方 · {new Set(filtered.map((r) => r.author)).size} 位配方师
              </span>
              <span className="mono">TAP PHOTO TO TRY ON</span>
            </div>

            {showFeature && feature ? (
              <div className="page recipe-feature-wrap">
                <FeatureRecipe
                  recipe={feature}
                  onApply={() => applyRecipe(feature)}
                  onInfo={() => openOverlay({ type: 'recipe', recipeId: feature.id })}
                />
              </div>
            ) : null}

            <div className="recipe-grid page">
              {gridRecipes.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  onApply={() => applyRecipe(recipe)}
                  onInfo={() => openOverlay({ type: 'recipe', recipeId: recipe.id })}
                />
              ))}
            </div>

            <div className="page color-guide-banner">
              <button type="button" className="guide-mini" onClick={() => openOverlay({ type: 'guide', topic: 'sdcard' })}>
                <span className="guide-mini-icon">
                  <Layers size={18} strokeWidth={1.6} />
                </span>
                <span className="guide-mini-copy">
                  <span className="guide-mini-eyebrow mono">DUAL-TRACK RECIPE</span>
                  <span className="guide-mini-title">机内直出 + App 后期，一枚配方两条路</span>
                  <span className="guide-mini-desc">查看哪些参数能写进 α6700，哪些交给 Atelier 67。</span>
                </span>
                <ArrowUpRight size={17} className="guide-mini-arrow" />
              </button>
            </div>
          </div>
        ) : null}

        {colorTab === 'market' ? (
          <div className="color-market">
            <div className="market-intro page">
              <div>
                <div className="market-intro-eyebrow mono">CURATED LUT PACKS · 4 PACKS / 18 LUTS</div>
                <h2 className="market-intro-title">
                  把色调，<span className="italic">带回相机。</span>
                </h2>
                <p>每枚 LUT 都是可下载的真实 33³ .cube。装进 App 反复套用，也可以打包写进 SD 卡，用于 α6700 的 Log 视频。</p>
              </div>
            </div>
            <div className="pack-list page">
              {LUT_PACKS.map((pack) => (
                <PackCard key={pack.id} pack={pack} onOpen={() => openOverlay({ type: 'pack', packId: pack.id })} />
              ))}
            </div>
            <div className="page market-note">
              <button type="button" className="guide-mini dark-mini" onClick={() => openOverlay({ type: 'guide', topic: 'sdcard' })}>
                <span className="guide-mini-icon">
                  <Layers size={18} strokeWidth={1.6} />
                </span>
                <span className="guide-mini-copy">
                  <span className="guide-mini-eyebrow mono">α6700 · USER LUT 1–16</span>
                  <span className="guide-mini-title">LUT 如何装进 α6700？</span>
                  <span className="guide-mini-desc">17 / 33 点 .cube · SD 卡 /Private/Sony/PRO/LUT · 仅用于 Log 视频。</span>
                </span>
                <ArrowUpRight size={17} className="guide-mini-arrow" />
              </button>
            </div>
            <div className="page market-fineprint">
              <span className="mono">DEMO MARKETPLACE</span>
              <p>
                当前为演示市场：所有 LUT 包可免费下载体验；Pro 包可「体验解锁」。正式版计划采用单包购买 / Pro
                订阅，并邀请创作者上架分成。配方与 LUT 均为 Atelier 67 原创设定，不使用胶片品牌商标。
              </p>
            </div>
          </div>
        ) : null}

        {colorTab === 'mine' ? (
          <div className="color-mine">
            <div className="page mine-top">
              <div className="mine-stats">
                <div>
                  <div className="mine-stat-num">{installedList.length}</div>
                  <div className="mine-stat-label">已安装 LUT</div>
                </div>
                <div>
                  <div className="mine-stat-num">{customRecipes.length}</div>
                  <div className="mine-stat-label">我的配方</div>
                </div>
                <div>
                  <div className="mine-stat-num">{proUnlocked ? 'PRO' : 'FREE'}</div>
                  <div className="mine-stat-label">当前版本</div>
                </div>
              </div>
              <div className="mine-actions">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".cube"
                  className="sr-only"
                  onChange={(e) => void handleCubeFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={importing}
                  onClick={() => fileRef.current?.click()}
                >
                  {importing ? <LoaderCircle size={14} className="spin" /> : <Upload size={14} />} 导入 .cube
                </button>
                <button
                  type="button"
                  className="btn btn-ink btn-sm"
                  disabled={sdBusy || installedList.length === 0}
                  onClick={() =>
                    void handleExportSd(
                      installedList.map((i) => i.id),
                      (id) => prettyLutLabel(id, installed, customRecipes),
                    )
                  }
                >
                  {sdBusy ? <LoaderCircle size={14} className="spin" /> : <FolderOpen size={14} />} 导出 SD 卡包
                </button>
              </div>
            </div>

            <div className="page mine-section">
              <div className="section-head">
                <div className="sh-left">
                  <span className="eyebrow">
                    <span className="dot" /> Installed LUTs
                  </span>
                  <h2 className="section-title">
                    已安装 LUT <span className="en">ready to use</span>
                  </h2>
                </div>
                <button type="button" className="section-link" onClick={() => setColorTab('market')}>
                  逛市场 <ArrowRight size={13} />
                </button>
              </div>
              {installedList.length ? (
                <div className="lut-list">
                  {installedList.map((item) => (
                    <InstalledLutRow
                      key={item.id}
                      item={item}
                      onApply={() => applyLut(item.id, item.coverSample)}
                      onExport={() => void handleExportCube(item.id)}
                      onDelete={() => setDeleteTarget({ kind: 'lut', id: item.id, name: item.name })}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty mine-empty">
                  <div className="empty-icon">
                    <Layers size={21} />
                  </div>
                  <h3>LUT 库还是空的</h3>
                  <p>去 LUT 市场挑一组喜欢的色调，或导入你自己的 .cube 文件。</p>
                  <div className="empty-actions">
                    <button type="button" className="btn btn-ink btn-sm" onClick={() => setColorTab('market')}>
                      去 LUT 市场 <ArrowRight size={13} />
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                      <Upload size={13} /> 导入 .cube
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="page mine-section">
              <div className="section-head">
                <div className="sh-left">
                  <span className="eyebrow">
                    <span className="dot" /> My Recipes
                  </span>
                  <h2 className="section-title">
                    我的配方 <span className="en">saved in studio</span>
                  </h2>
                </div>
                <button
                  type="button"
                  className="section-link"
                  onClick={() => {
                    touchLastRecipe('sol-200');
                    openEditor({
                      sourceRef: { kind: 'sample', sampleId: 's02' },
                      recipeId: 'sol-200',
                    });
                  }}
                >
                  <Plus size={13} /> 新建配方
                </button>
              </div>
              {customRecipes.length ? (
                <div className="lut-list">
                  {customRecipes.map((recipe) => (
                    <CustomRecipeRow
                      key={recipe.id}
                      recipe={recipe}
                      onApply={() => applyLut(recipe.lutId, recipe.coverSample, recipe.id)}
                      onExport={() => void handleExportCube(recipe.lutId)}
                      onDelete={() => setDeleteTarget({ kind: 'custom', id: recipe.id, name: recipe.name })}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty mine-empty">
                  <div className="empty-icon">
                    <Sparkles size={21} />
                  </div>
                  <h3>把喜欢的调整，存成自己的配方</h3>
                  <p>在色彩工作室里套用一枚配方，微调强度、颗粒与暗角，然后「保存为配方」。</p>
                  <button
                    type="button"
                    className="btn btn-ink btn-sm"
                    onClick={() => {
                      touchLastRecipe('sol-200');
                      openEditor({ sourceRef: { kind: 'sample', sampleId: 's02' }, recipeId: 'sol-200' });
                    }}
                  >
                    打开色彩工作室 <ArrowRight size={13} />
                  </button>
                </div>
              )}
            </div>

            <div className="page mine-guide">
              <button type="button" className="guide-mini" onClick={() => openOverlay({ type: 'guide', topic: 'sdcard' })}>
                <span className="guide-mini-icon">
                  <Layers size={18} strokeWidth={1.6} />
                </span>
                <span className="guide-mini-copy">
                  <span className="guide-mini-eyebrow mono">SD CARD LUT GUIDE</span>
                  <span className="guide-mini-title">把 LUT 装进 α6700 的 User1–User16</span>
                  <span className="guide-mini-desc">下载 .cube → 放进 SD 卡 /Private/Sony/PRO/LUT → 机内导入。</span>
                </span>
                <ArrowUpRight size={17} className="guide-mini-arrow" />
              </button>
            </div>

            <div className="page market-fineprint">
              <span className="mono">A NOTE ON CAMERA LUTS</span>
              <p>
                α6700 的机内用户 LUT 用于 S-Log3 视频；照片不支持机内 LUT。照片风格请由 Atelier 67
                在导出前套用。SD 卡包中的文件名已按相机要求改为单字节短名（≤63 字符）。
              </p>
            </div>
          </div>
        ) : null}

        <div style={{ height: 20 }} />
      </div>

      {deleteTarget ? (
        <Sheet
          title={deleteTarget.kind === 'lut' ? '移除这枚 LUT？' : '删除这枚配方？'}
          subtitle={`「${deleteTarget.name}」将从本机移除`}
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDeleteTarget(null)}>
                保留
              </button>
              <button
                type="button"
                className="btn btn-accent"
                style={{ flex: 1 }}
                onClick={() => void confirmDelete()}
              >
                确认移除
              </button>
            </>
          }
        >
          <p className="sheet-copy">
            {deleteTarget.kind === 'lut'
              ? '你仍可在 LUT 市场重新下载（导入的 LUT 需重新选择文件）。已导出的作品不受影响，但对应的已保存作品若需要再次编辑，可能需要重新安装该 LUT。'
              : '该自定义配方及其中保存的 .cube 会被删除；已导出的作品不受影响。'}
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
