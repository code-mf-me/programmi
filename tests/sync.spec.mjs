import { expect, test } from '@playwright/test';
import { currentPath, programs } from './config.mjs';

const badge = page => page.locator('#ch-conn-label');

test('la pagina di sincronizzazione spiega Supabase e salva la configurazione', async ({ page }) => {
  await page.goto('/programmi/sincronizzazione.html');
  await expect(page).toHaveTitle(/Sincronizzazione/);
  for (const heading of ['Crea il progetto Supabase', 'Incolla URL e chiave anon', 'Accedi con la tua email', 'Privacy', 'Come disconnettere']) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
  await page.getByLabel('Project URL').fill('https://testproj.supabase.co');
  await page.getByLabel('anon public key').fill('test-anon-key');
  await page.getByRole('button', { name: 'Salva configurazione' }).click();
  await expect(page.locator('#saved-sb-msg')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('supabase_url'))).toBe('https://testproj.supabase.co');
  expect(await page.evaluate(() => localStorage.getItem('supabase_anon_key'))).toBe('test-anon-key');
});

for (const program of programs) {
  test(`il modulo cloud è attivo in ${program.slug}`, async ({ page }) => {
    await page.goto(currentPath(program.slug));
    await expect(page.locator('.ch-conn-toggle')).toBeVisible();
    await expect(badge(page)).toHaveText(/non connesso|non configurato/i);
    expect(await page.evaluate(() => Boolean(window.CloudSync))).toBe(true);
    expect(await page.evaluate(() => window.CloudSync.isConnected())).toBe(false);
  });
}

test('l indicatore segue lo stato offline del browser', async ({ page }) => {
  await page.goto(currentPath('bolletta-eni'));
  await expect(badge(page)).toHaveText(/non connesso|non configurato/i);
  await page.context().setOffline(true);
  await expect(badge(page)).toHaveText(/Offline/i);
});

test('il salvataggio locale senza connessione resta in coda di sincronizzazione', async ({ page }) => {
  await page.goto(currentPath('finanziamento-rata'));
  await page.evaluate(() => window.CloudSync.onLocalSave());
  expect(await page.evaluate(() => localStorage.getItem('supabase_pending_sync'))).toContain('finanziamento-rata');
});
