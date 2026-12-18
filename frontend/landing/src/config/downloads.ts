/**
 * Download links for the native apps (MEN-122).
 *
 * The Native builds workflow (MEN-121) publishes the latest QA installers to the landing
 * bucket under `/downloads/` with fixed names, so the landing links to them on its own
 * origin. Set `PUBLIC_DOWNLOADS_BASE_URL` (e.g. `https://<landing host>/downloads`) to test
 * the buttons from `astro dev`, where `/downloads/` does not exist.
 */

const DEFAULT_DOWNLOADS_BASE_URL = '/downloads';

export const DOWNLOAD_FILES = {
  windows: 'mentor-windows-setup.exe',
  android: 'mentor-android.apk',
  buildInfo: 'latest.json',
} as const;

/**
 * Resolves the base URL of the published installers without trailing slashes.
 */
export function getDownloadsBaseUrl(): string {
  const configuredUrl = import.meta.env.PUBLIC_DOWNLOADS_BASE_URL || DEFAULT_DOWNLOADS_BASE_URL;
  return configuredUrl.replace(/\/+$/, '');
}

export function getWindowsDownloadUrl(): string {
  return `${getDownloadsBaseUrl()}/${DOWNLOAD_FILES.windows}`;
}

export function getAndroidDownloadUrl(): string {
  return `${getDownloadsBaseUrl()}/${DOWNLOAD_FILES.android}`;
}

export function getBuildInfoUrl(): string {
  return `${getDownloadsBaseUrl()}/${DOWNLOAD_FILES.buildInfo}`;
}
