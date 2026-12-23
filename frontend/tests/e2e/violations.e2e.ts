import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { App } from './app';
import { addResource, detectViolation, run } from './flows';

let app: App;
beforeAll(async () => { app = await App.start(inject('baseUrl')); });
afterAll(async () => { await app?.quit(); });

describe('evaluare și încălcări (US-02, US-03, US-04, FR-07)', () => {
  it('detectează încălcarea, apoi administratorul o rezolvă cu justificare', async () => {
    const name = `db-${run}`;
    const resourcePath = await addResource(app, name, { encrypted: false });
    const violationPath = await detectViolation(app, name, resourcePath);
    // C1: severitatea HIGH a politicii urcă la CRITICAL în producție.
    await app.see("//header//*[contains(@class,'badge')][contains(., 'Critică')]");

    await app.login('emanuel');
    await app.open(resourcePath);
    expect(await app.detail('Scor (0–100)')).toBe('60');

    await app.open(violationPath);
    await app.click('Începe analiza');
    await app.fill('Justificare', 'prea scurt');
    await app.click('Marchează ca rezolvată');
    await app.seeText('Justificarea trebuie să aibă minimum 20 de caractere');
    await app.fill('Justificare', 'Am activat criptarea discului');
    await app.click('Marchează ca rezolvată');
    await app.success('Încălcarea a fost rezolvată');
    await app.seeText('Fluxul s-a încheiat.');

    await app.open(resourcePath);
    expect(await app.detail('Scor (0–100)')).toBe('100');
    await app.click('Șterge');
    await app.click('Da, șterge');
    expect(await app.alert()).toContain('nu poate fi ștearsă');
  });

  it.each([
    { decision: 'Aprobă excepția', result: 'Risc acceptat', suffix: 'ok' },
    { decision: 'Respinge', result: 'În analiză', suffix: 'no' },
  ])('excepție de risc: $decision', async ({ decision, result, suffix }) => {
    const name = `risc-${suffix}-${run}`;
    const violationPath = await detectViolation(app, name, await addResource(app, name, { encrypted: false }));

    await app.login('emanuel');
    await app.open(violationPath);
    await app.click('Începe analiza');
    await app.click('Cer o excepție de risc');
    await app.fill('Justificare', 'Baza se retrage după migrarea din martie');
    await app.click('Trimite cererea');
    await app.success('Cererea de excepție a fost trimisă');
    expect(await app.exists("//button[normalize-space()='Marchează ca rezolvată']")).toBe(false);

    await app.login('delia');
    await app.open(violationPath);
    await app.click(decision);
    await app.success('Excepția a fost');
    await app.see(`//header//*[contains(@class,'badge')][normalize-space()='${result}']`);
    expect(await app.detail('Decisă de')).toBe('delia');
    await app.see("//ol/li[contains(., 'Excepție cerută (emanuel)')]");
  });
});
