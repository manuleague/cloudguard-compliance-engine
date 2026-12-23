import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { App } from './app';

let app: App;
beforeAll(async () => { app = await App.start(inject('baseUrl')); });
afterAll(async () => { await app?.quit(); });

describe('autentificare și navigare', () => {
  it('respinge un utilizator inexistent și trimite la login paginile protejate', async () => {
    await app.open('/violations?severity=HIGH');
    await app.fill('Nume de utilizator', 'nimeni');
    await app.click('Intră în cont');
    expect(await app.alert()).toContain('nimeni nu există');

    await app.fill('Nume de utilizator', 'auditor');
    await app.click('Intră în cont');
    await app.seeHeading('Încălcări');
    expect(await app.path()).toBe('/violations?severity=HIGH');
  });

  it('păstrează utilizatorul la reîncărcare și îl uită la ieșire', async () => {
    await app.login('auditor');
    await app.driver.navigate().refresh();
    await app.seeHeading('Panou de conformitate');
    await app.click('Ieși din cont');
    await app.see("//button[normalize-space()='Intră în cont']");
  });

  it('filtrele resurselor funcționează și rămân în adresă', async () => {
    await app.login('auditor');
    await app.click('Resurse');
    await app.select('Furnizor', 'GCP');
    await app.see("//td/a[.='reports-bucket']");
    await app.driver.wait(async () => !(await app.exists("//td/a[.='orders-db']")), 10_000);
    expect(await app.path()).toBe('/resources?provider=GCP');
  });
});
