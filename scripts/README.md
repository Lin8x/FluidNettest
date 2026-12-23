# Dev scripts

Plain bash scripts for testing and releasing. Run them from anywhere.

| Script | What it does |
| --- | --- |
| `./scripts/run.sh [--web\|--release]` | Run the app straight from the source: the desktop app (default), the browser version, or an optimized desktop build |
| `./scripts/setup.sh` | Install npm dependencies |
| `./scripts/dev.sh [app\|web\|server\|android\|ios]` | Run with hot reload: the desktop app (default), the browser version, the sync server, or a phone app |
| `./scripts/doctor.sh` | Check the toolchain: Node, Rust, Docker, WebKitGTK, Android SDK/NDK and Java, Xcode, gpg, Playwright and release signing |
| `./scripts/test.sh [name\|all] [--watch]` | Run the tests, optionally filtered; `all` adds the server and browser tests (including the layout test at six window shapes, screenshots in `release/layout/`) |
| `./scripts/lint.sh` | Type check, Svelte check, `cargo fmt --check` and `clippy` |
| `./scripts/format.sh` | Format the Rust code (`cargo fmt`) |
| `./scripts/check.sh [--fast]` | Everything CI checks (types, tests, build, Rust fmt/clippy/tests) |
| `./scripts/build.sh [web\|app\|deb\|rpm\|appimage\|dmg\|msi\|nsis\|release\|server\|docker\|android\|ios\|ios-xcode]` | Build the web app, installers, the server, the image or the phone apps |
| `./scripts/android.sh`, `./scripts/ios.sh` | Set up and build the Android and iOS projects |
| `./scripts/android-test.sh [--no-build] [--full] [--avd NAME] [--headless] [--stop]` | Open the Android emulator in a window, build the app for it (just its CPU type) while it boots, install and open it, then run the CI launch check; results in `release/android-test/` |
| `./scripts/mockup-status.sh [name...]` | Show which UI mockups in `mockups/` are current, draft, superseded or stale (exits 1 if any is stale); see [mockups/README.md](../mockups/README.md) |
| `./scripts/icons.sh [list\|mockup\|--try NAME [--out DIR]]` | Export the app icon to every size, format and variant from `design/icons/`; `--try` exports any concept to `release/icons/` without touching the app; see [docs/icons.md](../docs/icons.md) |
| `./scripts/size.sh` | Show the web bundle size |
| `./scripts/server-packages.sh [--out DIR] [--from DIR]` | Build the Linux server tarballs, `.deb` and `.rpm` (amd64, arm64) from the image's static binaries |
| `./scripts/server-native.sh [--out DIR]` | On macOS or Windows: build the server zip (with the web app) and health-check it |
| `./scripts/docker.sh [up\|pull\|down\|logs\|test]` | Run or smoke-test the container |
| `./scripts/backup-it.sh [--keep]` | Test S3, WebDAV, SFTP and FTP backups against servers in Docker |
| `./scripts/version.sh [x.y.z\|patch\|minor\|major]` | Show or set the version everywhere |
| `./scripts/release.sh [version] [--dry]` | Ship a release in one step from a clean `main`: pulls (fast-forward only), checks, version bump, changelog, tag, push, waits for GitHub to build and publish it, then shows the status |
| `./scripts/status.sh [--json] [--no-fetch]` | Read-only overview: your checkout, main on GitHub, the latest release and its files, and what's waiting to be released |
| `./scripts/verify.sh FILE` | Check a release file against the signed `SHA256SUMS` |
| `./scripts/keys.sh` | Create the release, updater and Android signing keys (maintainers, once) |
| `./scripts/install.sh`, `install.ps1` | The one-line installers published with each release |
| `./scripts/clean.sh [--all]` | Remove build output (`--all` also removes `node_modules`) |
