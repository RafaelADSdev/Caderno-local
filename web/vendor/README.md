# Bibliotecas incluídas

| Arquivo | Origem | Licença |
|---|---|---|
| `pdf.js`, `pdf.worker.js` | pdfjs-dist 6.5.438 (`build/pdf.min.mjs`, `build/pdf.worker.min.mjs`) | Apache-2.0 — `pdf.js-LICENSE.txt` |
| `unrar.js`, `unrar.wasm` | node-unrar-js 2.0.2, empacotado com esbuild a partir de `esm/index.esm.js` | MIT — `node-unrar-js-LICENSE.txt` |

`unrar.wasm` é compilado do código-fonte do unRAR da RARLab, distribuído sob a licença unRAR: o código pode ser usado livremente para extrair arquivos RAR, mas não para recriar o algoritmo de compressão RAR. O Caderno usa o unRAR apenas para extrair páginas de HQs.

Para atualizar: `npm install node-unrar-js pdfjs-dist esbuild` numa pasta temporária e `npx esbuild entry.js --bundle --format=esm --platform=browser --minify --external:fs --external:path --external:crypto`, com `entry.js` contendo `export { createExtractorFromData } from 'node-unrar-js/esm/index.esm.js';`.
