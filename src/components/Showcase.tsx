import { ArrowUpRight, CircleDot, Feather, Layers, Wifi } from 'lucide-react';
import { BrandSeal, BrandWordmark } from './Brand';
import { FEATURED_RECIPE } from '../data/recipes';
import { haptic } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';

type ShowcaseFeature = 'connect' | 'recipes' | 'studio' | 'firmware';

export function Showcase() {
  const tab = useUiStore((s) => s.tab);
  const colorTab = useUiStore((s) => s.colorTab);
  const overlay = useUiStore((s) => s.overlay);
  const editor = useUiStore((s) => s.editor);
  const setTab = useUiStore((s) => s.setTab);
  const setColorTab = useUiStore((s) => s.setColorTab);
  const setLibraryTab = useUiStore((s) => s.setLibraryTab);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openEditor = useUiStore((s) => s.openEditor);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);

  let active: ShowcaseFeature | null = null;
  if (editor) active = 'studio';
  else if (overlay?.type === 'firmware') active = 'firmware';
  else if (overlay?.type === 'connect') active = 'connect';
  else if (tab === 'camera' || tab === 'library') active = 'connect';
  else if (tab === 'color') active = colorTab === 'recipes' ? 'recipes' : 'firmware';

  const goConnect = () => {
    void haptic('light');
    setLibraryTab('camera');
    setTab('camera');
  };
  const goRecipes = () => {
    void haptic('light');
    setColorTab('recipes');
    setTab('color');
  };
  const goStudio = () => {
    void haptic('medium');
    touchLastRecipe(FEATURED_RECIPE.id);
    openEditor({
      sourceRef: { kind: 'sample', sampleId: FEATURED_RECIPE.coverSample },
      recipeId: FEATURED_RECIPE.id,
    });
  };
  const goFirmware = () => {
    void haptic('light');
    openOverlay({ type: 'firmware' });
  };

  const features: Array<{
    id: ShowcaseFeature;
    no: string;
    icon: typeof Wifi;
    title: string;
    en: string;
    desc: string;
    onClick: () => void;
  }> = [
    {
      id: 'connect',
      no: '01',
      icon: Wifi,
      title: '连接与导入',
      en: 'Connect & Ingest',
      desc: 'Wi-Fi Direct、USB-C 与蓝牙配对；相机胶卷多选导入，也能从手机相册补充。',
      onClick: goConnect,
    },
    {
      id: 'recipes',
      no: '02',
      icon: Feather,
      title: '胶片配方',
      en: 'Film Recipes',
      desc: '12 枚原创配方，每枚同时给出 App 内 LUT 与 α6700 机内 Creative Look 参考参数。',
      onClick: goRecipes,
    },
    {
      id: 'studio',
      no: '03',
      icon: CircleDot,
      title: '色彩工作室',
      en: 'Color Studio',
      desc: '实时前后对比、强度 / 颗粒 / 暗角微调；导出到手机，或把当前调色存成 .cube。',
      onClick: goStudio,
    },
    {
      id: 'firmware',
      no: '04',
      icon: Layers,
      title: '固件与 LUT 工作流',
      en: 'Firmware & LUT',
      desc: '固件检查、更新说明与官方通道；LUT 市场下载后打包成 SD 卡目录，用于 Log 视频。',
      onClick: goFirmware,
    },
  ];

  return (
    <aside className="showcase" aria-label="Atelier 67 产品导览">
      <div className="showcase-watermark" aria-hidden="true">
        67
      </div>
      <div className="showcase-top">
        <button
          type="button"
          className="showcase-brand"
          onClick={() => setTab('home')}
          aria-label="回到首页"
        >
          <BrandWordmark size="lg" onDark />
          <span className="showcase-brand-pill">α6700 专属</span>
        </button>
        <div className="showcase-meta mono">
          <span>LIGHT, KEPT.</span>
          <span className="showcase-meta-dot" />
          <span>VOL. 01</span>
        </div>
      </div>

      <div className="showcase-hero">
        <div className="showcase-eyebrow">
          <span className="dot" /> A PRIVATE DARKROOM FOR YOUR α6700
        </div>
        <h1 className="showcase-title">
          一台 α6700，
          <br />
          一间<span className="showcase-accent">随身暗房</span>。
        </h1>
        <p className="showcase-lede">
          Atelier 67 把连接、固件、LUT 与胶片配方收进同一个地方。拍完、传回、调成你的颜色，再带着作品离开。
        </p>
        <div className="showcase-tags">
          <span className="showcase-tag">
            <CircleDot size={10} /> 暖纸 × 墨黑 × 朱红
          </span>
          <span className="showcase-tag">
            <CircleDot size={10} /> 为 α6700 单一机型打磨
          </span>
          <span className="showcase-tag">
            <CircleDot size={10} /> 本地处理 · 无需注册
          </span>
        </div>
      </div>

      <div className="showcase-features" role="list">
        {features.map((f) => {
          const Icon = f.icon;
          const isActive = active === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="listitem"
              className={`showcase-feature ${isActive ? 'is-active' : ''}`}
              onClick={f.onClick}
            >
              <span className="sf-no mono">{f.no}</span>
              <span className="sf-icon">
                <Icon size={16} strokeWidth={1.6} />
              </span>
              <span className="sf-copy">
                <span className="sf-title-row">
                  <span className="sf-title">{f.title}</span>
                  <span className="sf-en">{f.en}</span>
                </span>
                <span className="sf-desc">{f.desc}</span>
              </span>
              <span className="sf-arrow">
                <ArrowUpRight size={16} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="showcase-bottom">
        <div className="showcase-demo-note">
          <span className="showcase-demo-dot" />
          <span>
            可交互原型 · 演示相机
            <em>点击左侧目录或直接在手机中操作</em>
          </span>
        </div>
        <div className="showcase-foot">
          <div className="showcase-foot-left">
            <BrandSeal size={24} />
            <span>独立开发 · 非 Sony 官方应用</span>
          </div>
          <span className="mono">ATELIER 67 / 2026</span>
        </div>
      </div>
    </aside>
  );
}
