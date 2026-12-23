import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { App } from './app';
import { addResource, run } from './flows';

let app: App;
beforeAll(async () => { app = await App.start(inject('baseUrl')); });
afterAll(async () => { await app?.quit(); });

describe('resurse (US-01, FR-02)', () => {
  it('arată erorile de validare și pe cele venite de la API', async () => {
    await app.login('emanuel');
    await app.open('/resources/new');
    await app.fill('Nume', 'ab');
    await app.fill('Porturi deschise', '99999');
    await app.click('Salvează');
    await app.seeText('Numele resursei trebuie să aibă între 3 și 100 de caractere');
    await app.seeText('Scrie porturi între 1 și 65535');

    await app.fill('Nume', 'copie-orders');
    await app.fill('ID extern', 'aws-rds-orders');
    await app.fill('Porturi deschise', '443');
    await app.click('Salvează');
    expect(await app.alert()).toContain('Există deja o resursă cu ID-ul extern aws-rds-orders');
  });

  it('adaugă, modifică și șterge o resursă fără încălcări', async () => {
    const name = `temp-${run}`;
    await addResource(app, name, { encrypted: true });
    await app.click('Modifică');
    await app.fill('Nume', `${name}-v2`);
    await app.fill('Porturi deschise', '443, 22');
    await app.click('Salvează');
    await app.seeHeading(`${name}-v2`);
    expect(await app.detail('Porturi deschise')).toBe('22, 443');

    await app.click('Șterge');
    await app.click('Da, șterge');
    await app.seeHeading('Resurse cloud');
    await app.see("//td/a[.='orders-db']");
    expect(await app.exists(`//td/a[.='${name}-v2']`)).toBe(false);
  });
});
