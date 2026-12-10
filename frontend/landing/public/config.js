// Runtime configuration loaded before landing page hydration (MEN-32).
// Overwritten at container startup via /docker-entrypoint.d/40-generate-config.sh.
window.__MENTOR_CONFIG__ = Object.assign({}, window.__MENTOR_CONFIG__);
