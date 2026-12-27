import {
  ArrowRight,
  ArrowUpRight,
  BatteryMedium,
  Cpu,
  Download,
  HardDrive,
  Settings2,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { BrandSeal, BrandWordmark } from '../components/Brand';
import { CameraIllustration } from '../components/CameraIllustration';
import { LookImage } from '../components/LookImage';
import { formatDateLong } from '../data/library';
import { FIRMWARE_RELEASES, LATEST_FIRMWARE, compareFirmware } from '../data/firmware';
import { LUT_PACK_BY_ID, LUT_DEF_BY_ID } from '../data/lutPacks';
import { FEATURED_RECIPE, RECIPE_BY_ID } from '../data/recipes';
import { SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import { haptic } from '../native/bridge';
import { activeTransport, useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';

export function HomeScreen() {
  const device = useAppStore((s) => s.device);
  const library = useAppStore((s) => s.library);
  const blobUrls = useAppStore((s) => s.blobUrls);
  const setTab = useUiStore((s) => s.setTab);
  const setLibraryTab = useUiStore((s) => s.setLibraryTab);
  const setColorTab = useUiStore((s) => s.setColorTab);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openEditor = useUiStore((s) => s.openEditor);
  const pushToast = useUiStore((s) => s.pushToast);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);

  const active = activeTransport(device);
  const connected = active !== null;
  const hasUpdate = compareFirmware(device.firmware, LATEST_FIRMWARE.version) < 0;
  const featured = FEATURED_RECIPE;
  const cover = SAMPLE_BY_ID[featured.coverSample];
  const recents = [...library].sort((a, b) => b.addedAt - a.addedAt).slice(0, 8);

  const promoIds = ['night-flight', 'dusk-line', 'vermilion'];
  const promoRecipes = promoIds.map((id) => RECIPE_BY_ID[id]).filter(Boolean);

  const startFeatured = () => {
    void haptic('medium');
    touchLastRecipe(featured.id);
    openEditor({
      sourceRef: { kind: 'sample', sampleId: featured.coverSample },
      recipeId: featured.id,
    });
  };

  const openPhoto = (itemId: string) => {
    void haptic('light');
    openOverlay({ type: 'photo', itemId });
  };

  return (
    <div className="screen home-screen">
      <div className="screen-scroll hide-scrollbar">
        <header className="home-top page">
          <div className="home-top-row">
            <div className="home-brand">
              <BrandWordmark size="md" />
              <span className="home-brand-tag">α6700 专属</span>
            </div>
            <button
              type="button"
              className="icon-btn solid"
              aria-label="设置与关于"
              onClick={() => {
                void haptic('light');
                openOverlay({ type: 'settings' });
              }}
            >
              <Settings2 size={17} strokeWidth={1.7} />
            </button>
          </div>
        </header>

        <section className="home-hero page">
          <div className="hero-meta-row">
            <span className="eyebrow">
              <span className="dot" /> {formatDateLong()}
            </span>
            <span className="mono hero-edition">LIGHT, KEPT. — VOL. 01</span>
          </div>
          <div className="hero-heading-wrap">
            <h1 className="hero-title">
              把这一刻，
              <br />
              调成<span className="hero-accent">你的颜色</span>。
              <svg className="hero-swash" viewBox="0 0 164 12" fill="none" aria-hidden="true">
                <path d="M2 8.5C35 3.2 79 2.4 122 5.2c14 1 27 2 40 3.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </h1>
            <BrandSeal size={54} className="hero-seal" />
          </div>
          <p className="hero-sub">
            为 α6700 而生的随身暗房。连接相机、升级固件，再用一枚配方，把照片变成你的作品。
          </p>
        </section>

        <section className="home-device page">
          <div className={`device-card ${connected ? '' : 'is-offline'}`}>
            <div className="device-glow" aria-hidden="true" />
            <div className="device-watermark" aria-hidden="true">67</div>
            <div className="dc-top">
              <div className="dc-status">
                <span className={`status-dot on-dark ${connected ? '' : 'off'}`} />
                <span>
                  {connected ? `已连接 · ${active === 'usb' ? 'USB-C 高速' : 'Wi-Fi Direct'}` : '相机未连接'}
                </span>
              </div>
              {hasUpdate ? (
                <button
                  type="button"
                  className="dc-fw-badge"
                  onClick={() => {
                    void haptic('light');
                    openOverlay({ type: 'firmware' });
                  }}
                >
                  <span className="dc-fw-dot" /> 固件 {LATEST_FIRMWARE.version} 可升级
                  <ArrowUpRight size={12} />
                </button>
              ) : (
                <span className="dc-fw-badge is-ok">
                  <span className="status-dot on-dark" /> 固件 {device.firmware} · 最新
                </span>
              )}
            </div>

            <div className="dc-main">
              <div className="dc-id">
                <div className="dc-model">
                  <span className="dc-alpha">α</span>6700
                </div>
                <div className="dc-meta mono">
                  ILCE-6700 · {device.name}
                </div>
                <div className="dc-quick">
                  <span>
                    <BatteryMedium size={14} strokeWidth={1.6} /> {device.battery}%
                  </span>
                  <span>
                    <HardDrive size={13} strokeWidth={1.6} /> {device.storageFreeGB} GB 可用
                  </span>
                </div>
              </div>
              <CameraIllustration className="dc-cam" />
            </div>

            <div className="dc-actions">
              {connected ? (
                <>
                  <button
                    type="button"
                    className="btn btn-cream btn-sm dc-import"
                    onClick={() => {
                      void haptic('light');
                      setLibraryTab('camera');
                      setTab('library');
                    }}
                  >
                    <Download size={14} strokeWidth={1.9} /> 导入照片
                  </button>
                  <button
                    type="button"
                    className="dc-ghost"
                    onClick={() => {
                      void haptic('light');
                      setTab('camera');
                    }}
                  >
                    相机设置 <ArrowRight size={13} />
                  </button>
                  <span className="dc-count">
                    {recents.length} 张在库
                  </span>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-cream btn-sm"
                  onClick={() => {
                    void haptic('light');
                    openOverlay({ type: 'connect', method: 'wifi' });
                  }}
                >
                  <Wifi size={14} /> 连接相机
                </button>
              )}
            </div>
          </div>
        </section>

        {/* featured recipe */}
        <section className="home-featured page">
          <div className="section-head">
            <div className="sh-left">
              <span className="eyebrow">
                <span className="dot" /> Editor&apos;s Pick
              </span>
              <h2 className="section-title">
                本周精选配方 <span className="en">Sol 200</span>
              </h2>
            </div>
            <button
              type="button"
              className="section-link"
              onClick={() => {
                setColorTab('recipes');
                setTab('color');
              }}
            >
              全部配方 <ArrowRight size={13} />
            </button>
          </div>

          <button type="button" className="feature-card" onClick={startFeatured} aria-label={`打开配方 ${featured.name}`}>
            <LookImage
              src={sampleUrl(cover.file)}
              alt={`${featured.name} 配方样片：${cover.title}`}
              cacheKey={`recipe:${featured.id}:${cover.id}`}
              look={featured.look}
              intensity={featured.look.intensity ?? 0.92}
              grain={featured.look.grain ?? 0.3}
              vignette={featured.look.vignette ?? 0.22}
              seed={`${featured.id}:${cover.id}`}
              maxWidth={900}
              eager
              className="feature-media"
              objectPosition="center 28%"
            />
            <div className="feature-shade" aria-hidden="true" />
            <div className="feature-top">
              <span className="pill pill-paper pill-mono">
                <Sparkles size={11} /> No. 01 · 本周精选
              </span>
              <span className="feature-author mono">ATELIER LAB</span>
            </div>
            <div className="feature-bottom">
              <div className="feature-copy">
                <div className="feature-en">{featured.en}</div>
                <div className="feature-name">{featured.name}</div>
                <div className="feature-tagline">{featured.tagline}</div>
              </div>
              <span className="feature-cta">
                套用配方 <ArrowUpRight size={16} />
              </span>
            </div>
          </button>
          <div className="feature-foot">
            <div className="feature-palette" aria-label="配方色板">
              {featured.palette.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
              <span className="feature-palette-label">暖金 · 逆光人像</span>
            </div>
            <span className="feature-intent mono">INTENSITY 92%</span>
          </div>
        </section>

        {/* firmware banner */}
        {hasUpdate ? (
          <section className="home-fw page">
            <button
              type="button"
              className="fw-banner"
              onClick={() => {
                void haptic('light');
                openOverlay({ type: 'firmware' });
              }}
            >
              <div className="fw-banner-icon">
                <Cpu size={20} strokeWidth={1.6} />
              </div>
              <div className="fw-banner-copy">
                <div className="fw-banner-eyebrow mono">SYSTEM UPDATE · {LATEST_FIRMWARE.date.replace(/-/g, '.')}</div>
                <div className="fw-banner-title">
                  系统固件 {LATEST_FIRMWARE.version} 已发布
                  <span>传输时继续拍摄 · 断点续传</span>
                </div>
              </div>
              <span className="fw-banner-arrow">
                <ArrowUpRight size={18} />
              </span>
            </button>
          </section>
        ) : null}

        {/* LUT market promo */}
        <section className="home-lut page">
          <div className="section-head">
            <div className="sh-left">
              <span className="eyebrow">
                <span className="dot" /> LUT Market
              </span>
              <h2 className="section-title">
                把色调装进相机 <span className="en">.cube</span>
              </h2>
            </div>
            <button
              type="button"
              className="section-link"
              onClick={() => {
                setColorTab('market');
                setTab('color');
              }}
            >
              逛市场 <ArrowRight size={13} />
            </button>
          </div>
          <button
            type="button"
            className="lut-promo"
            onClick={() => {
              void haptic('light');
              setColorTab('market');
              setTab('color');
            }}
          >
            <div className="lut-promo-copy">
              <span className="pill pill-cream-outline pill-mono">
                <Sparkles size={10} /> 4 组原创 LUT · 18 枚 .cube
              </span>
              <h3>
                夜行城市、
                <br />
                人像柔光、
                <br />
                远山与海。
              </h3>
              <p>下载后可反复套用，也能打包写进 SD 卡，用于 α6700 的 Log 视频监看与 PPLUT 直出。</p>
              <span className="lut-promo-cta">
                探索 LUT 市场 <ArrowRight size={14} />
              </span>
            </div>
            <div className="lut-promo-art" aria-hidden="true">
              {promoRecipes.map((r, i) => {
                const sample = SAMPLE_BY_ID[r.coverSample];
                return (
                  <div key={r.id} className={`promo-card promo-card-${i + 1}`}>
                    <LookImage
                      src={sampleUrl(sample.file)}
                      alt=""
                      cacheKey={`promo:${r.id}:${sample.id}`}
                      look={r.look}
                      intensity={r.look.intensity ?? 0.9}
                      grain={r.look.grain ?? 0.3}
                      vignette={r.look.vignette ?? 0.22}
                      seed={`promo:${r.id}`}
                      maxWidth={320}
                      eager
                    />
                    <span className="promo-card-code mono">{r.en.toUpperCase()}</span>
                  </div>
                );
              })}
            </div>
          </button>
        </section>

        {/* recent works */}
        <section className="home-recent page">
          <div className="section-head">
            <div className="sh-left">
              <span className="eyebrow">
                <span className="dot" /> Recent Frames
              </span>
              <h2 className="section-title">
                最近作品 <span className="en">from your α6700</span>
              </h2>
            </div>
            <button
              type="button"
              className="section-link"
              onClick={() => {
                setLibraryTab('mine');
                setTab('library');
              }}
            >
              查看全部 <ArrowRight size={13} />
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
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="recent-item"
                    onClick={() => openPhoto(item.id)}
                  >
                    <div className="recent-img">
                      {src ? (
                        <img src={src} alt={item.title} loading="lazy" decoding="async" draggable={false} />
                      ) : (
                        <div className="recent-img-fallback">
                          <Sparkles size={18} />
                        </div>
                      )}
                      <span className={`recent-badge ${item.kind === 'edit' ? 'is-edit' : ''}`}>
                        {item.kind === 'edit' ? item.edit.label : item.source === 'local' ? '本地' : '原片'}
                      </span>
                    </div>
                    <div className="recent-title">{item.title}</div>
                    <div className="recent-meta mono">
                      {item.kind === 'edit' ? 'EDITED JPEG' : item.fileName}
                    </div>
                  </button>
                );
              })}
              <button
                type="button"
                className="recent-more"
                onClick={() => {
                  setLibraryTab('mine');
                  setTab('library');
                }}
              >
                <span className="recent-more-icon">
                  <ArrowUpRight size={19} />
                </span>
                <span>全部作品</span>
                <span className="mono">{library.length} ITEMS</span>
              </button>
            </div>
          ) : (
            <div className="empty">
              <div className="empty-icon">
                <Sparkles size={22} />
              </div>
              <h3>第一件作品，还在等一张照片</h3>
              <p>从相机胶卷导入照片，或直接选一枚配方开始。</p>
              <button
                type="button"
                className="btn btn-ink btn-sm"
                onClick={() => {
                  setLibraryTab('camera');
                  setTab('library');
                }}
              >
                去导入照片 <ArrowRight size={13} />
              </button>
            </div>
          )}
        </section>

        <footer className="home-foot page">
          <div className="home-foot-line">
            <BrandSeal size={26} variant="outline" />
            <span className="home-foot-brand">Atelier 67 — 一台 α6700，一间随身暗房。</span>
            <span className="mono">DEMO 0.1</span>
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
