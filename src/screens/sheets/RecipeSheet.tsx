import { useState } from 'react';
import { ArrowUpRight, Camera, Check, Copy, FileDown, Info, Layers, Sparkles } from 'lucide-react';
import { LookImage } from '../../components/LookImage';
import { Sheet } from '../../components/Sheet';
import { CREATIVE_LOOKS, cameraLookSummary, signedText } from '../../data/cameraLook';
import { downloadRecipeCube } from '../../data/lutTransfer';
import { makeCubeFileName } from '../../data/lutRuntime';
import { RECIPE_BY_ID } from '../../data/recipes';
import { SAMPLE_BY_ID, sampleUrl } from '../../data/samples';
import { copyText, haptic } from '../../native/bridge';
import { useAppStore } from '../../store/useAppStore';
import { useUiStore } from '../../store/useUiStore';

export function RecipeSheet({ recipeId, onClose }: { recipeId: string; onClose: () => void }) {
  const recipe = RECIPE_BY_ID[recipeId];
  const openEditor = useUiStore((s) => s.openEditor);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const pushToast = useUiStore((s) => s.pushToast);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);
  const [downloading, setDownloading] = useState(false);

  if (!recipe) return null;
  const cover = SAMPLE_BY_ID[recipe.coverSample];
  const cl = CREATIVE_LOOKS[recipe.cameraLook.creativeLook];

  const apply = () => {
    void haptic('medium');
    touchLastRecipe(recipe.id);
    openEditor({
      sourceRef: { kind: 'sample', sampleId: recipe.coverSample },
      recipeId: recipe.id,
    });
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const result = await downloadRecipeCube(recipe);
      pushToast(result.mode === 'download' ? `已下载 ${makeCubeFileName(recipe.id)}` : result.message, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导出 .cube 失败', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    const ok = await copyText(cameraLookSummary(recipe));
    pushToast(ok ? '机内参数已复制' : '复制失败，请手动选择文本', ok ? 'success' : 'error');
  };

  const params: Array<{ label: string; value: string; hint: string }> = [
    { label: '对比度', value: signedText(recipe.cameraLook.contrast), hint: '-9 … +9' },
    { label: '高光', value: signedText(recipe.cameraLook.highlights), hint: '-9 … +9' },
    { label: '阴影', value: signedText(recipe.cameraLook.shadows), hint: '-9 … +9' },
    { label: '褪色', value: `${recipe.cameraLook.fade}`, hint: '0 … 9' },
    { label: '饱和度', value: signedText(recipe.cameraLook.saturation), hint: '-9 … +9' },
    { label: '锐度', value: `${recipe.cameraLook.sharpness}`, hint: '0 … 9' },
    { label: '锐度范围', value: `${recipe.cameraLook.sharpnessRange}`, hint: '1 … 5' },
    { label: '清晰度', value: `${recipe.cameraLook.clarity}`, hint: '0 … 9' },
  ];

  return (
    <Sheet
      title={
        <span className="recipe-sheet-title">
          {recipe.name} <em>{recipe.en}</em>
        </span>
      }
      subtitle={`${recipe.author} · ${recipe.authorRole}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={() => void handleDownload()} disabled={downloading}>
            <FileDown size={15} /> {downloading ? '生成中…' : '下载 .cube'}
          </button>
          <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={apply}>
            用这枚配方 <ArrowUpRight size={15} />
          </button>
        </>
      }
    >
      <div className="recipe-sheet">
        <div className="rs-cover">
          <LookImage
            src={sampleUrl(cover.file)}
            alt={`${recipe.name} 样片：${cover.title}`}
            cacheKey={`recipe:${recipe.id}:${cover.id}`}
            look={recipe.look}
            intensity={recipe.look.intensity ?? 0.92}
            grain={recipe.look.grain ?? 0.28}
            vignette={recipe.look.vignette ?? 0.22}
            seed={`${recipe.id}:${cover.id}`}
            maxWidth={900}
            eager
            objectPosition="center 30%"
          />
          <div className="rs-cover-shade" aria-hidden="true" />
          <div className="rs-cover-top">
            <span className="pill pill-paper pill-mono">
              <Sparkles size={10} /> {recipe.badge ?? 'Atelier Recipe'}
            </span>
            <span className="rs-cover-meta mono">{cover.fileName}</span>
          </div>
          <div className="rs-cover-bottom">
            <div className="rs-cover-tag">{recipe.tagline}</div>
            <div className="rs-palette" aria-label="配方色板">
              {recipe.palette.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </div>
          </div>
        </div>

        <p className="rs-story">{recipe.story}</p>
        <div className="rs-tags">
          {recipe.categories.map((c) => (
            <span key={c} className="pill pill-outline">
              {c === 'portrait'
                ? '人像'
                : c === 'street'
                  ? '街拍'
                  : c === 'landscape'
                    ? '风景'
                    : c === 'still'
                      ? '静物'
                      : '黑白'}
            </span>
          ))}
          <span className="pill pill-vermilion-soft">LUT + 颗粒 + 暗角</span>
          <span className="pill pill-outline">α6700 机内参考</span>
        </div>

        <section className="rs-section">
          <div className="rs-section-head">
            <div>
              <div className="eyebrow">
                <span className="dot" /> In-Camera Reference
              </div>
              <h3 className="rs-section-title">在 α6700 里复刻</h3>
            </div>
            <button type="button" className="btn btn-ghost btn-xs rs-copy" onClick={() => void handleCopy()}>
              <Copy size={12} /> 复制参数
            </button>
          </div>
          <div className="rs-look-card">
            <div className="rs-look-head">
              <div className="rs-look-code">
                <span className="rs-look-char">{recipe.cameraLook.creativeLook}</span>
                <span className="rs-look-label">
                  {cl.name}
                  <em>{cl.en}</em>
                </span>
              </div>
              <div className="rs-look-route">
                <Camera size={14} strokeWidth={1.6} />
                <span>Creative Look</span>
              </div>
            </div>
            <p className="rs-look-desc">{cl.desc}。以下为近似起点，可根据现场光线微调。</p>
            <div className="rs-params">
              {params.map((p) => (
                <div key={p.label} className="rs-param">
                  <span className="rs-param-label">{p.label}</span>
                  <span className="rs-param-value">{p.value}</span>
                  <span className="rs-param-hint mono">{p.hint}</span>
                </div>
              ))}
            </div>
            <div className="rs-path">
              <span className="mono">MENU</span>
              <span>曝光/颜色</span>
              <span>›</span>
              <span>颜色/色调</span>
              <span>›</span>
              <span>Creative Look</span>
              <span>›</span>
              <span>Custom Look 1–6</span>
            </div>
          </div>
          <p className="rs-note">
            <Info size={12} /> 机内参数是「观感映射」，不是精确的 LUT 等价。a6700 提供 10 种内置 Creative Look 与 6
            个 Custom Look 槽位；Sony 官方 15 款免费配方可在 Creators&apos; App 中导入 Custom Look。以相机实际菜单与固件为准。
          </p>
        </section>

        <section className="rs-section">
          <div className="rs-section-head">
            <div>
              <div className="eyebrow">
                <span className="dot" /> In-App LUT
              </div>
              <h3 className="rs-section-title">在 Atelier 67 里使用</h3>
            </div>
          </div>
          <div className="rs-app-card">
            <div className="rs-app-row">
              <span className="rs-app-icon">
                <Sparkles size={15} />
              </span>
              <div>
                <strong>照片套用与导出</strong>
                <p>33³ 3D LUT + 胶片颗粒 + 暗角，强度可调；支持曝光、对比、色温、褪色微调，导出到手机相册。</p>
              </div>
            </div>
            <div className="rs-app-row">
              <span className="rs-app-icon">
                <FileDown size={15} />
              </span>
              <div>
                <strong>下载 .cube / 装进相机</strong>
                <p>
                  下载的 .cube 可用于其他调色软件；也可打包放进 SD 卡{' '}
                  <code>/Private/Sony/PRO/LUT</code>，在 α6700 中注册为 User1–User16，用于 S-Log3 视频监看或
                  PPLUT1–PPLUT4 烧录。
                </p>
              </div>
            </div>
            <div className="rs-app-row">
              <span className="rs-app-icon">
                <Check size={15} />
              </span>
              <div>
                <strong>关于照片与 LUT 的边界</strong>
                <p>α6700 不支持把用户 LUT 直接烧进照片；照片风格请在 Atelier 67 中套用配方后导出。这是目前最诚实、也最稳定的出片方式。</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="guide-mini rs-sd-link"
            onClick={() => openOverlay({ type: 'guide', topic: 'sdcard' })}
          >
            <span className="guide-mini-icon">
              <Layers size={18} strokeWidth={1.6} />
            </span>
            <span className="guide-mini-copy">
              <span className="guide-mini-eyebrow mono">SD CARD GUIDE</span>
              <span className="guide-mini-title">查看把 LUT 装进 α6700 的完整步骤</span>
              <span className="guide-mini-desc">路径、命名规则、User1–User16 与 PPLUT 的区别。</span>
            </span>
            <ArrowUpRight size={17} className="guide-mini-arrow" />
          </button>
        </section>
      </div>
    </Sheet>
  );
}
