import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleCheck,
  Download,
  FileDown,
  FolderOpen,
  LoaderCircle,
  Lock,
  LockOpen,
  Sparkles,
} from 'lucide-react';
import { LookImage } from '../../components/LookImage';
import { Sheet } from '../../components/Sheet';
import { LUT_DEF_BY_ID, LUT_PACK_BY_ID, PRO_PRICE_LABEL } from '../../data/lutPacks';
import { downloadLutCube, downloadSdPack } from '../../data/lutTransfer';
import { SAMPLE_BY_ID, sampleUrl } from '../../data/samples';
import { haptic } from '../../native/bridge';
import { useAppStore } from '../../store/useAppStore';
import { useUiStore } from '../../store/useUiStore';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function PackSheet({ packId, onClose }: { packId: string; onClose: () => void }) {
  const pack = LUT_PACK_BY_ID[packId];
  const installed = useAppStore((s) => s.installedLuts);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const proUnlocked = useAppStore((s) => s.proUnlocked);
  const installPack = useAppStore((s) => s.installPack);
  const installPackLut = useAppStore((s) => s.installPackLut);
  const unlockPro = useAppStore((s) => s.unlockPro);
  const openEditor = useUiStore((s) => s.openEditor);
  const pushToast = useUiStore((s) => s.pushToast);

  const [busyAll, setBusyAll] = useState(false);
  const [busyLut, setBusyLut] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [sdBusy, setSdBusy] = useState(false);

  if (!pack) return null;
  const cover = SAMPLE_BY_ID[pack.coverSample];
  const first = pack.luts[0];
  const isPro = pack.price === 'pro';
  const canDownload = !isPro || proUnlocked;
  const allInstalled = pack.luts.every((l) => installed[l.id]);
  const installedCount = pack.luts.filter((l) => installed[l.id]).length;

  const applyLut = (lutId: string, coverSample: string) => {
    void haptic('medium');
    onClose();
    openEditor({ sourceRef: { kind: 'sample', sampleId: coverSample }, lutId });
  };

  const handleUnlock = async () => {
    if (unlocking) return;
    void haptic('medium');
    setUnlocking(true);
    await sleep(600);
    unlockPro();
    setUnlocking(false);
    pushToast('Pro 体验已解锁（演示环境）', 'success');
  };

  const handleInstallAll = async () => {
    if (!canDownload || busyAll) return;
    void haptic('medium');
    setBusyAll(true);
    try {
      await sleep(700);
      const count = await installPack(pack.id);
      pushToast(count > 0 ? `已下载 ${count} 枚 LUT，可在「我的」中查看` : '这组 LUT 已全部安装', 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '下载失败，请重试', 'error');
    } finally {
      setBusyAll(false);
    }
  };

  const handleInstallOne = async (lutId: string) => {
    if (!canDownload || busyLut) return;
    const lut = pack.luts.find((l) => l.id === lutId);
    if (!lut) return;
    void haptic('light');
    setBusyLut(lutId);
    try {
      await sleep(480);
      const added = await installPackLut(pack.id, lutId);
      pushToast(added ? `已下载「${lut.name}」· 33³ .cube` : `「${lut.name}」已安装`, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '下载失败，请重试', 'error');
    } finally {
      setBusyLut(null);
    }
  };

  const handleExportOne = async (lutId: string) => {
    try {
      const lut = pack.luts.find((l) => l.id === lutId);
      const result = await downloadLutCube(lutId, installed, customRecipes, lut?.name);
      pushToast(result.mode === 'download' ? `已下载 ${lut?.en ?? lutId}.cube` : result.message, 'success');
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导出 .cube 失败', 'error');
    }
  };

  const handleSd = async () => {
    if (!canDownload || sdBusy) return;
    void haptic('light');
    setSdBusy(true);
    try {
      const { result, count } = await downloadSdPack(
        pack.luts.map((l) => l.id),
        installed,
        customRecipes,
        (id) => LUT_DEF_BY_ID[id]?.name ?? id,
      );
      pushToast(
        result.mode === 'download'
          ? `已生成 SD 卡 LUT 包 · ${count} 枚 .cube`
          : `已生成 SD 卡 LUT 包（${count} 枚），请保存到「文件」`,
        'success',
      );
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '生成 SD 卡包失败', 'error');
    } finally {
      setSdBusy(false);
    }
  };

  const primary = (() => {
    if (!canDownload) {
      return (
        <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void handleUnlock()} disabled={unlocking}>
          {unlocking ? <LoaderCircle size={15} className="spin" /> : <LockOpen size={15} />}
          {unlocking ? '正在解锁…' : `解锁大师胶片 ${pack.luts.length} 枚`}
        </button>
      );
    }
    if (allInstalled) {
      return (
        <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => applyLut(first.id, first.coverSample)}>
          套用「{first.name}」
        </button>
      );
    }
    return (
      <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void handleInstallAll()} disabled={busyAll}>
        {busyAll ? <LoaderCircle size={15} className="spin" /> : <Download size={15} />}
        {busyAll ? '正在安装…' : `全部下载 · ${pack.luts.length - installedCount} 枚`}
      </button>
    );
  })();

  return (
    <Sheet
      title={
        <span className="recipe-sheet-title">
          {pack.name} <em>{pack.en}</em>
        </span>
      }
      subtitle={`${pack.author} · ${pack.luts.length} 枚 33³ .cube`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void handleSd()}
            disabled={!canDownload || sdBusy}
            title="生成可直接解压到 SD 卡的 LUT 包"
          >
            {sdBusy ? <LoaderCircle size={15} className="spin" /> : <FolderOpen size={15} />} SD 卡包
          </button>
          {primary}
        </>
      }
    >
      <div className="pack-sheet">
        <div className="ps-cover">
          <LookImage
            src={sampleUrl(cover.file)}
            alt={`${pack.name} 样片`}
            cacheKey={`pack:${pack.id}:${first.id}:${cover.id}`}
            look={first.look}
            intensity={first.look.intensity ?? 0.92}
            grain={first.look.grain ?? 0.28}
            vignette={first.look.vignette ?? 0.22}
            seed={`pack:${pack.id}`}
            texture={first.look.texture}
            maxWidth={900}
            eager
            objectPosition="center 36%"
          />
          <div className="ps-cover-shade" aria-hidden="true" />
          <div className="ps-cover-top">
            <span className={`pill pill-mono ${isPro ? 'pill-accent' : 'pill-paper'}`}>
              {isPro ? <Lock size={10} /> : <Sparkles size={10} />}
              {isPro ? `PRO PACK · ${PRO_PRICE_LABEL}` : 'FREE PACK'}
            </span>
            <span className="mono ps-cover-meta">{pack.luts.length} LUTs · 33³</span>
          </div>
          <div className="ps-cover-bottom">
            <div className="ps-cover-tag">{pack.tagline}</div>
          </div>
        </div>

        <p className="ps-desc">{pack.description}</p>
        {pack.note ? <p className="ps-note">「提示」{pack.note}</p> : null}

        {isPro && !proUnlocked ? (
          <div className="ps-pro-card">
            <div className="ps-pro-icon">
              <Lock size={18} strokeWidth={1.6} />
            </div>
            <div className="ps-pro-copy">
              <div className="ps-pro-title">
                Atelier Pro <em>体验解锁</em>
              </div>
              <p>演示环境可免费解锁本包；正式版计划为 Pro 订阅或单包购买，包含全部 Pro LUT 与后续更新。</p>
            </div>
            <button type="button" className="btn btn-cream btn-xs" onClick={() => void handleUnlock()} disabled={unlocking}>
              {unlocking ? <LoaderCircle size={13} className="spin" /> : <LockOpen size={13} />}
              {unlocking ? '解锁中' : '体验解锁'}
            </button>
          </div>
        ) : null}
        {isPro && proUnlocked ? (
          <div className="ps-pro-unlocked">
            <CircleCheck size={14} /> Pro 体验已解锁（演示环境）
          </div>
        ) : null}

        <div className="ps-lut-list">
          {pack.luts.map((lut, idx) => {
            const sample = SAMPLE_BY_ID[lut.coverSample];
            const isInstalled = Boolean(installed[lut.id]);
            const isBusy = busyLut === lut.id;
            return (
              <div key={lut.id} className={`ps-lut ${isInstalled ? 'is-installed' : ''}`}>
                <div className="ps-lut-thumb">
                  <LookImage
                    src={sampleUrl(sample.file)}
                    alt={lut.name}
                    cacheKey={`packlut:${lut.id}:${sample.id}`}
                    look={lut.look}
                    intensity={lut.look.intensity ?? 0.92}
                    grain={lut.look.grain ?? 0.28}
                    vignette={lut.look.vignette ?? 0.22}
                    seed={`packlut:${lut.id}`}
                    texture={lut.look.texture}
                    maxWidth={260}
                    eager={idx < 2}
                  />
                  <span className="ps-lut-no mono">{String(idx + 1).padStart(2, '0')}</span>
                </div>
                <div className="ps-lut-copy">
                  <div className="ps-lut-name">
                    {lut.name}
                    <em>{lut.en}</em>
                  </div>
                  <p>{lut.description}</p>
                </div>
                <div className="ps-lut-actions">
                  {isInstalled ? (
                    <>
                      <button type="button" className="ps-mini-btn is-applied" onClick={() => applyLut(lut.id, lut.coverSample)}>
                        套用 <ArrowUpRight size={12} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void handleExportOne(lut.id)}
                        aria-label={`导出 ${lut.name} 的 .cube`}
                      >
                        <FileDown size={14} strokeWidth={1.7} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="ps-mini-btn"
                      onClick={() => void handleInstallOne(lut.id)}
                      disabled={!canDownload || isBusy || busyAll}
                    >
                      {isBusy ? <LoaderCircle size={12} className="spin" /> : <Download size={12} />}
                      {isBusy ? '下载中' : '下载'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="ps-footnote">
          <Check size={12} />
          <span>
            下载后可在「我的」中反复套用；颗粒与暗角在 Atelier 67 内渲染，不会写入 .cube。SD 卡包用于支持用户 LUT
            的 Sony 相机的 S-Log3 视频（User1–User16 / PPLUT1–PPLUT4）；照片不支持机内 LUT，请在 App 内套用导出。
          </span>
        </div>
        {allInstalled ? (
          <button type="button" className="ps-all-done" onClick={() => applyLut(first.id, first.coverSample)}>
            <CircleCheck size={15} /> 本包已全部安装 · 直接套用第一枚 <ArrowRight size={14} />
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}
