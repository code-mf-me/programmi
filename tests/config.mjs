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
    sha256: 'e07f41216b8b23ea06bcebb1889f3d5882afdb26d806b065587e10e07b39e6e7'
  },
  {
    slug: 'finanziamento-capitale',
    title: 'Simulatore finanziamento TAN & TAEG',
    htmlTitle: 'Simulatore Finanziamento Pro - TAN & TAEG',
    sha256: '6e38b3364b2088e4b5e43cee35d33d93281ee8ce925d3d5caba5c6a7fbab1270'
  },
  {
    slug: 'finanziamento-rata',
    title: 'Calcolo finanziamento da rata',
    htmlTitle: 'Calcolo Finanziamento da Rata - TAN & TAEG',
    sha256: '55736ef7823c663fe8479c8b8c45a3b3c8d148aef93c0416b08da99335f778a0'
  },
  {
    slug: 'bolletta-eni',
    title: 'Simulatore bolletta Eni Plenitude',
    htmlTitle: 'Simulatore Bolletta Eni Plenitude',
    sha256: 'b871144538caf18212528ef59c050ad6252f9d50c299f36ce5bb75d236a71963'
  },
  {
    slug: 'bolletta-dolomiti',
    title: 'Calcolo bollette luce Dolomiti Energia',
    htmlTitle: 'Dolomiti Energia — Calcolo Bollette Luce',
    sha256: '87d2beaca396370565a870ff1589d153cab8240c40c691692d4f117a51583ae2'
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
