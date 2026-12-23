import { Browser, Builder, By, until, type WebDriver } from 'selenium-webdriver';
import { Options } from 'selenium-webdriver/chrome.js';

const WAIT = 10_000;
const quoted = (text: string) => (text.includes("'") ? `"${text}"` : `'${text}'`);

/** Obiect-pagină peste Selenium: găsește controalele după textul pe care îl vede utilizatorul. */
export class App {
  private constructor(readonly driver: WebDriver, private readonly baseUrl: string) {}

  static async start(baseUrl: string): Promise<App> {
    const options = new Options();
    if (process.env.HEADED !== '1') options.addArguments('--headless=new');
    options.addArguments('--window-size=1400,1000');
    return new App(await new Builder().forBrowser(Browser.CHROME).setChromeOptions(options).build(), baseUrl);
  }

  quit = () => this.driver.quit();
  open = (path: string) => this.driver.get(this.baseUrl + path);

  async path(): Promise<string> {
    const url = new URL(await this.driver.getCurrentUrl());
    return url.pathname + url.search;
  }

  /** Așteaptă elementul vizibil. */
  async see(xpath: string) {
    const element = await this.driver.wait(until.elementLocated(By.xpath(xpath)), WAIT, `Nu apare: ${xpath}`);
    return this.driver.wait(until.elementIsVisible(element), WAIT, `Nu este vizibil: ${xpath}`);
  }

  seeHeading = (text: string) => this.see(`//h1[normalize-space()=${quoted(text)}]`);
  seeText = (text: string) => this.see(`//main//*[contains(normalize-space(), ${quoted(text)})][not(*)]`);
  exists = async (xpath: string) => (await this.driver.findElements(By.xpath(xpath))).length > 0;

  /** Reia pasul dacă React a redesenat elementul între găsire și folosire. */
  private async retry(step: () => Promise<void>) {
    await this.driver.wait(async () => {
      try {
        await step();
        return true;
      } catch (error) {
        if (['StaleElementReferenceError', 'ElementClickInterceptedError'].includes((error as Error).name)) return false;
        throw error;
      }
    }, WAIT);
  }

  click = (text: string, scope = '') => this.retry(async () => {
    const element = await this.see(`${scope}//*[self::button or self::a or self::label][normalize-space()=${quoted(text)}]`);
    await this.driver.wait(until.elementIsEnabled(element), WAIT);
    await element.click();
  });

  private control = (label: string, scope: string) =>
    this.see(`${scope}//*[@id=//label[normalize-space()=${quoted(label)}]/@for]`);

  fill = (label: string, value: string, scope = '') => this.retry(async () => {
    const input = await this.control(label, scope);
    await input.clear();
    await input.sendKeys(value);
  });

  /** Alege opțiunea al cărei text începe cu `option`. */
  select = (label: string, option: string, scope = '') => this.retry(async () => {
    const list = await this.control(label, scope);
    await list.findElement(By.xpath(`./option[starts-with(normalize-space(), ${quoted(option)})]`)).click();
  });

  alert = async () => (await this.see("//*[@role='alert']")).getText();
  success = async (text: string) => { await this.see(`//*[@role='status'][contains(., ${quoted(text)})]`); };

  /** Valoarea din lista de detalii (dt -> dd). */
  detail = async (term: string) =>
    (await this.see(`//dt[normalize-space()=${quoted(term)}]/following-sibling::dd[1]`)).getText();

  /** Intră în cont ca `username`; dacă altcineva este autentificat, iese întâi prin interfață. */
  async login(username: string) {
    await this.open('/login');
    await this.see("//button[normalize-space()='Ieși din cont' or normalize-space()='Intră în cont']");
    if (await this.exists("//button[normalize-space()='Ieși din cont']")) await this.click('Ieși din cont');
    await this.fill('Nume de utilizator', username);
    await this.click('Intră în cont');
    await this.see(`//*[@data-testid='current-user'][.=${quoted(username)}]`);
  }
}
