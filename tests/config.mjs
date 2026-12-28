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
    sha256: '6c7de3f56e0399e1e4232bd98b6e89f6ddb5d84babd700717ef2e265b3904582'
  },
  {
    slug: 'finanziamento-capitale',
    title: 'Simulatore finanziamento TAN & TAEG',
    htmlTitle: 'Simulatore Finanziamento Pro - TAN & TAEG',
    sha256: 'cd51e0535c718c83c858ee46ea68336efaa1039cf3c96616ce28e75487e47382'
  },
  {
    slug: 'finanziamento-rata',
    title: 'Calcolo finanziamento da rata',
    htmlTitle: 'Calcolo Finanziamento da Rata - TAN & TAEG',
    sha256: '2d998ef50784ef0c25884cb3e96e015fa827c3e592c3ed846af5c793505b9807'
  },
  {
    slug: 'bolletta-eni',
    title: 'Simulatore bolletta Eni Plenitude',
    htmlTitle: 'Simulatore Bolletta Eni Plenitude',
    sha256: 'c3df838b5f32b5ed658f3d5fcb290bd59ec6781a0115b23d382897cc43ae8f85'
  },
  {
    slug: 'bolletta-dolomiti',
    title: 'Calcolo bollette luce Dolomiti Energia',
    htmlTitle: 'Dolomiti Energia — Calcolo Bollette Luce',
    sha256: '8c647732d1a12103661b95d1e44346f2daf7d452449e6496e0236f173a0a19e8'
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
