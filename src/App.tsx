import { useEffect, useState } from 'react';
import { BrandSplashMark } from './components/Brand';
import { OverlayHost } from './components/OverlayHost';
import { Showcase } from './components/Showcase';
import { StatusBar } from './components/StatusBar';
import { TabBar } from './components/TabBar';
import { ToastStack } from './components/ToastStack';
import { useIsDesktop } from './hooks/useMediaQuery';
import { initNativeChrome, onNativeBack, setEditorChrome } from './native/bridge';
import { CameraScreen } from './screens/CameraScreen';
import { CaptureScreen } from './screens/CaptureScreen';
import { ColorScreen } from './screens/ColorScreen';
import { EditorScreen } from './screens/EditorScreen';
import { FrameScreen } from './screens/FrameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { useAppStore } from './store/useAppStore';
import { useUiStore } from './store/useUiStore';

function BootSplash() {
  return (
    <div className="boot" role="status" aria-label="正在启动 Atelier 67">
      <BrandSplashMark size={86} />
      <div className="boot-word">
        Atelier <em>67</em>
      </div>
      <div className="boot-sub">A PRIVATE DARKROOM FOR SONY CAMERAS</div>
      <div className="boot-line">
        <span />
      </div>
    </div>
  );
}

function AppContent({ showChrome }: { showChrome: boolean }) {
  const hydrated = useAppStore((s) => s.hydrated);
  const tab = useUiStore((s) => s.tab);
  const editor = useUiStore((s) => s.editor);
  const captureOpen = useUiStore((s) => s.captureOpen);
  const overlay = useUiStore((s) => s.overlay);
  const [bootHold, setBootHold] = useState(false);
  const [bootDone, setBootDone] = useState(false);

  useEffect(() => {
    void (async () => {
      await initNativeChrome();
      await useAppStore.getState().hydrate();
    })();
    const cleanupPromise = onNativeBack(() => {
      const ui = useUiStore.getState();
      if (ui.captureOpen) {
        ui.closeCapture();
        return true;
      }
      if (ui.editor) {
        if (ui.editorLocked) return true;
        ui.closeEditor();
        return true;
      }
      if (ui.overlay) {
        if (ui.overlayLocked) return true;
        ui.closeOverlay();
        return true;
      }
      if (ui.tab !== 'home') {
        ui.setTab('home');
        return true;
      }
      return false;
    });
    return () => {
      void cleanupPromise.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => setBootHold(true), 360);
    return () => clearTimeout(t);
  }, [hydrated]);

  useEffect(() => {
    if (!bootHold) return;
    const t = setTimeout(() => setBootDone(true), 240);
    return () => clearTimeout(t);
  }, [bootHold]);

  useEffect(() => {
    void setEditorChrome(Boolean(editor || captureOpen));
  }, [editor, captureOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const ui = useUiStore.getState();
      if (ui.captureOpen) return;
      if (ui.editor) {
        ui.closeEditor();
      } else if (ui.overlay) {
        ui.closeOverlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showBoot = !bootDone;

  const dark = Boolean(editor || captureOpen);

  return (
    <div className={`app ${dark ? 'is-dark' : ''}`}>
      {showChrome ? <StatusBar dark={dark} /> : null}
      <div className="app-body">
        {captureOpen ? (
          <CaptureScreen />
        ) : editor ? (
          <EditorScreen />
        ) : (
          <>
            {tab === 'home' ? <HomeScreen /> : null}
            {tab === 'color' ? <ColorScreen /> : null}
            {tab === 'frame' ? <FrameScreen /> : null}
            {tab === 'library' ? <LibraryScreen /> : null}
            {tab === 'camera' ? <CameraScreen /> : null}
            {!overlay ? <TabBar /> : null}
            {overlay ? <OverlayHost /> : null}
          </>
        )}
        <ToastStack />
      </div>
      {showBoot ? <BootSplash /> : null}
    </div>
  );
}

export default function App() {
  const isDesktop = useIsDesktop();
  if (!isDesktop) {
    return (
      <div className="stage">
        <div className="stage-inner">
          <div className="device-column">
            <div className="phone">
              <div className="phone-screen">
                <AppContent showChrome={false} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="stage">
      <div className="stage-inner">
        <Showcase />
        <div className="device-column">
          <div className="phone">
            <div className="phone-island" aria-hidden="true" />
            <div className="phone-screen">
              <AppContent showChrome />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
