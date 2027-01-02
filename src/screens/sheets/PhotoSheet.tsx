import { useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Download,
  Frame as FrameIcon,
  Image as ImageIcon,
  MapPin,
  Pencil,
  Share2,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import {
  formatPhotoDate,
  resolveEditOriginal,
  resolveItemDisplaySrc,
  resolvePhotoOriginalSrc,
} from '../../data/library';
import { friendlyCameraName } from '../../data/cameraNames';
import { fetchBlob, haptic, saveImageToDevice, shareBlobFile } from '../../native/bridge';
import { useAppStore } from '../../store/useAppStore';
import { useUiStore } from '../../store/useUiStore';
import type { LibraryItem } from '../../types';

export function PhotoSheet({ itemId, onClose }: { itemId: string; onClose: () => void }) {
  const library = useAppStore((s) => s.library);
  const blobUrls = useAppStore((s) => s.blobUrls);
  const lastRecipeId = useAppStore((s) => s.lastRecipeId);
  const touchLastRecipe = useAppStore((s) => s.touchLastRecipe);
  const removeLibraryItem = useAppStore((s) => s.removeLibraryItem);
  const openEditor = useUiStore((s) => s.openEditor);
  const openFrame = useUiStore((s) => s.openFrame);
  const pushToast = useUiStore((s) => s.pushToast);

  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const item = library.find((i) => i.id === itemId);
  if (!item) {
    return (
      <Sheet title="照片已不在图库" onClose={onClose}>
        <p className="sheet-copy">这张照片可能已被移除。</p>
      </Sheet>
    );
  }

  const displaySrc = resolveItemDisplaySrc(item, blobUrls);
  const meta = item.meta;
  const isEdit = item.kind === 'edit';
  const isDemo =
    item.kind === 'edit'
      ? item.sourceRef.kind === 'sample' || Boolean(resolveEditOriginal(item, library, blobUrls)?.sampleId)
      : Boolean(item.sampleId);
  const editOriginal = item.kind === 'edit' ? resolveEditOriginal(item, library, blobUrls) : undefined;
  const editSourceItem = editOriginal?.libraryPhotoId
    ? library.find((i) => i.id === editOriginal.libraryPhotoId)
    : undefined;
  const isDirect = item.kind === 'edit' && Boolean(item.edit.direct);
  const captureMeta =
    item.kind === 'photo'
      ? item.source === 'capture'
        ? item.meta
        : undefined
      : editSourceItem?.kind === 'photo' && editSourceItem.source === 'capture'
        ? editSourceItem.meta
        : undefined;
  const isCapture = Boolean(captureMeta);
  const isAlbumCapture = captureMeta?.camera === '手机相册';
  const isDeviceExifCapture = captureMeta?.metaSource === 'device-exif';
  const editOriginalInLibrary = item.kind === 'edit' && item.sourceRef.kind === 'library';
  const editedCount =
    item.kind === 'photo'
      ? library.filter((i) => i.kind === 'edit' && i.sourceRef.kind === 'library' && i.sourceRef.itemId === item.id)
          .length
      : 0;

  const startEdit = () => {
    void haptic('medium');
    if (item.kind === 'edit') {
      const original = resolveEditOriginal(item, library, blobUrls);
      if (!original) {
        pushToast('原片已不在图库，无法继续调整；仍可分享已导出的预览', 'error');
        return;
      }
      onClose();
      openEditor({ sourceRef: item.sourceRef, snapshot: item.edit });
    } else {
      onClose();
      touchLastRecipe(lastRecipeId);
      openEditor({ sourceRef: { kind: 'library', itemId: item.id }, recipeId: lastRecipeId });
    }
  };

  const startFrame = () => {
    void haptic('medium');
    onClose();
    openFrame({ itemId: item.id });
  };

  const exportImage = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (item.kind === 'edit') {
        if (!displaySrc) throw new Error('预览图尚未加载完成，请稍后再试');
        const blob = await fetchBlob(displaySrc);
        const result = await shareBlobFile(blob, item.fileName, item.title);
        if (result.mode !== 'cancelled') pushToast(result.message, 'success');
      } else {
        let src: string | undefined;
        if ((item.source === 'local' || item.source === 'capture') && item.blobKey) {
          src = blobUrls[item.blobKey] ?? resolvePhotoOriginalSrc(item, blobUrls);
        }
        else src = resolvePhotoOriginalSrc(item, blobUrls);
        if (!src) throw new Error('原图文件尚未加载完成，请稍后再试');
        const blob = await fetchBlob(src);
        const result = await saveImageToDevice(blob, item.fileName, item.title);
        pushToast(result.mode === 'album' ? '原图已保存到相册' : result.mode === 'download' ? `已下载 ${item.fileName}` : result.message, 'success');
      }
    } catch (e) {
      pushToast(e instanceof Error ? e.message : '导出失败，请重试', 'error');
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await removeLibraryItem(item.id);
      pushToast(isEdit ? '已从图库移除作品' : '已从图库移除照片');
      onClose();
    } catch {
      pushToast('移除失败，请重试', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportLabel = isEdit ? '分享预览' : '导出原图';

  return (
    <Sheet
      title={item.title}
      subtitle={
        isEdit
          ? `${isDirect ? (isAlbumCapture ? '相册直出作品' : '直出作品') : '已调色作品'} · ${item.edit.label}`
          : item.source === 'local'
            ? '本地导入 · 原片'
            : item.source === 'capture'
              ? `${isAlbumCapture ? '手机相册' : '手机直拍'} · 原片`
              : `相机原片 · 来自 ${meta?.camera ? friendlyCameraName(meta.camera) : 'Sony 相机'}`
      }
      onClose={onClose}
      footer={
        confirming ? (
          <>
            <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setConfirming(false)}>
              保留
            </button>
            <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={() => void doDelete()} disabled={busy}>
              {busy ? '正在移除…' : '确认移除'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-accent" style={{ flex: 1 }} onClick={startEdit}>
              {isEdit ? <Pencil size={15} /> : <ArrowUpRight size={15} />}
              {isEdit ? '继续调整' : '开始调色'}
            </button>
            <button type="button" className="btn btn-outline" onClick={() => void exportImage()} disabled={busy}>
              {isEdit ? <Share2 size={15} /> : <Download size={15} />}
              {busy ? '处理中…' : exportLabel}
            </button>
            <button
              type="button"
              className="icon-btn sheet-danger-btn"
              onClick={() => setConfirming(true)}
              aria-label={isEdit ? '移除作品' : '移除照片'}
            >
              <Trash2 size={16} strokeWidth={1.7} />
            </button>
          </>
        )
      }
    >
      <div className="photo-sheet">
        <div className="ps-photo" style={{ aspectRatio: `${item.width} / ${item.height}` }}>
          {displaySrc ? (
            <img src={displaySrc} alt={item.title} draggable={false} />
          ) : (
            <div className="ps-photo-empty">
              <ImageIcon size={28} />
              <span>图片加载中…</span>
            </div>
          )}
          {isEdit ? (
            <div className="ps-photo-badge">
              <span className="pill pill-accent pill-mono">
                <Check size={10} /> {item.edit.label}
              </span>
            </div>
          ) : item.source === 'capture' ? (
            <div className="ps-photo-badge">
              <span className="pill pill-mono">
                <Check size={10} /> {isAlbumCapture ? '手机相册' : '手机直拍'}
              </span>
            </div>
          ) : null}
        </div>

        <div className="ps-quickmeta">
          <div className="ps-qm-left">
            <span className="ps-qm-file mono">{item.fileName}</span>
            <span className="ps-qm-date">
              <CalendarDays size={12} /> {formatPhotoDate(meta?.date, 'long')}
            </span>
          </div>
          <span className="ps-qm-dim mono">
            {item.width}×{item.height}
          </span>
        </div>

        <button type="button" className="ps-frame-entry" onClick={startFrame}>
          <span className="ps-fe-icon">
            <FrameIcon size={16} strokeWidth={1.7} />
          </span>
          <span className="ps-fe-copy">
            <b>给这张照片加边框</b>
            <em>相机参数 · 留白 / 纸张 / 印章 · 自定义模板</em>
          </span>
          <ArrowUpRight size={15} />
        </button>

        {isEdit ? (
          <div className="ps-edit-card">
            <div className="ps-edit-head">
              <div>
                <div className="ps-edit-name">
                  {item.edit.label}
                  <em>{isDirect ? 'Atelier 67 直出' : 'Atelier 67 后期'}</em>
                </div>
              </div>
              <span className="pill pill-vermilion-soft pill-mono">{isDirect ? '直出烘焙 JPEG' : '已导出 JPEG'}</span>
            </div>
            <div className="ps-edit-stats">
              <div>
                <span>强度</span>
                <b>{Math.round(item.edit.intensity * 100)}%</b>
              </div>
              <div>
                <span>颗粒</span>
                <b>{Math.round(item.edit.grain * 100)}</b>
              </div>
              <div>
                <span>暗角</span>
                <b>{Math.round(item.edit.vignette * 100)}</b>
              </div>
              <div>
                <span>导出时间</span>
                <b>{formatPhotoDate(new Date(item.exportedAt ?? item.addedAt).toISOString(), 'short')}</b>
              </div>
            </div>
            <p className="ps-edit-hint">
              {isDirect
                ? `直出相机已把创意外观烘焙进成片；${isAlbumCapture ? '相册原片' : '手机直拍原片'}仍保存在我的图库中。「继续调整」会基于原片重新渲染，不会覆盖已保存的直出文件。`
                : editOriginalInLibrary
                  ? '原片仍保存在我的图库中；「继续调整」会基于原片与这组参数重新渲染，不会覆盖原片。已导出的文件在手机相册或下载目录中。'
                  : '原片仍在演示相机中；「继续调整」会基于原片与这组参数重新渲染，不会覆盖原片。已导出的文件在手机相册或下载目录中。'}
            </p>
          </div>
        ) : null}

        {meta ? (
          <div className="ps-meta-block">
            <div className="ps-meta-head">
              <span className="ps-meta-title">拍摄参数</span>
              <span className="mono ps-meta-note">
                {isDemo
                  ? '演示拍摄参数'
                  : isCapture
                    ? isAlbumCapture
                      ? '相册直出记录'
                      : isDeviceExifCapture
                        ? '手机直拍 EXIF'
                        : '手机直拍记录'
                    : '读取自原文件'}
              </span>
            </div>
            <div className="exif-grid">
              <div>
                <span>相机</span>
                <b>{meta.camera || '—'}</b>
              </div>
              <div>
                <span>镜头</span>
                <b>{meta.lens || '—'}</b>
              </div>
              <div>
                <span>焦距</span>
                <b>{meta.focal || '—'}</b>
              </div>
              <div>
                <span>光圈</span>
                <b>{meta.aperture || '—'}</b>
              </div>
              <div>
                <span>快门</span>
                <b>{meta.shutter || '—'}</b>
              </div>
              <div>
                <span>ISO</span>
                <b>{meta.iso || '—'}</b>
              </div>
            </div>
            {meta.location ? (
              <div className="ps-location">
                <MapPin size={12} /> {meta.location}
              </div>
            ) : null}
            {isDemo ? (
              <p className="ps-demo-note">
                样片来自 Unsplash（Unsplash License），相机 / 镜头 / 拍摄参数为 Atelier 67 演示数据，并非原图 EXIF。完整摄影师署名见「设置 → 关于与样片版权」。
              </p>
            ) : null}
            {item.kind === 'photo' && item.source === 'local' ? (
              <p className="ps-demo-note">
                EXIF 由本机读取；若原图未包含某字段则显示为 —。所有处理与导出均在本机完成，不会上传照片。
              </p>
            ) : null}
            {isCapture ? (
              isDeviceExifCapture ? (
                <p className="ps-demo-note">
                  手机直拍 EXIF：高分辨率手机直拍在本机读取白名单摄影 EXIF（相机 / 镜头 / 焦距 / 光圈 / 快门 / ISO / 拍摄时间），不读取 GPS、不上传；缺失字段显示为 —，不编造。原片保留在本地图库，交付的直出成片不写 EXIF / GPS。
                </p>
              ) : (
                <p className="ps-demo-note">
                  {isAlbumCapture
                    ? '相册直出记录：照片来自手机相册，不读取原文件 EXIF；相机 / 镜头显示为「手机相册 / 来自相册」，焦距 / 光圈 / 快门 / ISO 留空、不编造。成片不写 EXIF / GPS。'
                    : '手机直拍记录：相机 / 镜头显示为「手机相机 / 内置摄像头」，不读取手机相机的 EXIF；焦距 / 光圈 / 快门 / ISO 留空，不编造。直出成片不写 EXIF / GPS。'}
                </p>
              )
            ) : null}
          </div>
        ) : null}

        {confirming ? (
          <div className="ps-danger-note">
            <TriangleAlert size={16} />
            <div>
              <strong>{isEdit ? '移除这件作品？' : '移除这张照片？'}</strong>
              <p>
                {isEdit
                  ? '移除后无法在 app 内再次编辑；已导出到手机相册或下载目录的文件不受影响。'
                  : editedCount > 0
                    ? `这张原片关联 ${editedCount} 件已调色作品；移除原片会同时移除这些作品。已导出到手机的文件不受影响。`
                    : item.source === 'capture'
                      ? `${isAlbumCapture ? '相册原片' : '直拍原片'}移除后无法恢复；基于它直出的作品也会一并移除。已保存到手机相册的文件不受影响。`
                      : item.source === 'local'
                        ? '移除后本机不再保留这张照片；如需再用，请重新从手机相册选择文件。此操作不可撤销。'
                        : '移除后可在「读取相机照片」中重新导入；本地导入的照片需要重新选择文件。此操作不可撤销。'}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
