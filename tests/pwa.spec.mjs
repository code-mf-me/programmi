import { expect, test } from '@playwright/test';

test('il service worker si registra e il manifest viene caricato dal browser', async ({ page }) => {
  await page.goto('/programmi/');

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const response = await fetch(link.href);
    return { status: response.status, type: response.headers.get('content-type'), body: await response.json() };
  });
  expect(manifest).not.toBeNull();
  expect(manifest.status).toBe(200);
  expect(manifest.type).toContain('application/manifest+json');
  expect(manifest.body.name).toContain('Programmi');
  expect(manifest.body.start_url).toBe('./');

  const registered = await page.waitForFunction(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(registration?.active || registration?.installing || registration?.waiting);
  }, undefined, { timeout: 10_000 });
  expect(registered).toBe(true);
});
