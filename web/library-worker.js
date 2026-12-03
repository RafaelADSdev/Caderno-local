import { createExtractorFromData } from './vendor/unrar.js';
import { detectFormat, imageType, isPageName, naturalCompare, zipPages } from './library-archive.js';

// unrar keeps one active extractor per instance, so jobs in this worker run one at a time.
let wasm;
let queue = Promise.resolve();

function wasmBinary() {
  wasm ??= fetch(new URL('./vendor/unrar.wasm', import.meta.url)).then((response) => {
    if (!response.ok) throw new Error('Não foi possível carregar o leitor de CBR.');
    return response.arrayBuffer();
  });
  return wasm;
}

function readable(error) {
  const reason = error?.reason;
  if (reason === 'ERAR_MISSING_PASSWORD' || reason === 'ERAR_BAD_PASSWORD') return 'Esta HQ está protegida por senha.';
  if (reason === 'ERAR_BAD_DATA' || reason === 'ERAR_BAD_ARCHIVE' || reason === 'ERAR_EREAD') return 'O arquivo está incompleto ou corrompido.';
  if (reason === 'ERAR_UNKNOWN_FORMAT') return 'O formato desta HQ não é compatível.';
  if (reason === 'ERAR_NO_MEMORY') return 'Faltou memória para abrir esta HQ.';
  return error instanceof Error && error.message ? error.message : 'Não foi possível abrir esta HQ.';
}

async function* rarPages(buffer) {
  const extractor = await createExtractorFromData({ wasmBinary: await wasmBinary(), data: buffer });
  const headers = [...extractor.getFileList().fileHeaders];
  if (headers.some((header) => header.flags.encrypted)) throw new Error('Esta HQ está protegida por senha.');
  const names = headers.filter((header) => !header.flags.directory && isPageName(header.name))
    .map((header) => header.name).sort(naturalCompare);
  yield names;
  const order = new Map(names.map((name, index) => [name, index]));
  for (const file of extractor.extract({ files: (header) => order.has(header.name) }).files) {
    yield { index: order.get(file.fileHeader.name), name: file.fileHeader.name, data: file.extraction };
  }
}

async function pages(id, buffer) {
  const bytes = new Uint8Array(buffer);
  const format = detectFormat(bytes);
  const source = format === 'zip' ? zipPages(bytes) : format === 'rar4' || format === 'rar5' ? rarPages(buffer) : null;
  if (!source) throw new Error('O arquivo não é uma HQ em CBR ou CBZ.');
  const names = (await source.next()).value;
  if (!names.length) throw new Error('Nenhuma página de imagem foi encontrada nesta HQ.');
  postMessage({ id, type: 'names', names });
  for await (const page of source) {
    postMessage({ id, type: 'page', index: page.index, blob: new Blob([page.data], { type: imageType(page.data) }) });
  }
}

async function single(id, buffer) {
  const extractor = await createExtractorFromData({ wasmBinary: await wasmBinary(), data: buffer });
  const file = extractor.extract().files.next().value;
  if (!file?.extraction) throw new Error('A capa não pôde ser extraída.');
  postMessage({ id, type: 'page', index: 0, blob: new Blob([file.extraction], { type: imageType(file.extraction) }) });
}

self.onmessage = ({ data }) => {
  const { id, type, buffer } = data;
  queue = queue.then(async () => {
    try {
      if (type === 'pages') await pages(id, buffer);
      else if (type === 'single') await single(id, buffer);
      else throw new Error('Pedido desconhecido.');
      postMessage({ id, type: 'done' });
    } catch (error) {
      postMessage({ id, type: 'error', message: readable(error) });
    }
  });
};
