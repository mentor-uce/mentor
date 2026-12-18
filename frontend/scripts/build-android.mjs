import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { prepareNativeBuild, runTauri } from './build-desktop.mjs';

/**
 * Android APK/AAB packaging. Without this wrapper `tauri android build` bundles the
 * SPA with `web/.env` (http://localhost:8080 / :8081 / :5173), so the phone looks
 * for the API and Keycloak on itself and the login screen never leaves "Conectando…".
 */
export async function prepareAndroidBuild({ directory, env }) {
  return prepareNativeBuild({
    directory, env, envFile: '.env.android.local', mode: 'android', localAcceptanceFlag: 'MENTOR_ANDROID_LOCAL_ACCEPTANCE',
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const directory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const result = await prepareAndroidBuild({ directory, env: process.env });
    process.exitCode = runTauri(directory, ['android', 'build', '--config', result.configPath, ...process.argv.slice(2)], result.env);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
