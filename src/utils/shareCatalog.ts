import type {Availability, BrandSettings, Professional} from '../types';
import {buildShareLogoBinary} from './imageCompress';

const COMPACT_HASH_PREFIX = '#c=';
const LEGACY_HASH_PREFIX = '#dados=';
const AVAILABILITY_LIST: readonly Availability[] = [
  'Disponível',
  'Sob Consulta',
  'Indisponível',
];
const VALID_AVAILABILITIES: ReadonlySet<string> = new Set(AVAILABILITY_LIST);
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_PROFESSIONALS = 500;
const MAX_URL_LENGTH = 24000;

const CODE_TO_MIME: Record<number, string> = {
  1: 'image/webp',
  2: 'image/jpeg',
  3: 'image/png',
};

export interface SharedCatalogPayload {
  v: 1 | 2 | 3;
  brandName: string;
  brandSubtitle: string;
  mainWhatsapp: string;
  logo?: string;
  professionals: Professional[];
}

export interface ShareableUrlResult {
  url: string;
  length: number;
  logoIncluded: boolean;
  logoPreview: string;
  omittedLogoForSize: boolean;
  tooLarge: boolean;
}

export interface FullBackupPayload {
  v: 1;
  exportedAt: string;
  settings: BrandSettings;
  professionals: Professional[];
}

function sanitizeImage(value: unknown): string {
  if (typeof value !== 'string') return '';
  return SAFE_DATA_IMAGE_RE.test(value) ? value : '';
}

function sanitizeString(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeProfessional(raw: unknown, index: number): Professional | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = sanitizeString(obj.name, 140);
  const category = sanitizeString(obj.category, 100);
  if (!name || !category) return null;

  const rawAvailability =
    typeof obj.availability === 'string' ? obj.availability : 'Disponível';
  const availability: Availability = VALID_AVAILABILITIES.has(rawAvailability)
    ? (rawAvailability as Availability)
    : 'Disponível';

  return {
    id: sanitizeString(obj.id, 64) || `s-${index + 1}`,
    name,
    category,
    phone: sanitizeString(obj.phone, 40),
    neighborhood: sanitizeString(obj.neighborhood, 100),
    city: sanitizeString(obj.city, 100),
    state: sanitizeString(obj.state, 2).toUpperCase(),
    availability,
    description: sanitizeString(obj.description, 1000),
    photo: sanitizeImage(obj.photo),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressBytes(raw: Uint8Array): Promise<string> {
  if (typeof CompressionStream !== 'undefined') {
    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    try {
      const stream = new Blob([copy])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
      const buffer = await new Response(stream).arrayBuffer();
      return `d.${bytesToBase64Url(new Uint8Array(buffer))}`;
    } catch {
      const stream = new Blob([copy])
        .stream()
        .pipeThrough(new CompressionStream('gzip'));
      const buffer = await new Response(stream).arrayBuffer();
      return `z.${bytesToBase64Url(new Uint8Array(buffer))}`;
    }
  }
  return `r.${bytesToBase64Url(raw)}`;
}

async function decompressBytes(token: string): Promise<Uint8Array> {
  if (token.startsWith('d.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream unavailable');
    }
    const bytes = base64UrlToBytes(token.slice(2));
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
  }
  if (token.startsWith('z.') || token.startsWith('gz.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream unavailable');
    }
    const prefixLen = token.startsWith('gz.') ? 3 : 2;
    const bytes = base64UrlToBytes(token.slice(prefixLen));
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
  }
  if (token.startsWith('r.') || token.startsWith('raw.')) {
    const prefixLen = token.startsWith('raw.') ? 4 : 2;
    return base64UrlToBytes(token.slice(prefixLen));
  }
  throw new Error('Unknown encoding format');
}

function packBinaryPayload(
  version: 2 | 3,
  metaBytes: Uint8Array,
  logoMimeCode: number,
  logoBytes: Uint8Array | null,
): Uint8Array {
  const logoLen = logoBytes ? logoBytes.byteLength : 0;
  const output = new Uint8Array(6 + metaBytes.byteLength + logoLen);
  const view = new DataView(output.buffer);
  output[0] = version;
  output[1] = logoLen > 0 ? logoMimeCode : 0;
  view.setUint32(2, metaBytes.byteLength, false);
  output.set(metaBytes, 6);
  if (logoBytes && logoLen > 0) {
    output.set(logoBytes, 6 + metaBytes.byteLength);
  }
  return output;
}

function encodeV3Meta(
  settings: BrandSettings,
  professionals: Professional[],
): Uint8Array {
  // Intern repeated strings (categories, neighborhoods, cities, states) for smaller payloads
  const dict: string[] = [];
  const dictMap = new Map<string, number>();

  const intern = (value: string): number => {
    const existing = dictMap.get(value);
    if (existing !== undefined) return existing;
    const idx = dict.length;
    dict.push(value);
    dictMap.set(value, idx);
    return idx;
  };

  const rows = professionals.map((p) => {
    const availIdx = Math.max(0, AVAILABILITY_LIST.indexOf(p.availability));
    return [
      p.name,
      intern(p.category),
      p.phone,
      intern(p.neighborhood),
      intern(p.city),
      intern(p.state),
      p.description,
      ...(availIdx === 0 ? [] : [availIdx]),
    ];
  });

  const json = JSON.stringify([
    settings.brandName,
    settings.brandSubtitle,
    settings.mainWhatsapp,
    dict,
    rows,
  ]);
  return new TextEncoder().encode(json);
}

function decodeCompactV3(bytes: Uint8Array): SharedCatalogPayload | null {
  if (bytes.byteLength < 6 || bytes[0] !== 3) return null;
  const logoMimeCode = bytes[1];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const metaLen = view.getUint32(2, false);
  if (6 + metaLen > bytes.byteLength) return null;

  const metaSlice = bytes.subarray(6, 6 + metaLen);
  const logoSlice = bytes.subarray(6 + metaLen);
  const parsed: unknown = JSON.parse(new TextDecoder().decode(metaSlice));
  if (!Array.isArray(parsed) || parsed.length < 5) return null;

  const [rawBrandName, rawSubtitle, rawWhatsapp, rawDict, rawRows] = parsed;
  if (!Array.isArray(rawDict) || !Array.isArray(rawRows)) return null;

  const lookup = (idx: unknown): string => {
    if (typeof idx === 'number' && idx >= 0 && idx < rawDict.length) {
      return typeof rawDict[idx] === 'string' ? rawDict[idx] : '';
    }
    return typeof idx === 'string' ? idx : '';
  };

  const professionals: Professional[] = [];
  for (let i = 0; i < Math.min(rawRows.length, MAX_PROFESSIONALS); i += 1) {
    const row = rawRows[i];
    if (!Array.isArray(row) || row.length < 7) continue;
    const [name, catIdx, phone, neighIdx, cityIdx, stateIdx, description, availIdx] =
      row;
    const cleanName = sanitizeString(name, 140);
    const cleanCategory = sanitizeString(lookup(catIdx), 100);
    if (!cleanName || !cleanCategory) continue;

    const availability =
      typeof availIdx === 'number' &&
      availIdx >= 0 &&
      availIdx < AVAILABILITY_LIST.length
        ? AVAILABILITY_LIST[availIdx]
        : 'Disponível';

    professionals.push({
      id: `s-${i + 1}`,
      name: cleanName,
      category: cleanCategory,
      phone: sanitizeString(phone, 40),
      neighborhood: sanitizeString(lookup(neighIdx), 100),
      city: sanitizeString(lookup(cityIdx), 100),
      state: sanitizeString(lookup(stateIdx), 2).toUpperCase(),
      availability,
      description: sanitizeString(description, 1000),
      photo: '',
    });
  }

  let logo: string | undefined;
  const mime = CODE_TO_MIME[logoMimeCode];
  if (mime && logoSlice.byteLength > 0) {
    logo = `data:${mime};base64,${bytesToBase64(logoSlice)}`;
  }

  return {
    v: 3,
    brandName: sanitizeString(rawBrandName, 120) || 'Catálogo',
    brandSubtitle: sanitizeString(rawSubtitle, 180),
    mainWhatsapp: sanitizeString(rawWhatsapp, 24).replace(/\D/g, ''),
    logo,
    professionals,
  };
}

function decodeCompactV2(bytes: Uint8Array): SharedCatalogPayload | null {
  if (bytes.byteLength < 6 || bytes[0] !== 2) return null;
  const logoMimeCode = bytes[1];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const metaLen = view.getUint32(2, false);
  if (6 + metaLen > bytes.byteLength) return null;

  const metaSlice = bytes.subarray(6, 6 + metaLen);
  const logoSlice = bytes.subarray(6 + metaLen);
  const parsed: unknown = JSON.parse(new TextDecoder().decode(metaSlice));
  if (!Array.isArray(parsed) || parsed.length < 4) return null;

  const [rawBrandName, rawSubtitle, rawWhatsapp, rawProfs] = parsed;
  if (!Array.isArray(rawProfs)) return null;

  const professionals: Professional[] = [];
  for (let i = 0; i < Math.min(rawProfs.length, MAX_PROFESSIONALS); i += 1) {
    const tuple = rawProfs[i];
    if (!Array.isArray(tuple) || tuple.length < 9) continue;
    const [id, name, category, phone, neighborhood, city, state, availIdx, description] =
      tuple;
    const cleanName = sanitizeString(name, 140);
    const cleanCategory = sanitizeString(category, 100);
    if (!cleanName || !cleanCategory) continue;

    const availability =
      typeof availIdx === 'number' &&
      availIdx >= 0 &&
      availIdx < AVAILABILITY_LIST.length
        ? AVAILABILITY_LIST[availIdx]
        : 'Disponível';

    professionals.push({
      id: sanitizeString(id, 64) || `s-${i + 1}`,
      name: cleanName,
      category: cleanCategory,
      phone: sanitizeString(phone, 40),
      neighborhood: sanitizeString(neighborhood, 100),
      city: sanitizeString(city, 100),
      state: sanitizeString(state, 2).toUpperCase(),
      availability,
      description: sanitizeString(description, 1000),
      photo: '',
    });
  }

  let logo: string | undefined;
  const mime = CODE_TO_MIME[logoMimeCode];
  if (mime && logoSlice.byteLength > 0) {
    logo = `data:${mime};base64,${bytesToBase64(logoSlice)}`;
  }

  return {
    v: 2,
    brandName: sanitizeString(rawBrandName, 120) || 'Catálogo',
    brandSubtitle: sanitizeString(rawSubtitle, 180),
    mainWhatsapp: sanitizeString(rawWhatsapp, 24).replace(/\D/g, ''),
    logo,
    professionals,
  };
}

function decodeLegacyV1(bytes: Uint8Array): SharedCatalogPayload | null {
  const json = new TextDecoder().decode(bytes);
  const parsed: unknown = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object') return null;

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.professionals)) return null;

  const professionals = obj.professionals
    .slice(0, MAX_PROFESSIONALS)
    .map((item, idx) => sanitizeProfessional(item, idx))
    .filter((item): item is Professional => item !== null);

  const logoValue = sanitizeImage(obj.logo);

  return {
    v: 1,
    brandName: sanitizeString(obj.brandName, 120) || 'Catálogo',
    brandSubtitle: sanitizeString(obj.brandSubtitle, 180),
    mainWhatsapp: sanitizeString(obj.mainWhatsapp, 24).replace(/\D/g, ''),
    logo: logoValue || undefined,
    professionals,
  };
}

export function getPublicShareBaseUrl(): string {
  const rawOrigin = window.location.origin;
  if (!rawOrigin || rawOrigin === 'null' || !/^https?:\/\//.test(rawOrigin)) {
    return window.location.href.split('#')[0];
  }
  const pathname =
    window.location.pathname && window.location.pathname !== 'srcdoc'
      ? window.location.pathname
      : '/';
  return `${rawOrigin}${pathname}`;
}

export async function buildShareableCatalogUrl(
  settings: BrandSettings,
  professionals: Professional[],
  options: {includeLogo?: boolean} = {},
): Promise<ShareableUrlResult> {
  const includeLogo = options.includeLogo ?? true;
  const baseUrl = getPublicShareBaseUrl();
  const limited = professionals.slice(0, MAX_PROFESSIONALS);
  const metaBytes = encodeV3Meta(settings, limited);

  const wantsLogo = includeLogo && Boolean(settings.logo);
  if (wantsLogo) {
    const compactLogo = await buildShareLogoBinary(settings.logo);
    if (compactLogo) {
      const packed = packBinaryPayload(
        3,
        metaBytes,
        compactLogo.mimeCode,
        compactLogo.bytes,
      );
      const token = await compressBytes(packed);
      const urlWithLogo = `${baseUrl}${COMPACT_HASH_PREFIX}${token}`;
      if (urlWithLogo.length <= MAX_URL_LENGTH) {
        return {
          url: urlWithLogo,
          length: urlWithLogo.length,
          logoIncluded: true,
          logoPreview: compactLogo.previewUrl,
          omittedLogoForSize: false,
          tooLarge: false,
        };
      }
    }
  }

  const packedTextOnly = packBinaryPayload(3, metaBytes, 0, null);
  const textToken = await compressBytes(packedTextOnly);
  const textOnlyUrl = `${baseUrl}${COMPACT_HASH_PREFIX}${textToken}`;

  return {
    url: textOnlyUrl,
    length: textOnlyUrl.length,
    logoIncluded: false,
    logoPreview: '',
    omittedLogoForSize: wantsLogo,
    tooLarge: textOnlyUrl.length > MAX_URL_LENGTH,
  };
}

function normalizeCatalogHash(rawHash: string): string {
  if (!rawHash) return '';
  let decoded = rawHash;
  try {
    decoded = decodeURIComponent(rawHash);
  } catch {
    decoded = rawHash;
  }
  return decoded.trim();
}

function cleanHashToken(rawToken: string): string {
  return rawToken
    .split('&')[0]
    .split('?')[0]
    .split('#')[0]
    .trim()
    .replace(/[^A-Za-z0-9\-_.=]/g, '')
    .replace(/\.+$/, '');
}

export function hasCatalogHash(): boolean {
  const normalized = normalizeCatalogHash(window.location.hash);
  return (
    normalized.startsWith(COMPACT_HASH_PREFIX) ||
    normalized.startsWith(LEGACY_HASH_PREFIX)
  );
}

export async function readCatalogFromHash(): Promise<SharedCatalogPayload | null> {
  const hash = normalizeCatalogHash(window.location.hash);
  if (!hash) return null;

  try {
    if (hash.startsWith(COMPACT_HASH_PREFIX)) {
      const token = cleanHashToken(hash.slice(COMPACT_HASH_PREFIX.length));
      if (!token) return null;
      const bytes = await decompressBytes(token);
      if (bytes[0] === 3) return decodeCompactV3(bytes);
      return decodeCompactV2(bytes);
    }

    if (hash.startsWith(LEGACY_HASH_PREFIX)) {
      const token = cleanHashToken(hash.slice(LEGACY_HASH_PREFIX.length));
      if (!token) return null;
      const bytes = await decompressBytes(token);
      return decodeLegacyV1(bytes);
    }
  } catch {
    return null;
  }

  return null;
}

export function exportCatalogBackupJson(
  settings: BrandSettings,
  professionals: Professional[],
): void {
  const payload: FullBackupPayload = {
    v: 1,
    exportedAt: new Date().toISOString(),
    settings,
    professionals,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'catalogo_backup.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseCatalogBackupJson(
  rawText: string,
): {settings: Partial<BrandSettings>; professionals: Professional[]} | null {
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.professionals)) return null;

    const professionals = obj.professionals
      .slice(0, MAX_PROFESSIONALS)
      .map((item, idx) => sanitizeProfessional(item, idx))
      .filter((item): item is Professional => item !== null);

    const rawSettings =
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Record<string, unknown>)
        : {};

    const settings: Partial<BrandSettings> = {};
    if (typeof rawSettings.brandName === 'string') {
      settings.brandName = sanitizeString(rawSettings.brandName, 120) || 'Catálogo';
    }
    if (typeof rawSettings.brandSubtitle === 'string') {
      settings.brandSubtitle = sanitizeString(rawSettings.brandSubtitle, 180);
    }
    if (typeof rawSettings.mainWhatsapp === 'string') {
      settings.mainWhatsapp = sanitizeString(rawSettings.mainWhatsapp, 24).replace(/\D/g, '');
    }
    if (typeof rawSettings.logo === 'string') {
      settings.logo = sanitizeImage(rawSettings.logo);
    }
    if (
      typeof rawSettings.adminPassword === 'string' &&
      rawSettings.adminPassword.length >= 4
    ) {
      settings.adminPassword = rawSettings.adminPassword.slice(0, 64);
    }

    return {settings, professionals};
  } catch {
    return null;
  }
}
