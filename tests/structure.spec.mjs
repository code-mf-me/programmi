import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { hasOriginals, programs, root } from './config.mjs';

const read = (relative, encoding) => readFileSync(path.join(root, relative), encoding);
const sha256 = relative => createHash('sha256').update(read(relative)).digest('hex');

function extractEni(data) {
  const doctype = Buffer.from('<!DOCTYPE html>');
  const closing = Buffer.from('</html>');
  const start = data.indexOf(doctype);
  let end = data.lastIndexOf(closing) + closing.length;
  if (data[end] === 13 && data[end + 1] === 10) end += 2;
  else if (data[end] === 10 || data[end] === 13) end += 1;
  return data.subarray(start, end);
}

test('il progetto usa pnpm con lockfile', () => {
  const pkg = JSON.parse(read('package.json', 'utf8'));
  expect(pkg.packageManager).toBe('pnpm@12.31.0');
  expect(pkg.scripts.test).toBe('playwright test');
  expect(existsSync(path.join(root, 'pnpm-lock.yaml'))).toBe(true);
});

test('gli hash dei programmi corrispondono alla migrazione verificata', () => {
  for (const program of programs) {
    expect(sha256(path.join(program.slug, 'index.html')), program.slug).toBe(program.sha256);
  }
});

test('la home collega esattamente i cinque programmi con path relativi', () => {
  const html = read('index.html', 'utf8');
  const links = [...html.matchAll(/<a class="card" href="([^"]+)"/g)].map(match => match[1]);
  const expected = programs.map(program => `${program.slug}/`);
  expect(links.sort()).toEqual(expected.sort());
  expect(html).toContain('href="assets/home.css"');
  expect(existsSync(path.join(root, 'assets/home.css'))).toBe(true);
  for (const link of links) {
    expect(link.startsWith('/'), link).toBe(false);
    expect(existsSync(path.join(root, link, 'index.html')), link).toBe(true);
  }
});

test('la home dichiara i requisiti PWA per l\'installazione', () => {
  const html = read('index.html', 'utf8');
  expect(html).toContain('<link rel="manifest" href="manifest.webmanifest">');
  expect(html).toContain('<meta name="theme-color" content="#14213d">');
  expect(html).toContain("navigator.serviceWorker.register('sw.js')");
  expect(existsSync(path.join(root, 'sw.js'))).toBe(true);

  const manifest = JSON.parse(read('manifest.webmanifest', 'utf8'));
  expect(manifest.start_url).toBe('./');
  expect(manifest.scope).toBe('./');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const icon of manifest.icons) {
    expect(existsSync(path.join(root, icon.src)), icon.src).toBe(true);
  }
  expect(manifest.icons.some(icon => icon.purpose === 'maskable')).toBe(true);

  const manifestDir = path.dirname(path.join(root, 'manifest.webmanifest'));
  const startTarget = path.resolve(manifestDir, manifest.start_url, 'index.html');
  expect(existsSync(startTarget), `start_url risolve su ${startTarget}`).toBe(true);
  const scopeDir = path.resolve(manifestDir, manifest.scope);
  expect(existsSync(path.join(scopeDir, 'index.html')), `scope risolve su ${scopeDir}`).toBe(true);
});

test('originali e output dei test sono esclusi da Git', () => {
  const ignore = read('.gitignore', 'utf8');
  expect(ignore).toMatch(/^originali\/$/m);
  expect(ignore).toMatch(/^node_modules\/$/m);
  expect(ignore).toMatch(/^test-results\/$/m);
  expect(ignore).toMatch(/^playwright-report\/$/m);
});

test('le copie corrispondenti ai sorgenti locali quando disponibili', () => {
  test.skip(!hasOriginals, 'Richiede i file locali in originali/');
  for (const program of programs) {
    const source = read(path.join('originali', program.source));
    const current = read(path.join(program.slug, 'index.html'));
    if (program.slug === 'bolletta-eni') {
      expect(current.equals(extractEni(source)), program.slug).toBe(true);
    } else {
      expect(current.equals(source), program.slug).toBe(true);
    }
  }
});
