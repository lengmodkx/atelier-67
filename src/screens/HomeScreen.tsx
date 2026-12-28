import { ArrowRight, ArrowUpRight, Camera, Download, Frame as FrameIcon, ImagePlus, Settings2, Wifi } from 'lucide-react';
import { BrandSeal, BrandWordmark } from '../components/Brand';
import { CameraIllustration } from '../components/CameraIllustration';
import { FEATURED_RECIPE, RECIPE_BY_ID, RECIPES } from '../data/recipes';
import { SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import { SONY_CAMERAS, cameraDisplayParts } from '../data/sonyCameras';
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
  const openFrame = useUiStore((s) => s.openFrame);
  const openCapture = useUiStore((s) => s.openCapture);
  const requestImport = useUiStore((s) => s.requestImport);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);

  const active = activeTransport(device);
  const connected = active !== null;
  const camera = SONY_CAMERAS.find((c) => c.id === device.cameraId) ?? SONY_CAMERAS[0];
  const parts = cameraDisplayParts(camera.name);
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

  const goRead = () => {
    void haptic('light');
    setLibraryTab('camera');
    setTab('library');
  };

  const goImport = () => {
    void haptic('light');
    setLibraryTab('mine');
    setTab('library');
  };

  const goImportLocal = () => {
    void haptic('light');
    setLibraryTab('mine');
    setTab('library');
    requestImport();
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

  const goFrame = () => {
    void haptic('medium');
    openFrame();
  };

  return (
    <div className="screen home-screen">
      <div className="screen-scroll hide-scrollbar">
        {/* ---------- cover story: one photograph, one statement ---------- */}
        <section className="home-cover" aria-label="本周精选：金阳 Sol 200">
          <img className="home-cover-img" src="/hero/sol-200.jpg" alt={`金阳创意外观样片：${cover.title}`} draggable={false} />
          <div className="home-cover-shade" aria-hidden="true" />
          <header className="home-cover-top">
            <div className="home-cover-brand">
              <BrandWordmark size="md" onDark />
              <span>Sony 全系</span>
            </div>
            <div className="home-cover-actions">
              <button
                type="button"
                className="home-cover-direct"
                aria-label="打开直出相机，拍照并套用创意外观"
                onClick={() => {
                  void haptic('light');
                  openCapture();
                }}
              >
                <Camera size={15} strokeWidth={1.8} /> 直出拍照
              </button>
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
            </div>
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
            <p className="home-cover-sub">为 Sony 相机而生的随身暗房。先试一枚创意外观，再把照片变成你的作品。</p>
            <div className="home-cover-btns">
              <button type="button" className="btn btn-cream home-cover-cta" onClick={startFeatured}>
                开始调色
              </button>
              <button type="button" className="home-cover-link" onClick={goRecipes}>
                看 12 枚创意外观 <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="home-cover-foot">
            <span>{featured.tagline}</span>
            <span>DSC06718 · 演示样片</span>
          </div>
        </section>

        {/* ---------- phone-first: direct capture + local import ---------- */}
        <section className="home-mobile page" aria-label="手机拍照与本地照片">
          <button
            type="button"
            className="hm-card hm-card-capture"
            onClick={() => {
              void haptic('medium');
              openCapture();
            }}
          >
            <span className="hm-card-icon">
              <Camera size={18} strokeWidth={1.7} />
            </span>
            <span className="hm-card-copy">
              <b>直出相机</b>
              <em>手机取景 · 选创意外观 · 快门直出并保存</em>
            </span>
            <ArrowUpRight size={15} />
          </button>
          <button type="button" className="hm-card" onClick={goImportLocal}>
            <span className="hm-card-icon">
              <ImagePlus size={18} strokeWidth={1.7} />
            </span>
            <span className="hm-card-copy">
              <b>本地照片</b>
              <em>从相册导入 · 套滤镜 / 加边框</em>
            </span>
            <ArrowUpRight size={15} />
          </button>
        </section>

        {/* ---------- camera ledger: real data model, no illustration card ---------- */}
        <section className="home-device page" aria-label={`我的相机：${camera.name}`}>
          <div className={`device-ledger ${connected ? '' : 'is-offline'}`}>
            <div className="dl-head">
              <div className="dl-status">
                <span className={`status-dot ${connected ? '' : 'off'}`} />
                {connected ? `${active === 'usb' ? 'USB-C 高速连接' : active === 'wifi' ? 'Wi-Fi Direct 已连接' : '蓝牙已配对'}` : '相机未连接'}
              </div>
              {connected ? (
                <button type="button" className="dl-fw dl-read" onClick={goRead}>
                  读取相机照片 <ArrowUpRight size={12} />
                </button>
              ) : (
                <button
                  type="button"
                  className="dl-fw dl-read"
                  onClick={() => {
                    void haptic('light');
                    setTab('camera');
                  }}
                >
                  去连接 <ArrowUpRight size={12} />
                </button>
              )}
            </div>

            <div className="dl-main">
              <div className="dl-id">
                <div className={`dl-model ${parts.body.length > 5 ? 'is-long' : ''}`}>
                  {parts.alpha ? (
                    <>
                      <span>α</span>
                      {parts.body}
                    </>
                  ) : (
                    parts.body
                  )}
                </div>
                <div className="dl-meta">
                  {camera.model} · {device.name}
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
                <span>连接</span>
                <b>{connected ? (active === 'usb' ? 'USB-C' : active === 'wifi' ? 'Wi-Fi' : '蓝牙') : '未连接'}</b>
                <em>仅配对 / 唤醒</em>
              </div>
            </div>

            <div className="dl-actions">
              {connected ? (
                <>
                  <button type="button" className="btn btn-ink btn-sm" onClick={goRead}>
                    <Download size={14} strokeWidth={1.9} /> 读取照片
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
                      setTab('camera');
                    }}
                  >
                    <Wifi size={14} /> 连接相机
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={goImport}>
                    <ImagePlus size={14} /> 导入手机照片
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              className="dl-switch"
              onClick={() => {
                void haptic('light');
                openOverlay({ type: 'camera' });
              }}
            >
              我的相机：{camera.name} · Sony 全系 {SONY_CAMERAS.length} 款可选 <ArrowRight size={12} />
            </button>
          </div>
        </section>

        {/* ---------- frame studio band: a printed photograph on the desk ---------- */}
        <section className="home-frame page" aria-label="边框工作室">
          <div className="home-frame-copy">
            <div className="home-frame-kicker mono">FRAME STUDIO · 相机参数与边框</div>
            <h2>
              给照片，
              <br />
              加一个边框。
            </h2>
            <p>相机、镜头、焦距、光圈、快门、ISO 与日期，都可以留在照片边上；留白、纸张、印章与署名，由你来定义。</p>
            <div className="home-frame-actions">
              <button type="button" className="btn btn-ink" onClick={goFrame}>
                <FrameIcon size={15} /> 去边框工作室
              </button>
              <button type="button" className="home-frame-link" onClick={() => openOverlay({ type: 'guide', topic: 'frame' })}>
                边框与参数说明 <ArrowRight size={13} />
              </button>
            </div>
          </div>
          <button type="button" className="home-frame-art" onClick={goFrame} aria-label="打开边框工作室">
            <span className="hf-print">
              <span className="hf-photo">
                <img src="/samples/portrait-golden-backlight.jpg" alt="边框示例：逆光里" loading="lazy" draggable={false} />
              </span>
              <span className="hf-body">
                <span className="hf-author mono">ATELIER 67</span>
                <span className="hf-title">逆光里</span>
                <span className="hf-meta mono">SONY α6700 · FE 50mm F1.4 GM · 50mm · f/1.8 · 1/1000s · ISO 100</span>
              </span>
              <span className="hf-seal" aria-hidden="true">
                67
              </span>
            </span>
          </button>
        </section>

        {/* ---------- more looks: a contact sheet, not another card grid ---------- */}
        <section className="home-strip page" aria-label="更多创意外观">
          <div className="home-sec-head">
            <h2>更多创意外观</h2>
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
                  <img src={`/hero/thumbs/${r.id}.jpg`} alt={`${r.name} 创意外观样片`} loading="lazy" draggable={false} />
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
            <p>4 组 18 枚 .cube。App 内反复套用，或打包写进 SD 卡，用于支持 S-Log3 的 Sony 相机视频；照片仍在 App 里套用。</p>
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
                    ? `${item.edit.direct ? (item.meta?.camera === '手机相册' ? '相册直出' : '直出') : '已调色'} · ${item.edit.label}`
                    : item.source === 'local'
                      ? '本地导入'
                      : item.source === 'capture'
                        ? item.meta?.camera === '手机相册'
                          ? '手机相册'
                          : '手机直拍'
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
              <p>从相机读取照片导入，或直接选一枚创意外观开始。</p>
              <button type="button" className="btn btn-ink btn-sm" onClick={goRead}>
                去读取照片 <ArrowRight size={13} />
              </button>
            </div>
          )}
        </section>

        <footer className="home-foot page">
          <div className="home-foot-line">
            <BrandSeal size={26} variant="outline" />
            <span className="home-foot-brand">Atelier 67 — 一台 Sony 相机，一间随身暗房。</span>
            <span className="home-foot-year">ATELIER 67 / 2026 · v0.4.1</span>
          </div>
          <p>
            独立开发，非 Sony 官方应用。当前为演示相机与演示读取数据；App 内不提供固件升级，固件请使用 Sony
            官方渠道。样片来自 Unsplash，配方与作者为演示设定。
          </p>
        </footer>
      </div>
    </div>
  );
}
