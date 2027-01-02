import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  Columns2,
  Download,
  FileDown,
  ImagePlus,
  Info,
  LoaderCircle,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { LookImage } from '../components/LookImage';
import { Sheet } from '../components/Sheet';
import { LUT_DEF_BY_ID, LUT_PACK_BY_ID } from '../data/lutPacks';
import { makeCubeFileName, resolveLutRuntime, type LutRuntime } from '../data/lutRuntime';
import { cubeFromLook, getLutText } from '../data/lutRepository';
import { makeEditFileName, resolveSourceRef } from '../data/library';
import { RECIPE_BY_ID, RECIPES } from '../data/recipes';
import { CAMERA_ROLL, SAMPLE_BY_ID, sampleUrl } from '../data/samples';
import {
  DEFAULT_ADJUSTMENTS,
  buildLookLut,
  composeLut,
  normalizeGrainSize,
  normalizeUnitTexture,
  type Adjustments,
  type ColorParams,
  type LookTextureParams,
} from '../engine/color';
import { serializeCube, type Lut3D } from '../engine/cube';
import {
  exportRenderedPhoto,
  loadPreviewSource,
  renderImageData,
  type PreviewSource,
} from '../engine/render';
import { canWebShare, haptic, saveFileToDevice, saveImageToDevice, shareBlobFile } from '../native/bridge';
import { useAppStore } from '../store/useAppStore';
import { useUiStore } from '../store/useUiStore';
import { friendlyCameraName } from '../data/cameraNames';
import type {
  EditSnapshot,
  EditorInit,
  LibraryPhoto,
  PhotoMeta,
  Recipe,
  SourceRef,
} from '../types';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

type TextureValues = Required<LookTextureParams>;

function normalizeTextureInput(t?: LookTextureParams): TextureValues {
  return {
    shoulder: normalizeUnitTexture(t?.shoulder),
    grainSize: normalizeGrainSize(t?.grainSize),
    grainChroma: normalizeUnitTexture(t?.grainChroma),
    vignetteSoftness: normalizeUnitTexture(t?.vignetteSoftness),
    halation: normalizeUnitTexture(t?.halation),
    bloom: normalizeUnitTexture(t?.bloom),
  };
}

function sameTexture(a?: LookTextureParams, b?: LookTextureParams): boolean {
  const x = normalizeTextureInput(a);
  const y = normalizeTextureInput(b);
  return (
    Math.abs(x.shoulder - y.shoulder) < 1e-4 &&
    Math.abs(x.grainSize - y.grainSize) < 1e-4 &&
    Math.abs(x.grainChroma - y.grainChroma) < 1e-4 &&
    Math.abs(x.vignetteSoftness - y.vignetteSoftness) < 1e-4 &&
    Math.abs(x.halation - y.halation) < 1e-4 &&
    Math.abs(x.bloom - y.bloom) < 1e-4
  );
}

type ExportSize = 'original' | '2048' | '1080';
type ExportPhase = 'options' | 'rendering' | 'done' | 'error';
type ExportStage = 'load' | 'render' | 'encode' | 'preview';

interface EditorBase {
  kind: 'recipe' | 'lut';
  recipeId?: string;
  lutId?: string;
  customRecipeId?: string;
  label: string;
  en?: string;
  coverSample: string;
  look?: ColorParams;
  baseLut?: Lut3D | null;
  baseGrain: number;
  baseVignette: number;
  baseTexture: TextureValues;
  defaultIntensity: number;
  seedOverride?: number | string;
  recipe?: Recipe;
}

interface EditorSource {
  ref: SourceRef;
  src: string;
  title: string;
  fileName: string;
  meta?: PhotoMeta;
  width: number;
  height: number;
  sampleId?: string;
}

interface FilmEntry {
  key: string;
  type: 'recipe' | 'lut';
  recipeId?: string;
  lutId?: string;
  customRecipeId?: string;
  label: string;
}

interface ExportResultState {
  blob: Blob;
  width: number;
  height: number;
  bytes: number;
  fileName: string;
  title: string;
  savedId?: string;
  thumb?: string;
}

const ADJ_RANGE = {
  exposure: { min: -1.5, max: 1.5, step: 0.05 },
  contrast: { min: -50, max: 50, step: 1 },
  temperature: { min: -50, max: 50, step: 1 },
  fade: { min: -50, max: 50, step: 1 },
} as const;

function describeSource(
  ref: SourceRef,
  library: ReturnType<typeof useAppStore.getState>['library'],
  blobUrls: Record<string, string>,
): EditorSource | null {
  if (ref.kind === 'sample') {
    const s = SAMPLE_BY_ID[ref.sampleId];
    if (!s) return null;
    return {
      ref,
      src: sampleUrl(s.file),
      title: s.title,
      fileName: s.fileName,
      meta: s.meta,
      width: s.width,
      height: s.height,
      sampleId: s.id,
    };
  }
  const item = library.find((i) => i.id === ref.itemId);
  if (!item) return null;
  if (item.kind === 'edit') return describeSource(item.sourceRef, library, blobUrls);
  const photo = item as LibraryPhoto;
  const src = photo.sampleId
    ? sampleUrl(SAMPLE_BY_ID[photo.sampleId]?.file ?? '')
    : photo.blobKey
      ? blobUrls[photo.blobKey]
      : undefined;
  if (!src) return null;
  return {
    ref,
    src,
    title: photo.title,
    fileName: photo.fileName,
    meta: photo.meta,
    width: photo.width,
    height: photo.height,
    sampleId: photo.sampleId,
  };
}

function rangeStyle(value: number, min: number, max: number, bipolar = false) {
  const pct = ((value - min) / (max - min)) * 100;
  return {
    '--fill': `${Math.max(0, Math.min(100, pct))}%`,
    '--start': bipolar ? '50%' : '0%',
  } as CSSProperties;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

/* ---------------- filmstrip thumb ---------------- */
function FilmThumb({
  entry,
  active,
  photoSrc,
  photoKey,
  onSelect,
  busy,
}: {
  entry: FilmEntry;
  active: boolean;
  photoSrc: string;
  photoKey: string;
  onSelect: (entry: FilmEntry) => void;
  busy: boolean;
}) {
  const [runtime, setRuntime] = useState<LutRuntime | null>(null);
  const recipe = entry.type === 'recipe' && entry.recipeId ? RECIPE_BY_ID[entry.recipeId] : undefined;
  const installed = useAppStore((s) => s.installedLuts);
  const customRecipes = useAppStore((s) => s.customRecipes);

  useEffect(() => {
    if (entry.type !== 'lut' || !entry.lutId) return;
    let cancelled = false;
    resolveLutRuntime(entry.lutId, installed, customRecipes)
      .then((r) => {
        if (!cancelled) setRuntime(r);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [entry.type, entry.lutId, installed, customRecipes]);

  const look = recipe?.look ?? runtime?.look;
  const baseLut = !recipe && runtime ? runtime.baseLut : null;
  const intensity = recipe ? (recipe.look.intensity ?? 0.9) : (runtime?.intensity ?? 0.9);
  const grain = recipe ? (recipe.look.grain ?? 0.28) : (runtime?.grain ?? 0);
  const vignette = recipe ? (recipe.look.vignette ?? 0.22) : (runtime?.vignette ?? 0);
  const texture = recipe ? recipe.look.texture : runtime?.texture;
  const ready = Boolean(recipe || runtime);

  return (
    <button
      type="button"
      className={`film-item ${active ? 'is-active' : ''}`}
      onClick={() => onSelect(entry)}
      disabled={busy}
      aria-pressed={active}
      aria-label={`套用 ${entry.label}`}
    >
      <span className="film-thumb">
        {ready ? (
          <LookImage
            src={photoSrc}
            alt=""
            cacheKey={`film:${photoKey}:${entry.key}`}
            look={look}
            baseLut={baseLut}
            intensity={intensity}
            grain={grain}
            vignette={vignette}
            seed={`film:${photoKey}:${entry.key}`}
            texture={texture}
            maxWidth={190}
            eager={active}
          />
        ) : (
          <span className="look-skeleton img-shell" />
        )}
        {active ? (
          <span className="film-check">
            <Check size={10} strokeWidth={2.6} />
          </span>
        ) : null}
      </span>
      <span className="film-label">{entry.label}</span>
    </button>
  );
}

/* ---------------- main editor ---------------- */
export function EditorScreen() {
  const init = useUiStore((s) => s.editor);
  const closeEditor = useUiStore((s) => s.closeEditor);
  const setEditorLocked = useUiStore((s) => s.setEditorLocked);
  const openOverlay = useUiStore((s) => s.openOverlay);
  const openFrame = useUiStore((s) => s.openFrame);
  const setTab = useUiStore((s) => s.setTab);
  const setLibraryTab = useUiStore((s) => s.setLibraryTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const addEditFromExport = useAppStore((s) => s.addEditFromExport);
  const saveCustomRecipe = useAppStore((s) => s.saveCustomRecipe);
  const installedLuts = useAppStore((s) => s.installedLuts);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const library = useAppStore((s) => s.library);
  const blobUrls = useAppStore((s) => s.blobUrls);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<EditorSource | null>(null);
  const [previewSource, setPreviewSource] = useState<PreviewSource | null>(null);
  const [previewRendered, setPreviewRendered] = useState(false);
  const [base, setBase] = useState<EditorBase | null>(null);
  const [adjustments, setAdjustments] = useState<Adjustments>({ ...DEFAULT_ADJUSTMENTS });
  const [grain, setGrain] = useState(0.28);
  const [vignette, setVignette] = useState(0.22);
  const [intensity, setIntensity] = useState(0.9);
  const [texture, setTexture] = useState<TextureValues>(() => normalizeTextureInput());

  const [compareMode, setCompareMode] = useState(false);
  const [split, setSplit] = useState(50);
  const [holding, setHolding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busyLook, setBusyLook] = useState(false);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [cubeBusy, setCubeBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);

  const [exportOpen, setExportOpen] = useState(false);
  const [exportPhase, setExportPhase] = useState<ExportPhase>('options');
  const [exportSize, setExportSize] = useState<ExportSize>('original');
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStage, setExportStage] = useState<ExportStage>('load');
  const [exportResult, setExportResult] = useState<ExportResultState | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportThumb, setExportThumb] = useState<string | undefined>(undefined);
  const [exportDeliveryMsg, setExportDeliveryMsg] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const photoWrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const exportRunRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      exportRunRef.current++;
      useUiStore.getState().setEditorLocked(false);
    };
  }, []);

  /* ---------- initialize ---------- */
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const editorInit: EditorInit | null = useUiStore.getState().editor;
      if (!editorInit) return;
      try {
        const st = useAppStore.getState();
        const src = describeSource(editorInit.sourceRef, st.library, st.blobUrls);
        if (!src) throw new Error('找不到这张原片，可能已从图库移除');

        let nextBase: EditorBase | null = null;
        let nextAdj: Adjustments = { ...DEFAULT_ADJUSTMENTS };
        let nextGrain = 0.28;
        let nextVignette = 0.22;
        let nextIntensity = 0.9;
        let nextTexture = normalizeTextureInput();

        if (editorInit.snapshot) {
          const snap = editorInit.snapshot;
          let look = snap.look;
          let baseLut: Lut3D | null = null;
          let customRecipeId: string | undefined;
          if (snap.lutId) {
            const rt = await resolveLutRuntime(snap.lutId, st.installedLuts, st.customRecipes);
            if (rt) {
              baseLut = rt.baseLut ?? null;
              look = look ?? rt.look;
              customRecipeId = rt.customRecipeId;
            }
          }
          const recipe = snap.recipeId ? RECIPE_BY_ID[snap.recipeId] : undefined;
          if (!look && recipe) look = recipe.look;
          nextBase = {
            kind: recipe ? 'recipe' : 'lut',
            recipeId: recipe?.id ?? snap.recipeId,
            lutId: snap.lutId,
            customRecipeId,
            label: snap.label,
            en: recipe?.en,
            coverSample: recipe?.coverSample ?? src.sampleId ?? 's01',
            look,
            baseLut,
            baseGrain: look?.grain ?? 0,
            baseVignette: look?.vignette ?? 0,
            baseTexture: normalizeTextureInput(snap.texture ?? look?.texture),
            defaultIntensity: look?.intensity ?? 0.9,
            seedOverride: snap.seed,
            recipe,
          };
          nextAdj = { ...DEFAULT_ADJUSTMENTS, ...snap.adjustments, grain: 0, vignette: 0 };
          nextGrain = snap.grain;
          nextVignette = snap.vignette;
          nextIntensity = snap.intensity;
          nextTexture = normalizeTextureInput(snap.texture ?? look?.texture);
        } else if (editorInit.recipeId) {
          const recipe = RECIPE_BY_ID[editorInit.recipeId];
          if (!recipe) throw new Error('未找到这枚配方');
          nextBase = {
            kind: 'recipe',
            recipeId: recipe.id,
            label: recipe.name,
            en: recipe.en,
            coverSample: recipe.coverSample,
            look: recipe.look,
            baseLut: null,
            baseGrain: recipe.look.grain ?? 0.28,
            baseVignette: recipe.look.vignette ?? 0.22,
            baseTexture: normalizeTextureInput(recipe.look.texture),
            defaultIntensity: recipe.look.intensity ?? 0.9,
            recipe,
          };
          nextGrain = nextBase.baseGrain;
          nextVignette = nextBase.baseVignette;
          nextIntensity = nextBase.defaultIntensity;
          nextTexture = normalizeTextureInput(recipe.look.texture);
        } else if (editorInit.lutId) {
          const rt = await resolveLutRuntime(editorInit.lutId, st.installedLuts, st.customRecipes);
          if (!rt) throw new Error('找不到这枚 LUT，可能已被移除');
          nextBase = {
            kind: 'lut',
            lutId: rt.lutId,
            customRecipeId: rt.customRecipeId,
            label: rt.label,
            en: rt.en,
            coverSample: rt.coverSample,
            look: rt.look,
            baseLut: rt.baseLut ?? null,
            baseGrain: rt.grain,
            baseVignette: rt.vignette,
            baseTexture: normalizeTextureInput(rt.texture ?? rt.look?.texture),
            defaultIntensity: rt.intensity,
          };
          nextGrain = nextBase.baseGrain;
          nextVignette = nextBase.baseVignette;
          nextIntensity = nextBase.defaultIntensity;
          nextTexture = normalizeTextureInput(rt.texture ?? rt.look?.texture);
        }
        if (!nextBase) throw new Error('无法打开色彩工作室');

        const preview = await loadPreviewSource(src.src, 1000);
        if (cancelled) return;
        setSource(src);
        setPreviewSource(preview);
        setBase(nextBase);
        setAdjustments(nextAdj);
        setGrain(nextGrain);
        setVignette(nextVignette);
        setIntensity(nextIntensity);
        setTexture(nextTexture);
        setReady(true);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : '无法打开色彩工作室');
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  const sourceKey = source ? (source.ref.kind === 'sample' ? `s:${source.ref.sampleId}` : `l:${source.ref.itemId}`) : 'none';
  const baseKey = base
    ? base.kind === 'recipe'
      ? `recipe:${base.recipeId}`
      : `lut:${base.customRecipeId ?? base.lutId ?? base.label}`
    : 'none';

  const baseLut = useMemo(() => {
    if (!base) return null;
    return base.baseLut ?? buildLookLut(base.look ?? {}, 33);
  }, [base]);

  const finalLut = useMemo(() => {
    if (!baseLut) return null;
    return composeLut(baseLut, adjustments, 33);
  }, [baseLut, adjustments]);

  const effectiveSeed = base?.seedOverride ?? `${sourceKey}:${baseKey}`;

  /* ---------- preview render ---------- */
  useEffect(() => {
    if (!previewSource || !finalLut) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    let raf = 0;
    raf = requestAnimationFrame(() => {
      try {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const out = renderImageData(previewSource.imageData, {
          lut: finalLut,
          intensity,
          grain,
          vignette,
          seed: effectiveSeed,
          texture,
        });
        ctx.putImageData(out, 0, 0);
        if (mountedRef.current) setPreviewRendered(true);
      } catch {
        /* keep previous frame */
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [previewSource, finalLut, intensity, grain, vignette, effectiveSeed, texture]);

  /* ---------- filmstrip entries ---------- */
  const filmEntries = useMemo<FilmEntry[]>(() => {
    const entries: FilmEntry[] = [];
    for (const c of customRecipes) {
      entries.push({ key: `custom:${c.id}`, type: 'lut', lutId: c.lutId, customRecipeId: c.id, label: c.name });
    }
    const installed = Object.values(installedLuts).sort((a, b) => b.installedAt - a.installedAt);
    for (const item of installed) {
      entries.push({ key: `lut:${item.id}`, type: 'lut', lutId: item.id, label: item.name });
    }
    for (const r of RECIPES) {
      entries.push({
        key: `recipe:${r.id}`,
        type: 'recipe',
        recipeId: r.id,
        label: r.name,
      });
    }
    return entries;
  }, [customRecipes, installedLuts]);

  const selectedLookKey = base
    ? base.kind === 'recipe'
      ? `recipe:${base.recipeId}`
      : base.customRecipeId
        ? `custom:${base.customRecipeId}`
        : `lut:${base.lutId}`
    : '';

  /* ---------- derived export dims ---------- */
  const naturalW = previewSource?.naturalWidth ?? source?.width ?? 0;
  const naturalH = previewSource?.naturalHeight ?? source?.height ?? 0;
  const outputDims = useMemo(() => {
    if (!naturalW || !naturalH) return { w: 0, h: 0 };
    const longEdge = Math.max(naturalW, naturalH);
    const target =
      exportSize === 'original' ? Math.min(longEdge, 4096) : Math.min(Number(exportSize), longEdge);
    const scale = target / longEdge;
    return { w: Math.round(naturalW * scale), h: Math.round(naturalH * scale) };
  }, [naturalW, naturalH, exportSize]);

  /* ---------- look switching ---------- */
  const applyBase = (next: EditorBase) => {
    setBase(next);
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    setGrain(next.baseGrain);
    setVignette(next.baseVignette);
    setIntensity(next.defaultIntensity);
    setTexture(normalizeTextureInput(next.baseTexture));
  };

  const selectFilmEntry = async (entry: FilmEntry) => {
    if (busyLook || !ready) return;
    void haptic('light');
    if (entry.type === 'recipe' && entry.recipeId) {
      const recipe = RECIPE_BY_ID[entry.recipeId];
      if (!recipe) return;
      applyBase({
        kind: 'recipe',
        recipeId: recipe.id,
        label: recipe.name,
        en: recipe.en,
        coverSample: recipe.coverSample,
        look: recipe.look,
        baseLut: null,
        baseGrain: recipe.look.grain ?? 0.28,
        baseVignette: recipe.look.vignette ?? 0.22,
        baseTexture: normalizeTextureInput(recipe.look.texture),
        defaultIntensity: recipe.look.intensity ?? 0.9,
        recipe,
      });
      return;
    }
    if (!entry.lutId) return;
    setBusyLook(true);
    try {
      const st = useAppStore.getState();
      const rt = await resolveLutRuntime(entry.lutId, st.installedLuts, st.customRecipes);
      if (!rt) throw new Error('无法加载这枚 LUT');
      applyBase({
        kind: 'lut',
        lutId: rt.lutId,
        customRecipeId: rt.customRecipeId,
        label: rt.label,
        en: rt.en,
        coverSample: rt.coverSample,
        look: rt.look,
        baseLut: rt.baseLut ?? null,
        baseGrain: rt.grain,
        baseVignette: rt.vignette,
        baseTexture: normalizeTextureInput(rt.texture ?? rt.look?.texture),
        defaultIntensity: rt.intensity,
      });
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '无法加载这枚 LUT', 'error');
    } finally {
      setBusyLook(false);
    }
  };

  /* ---------- change photo ---------- */
  const selectPhoto = async (ref: SourceRef) => {
    if (photoLoading) return;
    const st = useAppStore.getState();
    const next = describeSource(ref, st.library, st.blobUrls);
    if (!next) {
      pushToast('无法读取这张照片', 'error');
      return;
    }
    setPickerOpen(false);
    setPhotoLoading(true);
    try {
      const preview = await loadPreviewSource(next.src, 1000);
      setSource(next);
      setPreviewSource(preview);
      setPreviewRendered(false);
      setCompareMode(false);
      setSplit(50);
      setHolding(false);
      void haptic('light');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '照片加载失败', 'error');
    } finally {
      setPhotoLoading(false);
    }
  };

  /* ---------- stage interactions ---------- */
  const updateSplitFromX = useCallback((clientX: number) => {
    const rect = photoWrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(clamp(pct, 2, 98));
  }, []);

  const onStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!ready) return;
    if (compareMode) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDragging(true);
      updateSplitFromX(e.clientX);
    } else {
      setHolding(true);
    }
  };
  const onStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (compareMode && dragging) updateSplitFromX(e.clientX);
  };
  const endStagePointer = () => {
    if (compareMode) setDragging(false);
    else setHolding(false);
  };

  /* ---------- adjustments ---------- */
  const setAdj = (key: 'exposure' | 'contrast' | 'temperature' | 'fade', value: number) => {
    setAdjustments((prev) => ({ ...prev, [key]: value, grain: 0, vignette: 0 }));
  };
  const resetAdjustments = () => {
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    if (base) {
      setGrain(base.baseGrain);
      setVignette(base.baseVignette);
      setIntensity(base.defaultIntensity);
      setTexture(normalizeTextureInput(base.baseTexture));
    }
    void haptic('light');
  };
  const textureDirty = base != null && !sameTexture(texture, base.baseTexture);
  const adjustmentsDirty =
    adjustments.exposure !== 0 ||
    adjustments.contrast !== 0 ||
    adjustments.temperature !== 0 ||
    adjustments.fade !== 0 ||
    (base != null && (Math.abs(grain - base.baseGrain) > 0.001 || Math.abs(vignette - base.baseVignette) > 0.001 || Math.abs(intensity - base.defaultIntensity) > 0.001 || textureDirty));

  /* ---------- save custom recipe ---------- */
  const openSave = () => {
    if (!base) return;
    setSaveName(`${base.label} · 我的版本`);
    setSaveOpen(true);
    void haptic('light');
  };

  const handleSaveRecipe = async () => {
    if (!base || !finalLut || saving) return;
    const name = saveName.trim();
    if (!name) {
      pushToast('请先给配方起个名字', 'error');
      return;
    }
    setSaving(true);
    try {
      await sleep(180);
      const text = serializeCube(finalLut, `${name} — Atelier 67`);
      const coverSample = source?.sampleId ?? base.coverSample;
      await saveCustomRecipe({
        name,
        lutText: text,
        coverSample,
        grain,
        vignette,
        intensity,
        baseLabel: base.label,
        texture: { ...texture },
      });
      pushToast(`已保存配方「${name}」· 可在「色彩 → 我的」找到`, 'success');
      setSaveOpen(false);
      void haptic('medium');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '保存配方失败，请重试', 'error');
    } finally {
      setSaving(false);
    }
  };

  /* ---------- cube export ---------- */
  const handleExportCube = async () => {
    if (!base || !finalLut || cubeBusy) return;
    setCubeBusy(true);
    try {
      const text = serializeCube(finalLut, `${base.label} — Atelier 67`);
      const fileName = makeCubeFileName(base.recipeId ?? base.lutId ?? base.label);
      const result = await saveFileToDevice(text, fileName, 'text/plain', `${base.label} · .cube`);
      pushToast(
        result.mode === 'download'
          ? `已下载 ${fileName}（含当前微调与高光滚降，不含颗粒/暗角/光晕/柔光）`
          : `${result.message} · ${fileName}`,
        'success',
      );
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导出 .cube 失败', 'error');
    } finally {
      setCubeBusy(false);
    }
  };

  /* ---------- export flow ---------- */
  const openExport = () => {
    if (!base || !source || !finalLut) return;
    const thumb = previewCanvasRef.current?.toDataURL('image/jpeg', 0.72);
    setExportThumb(thumb);
    setExportSize('original');
    setSaveToLibrary(true);
    setExportPhase('options');
    setExportProgress(0);
    setExportStage('load');
    setExportResult(null);
    setExportError(null);
    setExportDeliveryMsg(null);
    setExportOpen(true);
    void haptic('medium');
  };

  const closeExportSheet = () => {
    if (exportPhase === 'rendering') return;
    setExportOpen(false);
  };

  const runExport = async () => {
    if (!base || !source || !finalLut || exportPhase === 'rendering') return;
    const runId = ++exportRunRef.current;
    setEditorLocked(true);
    setExportPhase('rendering');
    setExportProgress(0);
    setExportStage('load');
    setExportError(null);
    setExportDeliveryMsg(null);
    try {
      const res = await exportRenderedPhoto({
        src: source.src,
        lut: finalLut,
        intensity,
        grain,
        vignette,
        seed: effectiveSeed,
        texture,
        maxEdge: exportSize === 'original' ? undefined : Number(exportSize),
        originalCap: 4096,
        quality: 0.93,
        onProgress: (p) => {
          if (mountedRef.current && runId === exportRunRef.current) setExportProgress(p);
        },
        onStage: (s) => {
          if (mountedRef.current && runId === exportRunRef.current) setExportStage(s);
        },
      });
      if (!mountedRef.current || runId !== exportRunRef.current) return;

      const snapshot: EditSnapshot = {
        label: base.label,
        recipeId: base.kind === 'recipe' ? base.recipeId : undefined,
        lutId: base.kind === 'lut' ? (base.lutId ?? undefined) : undefined,
        look: base.look ? { ...base.look } : undefined,
        grain,
        vignette,
        intensity,
        texture: { ...texture },
        seed: effectiveSeed,
        adjustments: { ...adjustments, grain: 0, vignette: 0 },
      };
      const fileName = makeEditFileName(source.fileName, base.label);
      const title = `${source.title} · ${base.label}`;
      let savedId: string | undefined;
      if (saveToLibrary) {
        const item = await addEditFromExport({
          sourceRef: source.ref,
          edit: snapshot,
          previewBlob: res.previewBlob,
          width: res.naturalWidth,
          height: res.naturalHeight,
          fileName,
          title,
          meta: source.meta,
        });
        savedId = item.id;
      }
      if (!mountedRef.current || runId !== exportRunRef.current) return;
      setExportResult({
        blob: res.blob,
        width: res.width,
        height: res.height,
        bytes: res.blob.size,
        fileName,
        title,
        savedId,
        thumb: exportThumb,
      });
      let deliveryMsg: string | null = null;
      try {
        const delivery = await saveImageToDevice(res.blob, fileName, title);
        deliveryMsg = delivery.mode === 'download' ? '已导出到下载文件夹' : delivery.message;
      } catch {
        deliveryMsg = null;
      }
      if (!mountedRef.current || runId !== exportRunRef.current) return;
      setExportDeliveryMsg(deliveryMsg);
      setExportPhase('done');
      void haptic('heavy');
      if (deliveryMsg) pushToast(deliveryMsg, 'success');
      else pushToast('已渲染完成，请选择保存或分享', 'success');
    } catch (e) {
      if (mountedRef.current && runId === exportRunRef.current) {
        setExportError(e instanceof Error ? e.message : '导出失败，请重试');
        setExportPhase('error');
      }
    } finally {
      useUiStore.getState().setEditorLocked(false);
    }
  };

  const handleShareExport = async () => {
    if (!exportResult) return;
    try {
      const result = await shareBlobFile(exportResult.blob, exportResult.fileName, exportResult.title);
      if (result.mode !== 'cancelled') pushToast(result.message, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '分享失败，请重试', 'error');
    }
  };

  const viewSavedInLibrary = () => {
    if (!exportResult?.savedId) return;
    const id = exportResult.savedId;
    setExportOpen(false);
    closeEditor();
    setLibraryTab('mine');
    setTab('library');
    openOverlay({ type: 'photo', itemId: id });
  };

  const goFrameFromDone = () => {
    if (!exportResult?.savedId) return;
    const id = exportResult.savedId;
    setExportOpen(false);
    closeEditor();
    openFrame({ itemId: id });
  };

  /* ---------- render states ---------- */
  if (error) {
    return (
      <div className="ed-root">
        <header className="ed-top">
          <button type="button" className="icon-btn on-dark" onClick={() => closeEditor()} aria-label="返回">
            <ChevronLeft size={21} />
          </button>
          <div className="ed-top-title">
            调色台 <em>Color Studio</em>
          </div>
          <span style={{ width: 38 }} />
        </header>
        <div className="ed-center">
          <div className="ed-error-icon">
            <CircleAlert size={26} />
          </div>
          <h2>这张照片暂时打不开</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-cream btn-sm" onClick={() => closeEditor()}>
            返回
          </button>
        </div>
      </div>
    );
  }

  if (!ready || !base || !source || !previewSource) {
    return (
      <div className="ed-root">
        <header className="ed-top">
          <button type="button" className="icon-btn on-dark" onClick={() => closeEditor()} aria-label="返回">
            <ChevronLeft size={21} />
          </button>
          <div className="ed-top-title">
            调色台 <em>Color Studio</em>
          </div>
          <span style={{ width: 38 }} />
        </header>
        <div className="ed-center">
          <LoaderCircle size={26} className="spin" />
          <h2>正在准备调色台</h2>
          <p>载入原片、配方与 LUT…</p>
        </div>
      </div>
    );
  }

  const compact = previewSource.aspect >= 1.05;
  return (
    <div className="ed-root">
      <header className="ed-top">
        <button
          type="button"
          className="icon-btn on-dark"
          onClick={() => {
            void haptic('light');
            closeEditor();
          }}
          aria-label="返回"
        >
          <ChevronLeft size={21} strokeWidth={1.8} />
        </button>
        <div className="ed-top-title">
          调色台 <em>Color Studio</em>
        </div>
        <div className="ed-top-actions">
          <button
            type="button"
            className={`ed-top-btn ${compareMode ? 'is-on' : ''}`}
            onClick={() => {
              void haptic('light');
              setCompareMode((v) => !v);
              setHolding(false);
              setSplit(50);
            }}
            aria-pressed={compareMode}
          >
            <Columns2 size={15} strokeWidth={1.7} /> 对比
          </button>
          <button
            type="button"
            className="ed-top-btn"
            onClick={() => {
              void haptic('light');
              setPickerOpen(true);
            }}
            disabled={photoLoading}
          >
            {photoLoading ? <LoaderCircle size={15} className="spin" /> : <ImagePlus size={15} strokeWidth={1.7} />} 换图
          </button>
        </div>
      </header>

      <div
        ref={stageRef}
        className={`ed-stage ${compareMode ? 'is-comparing' : ''} ${holding ? 'is-holding' : ''}`}
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={endStagePointer}
        onPointerCancel={endStagePointer}
        onPointerLeave={endStagePointer}
      >
        <div className="ed-stage-top">
          {compareMode ? (
            <>
              <span className="pill pill-dark pill-mono ed-stage-pill">
                <ChevronLeft size={11} /> 原图
              </span>
              <span className="pill pill-dark pill-mono ed-stage-pill">
                调色后 <ArrowRight size={11} />
              </span>
            </>
          ) : (
            <>
              <span className="pill pill-dark pill-mono ed-stage-pill">
                {holding ? '原图' : '调色后'} · {base.label}
              </span>
              <span className="pill pill-dark pill-mono ed-stage-pill ed-stage-ratio">
                {friendlyCameraName(source.meta?.camera).replace(/^Sony\s*/, '') || 'JPEG'} · {naturalW}×{naturalH}
              </span>
            </>
          )}
        </div>

        <div
          ref={photoWrapRef}
          className={`ed-photo-wrap ${compact ? 'is-landscape' : 'is-portrait'}`}
          style={{ aspectRatio: `${previewSource.width} / ${previewSource.height}` }}
        >
          <img
            src={source.src}
            alt={`${source.title} 原图`}
            className="ed-original"
            draggable={false}
            style={{ display: compareMode || holding ? 'block' : 'block' }}
          />
          <canvas
            ref={previewCanvasRef}
            width={previewSource.width}
            height={previewSource.height}
            className="ed-processed"
            style={{
              opacity: holding ? 0 : previewRendered ? 1 : 0,
              clipPath: compareMode ? `inset(0 0 0 ${split}%)` : undefined,
            }}
            aria-label="调色预览"
          />
          {!previewRendered && !holding ? (
            <div className="ed-render-loading">
              <LoaderCircle size={18} className="spin" />
              <span>渲染预览…</span>
            </div>
          ) : null}
          {compareMode ? (
            <>
              <div className="ed-split-line" style={{ left: `${split}%` }}>
                <span
                  className="ed-split-handle"
                  role="slider"
                  tabIndex={0}
                  aria-label="对比分割线：原图与调色"
                  aria-valuemin={2}
                  aria-valuemax={98}
                  aria-valuenow={Math.round(split)}
                  aria-valuetext={`原图占 ${Math.round(split)}%`}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') {
                      e.preventDefault();
                      setSplit((s) => clamp(s - 2, 2, 98));
                    } else if (e.key === 'ArrowRight') {
                      e.preventDefault();
                      setSplit((s) => clamp(s + 2, 2, 98));
                    } else if (e.key === 'Home') {
                      e.preventDefault();
                      setSplit(2);
                    } else if (e.key === 'End') {
                      e.preventDefault();
                      setSplit(98);
                    }
                  }}
                >
                  <ChevronLeft size={11} />
                  <ChevronLeft size={11} style={{ transform: 'rotate(180deg)', marginLeft: -5 }} />
                </span>
              </div>
              <div className="ed-compare-hint">拖动分割线，对比原图与调色</div>
            </>
          ) : (
            <div className="ed-hold-hint">
              {holding ? '松手恢复调色' : '按住画面看原图'}
            </div>
          )}
        </div>
      </div>

      <div className="ed-panel">
        <div className="ed-panel-head">
          <div className="ed-look-title">
            <span className="ed-look-name">{base.label}</span>
            {base.en ? <span className="ed-look-en">{base.en}</span> : null}
            <span className="pill pill-outline pill-mono ed-look-badge">
              {base.kind === 'recipe' ? 'RECIPE' : base.customRecipeId ? 'MY RECIPE' : 'LUT'}
            </span>
          </div>
          <div className="ed-panel-head-right">
            {adjustmentsDirty ? <span className="ed-dirty-dot" title="已微调" /> : null}
          </div>
        </div>

        <div className="ed-filmstrip hide-scrollbar" role="list" aria-label="选择配方或 LUT">
          {filmEntries.map((entry) => (
            <FilmThumb
              key={entry.key}
              entry={entry}
              active={selectedLookKey === entry.key}
              photoSrc={source.src}
              photoKey={sourceKey}
              onSelect={(e) => void selectFilmEntry(e)}
              busy={busyLook}
            />
          ))}
        </div>

        <div className="ed-slider-row">
          <span className="ed-slider-label">强度</span>
          <input
            type="range"
            className="range ed-range"
            min={0}
            max={100}
            step={1}
            value={Math.round(intensity * 100)}
            onChange={(e) => setIntensity(Number(e.target.value) / 100)}
            style={{ '--fill': `${intensity * 100}%` } as CSSProperties}
            aria-label="配方强度"
          />
          <span className="ed-slider-value tabular">{Math.round(intensity * 100)}</span>
        </div>

        <div className="ed-tools">
          <button
            type="button"
            className={`ed-tool ${Object.keys(ADJ_RANGE).some((k) => adjustments[k as keyof typeof ADJ_RANGE] !== 0) || Math.abs(grain - base.baseGrain) > 0.001 || Math.abs(vignette - base.baseVignette) > 0.001 || textureDirty ? 'has-dot' : ''}`}
            onClick={() => {
              void haptic('light');
              setAdjustOpen(true);
            }}
          >
            <SlidersHorizontal size={15} strokeWidth={1.7} /> 微调
          </button>
          <button
            type="button"
            className="ed-tool"
            onClick={openSave}
          >
            <Bookmark size={15} strokeWidth={1.7} /> 保存配方
          </button>
          <button type="button" className="ed-tool" onClick={() => void handleExportCube()} disabled={cubeBusy}>
            {cubeBusy ? <LoaderCircle size={15} className="spin" /> : <FileDown size={15} strokeWidth={1.7} />} .cube
          </button>
        </div>

        <button type="button" className="btn btn-accent ed-export-btn" onClick={openExport}>
            <Download size={16} /> 导出到手机
        </button>
      </div>

      {/* ---------- adjustment sheet ---------- */}
      {adjustOpen ? (
        <Sheet
          dark
          title="微调"
          subtitle="在配方基础上细调；切换配方或 LUT 会重置"
          onClose={() => setAdjustOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-cream-outline" onClick={resetAdjustments}>
                <RotateCcw size={14} /> 重置
              </button>
              <button type="button" className="btn btn-cream" style={{ flex: 1 }} onClick={() => setAdjustOpen(false)}>
                <Check size={15} /> 完成
              </button>
            </>
          }
        >
          <div className="ed-adjust-sheet">
            <div className="ed-adjust-section-label">色彩 · 作用于 LUT 之后</div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>曝光</span>
                <b>{adjustments.exposure >= 0 ? '+' : ''}{adjustments.exposure.toFixed(2)} EV</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={ADJ_RANGE.exposure.min}
                max={ADJ_RANGE.exposure.max}
                step={ADJ_RANGE.exposure.step}
                value={adjustments.exposure}
                onChange={(e) => setAdj('exposure', Number(e.target.value))}
                style={rangeStyle(adjustments.exposure, ADJ_RANGE.exposure.min, ADJ_RANGE.exposure.max, true)}
                aria-label="曝光"
              />
            </div>
            {(
              [
                { key: 'contrast', label: '对比', min: -50, max: 50 },
                { key: 'temperature', label: '色温', min: -50, max: 50 },
                { key: 'fade', label: '褪色', min: -50, max: 50 },
              ] as const
            ).map((row) => (
              <div key={row.key} className="ed-adjust-row">
                <div className="ed-adjust-head">
                  <span>{row.label}</span>
                  <b>{signed(adjustments[row.key])}</b>
                </div>
                <input
                  type="range"
                  className="range ed-range on-dark"
                  min={row.min}
                  max={row.max}
                  step={1}
                  value={adjustments[row.key]}
                  onChange={(e) => setAdj(row.key, Number(e.target.value))}
                  style={rangeStyle(adjustments[row.key], row.min, row.max, true)}
                  aria-label={row.label}
                />
              </div>
            ))}

            <div className="ed-adjust-section-label" style={{ marginTop: 14 }}>
              质感 · 按导出分辨率重绘
            </div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>颗粒</span>
                <b>{Math.round(grain * 100)}</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={0}
                max={100}
                step={1}
                value={Math.round(grain * 100)}
                onChange={(e) => setGrain(Number(e.target.value) / 100)}
                style={rangeStyle(Math.round(grain * 100), 0, 100)}
                aria-label="颗粒"
              />
            </div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>暗角</span>
                <b>{Math.round(vignette * 100)}</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={0}
                max={100}
                step={1}
                value={Math.round(vignette * 100)}
                onChange={(e) => setVignette(Number(e.target.value) / 100)}
                style={rangeStyle(Math.round(vignette * 100), 0, 100)}
                aria-label="暗角"
              />
            </div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>光晕</span>
                <b>{Math.round(texture.halation * 100)}</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={0}
                max={100}
                step={1}
                value={Math.round(texture.halation * 100)}
                onChange={(e) => setTexture((prev) => ({ ...prev, halation: Number(e.target.value) / 100 }))}
                style={rangeStyle(Math.round(texture.halation * 100), 0, 100)}
                aria-label="光晕"
              />
            </div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>柔光</span>
                <b>{Math.round(texture.bloom * 100)}</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={0}
                max={100}
                step={1}
                value={Math.round(texture.bloom * 100)}
                onChange={(e) => setTexture((prev) => ({ ...prev, bloom: Number(e.target.value) / 100 }))}
                style={rangeStyle(Math.round(texture.bloom * 100), 0, 100)}
                aria-label="柔光"
              />
            </div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>颗粒尺寸</span>
                <b>{texture.grainSize.toFixed(2)}</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={1}
                max={3}
                step={0.05}
                value={texture.grainSize}
                onChange={(e) => setTexture((prev) => ({ ...prev, grainSize: Number(e.target.value) }))}
                style={rangeStyle(texture.grainSize, 1, 3)}
                aria-label="颗粒尺寸"
              />
            </div>
            <div className="ed-adjust-row">
              <div className="ed-adjust-head">
                <span>色粒</span>
                <b>{Math.round(texture.grainChroma * 100)}</b>
              </div>
              <input
                type="range"
                className="range ed-range on-dark"
                min={0}
                max={100}
                step={1}
                value={Math.round(texture.grainChroma * 100)}
                onChange={(e) => setTexture((prev) => ({ ...prev, grainChroma: Number(e.target.value) / 100 }))}
                style={rangeStyle(Math.round(texture.grainChroma * 100), 0, 100)}
                aria-label="色粒"
              />
            </div>
            <p className="ed-adjust-note">
              <Info size={12} /> 高光滚降（shoulder）已烘焙进 LUT；颗粒、暗角、光晕与柔光等空间质感只在本 app 渲染时加入，不会写进 .cube；导出 .cube 包含当前曝光、对比、色温、褪色微调。
            </p>
          </div>
        </Sheet>
      ) : null}

      {/* ---------- save recipe sheet ---------- */}
      {saveOpen ? (
        <Sheet
          dark
          title="保存为我的配方"
          subtitle="把当前 LUT 与微调存下来，之后可反复套用或导出 .cube"
          onClose={() => setSaveOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-cream-outline" onClick={() => setSaveOpen(false)} disabled={saving}>
                取消
              </button>
              <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void handleSaveRecipe()} disabled={saving}>
                {saving ? <LoaderCircle size={15} className="spin" /> : <Bookmark size={15} />}
                {saving ? '保存中…' : '保存配方'}
              </button>
            </>
          }
        >
          <div className="ed-save-sheet">
            <div className="ed-save-preview">
              <div className="ed-save-thumb">
                {exportThumb || previewCanvasRef.current?.toDataURL('image/jpeg', 0.6) ? (
                  <img src={previewCanvasRef.current?.toDataURL('image/jpeg', 0.6)} alt="当前效果" />
                ) : null}
              </div>
              <div>
                <div className="ed-save-base">
                  基于 <b>{base.label}</b>
                  {base.en ? <em> · {base.en}</em> : null}
                </div>
                <div className="ed-save-meta">
                  强度 {Math.round(intensity * 100)}% · 颗粒 {Math.round(grain * 100)} · 暗角 {Math.round(vignette * 100)} ·{' '}
                  {adjustmentsDirty ? '含微调' : '无额外微调'}
                </div>
              </div>
            </div>
            <label className="field-label" htmlFor="recipe-name-input" style={{ color: 'var(--cream-muted)' }}>
              配方名称
            </label>
            <input
              id="recipe-name-input"
              className="text-input ed-dark-input"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              maxLength={24}
              placeholder="例如：金阳 · 我的版本"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void handleSaveRecipe();
                }
              }}
            />
            <div className="ed-save-suggest">
              {['我的版本', '傍晚', '柔光', '旅行'].map((w) => (
                <button
                  key={w}
                  type="button"
                  className="ed-suggest-chip"
                  onClick={() => setSaveName(`${base.label} · ${w}`)}
                >
                  {base.label} · {w}
                </button>
              ))}
            </div>
            <p className="ed-save-note">
              <Info size={12} /> 保存后会出现在「色彩 → 我的 → 我的配方」以及调色台底部胶片条；同时存下当前照片效果作为封面。
            </p>
          </div>
        </Sheet>
      ) : null}

      {/* ---------- source picker ---------- */}
      {pickerOpen ? (
        <Sheet dark title="换一张照片" subtitle="配方与微调会保留，直接套用到新照片上" onClose={() => setPickerOpen(false)}>
          <div className="ed-picker">
            {library.some((i) => i.kind === 'photo') ? (
              <>
                <div className="ed-picker-label mono">MY LIBRARY · 我的图库</div>
                <div className="ed-picker-grid">
                  {library
                    .filter((i): i is LibraryPhoto => i.kind === 'photo')
                    .sort((a, b) => b.addedAt - a.addedAt)
                    .map((item) => {
                      const src = item.sampleId
                        ? sampleUrl(SAMPLE_BY_ID[item.sampleId]?.file ?? '')
                        : item.previewKey
                          ? blobUrls[item.previewKey]
                          : item.blobKey
                            ? blobUrls[item.blobKey]
                            : undefined;
                      const active = source.ref.kind === 'library' && source.ref.itemId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`ed-pick-item ${active ? 'is-active' : ''}`}
                          onClick={() => void selectPhoto({ kind: 'library', itemId: item.id })}
                          disabled={photoLoading}
                        >
                          {src ? <img src={src} alt={item.title} loading="lazy" draggable={false} /> : <span className="ed-pick-empty" />}
                          <span className="ed-pick-title">{item.title}</span>
                          {active ? (
                            <span className="ed-pick-check">
                              <Check size={10} />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                </div>
              </>
            ) : null}

            <div className="ed-picker-label mono" style={{ marginTop: 14 }}>
              DEMO CAMERA ROLL · 演示相机胶卷
            </div>
            <div className="ed-picker-grid">
              {CAMERA_ROLL.map((s) => {
                const active = source.ref.kind === 'sample' && source.ref.sampleId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`ed-pick-item ${active ? 'is-active' : ''}`}
                    onClick={() => void selectPhoto({ kind: 'sample', sampleId: s.id })}
                    disabled={photoLoading}
                  >
                    <img src={sampleUrl(s.file)} alt={s.title} loading="lazy" draggable={false} />
                    <span className="ed-pick-title">{s.title}</span>
                    {active ? (
                      <span className="ed-pick-check">
                        <Check size={10} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="ed-picker-note">
              <Info size={12} /> 想用手机里的新照片？关闭调色台后到「图库 → 导入本地照片」，导入完成即可在这里选择。原片不会被修改。
            </p>
          </div>
        </Sheet>
      ) : null}

      {/* ---------- export sheet ---------- */}
      {exportOpen ? (
        <Sheet
          dark
          title={
            exportPhase === 'done' ? (
              '作品已导出'
            ) : exportPhase === 'error' ? (
              '导出遇到问题'
            ) : exportPhase === 'rendering' ? (
              '正在渲染作品'
            ) : (
              '导出到手机'
            )
          }
          subtitle={
            exportPhase === 'options'
              ? `${source.title} · ${base.label}`
              : exportPhase === 'rendering'
                ? '全程在本机渲染 · 请保持 app 前台'
                : exportPhase === 'done'
                  ? exportResult?.fileName
                  : '原片与图库均未被修改'
          }
          onClose={closeExportSheet}
          footer={
            exportPhase === 'options' ? (
              <>
                <button type="button" className="btn btn-cream-outline" onClick={closeExportSheet}>
                  取消
                </button>
                <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void runExport()}>
                  <Download size={15} /> 导出 JPEG
                </button>
              </>
            ) : exportPhase === 'rendering' ? (
              <button type="button" className="btn btn-cream-outline" style={{ flex: 1 }} disabled>
                <LoaderCircle size={15} className="spin" /> 正在渲染 {Math.round(exportProgress * 100)}%…
              </button>
            ) : exportPhase === 'done' && exportResult ? (
              <>
                <button type="button" className="btn btn-cream-outline" onClick={closeExportSheet}>
                  完成
                </button>
                <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void handleShareExport()}>
                  <Share2 size={15} />
                  {canWebShare(exportResult.blob, exportResult.fileName)
                    ? '分享到相册 / 其他 app'
                    : '再次保存 / 分享'}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-cream-outline" onClick={closeExportSheet}>
                  关闭
                </button>
                <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void runExport()}>
                  <RotateCcw size={15} /> 重试导出
                </button>
              </>
            )
          }
        >
          {exportPhase === 'options' ? (
            <div className="ed-export-options">
              <div className="ed-export-preview">
                <div className="ed-export-thumb">
                  {exportThumb ? <img src={exportThumb} alt="导出预览" /> : <span className="ed-pick-empty" />}
                </div>
                <div className="ed-export-summary">
                  <div className="ed-export-name">
                    {base.label} <em>{base.en}</em>
                  </div>
                  <div className="ed-export-meta">
                    原片 {naturalW}×{naturalH} · {source.fileName}
                  </div>
                  <div className="ed-export-chips">
                    <span className="pill pill-cream-outline pill-mono">JPEG · sRGB</span>
                    <span className="pill pill-cream-outline pill-mono">不含 EXIF</span>
                    {adjustmentsDirty ? <span className="pill pill-cream-outline pill-mono">含微调</span> : null}
                  </div>
                </div>
              </div>

            <div className="ed-export-label">导出尺寸</div>
              <div className="ed-size-grid">
                {(
                  [
                    { key: 'original', label: '原始尺寸', note: `最高 4096 px · ${outputDims.w}×${outputDims.h}` },
                    { key: '2048', label: '2048 px', note: '长边 2048 · 适合分享 / 打印' },
                    { key: '1080', label: '1080 px', note: '长边 1080 · 适合社交平台' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`ed-size-opt ${exportSize === opt.key ? 'is-active' : ''}`}
                    onClick={() => setExportSize(opt.key)}
                  >
                    <span className="ed-size-radio">{exportSize === opt.key ? <Check size={11} /> : null}</span>
                    <span>
                      <b>{opt.label}</b>
                      <em>{opt.note}</em>
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="ed-toggle-row"
                onClick={() => setSaveToLibrary((v) => !v)}
                aria-pressed={saveToLibrary}
              >
                <span>
                  <b>同时存入「我的图库」</b>
                  <em>生成一件可再次调整的作品；原片保持不动</em>
                </span>
                <span className={`toggle dark-toggle ${saveToLibrary ? 'on' : ''}`} aria-hidden="true" />
              </button>

              <div className="ed-export-note">
                <Info size={13} />
                <span>
                  导出会按目标分辨率重新渲染颗粒、暗角、光晕与柔光。JPEG 不保留 EXIF / GPS；原片仍保留在图库中。{source.meta?.camera ? '' : ''}
                </span>
              </div>
            </div>
          ) : null}

          {exportPhase === 'rendering' ? (
            <div className="ed-rendering">
              <div className="ed-rendering-card">
                <div className="ed-rendering-thumb">
                  {exportThumb ? <img src={exportThumb} alt="" /> : null}
                  <div className="ed-rendering-shade" />
                  <div className="ed-rendering-percent">{Math.round(exportProgress * 100)}%</div>
                </div>
                <div className="ed-rendering-bar">
                  <span style={{ width: `${Math.max(3, exportProgress * 100)}%` }} />
                </div>
                <div className="ed-rendering-stage">
                  {exportStage === 'load'
                    ? '读取原片…'
                    : exportStage === 'render'
                      ? '渲染 3D LUT 与胶片质感…'
                      : exportStage === 'encode'
                        ? '编码 JPEG…'
                        : '生成图库预览…'}
                </div>
                <p>
                  全分辨率渲染在本机进行，照片不会离开设备。{exportSize === 'original' ? '当前按原始尺寸（最高 4096 px）导出。' : `当前导出长边 ${exportSize} px。`}
                </p>
              </div>
            </div>
          ) : null}

          {exportPhase === 'done' && exportResult ? (
            <div className="ed-export-done">
              <div className="ed-done-check">
                <CircleCheck size={32} strokeWidth={1.5} />
              </div>
              <div className="ed-done-title">你的作品，已经准备好了。</div>
              <div className="ed-done-sub">
                {exportDeliveryMsg ?? '已渲染完成，请保存到相册或分享'}
                {exportResult.savedId ? ' · 已存入我的图库' : ''}
              </div>
              <div className="ed-done-preview">
                <div className="ed-done-thumb">
                  {exportResult.thumb ? <img src={exportResult.thumb} alt="导出作品" /> : null}
                </div>
                <div className="ed-done-info">
                  <div className="ed-done-file">{exportResult.fileName}</div>
                  <div className="ed-done-meta">
                    {exportResult.width}×{exportResult.height} · JPEG · {(exportResult.bytes / 1024 / 1024).toFixed(2)} MB
                  </div>
                  <div className="ed-done-chips">
                    <span className="pill pill-cream-outline pill-mono">{base.label}</span>
                    {exportResult.savedId ? (
                      <span className="pill pill-cream-outline pill-mono">
                        <Check size={10} /> 图库 +1
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              {exportResult.savedId ? (
                <div className="ed-done-links">
                  <button type="button" className="ed-done-library-link" onClick={viewSavedInLibrary}>
                    在图库中查看这件作品 <ArrowUpRight size={13} />
                  </button>
                  <button type="button" className="ed-done-library-link ed-done-frame-link" onClick={goFrameFromDone}>
                    给这件作品加边框 <ArrowUpRight size={13} />
                  </button>
                </div>
              ) : null}
              <div className="ed-done-note">
                <Info size={12} />
                <span>
                  {exportDeliveryMsg?.startsWith('已保存到相册')
                    ? '已保存到系统相册「Atelier 67」；可在相册 / Google Photos 的「Atelier 67」相簿中查看。若未立即出现，可稍等片刻或用下方按钮再次保存 / 分享。'
                    : exportDeliveryMsg?.includes('分享')
                      ? '已打开系统分享面板；可选择保存到相册或发送到其他应用。'
                      : '桌面浏览器会下载到默认下载目录；手机浏览器可点下方按钮分享到相册或文件。'}
                </span>
              </div>
            </div>
          ) : null}

          {exportPhase === 'error' ? (
            <div className="ed-export-error">
              <div className="ed-error-icon">
                <CircleAlert size={25} />
              </div>
              <h3>这次导出没有完成</h3>
              <p>{exportError ?? '未知错误，请重试。'}</p>
              <div className="ed-error-tips">
                <div>
                  <Check size={12} /> 确认原片仍在图库中、设备剩余内存充足
                </div>
                <div>
                  <Check size={12} /> 尝试选择 2048 px 或 1080 px 尺寸后重试
                </div>
                <div>
                  <Check size={12} /> 关闭其他占用大量内存的 app / 标签页
                </div>
              </div>
            </div>
          ) : null}
        </Sheet>
      ) : null}
    </div>
  );
}
