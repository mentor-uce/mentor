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
 
## Mobile Setup (Tauri Android)
 
Android reuses the SPA in `web/` and the shared native workspace in
`src-tauri/`. Mobile commands run from the repository root, like the desktop
ones.
 
### Mobile prerequisites
 
- Every desktop prerequisite listed above, including the Rust toolchain.
- [Android Studio](https://developer.android.com/studio) with these packages
  installed from **More Actions > SDK Manager**:
  - **SDK Platforms**: the latest stable Android SDK Platform.
  - **SDK Tools**: Android SDK Build-Tools, Android SDK Command-line Tools
    (latest), Android SDK Platform-Tools and NDK (Side by side).
- Java: the JetBrains Runtime bundled with Android Studio (`jbr`). A separate
  JDK installation is not required.
- A physical Android device with USB debugging enabled, or an emulator created
  from Android Studio.
 
See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for
the full Android requirements.
 
### Android environment variables
 
Tauri locates the Android toolchain through these user variables:
 
| Variable | Windows value |
| --- | --- |
| `JAVA_HOME` | `C:\Program Files\Android\Android Studio\jbr` |
| `ANDROID_HOME` | `%LOCALAPPDATA%\Android\Sdk` |
| `NDK_HOME` | `%ANDROID_HOME%\ndk\<installed version>` |
 
Set them from PowerShell and reopen the terminal afterwards:
 
```powershell
[System.Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[System.Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
$ndk = (Get-ChildItem "$env:LOCALAPPDATA\Android\Sdk\ndk" | Select-Object -Last 1).FullName
[System.Environment]::SetEnvironmentVariable("NDK_HOME", $ndk, "User")
```
 
Confirm that each variable prints a path:
 
```powershell
echo $env:JAVA_HOME
echo $env:ANDROID_HOME
echo $env:NDK_HOME
```
 
### Android Rust targets
 
```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```
 
`aarch64-linux-android` serves physical devices and `x86_64-linux-android`
serves the emulator. The remaining two targets complete the default multi-ABI
build.
 
### Mobile commands
 
Run these commands from the repository root:
 
```powershell
npm --prefix frontend run tauri -- info
npm --prefix frontend run tauri -- android init
npm --prefix frontend run android:dev
npm --prefix frontend run android:build
npm --prefix frontend run android:build:debug
```
 
| Script | Purpose |
| --- | --- |
| `android:dev` | Runs the SPA on a connected device or emulator with hot reload |
| `android:build` | Release build (APK and AAB); signed only when the signing variables are set |
| `android:build:debug` | Debug APK signed with the default Android debug key, installable on any device |
 
### Android endpoints (APK)

The installed APK runs the SPA from `http://tauri.localhost`, not from Vite. The
build scripts therefore do not use `web/.env` (its `localhost` URLs point at the
phone itself, which leaves the login screen on "Conectando..."). Copy
`.env.android.example` to `.env.android.local` and set the QA (or approved) HTTPS
API, Keycloak and Socket.IO endpoints, the same values as `.env.desktop.local`.
`android:build` and `android:build:debug` stop if they are missing or insecure,
and set the sign-in and sign-out return origin to `http://tauri.localhost`.

The environment the APK uses must allow that origin, exactly as for the desktop
build: Keycloak client `mentor-web` redirect URI and post-logout redirect URI
`http://tauri.localhost/*` and web origin `http://tauri.localhost`, and
`http://tauri.localhost` in the backend `CORS_ALLOWED_ORIGINS`.

To test a debug APK against the local Docker stack instead, run
`adb reverse tcp:8080 tcp:8080`, `adb reverse tcp:8081 tcp:8081` and
`adb reverse tcp:9092 tcp:9092`, and set `MENTOR_ANDROID_LOCAL_ACCEPTANCE=1` with
the loopback HTTP URLs shown in `.env.android.example`. Release APKs only allow HTTPS.

For a physical device on the same network, pass the host flag so Vite binds to the LAN address: `npm --prefix frontend run android:dev -- --host`.
 
`tauri info` reports the detected Android SDK, NDK and Java installations.
`android init` generates the native Android project from the shared
`src-tauri` workspace.
 
Before running on a physical device, confirm that it is listed as authorized:
 
```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" devices
```
 
If Windows reports a symlink privilege error during a mobile build, enable
**Developer Mode** in the Windows settings and run the command again.
 
### Android signing
 
Debug builds are signed automatically with the default Android debug key. Release builds are signed only when all the variables below are defined; otherwise the release APK is produced unsigned and cannot be installed.
 
| Variable | Meaning |
| --- | --- |
| `MENTOR_ANDROID_KEYSTORE_PATH` | Absolute path to the `.jks` keystore, stored outside the repository |
| `MENTOR_ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `MENTOR_ANDROID_KEY_ALIAS` | Alias of the signing key |
| `MENTOR_ANDROID_KEY_PASSWORD` | Password of the signing key |
 
Create a keystore outside the repository with the JDK bundled in Android Studio:
 
```powershell
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v -keystore "C:\keys\mentor-release.jks" -alias mentor-release -keyalg RSA -keysize 2048 -validity 10000
```
 
Define the variables in the current PowerShell session before running `android:build`:
 
```powershell
$env:MENTOR_ANDROID_KEYSTORE_PATH = "C:\keys\mentor-release.jks"
$env:MENTOR_ANDROID_KEYSTORE_PASSWORD = "<keystore password>"
$env:MENTOR_ANDROID_KEY_ALIAS = "mentor-release"
$env:MENTOR_ANDROID_KEY_PASSWORD = "<key password>"
```
 
`frontend/.env.example` lists the placeholders. Keystores (`*.jks`, `*.keystore`), packages (`*.apk`, `*.aab`) and `.env.*` files are ignored by Git; never commit them. In CI, store the values as repository secrets.
 
## CI Native Builds

`.github/workflows/native-build.yml` builds the Windows installer and the Android
APK against QA every time a Pull Request is merged into `qa`. It can also be started
by hand from **Actions > Native builds (.exe and APK) > Run workflow**.

| Job | Runner | Command | Artifact |
| --- | --- | --- | --- |
| `desktop` | `windows-latest` | `npm --prefix frontend run desktop:build` | `mentor-desktop-exe-<commit>` (NSIS `.exe`) |
| `android` | `ubuntu-latest` | `npm --prefix frontend run android:build:debug -- --target aarch64` | `mentor-android-apk-<commit>` (arm64 debug `.apk`) |

Download the files from the run summary page. They are kept for 7 days.

The endpoints come from the `qa` environment variables (Settings > Environments > qa),
the same ones used by the web deploy. No URL is written in the workflow.

| Variable | Required | Default |
| --- | --- | --- |
| `MENTOR_API_BASE_URL` | Yes | |
| `MENTOR_KEYCLOAK_URL` | Yes | |
| `MENTOR_SOCKET_ORIGIN` | No | Origin of `MENTOR_API_BASE_URL` |
| `MENTOR_SOCKET_PATH` | No | `/socket.io` |
| `MENTOR_KEYCLOAK_REALM` | No | `mentor` |
| `MENTOR_KEYCLOAK_CLIENT_ID` | No | `mentor-web` |

If a required variable is missing, the jobs are skipped with a warning. The APK is
a debug build signed with the default debug key so it installs on any phone; signed
release builds are handled separately.

### Download links (S3)

When both builds succeed, the `publish` job copies them to the landing bucket
(`S3_BUCKET_LANDING`) under `downloads/` with fixed names, so these links always
serve the latest QA build:

| File | Link |
| --- | --- |
| Windows installer | `<MENTOR_LANDING_URL>/downloads/mentor-windows-setup.exe` |
| Android APK | `<MENTOR_LANDING_URL>/downloads/mentor-android.apk` |
| Release manifest | `<MENTOR_LANDING_URL>/downloads/latest.json` (version, commit, date, size and SHA-256 per installer) |

It uses the same AWS settings as the web deploy (`AWS_REGION`, `AWS_ROLE_ARN`,
`S3_BUCKET_LANDING`, `CLOUDFRONT_DISTRIBUTION_LANDING`). The landing deploy
excludes `downloads/` from `aws s3 sync --delete`, so publishing the landing
page never removes the installers.

#### Verify a downloaded installer (MEN-180)

`latest.json` lists the SHA-256 of each installer. The publish job downloads the
public files again and fails if a hash does not match. To check a file by hand:

```powershell
# Windows (PowerShell)
(Invoke-RestMethod "<MENTOR_LANDING_URL>/downloads/latest.json").windows.sha256
(Get-FileHash .\mentor-windows-setup.exe -Algorithm SHA256).Hash.ToLower()
```

```bash
# Linux / macOS / Git Bash
curl -fsS <MENTOR_LANDING_URL>/downloads/latest.json | jq -r .android.sha256
sha256sum mentor-android.apk
```

Both values must be identical.
