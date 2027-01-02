/**
 * Pure-TS JPEG Motion Photo parser.
 *
 * Recognises Android Motion Photo 1.0 (XMP Container directory), the legacy
 * MicroVideoOffset layout, and appended MP4 clips without XMP. It never
 * treats bytes inside JPEG metadata or entropy-coded scan data as video: the
 * JPEG structure is walked first and only bytes after the verified EOI are
 * considered.
 */

export interface MotionPhotoResult {
  detected: boolean;
  videoBlob?: Blob;
  mime?: string;
  reason?: string;
  format?: 'motion-photo-1' | 'micro-video' | 'ftyp-scan';
}

type MotionFormat = NonNullable<MotionPhotoResult['format']>;

interface JpegWalkResult {
  ok: boolean;
  eoiEnd: number;
  xmp: string;
}

interface DirectoryItem {
  semantic?: string;
  mime?: string;
  length?: number;
  padding?: number;
}

interface Candidate {
  start: number;
  tier: MotionFormat;
  declaredEnd?: number;
}

interface BoxHeader {
  size: number;
  header: number;
  end: number;
  type: string;
}

const XMP_APP1_HEADER = 'http://ns.adobe.com/xap/1.0/\0';
const PLAUSIBLE_BRANDS = new Set([
  'isom',
  'iso2',
  'iso3',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'avc1',
  'M4V ',
  'qt  ',
  'msnv',
  'mp71',
  'hev1',
  'hvc1',
  'av01',
]);

function readU16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const index = offset + i;
    if (index < 0 || index >= bytes.length) return '';
    out += String.fromCharCode(bytes[index]);
  }
  return out;
}

function decodeUtf8(bytes: Uint8Array, start: number, end: number): string {
  if (end <= start) return '';
  const slice = bytes.subarray(start, end);
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(slice);
  } catch {
    return asciiAt(bytes, start, end - start);
  }
}

function invalidJpeg(): JpegWalkResult {
  return { ok: false, eoiEnd: -1, xmp: '' };
}

/**
 * Walk JPEG markers including length-delimited segments and entropy-coded
 * scans (stuffed bytes, restart markers, progressive scans) to locate the
 * real EOI and collect APP1 XMP packets.
 */
function walkJpeg(bytes: Uint8Array): JpegWalkResult {
  const total = bytes.length;
  if (total < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return invalidJpeg();
  let pos = 2;
  let eoiEnd = -1;
  const xmpParts: string[] = [];
  let markerGuard = 0;

  while (pos < total) {
    if (markerGuard++ > 8192) return invalidJpeg();
    if (bytes[pos] !== 0xff) return invalidJpeg();
    let markerPos = pos;
    while (markerPos < total && bytes[markerPos] === 0xff) markerPos++;
    if (markerPos >= total) return invalidJpeg();
    const marker = bytes[markerPos];
    pos = markerPos + 1;

    if (marker === 0xd9) {
      eoiEnd = pos;
      break;
    }
    // SOI inside the stream and stuffed 0x00 outside entropy are not valid
    // top-level marker positions.
    if (marker === 0x00 || marker === 0xd8) return invalidJpeg();
    // Standalone markers: TEM and RST0..RST7.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > total) return invalidJpeg();
    const segmentLength = readU16(bytes, pos);
    if (segmentLength < 2) return invalidJpeg();
    const segmentEnd = pos + segmentLength;
    if (segmentEnd > total) return invalidJpeg();

    if (marker === 0xe1 && segmentEnd - (pos + 2) >= XMP_APP1_HEADER.length) {
      const payloadStart = pos + 2;
      const prefix = asciiAt(bytes, payloadStart, XMP_APP1_HEADER.length);
      if (prefix === XMP_APP1_HEADER) {
        xmpParts.push(decodeUtf8(bytes, payloadStart + XMP_APP1_HEADER.length, segmentEnd));
      }
    }

    if (marker === 0xda) {
      // SOS header ends at segmentEnd; scan entropy until the next real marker.
      pos = segmentEnd;
      while (pos < total) {
        if (bytes[pos] !== 0xff) {
          pos++;
          continue;
        }
        let q = pos + 1;
        if (q >= total) break;
        while (q < total && bytes[q] === 0xff) q++;
        if (q >= total) break;
        const code = bytes[q];
        if (code === 0x00) {
          // Byte stuffing: FF 00 is literal data.
          pos = q + 1;
          continue;
        }
        if (code >= 0xd0 && code <= 0xd7) {
          // Restart marker.
          pos = q + 1;
          continue;
        }
        if (code === 0xd9) {
          eoiEnd = q + 1;
          pos = q + 1;
          break;
        }
        // Another segment marker (progressive DHT/SOS, DNL, COM, ...) starts
        // at the FF immediately preceding this code.
        pos = q - 1;
        break;
      }
      if (eoiEnd >= 0) break;
      if (pos >= total) break;
      continue;
    }

    pos = segmentEnd;
  }

  if (eoiEnd < 0 || eoiEnd > total) return invalidJpeg();
  return { ok: true, eoiEnd, xmp: xmpParts.join('\n') };
}

function parseNonNegativeInt(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return undefined;
  const value = Number(text);
  return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(tag))) {
    const rawName = match[1];
    const localName = rawName.includes(':')
      ? rawName.slice(rawName.lastIndexOf(':') + 1)
      : rawName;
    attrs[localName.toLowerCase()] = match[2] ?? match[3] ?? '';
  }
  return attrs;
}

function parseDirectoryItems(xmp: string): DirectoryItem[] {
  const items: DirectoryItem[] = [];
  const tagRe = /<(?:[A-Za-z_][\w.-]*:)?Item(?=[\s/>])([^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(xmp))) {
    const attrs = parseAttributes(match[1]);
    const item: DirectoryItem = {};
    if (attrs.semantic) item.semantic = attrs.semantic.trim();
    if (attrs.mime) item.mime = attrs.mime.trim();
    if (attrs.length !== undefined) item.length = parseNonNegativeInt(attrs.length);
    if (attrs.padding !== undefined) item.padding = parseNonNegativeInt(attrs.padding);
    if (item.semantic || item.mime || item.length !== undefined || item.padding !== undefined) {
      items.push(item);
    }
  }
  return items;
}

function isPlausibleBrand(brand: string): boolean {
  return PLAUSIBLE_BRANDS.has(brand) || brand.startsWith('3gp');
}

function isPlausibleFtypPayload(bytes: Uint8Array, payloadStart: number, boxEnd: number): boolean {
  if (boxEnd - payloadStart < 8) return false;
  const major = asciiAt(bytes, payloadStart, 4);
  if (isPlausibleBrand(major)) return true;
  for (let offset = payloadStart + 8; offset + 4 <= boxEnd; offset += 4) {
    if (isPlausibleBrand(asciiAt(bytes, offset, 4))) return true;
  }
  return false;
}

function isPrintableFourcc(type: string): boolean {
  if (type.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    const code = type.charCodeAt(i);
    if (code < 0x20 || code > 0x7e) return false;
  }
  return true;
}

function readBoxHeader(bytes: Uint8Array, pos: number, limit: number): BoxHeader | null {
  if (pos < 0 || pos + 8 > limit) return null;
  const rawSize = readU32(bytes, pos);
  const type = asciiAt(bytes, pos + 4, 4);
  let header = 8;
  let size = rawSize;
  if (rawSize === 1) {
    if (pos + 16 > limit) return null;
    const high = readU32(bytes, pos + 8);
    const low = readU32(bytes, pos + 12);
    header = 16;
    if (high > 0x1fffff) return null;
    size = high * 4294967296 + low;
    if (!Number.isSafeInteger(size)) return null;
  } else if (rawSize === 0) {
    size = limit - pos;
  }
  if (!Number.isFinite(size) || size < header) return null;
  const end = pos + size;
  if (!Number.isSafeInteger(end) || end <= pos || end > limit) return null;
  return { size, header, end, type };
}

function isKnownVendorTrailer(bytes: Uint8Array, start: number, end: number): boolean {
  const length = end - start;
  if (length <= 0 || length > 16384) return false;
  // Samsung SEF section headers/indexes are ASCII tagged; accept both a
  // header at the start and a bounded search for the SEFH/SEFT tags.
  if (
    length >= 3 &&
    bytes[start] === 0x53 &&
    bytes[start + 1] === 0x45 &&
    bytes[start + 2] === 0x46
  ) {
    return true;
  }
  for (let i = start; i + 4 <= end; i++) {
    if (
      bytes[i] === 0x53 &&
      bytes[i + 1] === 0x45 &&
      bytes[i + 2] === 0x46 &&
      (bytes[i + 3] === 0x48 || bytes[i + 3] === 0x54)
    ) {
      return true;
    }
  }
  return false;
}

function validateBoxSequence(bytes: Uint8Array, start: number, limit: number): number | null {
  if (start < 0 || limit > bytes.length || start + 16 > limit) return null;
  let pos = start;
  let boxes = 0;
  let hasFtyp = false;
  let hasMoov = false;
  let hasMdat = false;
  let lastEnd = start;

  const validPrefix = () => hasFtyp && hasMoov && hasMdat;

  while (pos < limit) {
    if (limit - pos < 8) {
      if (validPrefix() && isKnownVendorTrailer(bytes, pos, limit)) return lastEnd;
      return null;
    }
    const header = readBoxHeader(bytes, pos, limit);
    if (!header) {
      if (validPrefix() && isKnownVendorTrailer(bytes, pos, limit)) return lastEnd;
      return null;
    }
    if (!isPrintableFourcc(header.type)) {
      if (validPrefix() && isKnownVendorTrailer(bytes, pos, limit)) return lastEnd;
      return null;
    }
    if (boxes === 0) {
      if (header.type !== 'ftyp') return null;
      const payloadStart = pos + header.header;
      if (!isPlausibleFtypPayload(bytes, payloadStart, header.end)) return null;
      hasFtyp = true;
    } else if (header.type === 'moov') {
      hasMoov = true;
    } else if (header.type === 'mdat') {
      hasMdat = true;
    }
    lastEnd = header.end;
    pos = header.end;
    boxes++;
    if (boxes > 512) return null;
  }

  if (pos === limit && validPrefix()) return lastEnd;
  return null;
}

function validateCandidate(
  bytes: Uint8Array,
  start: number,
  total: number,
  declaredEnd?: number,
): number | null {
  if (!Number.isSafeInteger(start) || start < 0 || start + 16 > total) return null;
  if (
    declaredEnd !== undefined &&
    Number.isSafeInteger(declaredEnd) &&
    declaredEnd >= start + 16 &&
    declaredEnd <= total
  ) {
    const bounded = validateBoxSequence(bytes, start, declaredEnd);
    if (bounded !== null) return bounded;
  }
  return validateBoxSequence(bytes, start, total);
}

function makeVideoResult(
  bytes: Uint8Array,
  start: number,
  end: number,
  format: MotionFormat,
): MotionPhotoResult {
  const copy = new Uint8Array(end - start);
  copy.set(bytes.subarray(start, end));
  return {
    detected: true,
    videoBlob: new Blob([copy], { type: 'video/mp4' }),
    mime: 'video/mp4',
    format,
  };
}

function scanAppendedFtyp(
  bytes: Uint8Array,
  eoiEnd: number,
  total: number,
): { start: number; end: number } | null {
  for (let pos = eoiEnd; pos + 12 <= total; pos++) {
    if (
      bytes[pos] !== 0x66 ||
      bytes[pos + 1] !== 0x74 ||
      bytes[pos + 2] !== 0x79 ||
      bytes[pos + 3] !== 0x70
    ) {
      continue;
    }
    const boxStart = pos - 4;
    if (boxStart < eoiEnd) continue;
    const rawSize = readU32(bytes, boxStart);
    if (!(rawSize === 1 || rawSize >= 16)) continue;
    const header = readBoxHeader(bytes, boxStart, total);
    if (!header || header.type !== 'ftyp') continue;
    const payloadStart = boxStart + header.header;
    if (!isPlausibleFtypPayload(bytes, payloadStart, header.end)) continue;
    const end = validateCandidate(bytes, boxStart, total);
    if (end !== null && end > boxStart) {
      return { start: boxStart, end };
    }
  }
  return null;
}

export async function parseMotionPhoto(blob: Blob): Promise<MotionPhotoResult> {
  try {
    if (!blob || typeof blob.size !== 'number' || blob.size < 4) return { detected: false };
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const total = bytes.length;
    const jpeg = walkJpeg(bytes);
    if (!jpeg.ok) return { detected: false };

    const xmp = jpeg.xmp;
    const items = xmp ? parseDirectoryItems(xmp) : [];
    const motionAttr =
      /(?:^|[\s<])(?:GCamera:)?MotionPhoto\s*=\s*["']1["']/i.test(xmp) ||
      /<(?:GCamera:)?MotionPhoto>\s*1\s*<\/(?:GCamera:)?MotionPhoto>/i.test(xmp);
    const legacyAttr =
      /(?:^|[\s<])(?:GCamera:)?MicroVideo\s*=\s*["']1["']/i.test(xmp) ||
      /<(?:GCamera:)?MicroVideo>\s*1\s*<\/(?:GCamera:)?MicroVideo>/i.test(xmp);
    const legacyOffsetMatch = xmp.match(
      /(?:[\w.-]+:)?MicroVideoOffset\s*=\s*["'](\d+)["']/i,
    );
    const legacyOffset = legacyOffsetMatch
      ? parseNonNegativeInt(legacyOffsetMatch[1])
      : undefined;
    const motionIndex = items.findIndex((item) => {
      const semantic = item.semantic?.toLowerCase();
      return semantic === 'motionphoto' || semantic === 'microvideo';
    });
    const motionItem = motionIndex >= 0 ? items[motionIndex] : undefined;
    const hasDirectoryMotion = Boolean(motionItem);
    const standardHint = motionAttr || hasDirectoryMotion;
    const legacyHint = legacyAttr || legacyOffset !== undefined;
    const xmpIndicated = standardHint || legacyHint;

    const candidates: Candidate[] = [];
    const minStart = jpeg.eoiEnd;

    // 1. Motion Photo 1.0: EOF minus the MotionPhoto item length and any
    //    subsequent items' length/padding.
    if (motionItem && motionItem.length !== undefined && motionItem.length > 0) {
      let trailing = 0;
      let trailingOk = true;
      for (let i = motionIndex + 1; i < items.length; i++) {
        const length = items[i].length ?? 0;
        const padding = items[i].padding ?? 0;
        if (
          !Number.isSafeInteger(length) ||
          !Number.isSafeInteger(padding) ||
          length < 0 ||
          padding < 0
        ) {
          trailingOk = false;
          break;
        }
        trailing += length + padding;
        if (!Number.isSafeInteger(trailing)) {
          trailingOk = false;
          break;
        }
      }
      if (trailingOk && trailing < total && motionItem.length < total) {
        const start = total - trailing - motionItem.length;
        if (start >= minStart && start + 16 <= total) {
          candidates.push({
            start,
            tier: 'motion-photo-1',
            declaredEnd: total - trailing,
          });
        }
      }
    }

    // 2. Legacy MicroVideoOffset: EOF minus offset.
    if (
      legacyOffset !== undefined &&
      legacyOffset > 0 &&
      legacyOffset < total &&
      total - legacyOffset >= minStart
    ) {
      const start = total - legacyOffset;
      if (start + 16 <= total) {
        candidates.push({ start, tier: 'micro-video' });
      }
    }

    // 3. Primary-end cumulative: verified EOI + primary padding + preceding
    //    secondary items' length/padding. This recovers files whose XMP
    //    lengths are off by a few bytes and files with GainMap/extra items.
    if (xmpIndicated) {
      const primaryItem = items.find((item) => item.semantic?.toLowerCase() === 'primary');
      const primaryPadding = primaryItem?.padding ?? 0;
      const preceding =
        motionIndex >= 0
          ? items.slice(0, motionIndex)
          : items.filter((item) => item.semantic?.toLowerCase() !== 'primary');
      let precedingBytes = 0;
      let precedingOk = Number.isSafeInteger(primaryPadding) && primaryPadding >= 0;
      if (precedingOk) {
        for (const item of preceding) {
          if (item.semantic?.toLowerCase() === 'primary') continue;
          const length = item.length ?? 0;
          const padding = item.padding ?? 0;
          if (
            !Number.isSafeInteger(length) ||
            !Number.isSafeInteger(padding) ||
            length < 0 ||
            padding < 0
          ) {
            precedingOk = false;
            break;
          }
          precedingBytes += length + padding;
          if (!Number.isSafeInteger(precedingBytes)) {
            precedingOk = false;
            break;
          }
        }
      }
      if (precedingOk) {
        const start = jpeg.eoiEnd + primaryPadding + precedingBytes;
        if (start >= minStart && start + 16 <= total) {
          const declaredEnd =
            motionItem?.length !== undefined &&
            motionItem.length > 0 &&
            start + motionItem.length <= total
              ? start + motionItem.length
              : undefined;
          candidates.push({
            start,
            tier: standardHint ? 'motion-photo-1' : 'micro-video',
            declaredEnd,
          });
        }
      }
    }

    const seen = new Set<string>();
    for (const candidate of candidates) {
      const key = `${candidate.start}:${candidate.declaredEnd ?? ''}:${candidate.tier}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const end = validateCandidate(bytes, candidate.start, total, candidate.declaredEnd);
      if (end !== null && end > candidate.start) {
        return makeVideoResult(bytes, candidate.start, end, candidate.tier);
      }
    }

    // 4. Binary fallback: find a top-level ftyp box after the verified EOI.
    const scanned = scanAppendedFtyp(bytes, jpeg.eoiEnd, total);
    if (scanned) {
      return makeVideoResult(bytes, scanned.start, scanned.end, 'ftyp-scan');
    }

    if (xmpIndicated) {
      return { detected: false, reason: 'motion-photo-xmp-without-valid-video' };
    }
    return { detected: false };
  } catch {
    return { detected: false };
  }
}
