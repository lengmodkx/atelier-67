import { ArrowRight, ArrowUpRight, Download, Settings2, Wifi } from 'lucide-react';
import { BrandSeal, BrandWordmark } from '../components/Brand';
import { CameraIllustration } from '../components/CameraIllustration';
import { LATEST_FIRMWARE, compareFirmware } from '../data/firmware';
import { FEATURED_RECIPE, RECIPE_BY_ID, RECIPES } from '../data/recipes';
import { SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import { haptic } from '../native/bridge';
import { activeTransport, useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';

const PROMO_IDS = ['night-flight', 'dusk-line', 'vermilion'];
const PROMO_EN: Record<string, string> = {
  'night-flight': 'NIGHT FLIGHT',
  'dusk-line': 'DUSK LINE',
  vermilion: 'VERMILION',
};

export function HomeScreen() {
  const device = useAppStore((s) => s.device);
  const library = useAppStore((s) => s.library);
  const blobUrls = useAppStore((s) => s.blobUrls);
  const setTab = useUiStore((s) => s.setTab);
  const setLibraryTab = useUiStore((s) => s.setLibraryTab);
  const setColorTab = useUiStore((s) => s.setColorTab);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openEditor = useUiStore((s) => s.openEditor);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);

  const active = activeTransport(device);
  const connected = active !== null;
  const hasUpdate = compareFirmware(device.firmware, LATEST_FIRMWARE.version) < 0;
  const featured = FEATURED_RECIPE;
  const cover = SAMPLE_BY_ID[featured.coverSample];
  const recents = [...library].sort((a, b) => b.addedAt - a.addedAt).slice(0, 8);
  const editCount = library.filter((i) => i.kind === 'edit').length;
  const promoRecipes = PROMO_IDS.map((id) => RECIPE_BY_ID[id]).filter(Boolean);
  const moreRecipes = RECIPES.filter((r) => r.id !== featured.id);

  const startFeatured = () => {
    void haptic('medium');
    touchLastRecipe(featured.id);
    openEditor({
      sourceRef: { kind: 'sample', sampleId: featured.coverSample },
      recipeId: featured.id,
    });
  };

  const applyRecipe = (recipeId: string) => {
    const recipe = RECIPE_BY_ID[recipeId];
    if (!recipe) return;
    void haptic('medium');
    touchLastRecipe(recipe.id);
    openEditor({
      sourceRef: { kind: 'sample', sampleId: recipe.coverSample },
      recipeId: recipe.id,
    });
  };

  const goImport = () => {
    void haptic('light');
    setLibraryTab('camera');
    setTab('library');
  };

  const goRecipes = () => {
    setColorTab('recipes');
    setTab('color');
  };

  const goMarket = () => {
    setColorTab('market');
    setTab('color');
  };

  const goMine = () => {
    setLibraryTab('mine');
    setTab('library');
  };

  return (
    <div className="screen home-screen">
      <div className="screen-scroll hide-scrollbar">
        {/* ---------- cover story: one photograph, one statement ---------- */}
        <section className="home-cover" aria-label="本周精选：金阳 Sol 200">
          <img className="home-cover-img" src="/hero/sol-200.jpg" alt={`金阳配方样片：${cover.title}`} draggable={false} />
          <div className="home-cover-shade" aria-hidden="true" />
          <header className="home-cover-top">
            <div className="home-cover-brand">
              <BrandWordmark size="md" onDark />
              <span>α6700 专属</span>
            </div>
            <button
              type="button"
              className="icon-btn on-dark"
              aria-label="设置与关于"
              onClick={() => {
                void haptic('light');
                openOverlay({ type: 'settings' });
              }}
            >
              <Settings2 size={18} strokeWidth={1.7} />
            </button>
          </header>

          <div className="home-cover-copy">
            <div className="home-cover-kicker">
              <span className="home-cover-no">01</span>
              本周精选 · {featured.en} {featured.name}
            </div>
            <h1 className="home-cover-title">
              把这一刻，
              <br />
              调成你的颜色。
            </h1>
            <p className="home-cover-sub">为 α6700 而生的随身暗房。先试一枚配方，再把照片变成你的作品。</p>
            <div className="home-cover-btns">
              <button type="button" className="btn btn-cream home-cover-cta" onClick={startFeatured}>
                开始调色
              </button>
              <button type="button" className="home-cover-link" onClick={goRecipes}>
                看 12 枚配方 <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="home-cover-foot">
            <span>{featured.tagline}</span>
            <span>DSC06718 · 演示样片</span>
          </div>
        </section>

        {/* ---------- camera ledger: real data model, no illustration card ---------- */}
        <section className="home-device page" aria-label="我的 α6700">
          <div className={`device-ledger ${connected ? '' : 'is-offline'}`}>
            <div className="dl-head">
              <div className="dl-status">
                <span className={`status-dot ${connected ? '' : 'off'}`} />
                {connected ? `${active === 'usb' ? 'USB-C 高速连接' : 'Wi-Fi Direct 已连接'}` : '相机未连接'}
              </div>
              {hasUpdate ? (
                <button
                  type="button"
                  className="dl-fw"
                  onClick={() => {
                    void haptic('light');
                    openOverlay({ type: 'firmware' });
                  }}
                >
                  固件 {LATEST_FIRMWARE.version} 可升级 <ArrowUpRight size={12} />
                </button>
              ) : (
                <span className="dl-fw is-ok">固件 {device.firmware} · 最新</span>
              )}
            </div>

            <div className="dl-main">
              <div className="dl-id">
                <div className="dl-model">
                  <span>α</span>6700
                </div>
                <div className="dl-meta">
                  ILCE-6700 · {device.name}
                </div>
              </div>
              <CameraIllustration className="dl-cam" />
            </div>

            <div className="dl-specs">
              <div>
                <span>电量</span>
                <b>{device.battery}%</b>
                <em>
                  <i style={{ width: `${device.battery}%` }} />
                </em>
              </div>
              <div>
                <span>可用空间</span>
                <b>{device.storageFreeGB} GB</b>
                <em>约 {device.storageShots.toLocaleString()} 张</em>
              </div>
              <div>
                <span>固件</span>
                <b>{device.firmware}</b>
                <em>{hasUpdate ? `${LATEST_FIRMWARE.version} 可升级` : '已是最新'}</em>
              </div>
            </div>

            <div className="dl-actions">
              {connected ? (
                <>
                  <button type="button" className="btn btn-ink btn-sm" onClick={goImport}>
                    <Download size={14} strokeWidth={1.9} /> 导入照片
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      void haptic('light');
                      setTab('camera');
                    }}
                  >
                    相机与连接
                  </button>
                  <span className="dl-count">
                    {library.length} 张在库 · {editCount} 件作品
                  </span>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-ink btn-sm"
                    onClick={() => {
                      void haptic('light');
                      openOverlay({ type: 'connect', method: 'wifi' });
                    }}
                  >
                    <Wifi size={14} /> 连接相机
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={goImport}>
                    <Download size={14} /> 导入手机照片
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ---------- more recipes: a contact sheet, not another card grid ---------- */}
        <section className="home-strip page" aria-label="更多胶片配方">
          <div className="home-sec-head">
            <h2>更多胶片配方</h2>
            <button type="button" onClick={goRecipes}>
              全部 12 枚 <ArrowRight size={13} />
            </button>
          </div>
          <div className="home-contact hide-scrollbar">
            {moreRecipes.map((r) => (
              <button
                key={r.id}
                type="button"
                className="contact-card"
                onClick={() => applyRecipe(r.id)}
                aria-label={`用 ${r.name} ${r.en} 试色`}
              >
                <span className="contact-card-img">
                  <img src={`/hero/thumbs/${r.id}.jpg`} alt={`${r.name} 配方样片`} loading="lazy" draggable={false} />
                </span>
                <span className="contact-card-meta">
                  <span className="contact-card-name">{r.name}</span>
                  <span className="contact-card-en">{r.en}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* ---------- LUT band: a dark interlude ---------- */}
        <section className="home-lutband" aria-label="LUT 市场">
          <div className="page">
            <div className="lutband-head">
              <h2>
                把色调，
                <br />
                装进相机。
              </h2>
              <button type="button" className="lutband-link" onClick={goMarket}>
                LUT 市场 <ArrowRight size={13} />
              </button>
            </div>
            <p>4 组 18 枚 .cube。App 内反复套用，或打包写进 SD 卡，用于 α6700 的 Log 视频。</p>
            <div className="lutband-art">
              {promoRecipes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="lutband-shot"
                  onClick={goMarket}
                  aria-label={`查看 LUT 包：${r.en}`}
                >
                  <img src={`/hero/thumbs/${r.id}.jpg`} alt="" loading="lazy" draggable={false} />
                  <span>{PROMO_EN[r.id] ?? r.en.toUpperCase()}</span>
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-cream lutband-cta" onClick={goMarket}>
              逛逛 LUT 市场 <ArrowRight size={14} />
            </button>
          </div>
        </section>

        {/* ---------- recent works ---------- */}
        <section className="home-recent page">
          <div className="home-sec-head">
            <h2>最近作品</h2>
            <button type="button" onClick={goMine}>
              我的图库 <ArrowRight size={13} />
            </button>
          </div>
          {recents.length > 0 ? (
            <div className="recent-scroll hide-scrollbar">
              {recents.map((item) => {
                const src =
                  item.kind === 'edit'
                    ? item.previewKey
                      ? blobUrls[item.previewKey]
                      : undefined
                    : item.sampleId
                      ? sampleUrl(SAMPLE_BY_ID[item.sampleId].file)
                      : item.previewKey
                        ? blobUrls[item.previewKey]
                        : undefined;
                const meta =
                  item.kind === 'edit'
                    ? `已调色 · ${item.edit.label}`
                    : item.source === 'local'
                      ? '本地导入'
                      : `原片 · ${item.fileName}`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="recent-item"
                    onClick={() => {
                      void haptic('light');
                      openOverlay({ type: 'photo', itemId: item.id });
                    }}
                  >
                    <span className="recent-img">
                      {src ? (
                        <img src={src} alt={item.title} loading="lazy" decoding="async" draggable={false} />
                      ) : (
                        <span className="recent-img-fallback">
                          <BrandSeal size={28} />
                        </span>
                      )}
                    </span>
                    <span className="recent-title">{item.title}</span>
                    <span className="recent-meta">{meta}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="recent-more"
                onClick={goMine}
                aria-label="查看我的全部作品"
              >
                <span className="recent-more-icon">
                  <ArrowUpRight size={19} />
                </span>
                <span className="recent-more-label">全部作品</span>
                <span className="recent-more-meta">{library.length} 张在库</span>
              </button>
            </div>
          ) : (
            <div className="empty">
              <div className="empty-icon">
                <BrandSeal size={30} />
              </div>
              <h3>第一件作品，还在等一张照片</h3>
              <p>从相机胶卷导入照片，或直接选一枚配方开始。</p>
              <button type="button" className="btn btn-ink btn-sm" onClick={goImport}>
                去导入照片 <ArrowRight size={13} />
              </button>
            </div>
          )}
        </section>

        <footer className="home-foot page">
          <div className="home-foot-line">
            <BrandSeal size={26} variant="outline" />
            <span className="home-foot-brand">Atelier 67 — 一台 α6700，一间随身暗房。</span>
            <span className="home-foot-year">ATELIER 67 / 2026</span>
          </div>
          <p>
            独立开发，非 Sony 官方应用。当前为演示相机与演示数据；真机固件写入请使用 Sony 官方 Creators&apos; App
            或 SD 卡方式。样片来自 Unsplash，配方与作者为演示设定。
          </p>
        </footer>
      </div>
    </div>
  );
}
