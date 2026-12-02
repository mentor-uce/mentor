import { createServer as createTcpServer } from 'node:net';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import { expect, it } from 'vitest';
import webConfig from '../vite.config';

it('rejects an occupied desktop dev port instead of opening the SPA on a different port', async () => {
  const occupied = createTcpServer();
  await new Promise<void>((resolve) => occupied.listen(0, '127.0.0.1', resolve));
  const address = occupied.address();
  if (!address || typeof address === 'string') throw new Error('Missing test port');
  let vite: ViteDevServer | undefined;
  try {
    vite = await createViteServer({
      ...webConfig,
      configFile: false,
      logLevel: 'silent',
      server: { ...webConfig.server, host: '127.0.0.1', port: address.port },
    });
    await expect(vite.listen()).rejects.toThrow(/already in use/);
  } finally {
    await vite?.close();
    await new Promise<void>((resolve, reject) => occupied.close((error) => error ? reject(error) : resolve()));
  }
});
