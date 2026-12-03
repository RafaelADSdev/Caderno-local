// Reads comic archives (CBR as RAR4/RAR5 or ZIP, CBZ) without third-party code.
// Header scanning works on partial downloads, so a cover can be taken from the first bytes of a file.

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const imageName = /\.(?:jpe?g|png|webp|gif|avif|bmp)$/i;
const rar5Signature = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00];
const rar4Signature = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00];
const latin1 = new TextDecoder('latin1');
const utf8 = new TextDecoder('utf-8');

export const naturalCompare = (a, b) => collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);

export function isPageName(name) {
  const parts = name.replaceAll('\\', '/').split('/');
  return imageName.test(name) && !parts.some((part) => part.startsWith('.') || part === '__MACOSX');
}

function startsWith(bytes, signature, offset = 0) {
  return bytes.length >= offset + signature.length && signature.every((value, index) => bytes[offset + index] === value);
}

export function detectFormat(bytes) {
  if (startsWith(bytes, rar5Signature)) return 'rar5';
  if (startsWith(bytes, rar4Signature)) return 'rar4';
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return 'zip';
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'pdf';
  return null;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const u16 = (b, at) => b[at] | (b[at + 1] << 8);
const u32 = (b, at) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;

function vint(bytes, at) {
  let value = 0;
  let scale = 1;
  for (let index = at; index < bytes.length && index < at + 10; index += 1) {
    value += (bytes[index] & 0x7f) * scale;
    if (!(bytes[index] & 0x80)) return [value, index + 1];
    scale *= 128;
  }
  return [NaN, bytes.length];
}

function scanRar5(bytes) {
  const result = { format: 'rar5', entries: [], complete: false, encrypted: false, solid: false, volume: false };
  let pos = rar5Signature.length;
  while (pos + 5 <= bytes.length) {
    const [headerSize, dataStartOfHeader] = vint(bytes, pos + 4);
    const headerEnd = dataStartOfHeader + headerSize;
    if (!Number.isFinite(headerSize) || headerSize < 2 || headerEnd > bytes.length) break;
    let at = dataStartOfHeader;
    let type; let flags; let extraSize = 0; let dataSize = 0;
    [type, at] = vint(bytes, at);
    [flags, at] = vint(bytes, at);
    if (flags & 1) [extraSize, at] = vint(bytes, at);
    if (flags & 2) [dataSize, at] = vint(bytes, at);
    if (type === 4) { result.encrypted = true; break; }
    if (type === 5) { result.complete = true; break; }
    if (type === 1) {
      const [archiveFlags] = vint(bytes, at);
      result.volume = Boolean(archiveFlags & 1);
      result.solid = Boolean(archiveFlags & 4);
    }
    if (type === 2) {
      let fileFlags; let unpackedSize; let compression; let nameLength;
      [fileFlags, at] = vint(bytes, at);
      [unpackedSize, at] = vint(bytes, at);
      [, at] = vint(bytes, at);
      if (fileFlags & 2) at += 4;
      if (fileFlags & 4) at += 4;
      [compression, at] = vint(bytes, at);
      [, at] = vint(bytes, at);
      [nameLength, at] = vint(bytes, at);
      let encrypted = false;
      for (let extra = headerEnd - extraSize; extra < headerEnd;) {
        const [recordSize, recordStart] = vint(bytes, extra);
        const [recordType] = vint(bytes, recordStart);
        if (recordType === 1) encrypted = true;
        if (!Number.isFinite(recordSize) || recordSize < 1) break;
        extra = recordStart + recordSize;
      }
      result.entries.push({
        name: utf8.decode(bytes.subarray(at, at + nameLength)),
        directory: Boolean(fileFlags & 1), encrypted,
        method: (compression >> 7) & 7, solid: Boolean(compression & 0x40),
        headerStart: pos, dataStart: headerEnd, dataSize, size: unpackedSize,
      });
    }
    pos = headerEnd + dataSize;
  }
  return result;
}

function scanRar4(bytes) {
  const result = { format: 'rar4', entries: [], complete: false, encrypted: false, solid: false, volume: false };
  let pos = rar4Signature.length;
  while (pos + 7 <= bytes.length) {
    const type = bytes[pos + 2];
    const flags = u16(bytes, pos + 3);
    const size = u16(bytes, pos + 5);
    if (size < 7 || pos + size > bytes.length) break;
    let dataSize = 0;
    if (type === 0x74 || flags & 0x8000) {
      if (size < 11) break;
      dataSize = u32(bytes, pos + 7);
      if (type === 0x74 && flags & 0x100) dataSize += u32(bytes, pos + 32) * 0x100000000;
    }
    if (type === 0x73) {
      result.solid = Boolean(flags & 0x08);
      result.volume = Boolean(flags & 0x01);
      if (flags & 0x80) { result.encrypted = true; break; }
    }
    if (type === 0x7b) { result.complete = true; break; }
    if (type === 0x74) {
      const nameSize = u16(bytes, pos + 26);
      const nameStart = pos + 32 + (flags & 0x100 ? 8 : 0);
      let raw = bytes.subarray(nameStart, nameStart + nameSize);
      if (flags & 0x200) {
        const zero = raw.indexOf(0);
        if (zero >= 0) raw = raw.subarray(0, zero);
      }
      const method = bytes[pos + 25];
      result.entries.push({
        name: flags & 0x200 && raw.every((byte) => byte < 0x80) ? utf8.decode(raw) : latin1.decode(raw),
        directory: (flags & 0xe0) === 0xe0, encrypted: Boolean(flags & 0x04),
        method: method === 0x30 ? 0 : method - 0x30, solid: Boolean(flags & 0x10),
        headerStart: pos, dataStart: pos + size, dataSize, size: u32(bytes, pos + 11),
      });
    }
    pos += size + dataSize;
  }
  return result;
}

export function scanRar(bytes) {
  const format = detectFormat(bytes);
  if (format === 'rar5') return scanRar5(bytes);
  if (format === 'rar4') return scanRar4(bytes);
  return null;
}

function concat(parts) {
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { output.set(part, at); at += part.length; }
  return output;
}

function rar5Header(data) {
  const body = Uint8Array.of(data.length, ...data);
  const crc = crc32(body);
  return Uint8Array.of(crc & 0xff, (crc >>> 8) & 0xff, (crc >>> 16) & 0xff, crc >>> 24, ...body);
}

function rar4Block(type, flags, extra = []) {
  const size = 7 + extra.length;
  const body = Uint8Array.of(type, flags & 0xff, flags >> 8, size & 0xff, size >> 8, ...extra);
  const crc = crc32(body) & 0xffff;
  return Uint8Array.of(crc & 0xff, crc >> 8, ...body);
}

// Builds a valid one-file archive from an entry's own header and data, for compressed covers.
export function synthesizeRar(format, entryBytes) {
  if (format === 'rar5') {
    return concat([Uint8Array.from(rar5Signature), rar5Header([1, 0, 0]), entryBytes, rar5Header([5, 0, 0])]);
  }
  return concat([Uint8Array.from(rar4Signature), rar4Block(0x73, 0, [0, 0, 0, 0, 0, 0]), entryBytes, rar4Block(0x7b, 0x4000)]);
}

export function pickCover(entries) {
  return entries.filter((entry) => !entry.directory && isPageName(entry.name))
    .sort((a, b) => naturalCompare(a.name, b.name))[0];
}

// The tail must contain the end-of-central-directory record; fileSize is the full archive length.
export function readZipDirectory(tail, fileSize) {
  const minimum = Math.max(0, tail.length - 65557);
  let eocd = -1;
  for (let at = tail.length - 22; at >= minimum; at -= 1) {
    if (u32(tail, at) === 0x06054b50) { eocd = at; break; }
  }
  if (eocd < 0) throw new Error('O arquivo ZIP está incompleto ou corrompido.');
  const count = u16(tail, eocd + 10);
  const size = u32(tail, eocd + 12);
  const offset = u32(tail, eocd + 16);
  if (offset === 0xffffffff || count === 0xffff) throw new Error('Arquivos ZIP64 ainda não são compatíveis.');
  return { count, size, offset, tailStart: fileSize - tail.length };
}

export function readZipEntries(directory) {
  const entries = [];
  for (let at = 0; at + 46 <= directory.length && u32(directory, at) === 0x02014b50;) {
    const flags = u16(directory, at + 8);
    const nameLength = u16(directory, at + 28);
    const extraLength = u16(directory, at + 30);
    const commentLength = u16(directory, at + 32);
    const raw = directory.subarray(at + 46, at + 46 + nameLength);
    const name = flags & 0x800 ? utf8.decode(raw) : latin1.decode(raw);
    entries.push({
      name, directory: name.endsWith('/'), encrypted: Boolean(flags & 1),
      method: u16(directory, at + 10), dataSize: u32(directory, at + 20), size: u32(directory, at + 24),
      localOffset: u32(directory, at + 42),
    });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

export function zipDataOffset(localHeader) {
  if (u32(localHeader, 0) !== 0x04034b50) throw new Error('Cabeçalho ZIP inválido.');
  return 30 + u16(localHeader, 26) + u16(localHeader, 28);
}

export async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function zipEntryData(entry, data) {
  if (entry.encrypted) throw new Error('Esta HQ está protegida por senha.');
  if (entry.method === 0) return data;
  if (entry.method === 8) return inflateRaw(data);
  throw new Error('O método de compressão desta HQ não é compatível.');
}

// Reads every page of a ZIP archive held in memory, in reading order.
export async function* zipPages(bytes) {
  const directory = readZipDirectory(bytes.subarray(Math.max(0, bytes.length - 65557)), bytes.length);
  const entries = readZipEntries(bytes.subarray(directory.offset, directory.offset + directory.size))
    .filter((entry) => !entry.directory && isPageName(entry.name))
    .sort((a, b) => naturalCompare(a.name, b.name));
  yield entries.map((entry) => entry.name);
  for (const [index, entry] of entries.entries()) {
    const start = entry.localOffset + zipDataOffset(bytes.subarray(entry.localOffset, entry.localOffset + 30 + 65535 * 2));
    yield { index, name: entry.name, data: await zipEntryData(entry, bytes.subarray(start, start + entry.dataSize)) };
  }
}

export function imageType(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png';
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return 'image/gif';
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp';
  if (u32(bytes, 0) === 0x46464952 && u32(bytes, 8) === 0x50424557) return 'image/webp';
  if (u32(bytes, 4) === 0x70797466) return 'image/avif';
  return 'application/octet-stream';
}
