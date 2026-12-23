import type { App } from './app';

/** Sufix unic pe rulare: testele se pot relua pe aceeași bază de date. */
export const run = Date.now().toString(36).toUpperCase();

/** US-01 din interfață; întoarce adresa paginii resursei. */
export async function addResource(app: App, name: string, options: { encrypted: boolean }): Promise<string> {
  await app.login('emanuel');
  await app.click('Resurse');
  await app.click('Adaugă resursă');
  await app.fill('Nume', name);
  await app.fill('ID extern', `e2e-${name}`);
  await app.select('Tip', 'Bază de date');
  await app.select('Mediu', 'Producție');
  if (!options.encrypted) await app.click('Criptare activă');
  await app.fill('Porturi deschise', '5432');
  await app.click('Salvează');
  await app.seeHeading(name);
  return app.path();
}

/** US-02 și US-03: ofițerul asociază politica NIS2 și rulează evaluarea; întoarce adresa încălcării. */
export async function detectViolation(app: App, name: string, resourcePath: string): Promise<string> {
  await app.login('delia');
  await app.open(resourcePath);
  await app.select('Politică nouă', 'NIS2-ENC-001');
  await app.click('Asociază');
  await app.success('NIS2-ENC-001');
  await app.click('Panou');
  await app.click('Rulează evaluarea');
  await app.success('Evaluare terminată');
  await app.open(resourcePath);
  await app.seeHeading(name);
  await (await app.see("//main//td/a[starts-with(., '#')]")).click();
  await app.see("//h1[starts-with(., 'Încălcarea #')]");
  return app.path();
}
