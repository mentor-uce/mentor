// Runtime configuration loaded before the SPA bundle (MEN-29).
// Override `apiBaseUrl` at deploy time (e.g. via container entrypoint/Nginx)
// without rebuilding the Vite bundle. Leave unset in local dev to use
// `VITE_API_BASE_URL` or fallback cleanly to `/api/v1`.
window.__MENTOR_CONFIG__ = Object.assign({}, window.__MENTOR_CONFIG__);
