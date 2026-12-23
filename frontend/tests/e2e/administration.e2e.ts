import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { App } from './app';
import { run } from './flows';

let app: App;
beforeAll(async () => { app = await App.start(inject('baseUrl')); });
afterAll(async () => { await app?.quit(); });

describe('administrare și audit (US-02, US-05)', () => {
  it('ofițerul definește un cadru și o politică despre porturi', async () => {
    const framework = `F${run}`;
    await app.login('delia');
    await app.click('Cadre și politici');
    const frameworkForm = "//form[@aria-label='Cadru nou']";
    await app.fill('Cod', framework, frameworkForm);
    await app.fill('Denumire', 'Cadru de test', frameworkForm);
    await app.click('Definește cadrul');
    await app.success(framework);

    const policyForm = "//form[@aria-label='Politică nouă']";
    await app.select('Cadru', framework, policyForm);
    await app.fill('Cod', `${framework}-NET-001`, policyForm);
    await app.fill('Titlu', 'Doar porturi web', policyForm);
    await app.select('Atribut verificat', 'Porturi permise', policyForm);
    await app.fill('Valoare așteptată', '443, 80', policyForm);
    await app.click('Adaugă politica');
    await app.success(`${framework}-NET-001`);
    await app.see(`//tr[contains(., '${framework}-NET-001')]/td[contains(., '80,443')]`);
  });

  it('ofițerul creează o echipă și un utilizator, care vede dar nu poate modifica resursele altora', async () => {
    const team = `Echipa ${run}`;
    const username = `u${run.toLowerCase()}`;
    await app.login('delia');
    await app.click('Echipe și utilizatori');
    await app.fill('Nume', team, "//form[@aria-label='Echipă nouă']");
    await app.click('Creează echipa');
    await app.success(team);

    const userForm = "//form[@aria-label='Utilizator nou']";
    await app.fill('Nume de utilizator', username, userForm);
    await app.fill('E-mail', `${username}@firma.ro`, userForm);
    await app.select('Echipă', team, userForm);
    await app.click('Creează utilizatorul');
    await app.success(username);

    await app.login(username);
    await app.open('/resources/1');
    await app.seeHeading('orders-db');
    expect(await app.exists("//a[normalize-space()='Modifică']")).toBe(false);
    await app.open('/resources/1/edit');
    await app.seeText('Doar un administrator din echipa resursei');
  });

  it('auditorul citește jurnalul, dar nu poate rula evaluarea; administratorul nu are acces', async () => {
    await app.login('auditor');
    expect(await app.exists("//button[normalize-space()='Rulează evaluarea']")).toBe(false);
    await app.click('Jurnal de audit');
    await app.select('Utilizator', 'emanuel');
    await app.see("//td[normalize-space()='Resursă adăugată']");
    expect(await app.exists("//tbody//td[2][.='delia']")).toBe(false);
    await app.open('/violations?overdue=1');
    await app.seeText('Nicio încălcare pentru filtrele alese.');

    await app.login('emanuel');
    expect(await app.exists("//a[normalize-space()='Jurnal de audit']")).toBe(false);
    await app.open('/audit');
    expect(await app.alert()).toContain('nu are dreptul');
  });
});
