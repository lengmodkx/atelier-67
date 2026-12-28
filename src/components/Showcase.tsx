import { useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { BrandSeal, BrandWordmark } from './Brand';
import { RECIPE_BY_ID } from '../data/recipes';
import type { Recipe } from '../types';
import { SAMPLE_BY_ID } from '../data/samples';
import { haptic } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';

type NavKey = 'recipes' | 'market' | 'studio' | 'frame' | 'reality';

const COVERS = ['sol-200', 'night-flight', 'amber-room', 'mist-67', 'silver-400', 'cyan-ridge'] as const;

export function Showcase() {
  const tab = useUiStore((s) => s.tab);
  const colorTab = useUiStore((s) => s.colorTab);
  const overlay = useUiStore((s) => s.overlay);
  const editor = useUiStore((s) => s.editor);
  const openFrame = useUiStore((s) => s.openFrame);
  const setTab = useUiStore((s) => s.setTab);
  const setColorTab = useUiStore((s) => s.setColorTab);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openEditor = useUiStore((s) => s.openEditor);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);

  const [heroId, setHeroId] = useState<string>('sol-200');
  const hero: Recipe = RECIPE_BY_ID[heroId] ?? RECIPE_BY_ID['sol-200'];
  const heroSample = SAMPLE_BY_ID[hero.coverSample];
  const heroNo = COVERS.indexOf(heroId as (typeof COVERS)[number]) + 1;

  let activeNav: NavKey | null = null;
  if (editor) activeNav = 'studio';
  else if (tab === 'frame') activeNav = 'frame';
  else if (overlay?.type === 'guide' && overlay.topic === 'realdevice') activeNav = 'reality';
  else if (tab === 'color') activeNav = colorTab === 'recipes' ? 'recipes' : 'market';

  /** Leave any open editor/sheet unless a protected flow (export/update) is running. */
  const leave = () => {
    const ui = useUiStore.getState();
    if (ui.editorLocked || ui.overlayLocked) return false;
    if (ui.editor) ui.closeEditor();
    if (ui.overlay) ui.closeOverlay();
    return true;
  };

  const goRecipes = () => {
    if (!leave()) return;
    void haptic('light');
    setColorTab('recipes');
    setTab('color');
  };
  const goMarket = () => {
    if (!leave()) return;
    void haptic('light');
    setColorTab('market');
    setTab('color');
  };
  const goStudio = () => {
    if (!leave()) return;
    void haptic('medium');
    touchLastRecipe(hero.id);
    openEditor({
      sourceRef: { kind: 'sample', sampleId: hero.coverSample },
      recipeId: hero.id,
    });
  };
  const goFrame = () => {
    if (!leave()) return;
    void haptic('medium');
    openFrame();
  };
  const goReality = () => {
    if (!leave()) return;
    void haptic('light');
    openOverlay({ type: 'guide', topic: 'realdevice' });
  };
  const goHome = () => {
    if (!leave()) return;
    setTab('home');
  };

  const navItems: Array<{ key: NavKey; label: string; onClick: () => void }> = [
    { key: 'recipes', label: '创意外观', onClick: goRecipes },
    { key: 'market', label: 'LUT 市场', onClick: goMarket },
    { key: 'studio', label: '调色台', onClick: goStudio },
    { key: 'frame', label: '边框工作室', onClick: goFrame },
    { key: 'reality', label: '真机边界', onClick: goReality },
  ];

  return (
    <aside className="showcase cover" aria-label="Atelier 67 产品导览">
      <header className="cover-nav">
        <button type="button" className="cover-brand" onClick={goHome} aria-label="回到首页">
          <BrandWordmark size="lg" onDark />
          <span className="cover-brand-tag">Sony 全系</span>
        </button>
        <nav className="cover-links" aria-label="产品章节">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`cover-link ${activeNav === item.key ? 'is-active' : ''}`}
              onClick={item.onClick}
              aria-current={activeNav === item.key ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <span className="cover-live">
          <span className="cover-live-dot" /> 可交互原型 · v0.4.1
        </span>
      </header>

      <div className="cover-stage">
        <figure className="cover-art">
          <div className="cover-photo-wrap">
            <img
              key={hero.id}
              className="cover-photo"
              src={`/hero/${hero.id}.jpg`}
              alt={`${hero.name} 配方样片：${heroSample.title}`}
              draggable={false}
            />
            <div className="cover-scrim" aria-hidden="true" />
            <div className="cover-art-top">
              <BrandSeal size={54} className="cover-seal" />
            </div>
            <figcaption className="cover-caption">
              <span className="cover-kicker">
                <span className="cover-kicker-no">{String(heroNo).padStart(2, '0')}</span>
                {hero.en} · {hero.name}
              </span>
              <h1 className="cover-title">
                一台 Sony 相机，
                <br />
                一间随身暗房。
              </h1>
              <p className="cover-lede">把连接、创意外观、边框与胶片配方，收进同一间暗房。</p>
              <div className="cover-actions">
                <button type="button" className="cover-cta" onClick={goStudio}>
                  用这枚外观试色
                </button>
                <button type="button" className="cover-textlink" onClick={goRecipes}>
                  看 12 枚外观 <ArrowRight size={14} />
                </button>
              </div>
            </figcaption>
          </div>

          <div className="cover-strip">
            <div className="cover-strip-head">
              <span className="cover-strip-title">创意外观胶片条</span>
              <span className="cover-strip-hint">点按切换封面，再进调色台试试</span>
            </div>
            <div className="cover-thumbs" role="group" aria-label="切换封面配方">
              {COVERS.map((id, index) => {
                const r = RECIPE_BY_ID[id];
                const active = id === heroId;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`cover-thumb ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      void haptic('light');
                      setHeroId(id);
                    }}
                    aria-pressed={active}
                    aria-label={`切换封面为 ${r.name} ${r.en}`}
                  >
                    <span className="cover-thumb-frame">
                      <img src={`/hero/thumbs/${id}.jpg`} alt="" loading="lazy" draggable={false} />
                    </span>
                    <span className="cover-thumb-meta">
                      <span className="cover-thumb-no">{String(index + 1).padStart(2, '0')}</span>
                      <span className="cover-thumb-name">{r.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </figure>
      </div>

      <footer className="cover-foot">
        <p className="cover-truth">
          <span>
            <b>真实运行</b> 本地导入 · 创意外观 / LUT · 调色 · 边框 · 导出
          </span>
          <span className="cover-truth-sep" aria-hidden="true" />
          <span>
            <b>演示</b> 相机连接 · 无线读片
          </span>
          <span className="cover-truth-sep" aria-hidden="true" />
          <span>本地优先 · 非 Sony 官方</span>
        </p>
        <span className="cover-folio mono">ATELIER 67 / 2026</span>
      </footer>
    </aside>
  );
}
