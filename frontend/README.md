# Mentor Frontend

The React SPA lives in `web/`; the Astro landing page lives in `landing/`.
The shared Tauri v2 native workspace lives in `src-tauri/`. Desktop and Android
use the same SPA and native workspace; no web source directory needs to move.

## Desktop Setup (Tauri)

### Prerequisites

- Node.js LTS and npm, using the committed package lockfiles.
- Rust stable managed by `rustup`, including Cargo.
- On Windows, the `x86_64-pc-windows-msvc` toolchain, Microsoft C++ Build Tools
  with the **Desktop development with C++** workload and a Windows SDK.
- Microsoft Edge WebView2 Runtime on Windows.
- On macOS, Xcode Command Line Tools. On Linux, the distribution-specific
  WebKitGTK 4.1 and native build dependencies listed in the
  [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

Check the development tools before starting:

```powershell
node --version
npm --version
rustup show active-toolchain
rustc --version
cargo --version
```

On Windows, select the MSVC toolchain if necessary:

```powershell
rustup default stable-msvc
```

The Node packages at this level provide the Tauri CLI/API and desktop commands.
The SPA keeps its existing dependencies and build configuration in `web/`.
From the repository root:

```powershell
npm ci --prefix frontend
npm ci --prefix frontend/web
npm --prefix frontend run tauri -- info
```

### Local backend and desktop development

Start the local backend using the setup documented in
[`backend/README.md`](../backend/README.md). Keep local secrets in ignored
environment files. The desktop application uses the same public API contract:

| Setting | Local development value |
| --- | --- |
| Development SPA origin | `http://localhost:5173` |
| REST API base URL | `http://localhost:8080/api/v1` |
| Public connectivity endpoint | `GET http://localhost:8080/api/v1/hello` |
| Keycloak base URL | `http://localhost:8081` |
| Keycloak realm / public client | `mentor` / `mentor-web` |
| Socket.IO | API origin, `/socket.io` path, `/mentor` namespace |

Set public SPA configuration in an ignored `frontend/web/.env.local` file:

```dotenv
VITE_APP_URL=http://localhost:5173
VITE_API_BASE_URL=http://localhost:8080/api/v1
VITE_KEYCLOAK_URL=http://localhost:8081
VITE_KEYCLOAK_REALM=mentor
VITE_KEYCLOAK_CLIENT_ID=mentor-web
VITE_SOCKET_ORIGIN=http://localhost:8080
VITE_SOCKET_PATH=/socket.io
```

The backend's explicit CORS origins must include the development SPA origin.
Access tokens remain in memory and are required for protected REST and Socket.IO
requests. The public hello endpoint requires no token.

Run these commands from the repository root:

```powershell
npm --prefix frontend run desktop:dev
npm --prefix frontend run build
npm --prefix frontend run test
npm --prefix frontend run desktop:build
```

`desktop:dev` starts Vite on port 5173 and opens the native Mentor window.
`desktop:build` builds the existing SPA before compiling the native application.
Web-only commands under `frontend/web` and the existing Docker build keep their
current entry points. Native capabilities, production CSP and installer settings
belong to the separate Desktop Build task group.

### Shared workspace and repository hygiene

Desktop setup establishes `src-tauri` before Android initialization. Mobile work
starts from the integrated setup commit and adds its own scripts and README
section while preserving the desktop configuration.

Rust `target/`, `node_modules/`, generated installers, Android build output,
environment files and signing material are local artifacts and must stay ignored.
Only source configuration, code, lockfiles and reviewed assets belong in git.

Native window and backend connectivity evidence is recorded only after an actual
local execution. A successful web build alone does not validate native startup.

### Native connectivity acceptance

The Windows acceptance check connects to the running Tauri application's own
WebView2 test endpoint. It verifies the native bridge, rendered SPA and the real
gateway adapter's HTTP 200 response from `/api/v1/hello`, including CORS.
It does not mock the API or substitute a separate browser for the native window.

Enable the loopback debugging endpoint only for this local development check:

```powershell
$previousBrowserArguments = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
$previousUserDataFolder = $env:WEBVIEW2_USER_DATA_FOLDER
try {
  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=9225 --remote-debugging-address=127.0.0.1"
  $env:WEBVIEW2_USER_DATA_FOLDER = "$env:TEMP\mentor-desktop-test-profile"
  npm --prefix frontend run desktop:dev
} finally {
  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $previousBrowserArguments
  $env:WEBVIEW2_USER_DATA_FOLDER = $previousUserDataFolder
}
```

From a second terminal at the repository root, run:

```powershell
npm --prefix frontend run desktop:verify
```

The check writes a WebView screenshot and JSON connectivity evidence under
`frontend/.desktop-evidence/`, which is ignored. Override the output location
with `MENTOR_DESKTOP_EVIDENCE_DIR` when collecting task evidence. The development
SPA and backend must already be running on the documented local ports. The
debugging arguments apply to the development process only and are not included
in the release configuration. See the
[official WebView2 testing guide](https://playwright.dev/docs/webview2).

## Desktop Packaging (Tauri)

Windows desktop packages use an NSIS installer for the current user. Administrator
access is not required for this install mode. The existing web build still writes
to `web/dist`; desktop packaging writes to `web/dist-desktop`.

1. Copy `.env.desktop.example` to `.env.desktop.local` in `frontend` and set the
   approved API, Keycloak and Socket.IO HTTPS endpoints. These values are public,
   bundled settings; never add passwords, client secrets or signing keys.
2. Run `npm run desktop:test`, `npm test`, then `npm run desktop:build`.
3. Find the installer under `src-tauri/target/release/bundle/nsis`. Keep installers
   outside Git. Install it and launch the installed Mentor application while Vite
   is stopped.

The wrapper reads `.env.desktop.local`, with process environment values taking
precedence. Missing or unsafe endpoints stop packaging. Each invocation generates
an ignored Tauri configuration with exact network origins for REST, Keycloak
frames/token calls and secure Socket.IO WebSockets. Local main-window capabilities
do not grant native access to remote identity-provider pages. No shell, filesystem
or native HTTP bypass is added. Bundled scripts use Tauri's CSP hashes/nonces;
arbitrary remote scripts and `unsafe-eval` remain blocked.

The packaged Windows origin is `http://tauri.localhost`. The build uses that origin
for both sign-in and sign-out return URLs. Before connecting an installed desktop
build to a shared environment, its owner must configure:

- Backend and Socket.IO allowed origins: `http://tauri.localhost`.
- Keycloak public client: Standard Flow enabled, PKCE S256, redirect URI
  `http://tauri.localhost/*`, post-logout redirect URI `http://tauri.localhost/*`
  and web origin `http://tauri.localhost`. No client secret belongs in the app.

CSP permissions cannot replace server-side CORS or Keycloak redirect allowlists.
Do not add broad origins or disable certificate validation to make requests pass.
The desktop task does not change shared backend/Keycloak environment configuration.

Windows-only capabilities, CSP defaults and installer settings live in
`src-tauri/tauri.windows.conf.json`; the shared Tauri configuration keeps its
existing mobile bootstrap behavior. Desktop release endpoint overrides are
generated by `desktop:build`. Android permission and network configuration remain
with the mobile task owner.

For an isolated local acceptance fixture only, set
`MENTOR_DESKTOP_LOCAL_ACCEPTANCE=1` alongside explicit loopback HTTP service URLs.
The same CSP generator then permits those exact local endpoints. This flag is
never needed for an HTTPS release and does not permit insecure remote hosts.

Icon source and regeneration details are in `src-tauri/icons/README.md`. Current
validation targets Windows x64; other desktop platforms require their own native
build and installer validation before being marked supported.

### Installed release acceptance

Launch the installed executable with an isolated WebView2 test profile and a
loopback-only debugging endpoint, following the same environment restoration
pattern in the native development acceptance section above. Stop Vite first.
Use port `9226` for the release acceptance CDP endpoint.

Provide `MENTOR_DESKTOP_TEST_PASSWORD` for a disposable `student.local` account
from the isolated fixture, then run `npm run desktop:verify:release`. Do not use a
personal account. Optional `MENTOR_DESKTOP_API_URL`,
`MENTOR_DESKTOP_IDENTITY_URL` and `MENTOR_DESKTOP_CDP_URL` must remain loopback
HTTP URLs. The fixture must allow the native origin as described above.

The check starts from a fresh unauthenticated app profile, verifies the rendered
installed SPA and active CSP, public REST 200, protected REST 401 without a token,
real PKCE S256 login, protected REST 200 with the token, the SPA's own hello
request and Socket.IO ping-pong. It also verifies that CSP blocks an unrelated
network destination and that sign-out returns to the native login page. Evidence
contains a synthetic-account screenshot and a JSON summary, never tokens or
passwords. Set `MENTOR_DESKTOP_EVIDENCE_DIR` to store it outside the repository.

The current backend does not yet implement academic catalog/profile features in
full; their existing 404/fallback displays are separate from desktop transport
acceptance. A locally validated installer does not prove that a shared environment
has provisioned the required CORS and Keycloak origin settings.
