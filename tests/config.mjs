import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const originalsDirectory = path.join(root, 'originali');
const sourceFiles = existsSync(originalsDirectory)
  ? readdirSync(originalsDirectory).filter(file => file.endsWith('.html'))
  : [];

function findSource(htmlTitle) {
  const marker = `<title>${htmlTitle}</title>`;
  return sourceFiles.find(file =>
    readFileSync(path.join(originalsDirectory, file), 'utf8').includes(marker)
  ) ?? null;
}

const definitions = [
  {
    slug: 'byd-viaggio',
    title: 'BYD Dolphin Surf — Pianificatore viaggio',
    htmlTitle: 'BYD Dolphin Surf Comfort (43.2 kWh) - Pianificatore Viaggio & Soste EV',
    sha256: 'b1e5b9b276443d22f5e1465a74d7e94fbe58c96bd8985007772b4e7b985d8908'
  },
  {
    slug: 'finanziamento-capitale',
    title: 'Simulatore finanziamento TAN & TAEG',
    htmlTitle: 'Simulatore Finanziamento Pro - TAN & TAEG',
    sha256: '40c82270f87b3dc47ab763d5576927d0fc69c5caf4c54b5fb6cfd2eb8393eeb3'
  },
  {
    slug: 'finanziamento-rata',
    title: 'Calcolo finanziamento da rata',
    htmlTitle: 'Calcolo Finanziamento da Rata - TAN & TAEG',
    sha256: '36c04fc25ff83599bb2715584a9e399868157437c4e4f10a0753d6caf30a1a82'
  },
  {
    slug: 'bolletta-eni',
    title: 'Simulatore bolletta Eni Plenitude',
    htmlTitle: 'Simulatore Bolletta Eni Plenitude',
    sha256: 'feca12c5e6ba87f3004652d51114588ec9b97a4195948ea5e9795e00d2ce239a'
  },
  {
    slug: 'bolletta-dolomiti',
    title: 'Calcolo bollette luce Dolomiti Energia',
    htmlTitle: 'Dolomiti Energia — Calcolo Bollette Luce',
    sha256: '251a3cc7d430a4eb72c5ea314ef081703a38d9db24efd8b173dfc017a500dfd5'
  }
];

export const programs = definitions.map(program => ({
  ...program,
  source: findSource(program.htmlTitle)
}));

export const hasOriginals = programs.every(program =>
  Boolean(program.source) && existsSync(path.join(originalsDirectory, program.source))
);

export const currentPath = slug => `/programmi/${slug}/`;
export const baselinePath = slug => `/baseline/${slug}/`;
export const publicUrl = slug => `https://code-mf-me.github.io/programmi/${slug}/`;
