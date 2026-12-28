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
    sha256: 'e3e8da6ef9c78d4fdb95725f57b0670e01d0cb46c7883ca6f0d965ac3707238c'
  },
  {
    slug: 'finanziamento-capitale',
    title: 'Simulatore finanziamento TAN & TAEG',
    htmlTitle: 'Simulatore Finanziamento Pro - TAN & TAEG',
    sha256: 'ad33a21ff42aad8457a39bb8b2e3281023177767bc5a83bb5f850894251411df'
  },
  {
    slug: 'finanziamento-rata',
    title: 'Calcolo finanziamento da rata',
    htmlTitle: 'Calcolo Finanziamento da Rata - TAN & TAEG',
    sha256: '427b8155fe6408571cf3e7f49038d054c72336746cf1bb7a75de96eb773508ad'
  },
  {
    slug: 'bolletta-eni',
    title: 'Simulatore bolletta Eni Plenitude',
    htmlTitle: 'Simulatore Bolletta Eni Plenitude',
    sha256: 'ff61acfc9541f853db78471240af455611538ce1cfc5cb661049e66390a12dd2'
  },
  {
    slug: 'bolletta-dolomiti',
    title: 'Calcolo bollette luce Dolomiti Energia',
    htmlTitle: 'Dolomiti Energia — Calcolo Bollette Luce',
    sha256: '24b5a97d942090237cb5a70d197debc5c00deaaccdbab6b69b32e9bfe58620d0'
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
