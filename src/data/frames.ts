import type { FrameConfig, FrameInkId, FramePaperId, FrameTemplateId } from '../types';

export interface FrameTemplateMeta {
  id: FrameTemplateId;
  name: string;
  en: string;
  desc: string;
}

export const FRAME_TEMPLATES: FrameTemplateMeta[] = [
  {
    id: 'silver-print',
    name: '银盐白边',
    en: 'SILVER PRINT',
    desc: '暖纸留白、重宋标题与一行 EXIF，像一张刚晾干的银盐印样。',
  },
  {
    id: 'darkroom-mat',
    name: '暗房黑框',
    en: 'DARKROOM MAT',
    desc: '墨黑卡纸与奶油色文字，给夜景和低调照片一间暗房。',
  },
  {
    id: 'film-rebate',
    name: '胶片齿孔',
    en: 'FILM REBATE',
    desc: '齿孔、片边码与拍摄参数，把数字照片装回一截胶片。',
  },
  {
    id: 'gallery-caption',
    name: '画廊留白',
    en: 'GALLERY CAPTION',
    desc: '宽边装裱、居中标题与作者署名，像展览墙上的作品标签。',
  },
  {
    id: 'spec-plate',
    name: '参数铭牌',
    en: 'SPEC PLATE',
    desc: '相机、镜头与四格拍摄参数，给器材和光线留一块铭牌。',
  },
  {
    id: 'instant',
    name: '即刻相纸',
    en: 'INSTANT PRINT',
    desc: '宽底相纸配小字标题与日期，把照片变成可以递出去的实体。',
  },
];

export const FRAME_TEMPLATE_BY_ID: Record<FrameTemplateId, FrameTemplateMeta> = Object.fromEntries(
  FRAME_TEMPLATES.map((t) => [t.id, t]),
) as Record<FrameTemplateId, FrameTemplateMeta>;

export interface FramePaperMeta {
  id: FramePaperId;
  name: string;
  hex: string;
  dark: boolean;
}

export const FRAME_PAPERS: FramePaperMeta[] = [
  { id: 'paper', name: '暖纸', hex: '#F0EBE1', dark: false },
  { id: 'white', name: '纯白', hex: '#FBFAF6', dark: false },
  { id: 'cream', name: '奶油', hex: '#F6F1E6', dark: false },
  { id: 'ink', name: '墨黑', hex: '#12110F', dark: true },
  { id: 'graphite', name: '炭灰', hex: '#23211D', dark: true },
];

export const FRAME_PAPER_BY_ID: Record<FramePaperId, FramePaperMeta> = Object.fromEntries(
  FRAME_PAPERS.map((p) => [p.id, p]),
) as Record<FramePaperId, FramePaperMeta>;

export const FRAME_INKS: Array<{ id: FrameInkId; name: string }> = [
  { id: 'auto', name: '纸墨' },
  { id: 'accent', name: '朱红' },
];

/** Template base definitions — the same fields users can tweak in “定义边框”. */
const BASE_TEMPLATE: Omit<FrameConfig, 'templateId' | 'caption' | 'author' | 'format'> = {
  paper: 'paper',
  ink: 'auto',
  margin: 6.5,
  bottom: 17,
  radius: 2,
  filmEdge: false,
  seal: true,
  texture: true,
  showCaption: true,
  showAuthor: true,
  showMeta: true,
  metaFields: {
    camera: true,
    lens: true,
    focal: true,
    aperture: true,
    shutter: true,
    iso: true,
    date: true,
    location: false,
  },
  metaLayout: 'line',
  titleSize: 'md',
  align: 'left',
};

export const FRAME_TEMPLATE_BASE: Record<FrameTemplateId, Omit<FrameConfig, 'templateId' | 'caption' | 'author' | 'format'>> = {
  'silver-print': {
    ...BASE_TEMPLATE,
    paper: 'paper',
    margin: 6.5,
    bottom: 24,
    radius: 2,
    seal: true,
    texture: true,
    align: 'left',
    titleSize: 'md',
  },
  'darkroom-mat': {
    ...BASE_TEMPLATE,
    paper: 'ink',
    margin: 8,
    bottom: 22,
    radius: 0,
    seal: true,
    texture: true,
    align: 'left',
    titleSize: 'md',
  },
  'film-rebate': {
    ...BASE_TEMPLATE,
    paper: 'ink',
    margin: 4.2,
    bottom: 17.5,
    radius: 0,
    filmEdge: true,
    seal: false,
    texture: true,
    showAuthor: false,
    align: 'left',
    titleSize: 'sm',
  },
  'gallery-caption': {
    ...BASE_TEMPLATE,
    paper: 'white',
    margin: 9.5,
    bottom: 29,
    radius: 0,
    seal: false,
    texture: false,
    align: 'center',
    titleSize: 'lg',
    showAuthor: true,
  },
  'spec-plate': {
    ...BASE_TEMPLATE,
    paper: 'paper',
    margin: 5.5,
    bottom: 32,
    radius: 2,
    seal: true,
    texture: true,
    align: 'left',
    titleSize: 'sm',
    metaLayout: 'grid',
    metaFields: {
      camera: true,
      lens: true,
      focal: true,
      aperture: true,
      shutter: true,
      iso: true,
      date: true,
      location: false,
    },
  },
  instant: {
    ...BASE_TEMPLATE,
    paper: 'cream',
    margin: 6.5,
    bottom: 32,
    radius: 2,
    seal: true,
    texture: true,
    align: 'center',
    titleSize: 'sm',
    showAuthor: false,
  },
};

export function makeFrameConfig(templateId: FrameTemplateId, overrides: Partial<FrameConfig> = {}): FrameConfig {
  const base = FRAME_TEMPLATE_BASE[templateId];
  const { metaFields, ...rest } = overrides;
  return {
    templateId,
    ...base,
    caption: rest.caption ?? '',
    author: rest.author ?? 'Atelier 67',
    format: rest.format ?? 'jpeg',
    ...rest,
    metaFields: { ...base.metaFields, ...(metaFields ?? {}) },
  };
}

export const FRAME_FORMATS: Array<{ id: FrameConfig['format']; name: string; ext: string; mime: string }> = [
  { id: 'jpeg', name: 'JPEG', ext: 'jpg', mime: 'image/jpeg' },
  { id: 'png', name: 'PNG', ext: 'png', mime: 'image/png' },
];
