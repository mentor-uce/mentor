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
