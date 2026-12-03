// Google Drive client. The server keeps the refresh token and hands out short-lived access tokens.
const api = 'https://www.googleapis.com/drive/v3/';
const folderType = 'application/vnd.google-apps.folder';
const shortcutType = 'application/vnd.google-apps.shortcut';
const fileFields = 'id,name,mimeType,size,modifiedTime,thumbnailLink,shortcutDetails(targetId,targetMimeType)';
const readable = /\.(cbr|cbz|rar|zip|pdf)$/i;
const readableTypes = new Map([
  ['application/pdf', 'pdf'], ['application/vnd.comicbook-rar', 'cbr'], ['application/x-cbr', 'cbr'],
  ['application/vnd.comicbook+zip', 'cbz'], ['application/x-cbz', 'cbz'],
]);

export class DriveDisconnected extends Error {}

export function comicFormat(name, mimeType) {
  const extension = readable.exec(name)?.[1].toLowerCase();
  if (extension) return { cbr: 'cbr', rar: 'cbr', cbz: 'cbz', zip: 'cbz', pdf: 'pdf' }[extension];
  return readableTypes.get(mimeType) ?? null;
}

export function comicTitle(name) {
  return name.replace(readable, '').replaceAll('_', ' ').trim() || name;
}

export function createDrive() {
  let session;

  async function accessToken(force = false) {
    if (!force && session && session.expiresAt * 1000 > Date.now() + 30000) return session.accessToken;
    const response = await fetch('/api/drive/token');
    const body = await response.json().catch(() => ({}));
    if (body.reconnect) throw new DriveDisconnected(body.error ?? 'Conecte o Google Drive novamente.');
    if (!response.ok) throw new Error(body.error ?? 'O acesso ao Google Drive está indisponível agora.');
    session = body;
    return session.accessToken;
  }

  async function request(path, { params = {}, headers = {}, signal } = {}) {
    const address = new URL(path, api);
    for (const [name, value] of Object.entries(params)) address.searchParams.set(name, value);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch(address, {
        headers: { ...headers, Authorization: 'Bearer ' + await accessToken(attempt > 0) }, signal,
      });
      if (response.status === 401 && attempt === 0) continue;
      if (response.status === 404) throw new Error('O arquivo ou a pasta não está mais disponível no Drive.');
      if (response.status === 403) {
        const reason = (await response.clone().json().catch(() => ({})))?.error?.errors?.[0]?.reason;
        if (reason === 'userRateLimitExceeded' || reason === 'rateLimitExceeded') throw new Error('O Google Drive pediu uma pausa. Tente de novo em instantes.');
        if (reason === 'cannotDownloadFile') throw new Error('O dono do arquivo bloqueou o download.');
        throw new Error('O Google Drive negou o acesso a este item.');
      }
      if (!response.ok) throw new Error('O Google Drive não respondeu. Tente novamente.');
      return response;
    }
    throw new DriveDisconnected('Conecte o Google Drive novamente.');
  }

  async function list(query, { extra = {}, signal } = {}) {
    const files = [];
    let pageToken = '';
    do {
      const response = await request('files', {
        signal,
        params: {
          q: query, fields: `nextPageToken,files(${fileFields})`, pageSize: '1000',
          supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...extra, ...(pageToken ? { pageToken } : {}),
        },
      });
      const body = await response.json();
      files.push(...body.files);
      pageToken = body.nextPageToken ?? '';
    } while (pageToken);
    return files;
  }

  function normalize(file) {
    const target = file.mimeType === shortcutType ? file.shortcutDetails : null;
    const id = target?.targetId ?? file.id;
    const mimeType = target?.targetMimeType ?? file.mimeType;
    if (mimeType === folderType) return { kind: 'folder', id, name: file.name };
    const format = comicFormat(file.name, mimeType);
    if (!format) return null;
    return {
      kind: 'comic', id, name: file.name, title: comicTitle(file.name), format,
      size: Number(file.size ?? 0), modified: file.modifiedTime ?? '',
      thumbnail: format === 'pdf' && file.thumbnailLink ? file.thumbnailLink.replace(/=s\d+$/, '=s480') : '',
    };
  }

  return {
    accessToken,
    async listFolder(folderId, signal) {
      const files = await list(`'${folderId}' in parents and trashed=false`, { signal });
      return files.map(normalize).filter(Boolean);
    },
    async listRoots(signal) {
      const [mine, shared, drives] = await Promise.all([
        list(`'root' in parents and mimeType='${folderType}' and trashed=false`, { signal }),
        list(`sharedWithMe and mimeType='${folderType}' and trashed=false`, { signal }),
        request('drives', { params: { pageSize: '100', fields: 'drives(id,name)' }, signal }).then((response) => response.json()).then((body) => body.drives ?? []),
      ]);
      return {
        mine: mine.map(normalize).filter(Boolean),
        shared: shared.map(normalize).filter(Boolean),
        drives: drives.map((drive) => ({ kind: 'folder', id: drive.id, name: drive.name })),
      };
    },
    async metadata(fileId) {
      const response = await request('files/' + fileId, { params: { fields: fileFields, supportsAllDrives: 'true' } });
      return normalize(await response.json());
    },
    async range(fileId, start, end, signal) {
      const response = await request('files/' + fileId, {
        params: { alt: 'media', supportsAllDrives: 'true' }, headers: { Range: `bytes=${start}-${end}` }, signal,
      });
      const bytes = new Uint8Array(await response.arrayBuffer());
      // A server that ignores Range sends the whole file from the start.
      return response.status === 206 ? bytes : bytes.subarray(start, end + 1);
    },
    async download(fileId, size, onProgress, signal) {
      const response = await request('files/' + fileId, { params: { alt: 'media', supportsAllDrives: 'true' }, signal });
      const total = size || Number(response.headers.get('Content-Length')) || 0;
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        onProgress?.(received, total);
      }
      const bytes = new Uint8Array(received);
      let at = 0;
      for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
      return bytes;
    },
  };
}
