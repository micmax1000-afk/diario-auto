// Scrive le icone dell'app (pompa + libretto con spunta verde su azzurro scuro, senza auto) nelle
// posizioni giuste: Android (mipmap + splash), web/PWA e asset Play Store.
//
// I PNG stanno in base64 dentro icona-azzurro-scuro.json perché il connettore
// GitHub usato per preparare la modifica accetta solo file di testo: questo
// script li materializza a ogni `npm run build` (hook "prebuild" in
// package.json), così CI e build locale producono sempre la stessa icona.
// Per rigenerare le icone dal master design/store/icona-finale-1024.png
// resta disponibile design/store/applica-icona.py.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const bundle = JSON.parse(
  readFileSync(join(root, 'design/store/icona-azzurro-scuro.json'), 'utf8'),
);

let written = 0;
for (const [path, base64] of Object.entries(bundle.files)) {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, Buffer.from(base64, 'base64'));
  written += 1;
}
console.log(`Icone azzurro scuro applicate: ${written} file.`);
