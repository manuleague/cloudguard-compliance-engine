import { createServer } from 'vite';

const API_URL = process.env.API_URL ?? 'http://localhost:8080';
const PORT = 5199;

declare module 'vitest' {
  export interface ProvidedContext {
    baseUrl: string;
  }
}

/** Verifică backendul (cu datele demo) și pornește frontend-ul pe un port separat de cel de dezvoltare. */
export default async function setup({ provide }: { provide: (key: 'baseUrl', value: string) => void }) {
  const users = await fetch(`${API_URL}/api/users`).then((r) => r.json() as Promise<{ username: string }[]>, () => null);
  if (!users) throw new Error(`Backendul nu răspunde la ${API_URL}. Pornește-l cu profilul demo (vezi README).`);
  for (const name of ['emanuel', 'delia', 'auditor']) {
    if (!users.some((user) => user.username === name)) {
      throw new Error(`Lipsește utilizatorul demo „${name}”. Pornește backendul cu profilul demo pe o bază goală.`);
    }
  }
  const server = await createServer({
    server: { port: PORT, strictPort: true, proxy: { '/api': { target: API_URL, xfwd: true } } }, logLevel: 'error',
  });
  await server.listen();
  provide('baseUrl', `http://localhost:${PORT}`);
  return () => server.close();
}
