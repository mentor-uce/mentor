import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { createDesktopSecurity, DESKTOP_ORIGIN } from './desktop-security.mjs';

export async function prepareDesktopBuild({ directory, env }) {
  let fileEnv = {};
  try { fileEnv = parseEnv(await readFile(join(directory, '.env.desktop.local'), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const combined = { ...fileEnv, ...env };
  const { csp, endpoints } = createDesktopSecurity(combined, { allowLoopback: combined.MENTOR_DESKTOP_LOCAL_ACCEPTANCE === '1' });
  for (const key of ['VITE_KEYCLOAK_REALM', 'VITE_KEYCLOAK_CLIENT_ID']) {
    if (!combined[key]?.trim() || !/^[\w.-]+$/.test(combined[key])) throw new Error(`${key} must be set to the configured public Keycloak value`);
  }
  const socketPath = combined.VITE_SOCKET_PATH || '/socket.io';
  if (!/^\/[\w./-]+$/.test(socketPath) || socketPath.startsWith('//')) throw new Error('VITE_SOCKET_PATH must be an absolute path without a host, query or fragment');
  const buildEnv = {
    ...combined, ...endpoints, VITE_APP_URL: DESKTOP_ORIGIN, VITE_LANDING_URL: DESKTOP_ORIGIN,
    VITE_API_GATEWAY_URL: endpoints.VITE_API_BASE_URL, VITE_SOCKET_PATH: socketPath,
  };
  const output = join(directory, '.desktop-build');
  await mkdir(output, { recursive: true });
  const invocation = await mkdtemp(join(output, 'release-'));
  const configPath = join(invocation, 'tauri.release.json');
  await writeFile(configPath, JSON.stringify({
    build: { frontendDist: '../web/dist-desktop', beforeBuildCommand: 'npm --prefix web run build -- --mode desktop' },
    app: { security: { csp } },
  }, null, 2));
  return { configPath, env: buildEnv };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const directory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const result = await prepareDesktopBuild({ directory, env: process.env });
    const cli = join(directory, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
    const child = spawnSync(process.execPath, [cli, 'build', '--config', result.configPath, ...process.argv.slice(2)], {
      cwd: directory, env: result.env, stdio: 'inherit', windowsHide: true,
    });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
