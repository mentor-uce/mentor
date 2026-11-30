// Runtime configuration loaded before the SPA bundle (MEN-29 / MEN-30 / MEN-31).
// Override `apiBaseUrl`, `socketOrigin`, `socketPath`, `keycloakUrl`,
// `keycloakRealm`, or `keycloakClientId` at deploy time without rebuilding the
// Vite bundle. Leave unset in local dev to use `VITE_*` env vars and defaults.
window.__MENTOR_CONFIG__ = Object.assign({}, window.__MENTOR_CONFIG__);
