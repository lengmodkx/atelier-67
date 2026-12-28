import { create } from 'zustand';
import type { CategoryId, EditorInit, FrameInit, TabId, Transport } from '../types';

export type GuideTopic =
  | 'realdevice'
  | 'sdcard'
  | 'pc-remote'
  | 'frame'
  | 'privacy'
  | 'sample-credits';

export type Overlay =
  | { type: 'connect'; method: Transport }
  | { type: 'camera' }
  | { type: 'settings' }
  | { type: 'guide'; topic: GuideTopic; returnTo?: 'settings' }
  | { type: 'recipe'; recipeId: string }
  | { type: 'pack'; packId: string }
  | { type: 'photo'; itemId: string }
  | { type: 'sdcard'; lutIds: string[]; title?: string };

export type ColorTab = 'recipes' | 'market' | 'mine';
export type LibraryTab = 'camera' | 'mine';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'error';
  createdAt: number;
}

interface UiState {
  tab: TabId;
  overlay: Overlay | null;
  overlayLocked: boolean;
  editor: EditorInit | null;
  editorLocked: boolean;
  captureOpen: boolean;
  pendingImport: boolean;
  frameInit: FrameInit | null;
  colorTab: ColorTab;
  libraryTab: LibraryTab;
  category: 'all' | CategoryId;
  toasts: ToastItem[];
  /** editorial hero recipe on home */
  setTab: (tab: TabId) => void;
  openOverlay: (overlay: Overlay) => void;
  closeOverlay: () => void;
  setOverlayLocked: (locked: boolean) => void;
  openEditor: (init: EditorInit) => void;
  closeEditor: () => void;
  setEditorLocked: (locked: boolean) => void;
  openCapture: () => void;
  closeCapture: () => void;
  requestImport: () => void;
  consumeImportRequest: () => void;
  openFrame: (init?: FrameInit) => void;
  clearFrameInit: () => void;
  setColorTab: (t: ColorTab) => void;
  setLibraryTab: (t: LibraryTab) => void;
  setCategory: (c: 'all' | CategoryId) => void;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: number) => void;
}

let toastSeq = 1;
const toastTimers = new Map<number, ReturnType<typeof setTimeout>>();

export const useUiStore = create<UiState>((set, get) => ({
  tab: 'home',
  overlay: null,
  overlayLocked: false,
  editor: null,
  editorLocked: false,
  captureOpen: false,
  pendingImport: false,
  frameInit: null,
  colorTab: 'recipes',
  libraryTab: 'camera',
  category: 'all',
  toasts: [],
  setTab: (tab) => set({ tab, overlay: null, overlayLocked: false }),
  openOverlay: (overlay) => set({ overlay, overlayLocked: false }),
  closeOverlay: () => {
    if (get().overlayLocked) return;
    set({ overlay: null });
  },
  setOverlayLocked: (overlayLocked) => set({ overlayLocked }),
  openEditor: (init) => set({ editor: init, overlay: null, editorLocked: false }),
  closeEditor: () => {
    if (get().editorLocked) return;
    set({ editor: null });
  },
  setEditorLocked: (editorLocked) => set({ editorLocked }),
  openCapture: () => set({ captureOpen: true, overlay: null, overlayLocked: false, editor: null }),
  closeCapture: () => set({ captureOpen: false }),
  requestImport: () => set({ pendingImport: true }),
  consumeImportRequest: () => set({ pendingImport: false }),
  openFrame: (init) => set({ tab: 'frame', overlay: null, overlayLocked: false, editor: null, frameInit: init ?? null }),
  clearFrameInit: () => set({ frameInit: null }),
  setColorTab: (colorTab) => set({ colorTab }),
  setLibraryTab: (libraryTab) => set({ libraryTab }),
  setCategory: (category) => set({ category }),
  pushToast: (message, tone = 'default') => {
    const id = toastSeq++;
    const item: ToastItem = { id, message, tone, createdAt: Date.now() };
    set({ toasts: [...get().toasts.slice(-2), item] });
    const timer = setTimeout(() => {
      toastTimers.delete(id);
      set({ toasts: get().toasts.filter((t) => t.id !== id) });
    }, tone === 'error' ? 4200 : 2800);
    toastTimers.set(id, timer);
  },
  dismissToast: (id) => {
    const timer = toastTimers.get(id);
    if (timer) clearTimeout(timer);
    toastTimers.delete(id);
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));
