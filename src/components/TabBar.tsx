import { Aperture, Camera, Frame, House, Images } from 'lucide-react';
import { haptic } from '../native/bridge';
import { useUiStore } from '../store/useUiStore';
import type { TabId } from '../types';

const TABS: Array<{ id: TabId; label: string; icon: typeof House }> = [
  { id: 'home', label: '首页', icon: House },
  { id: 'color', label: '外观', icon: Aperture },
  { id: 'frame', label: '边框', icon: Frame },
  { id: 'library', label: '图库', icon: Images },
  { id: 'camera', label: '相机', icon: Camera },
];

export function TabBar() {
  const tab = useUiStore((s) => s.tab);
  const setTab = useUiStore((s) => s.setTab);
  return (
    <nav className="tabbar" aria-label="主导航">
      <div className="tabbar-inner">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              className={`tab-item ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (!active) {
                  void haptic('light');
                  setTab(id);
                }
              }}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.65} aria-hidden="true" />
              <span>{label}</span>
              {id === 'camera' && active && <span className="tab-live-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
