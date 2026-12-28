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
    sha256: 'd67baab2a960a98995e6468a8af593aabf4586c367e2bb9c568cd4fd651f3b1a'
  },
  {
    slug: 'finanziamento-capitale',
    title: 'Simulatore finanziamento TAN & TAEG',
    htmlTitle: 'Simulatore Finanziamento Pro - TAN & TAEG',
    sha256: '77e895bc031f3c41f1e134a137faff6d4788985cf1345f02c543e7572baabf6b'
  },
  {
    slug: 'finanziamento-rata',
    title: 'Calcolo finanziamento da rata',
    htmlTitle: 'Calcolo Finanziamento da Rata - TAN & TAEG',
    sha256: 'ac91fc316d182928ad60338fea81e274d305f8e0ebced99896e3657b1e930c7b'
  },
  {
    slug: 'bolletta-eni',
    title: 'Simulatore bolletta Eni Plenitude',
    htmlTitle: 'Simulatore Bolletta Eni Plenitude',
    sha256: 'd167300c4aec3b7bbe8a52ed13023ef0973fe5b7ce90184689e7e28ea3cbe5e6'
  },
  {
    slug: 'bolletta-dolomiti',
    title: 'Calcolo bollette luce Dolomiti Energia',
    htmlTitle: 'Dolomiti Energia — Calcolo Bollette Luce',
    sha256: '3f4258e40aea50957907fc559b6daea5066a313aabdd8b2cb0ef9cac3204a2a3'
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
