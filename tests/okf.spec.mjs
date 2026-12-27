import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseDocument } from 'yaml';
import { programs, publicUrl, root } from './config.mjs';

function read(file) {
  return readFileSync(file, 'utf8');
}

function parseFrontmatter(file) {
  const text = read(file);
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  expect(match, `Frontmatter mancante in ${file}`).not.toBeNull();
  const document = parseDocument(match[1], { uniqueKeys: true });
  expect(document.errors.map(error => error.message), file).toEqual([]);
  const data = document.toJS();
  expect(typeof data, file).toBe('object');
  expect(data === null, file).toBe(false);
  expect(Array.isArray(data), file).toBe(false);
  return { data, body: text.slice(match[0].length), text };
}

for (const program of programs) {
  test(`bundle OKF v0.3: ${program.slug}`, () => {
    const directory = path.join(root, program.slug, 'documentazione');
    expect(existsSync(directory), directory).toBe(true);
    const files = readdirSync(directory).filter(file => file.endsWith('.md')).sort();
    expect(files).toEqual(['funzionalita.md', 'index.md', 'log.md']);

    const indexPath = path.join(directory, 'index.md');
    const conceptPath = path.join(directory, 'funzionalita.md');
    const logPath = path.join(directory, 'log.md');
    const index = parseFrontmatter(indexPath);
    expect(index.data.okf_version).toBe('0.3');
    expect(typeof index.data.title).toBe('string');
    expect(index.data.title.length).toBeGreaterThan(0);
    expect(typeof index.data.description).toBe('string');
    expect(index.data.description.length).toBeGreaterThan(0);

    const concept = parseFrontmatter(conceptPath);
    expect(concept.data.type).toBe('Reference');
    expect(typeof concept.data.title).toBe('string');
    expect(typeof concept.data.description).toBe('string');
    expect(concept.data.resource).toBe(publicUrl(program.slug));
    expect(Array.isArray(concept.data.tags)).toBe(true);
    expect(concept.data.tags.length).toBeGreaterThan(0);
    for (const heading of [
      'Scopo',
      'Funzionalità',
      'Input e output',
      'Dati, export e dipendenze',
      'Comportamento da preservare',
      'Test di regressione',
      'Limiti noti'
    ]) {
      expect(concept.body).toContain(`# ${heading}`);
    }

    const log = read(logPath);
    expect(log.startsWith('---')).toBe(false);
    expect(log).toContain('# Directory Update Log');
    const dates = [...log.matchAll(/^## (\d{4}-\d{2}-\d{2})$/gm)].map(match => match[1]);
    expect(dates.length).toBeGreaterThan(0);
    for (const date of dates) {
      expect(Number.isNaN(Date.parse(`${date}T00:00:00Z`)), date).toBe(false);
    }
    expect(dates).toEqual([...dates].sort().reverse());

    for (const file of files) {
      const filePath = path.join(directory, file);
      const text = read(filePath);
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
        const target = match[1];
        if (/^(?:https?:|mailto:|#)/.test(target)) continue;
        const clean = target.split('#')[0];
        if (!clean) continue;
        const resolved = path.resolve(path.dirname(filePath), clean);
        expect(resolved.startsWith(`${directory}${path.sep}`), `${file}: ${target}`).toBe(true);
        expect(existsSync(resolved), `${file}: ${target}`).toBe(true);
      }
    }

    expect(index.body).toContain('./funzionalita.md');
    expect(index.body).toContain('./log.md');
  });
}
