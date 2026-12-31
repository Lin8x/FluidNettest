<div align="center">

<img src="public/icon.svg" width="112" height="112" alt="FluidNettest logo">

# FluidNettest

**The network and security toolkit for IT, pentesters and homelabbers.**

Discover devices, scan ports, check TLS, DNS, web and email security, manage servers over SSH,<br>audit Linux servers and Docker hosts, and turn what you find into a report. No account, no telemetry.

**Discovery · port scans · TLS · DNS and DoH · web headers · SPF/DKIM/DMARC · Whois/RDAP · SSH terminal · server and Docker audits · findings, CVSS and reports · self-hosted Agent · end-to-end encrypted sync**

<a href="https://github.com/Lin8x/FluidNettest/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Lin8x/FluidNettest?label=release&color=17b08f&style=for-the-badge"></a> <a href="LICENSE"><img alt="Free and open source" src="https://img.shields.io/badge/free-open%20source-7b4fe0?style=for-the-badge"></a> <img alt="No account, no tracking" src="https://img.shields.io/badge/no%20account-no%20tracking-ff2d55?style=for-the-badge"><br><a href="https://github.com/Lin8x/FluidNettest/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/Lin8x/FluidNettest/total?label=downloads&style=flat-square"></a> <a href="https://github.com/Lin8x/FluidNettest/actions/workflows/ci.yml"><img alt="Tests" src="https://img.shields.io/github/actions/workflow/status/Lin8x/FluidNettest/ci.yml?branch=main&label=tests&style=flat-square"></a> <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/github/license/Lin8x/FluidNettest?style=flat-square"></a>

<br>

<a href="#android"><img src="docs/images/get-android.svg" height="56" alt="Get it for Android"></a> <a href="#windows"><img src="docs/images/get-windows.svg" height="56" alt="Get it for Windows"></a> <a href="#mac"><img src="docs/images/get-mac.svg" height="56" alt="Get it for macOS"></a><br><a href="#linux"><img src="docs/images/get-linux.svg" height="56" alt="Get it for Linux"></a> <a href="#iphone-and-ipad"><img src="docs/images/get-iphone.svg" height="56" alt="Get it for iPhone and iPad"></a> <a href="#docker-and-self-hosting"><img src="docs/images/get-docker.svg" height="56" alt="Run it with Docker"></a><br><a href="https://github.com/Lin8x/FluidNettest/releases"><img src="docs/images/get-releases.svg" height="56" alt="All releases and downloads"></a>

</div>

<br>

<p align="center">
  <img src="docs/images/card-1.webp" width="32%" alt="Every check, one place. Scans, certificates, DNS and more, kept together.">
  <img src="docs/images/card-2.webp" width="32%" alt="From a scan to a finding. Each problem, how bad it is and what to do about it.">
  <img src="docs/images/card-3.webp" width="32%" alt="Dark mode for late nights. The same engagement, easier on the eyes.">
  <br><sub>Sample data.</sub>
</p>

**Contents:** [Overview](#what-is-fluidnettest) · [Features](#features) · [Use it responsibly](#use-it-responsibly) · [Installation](#installation) ([Android](#android) · [Windows](#windows) · [Mac](#mac) · [Linux](#linux) · [iPhone and iPad](#iphone-and-ipad) · [Web app](#web-app-pwa) · [Docker](#docker-and-self-hosting)) · [Updating](#updating-and-uninstalling) · [Verifying downloads](#verifying-downloads) · [The Agent](#the-agent) · [Sync](#sync-between-your-devices) · [Backups](#backups) · [Why I made this](#why-i-made-this) · [Building from source](#building-from-source) · [Documentation](#documentation) · [Contributing](#contributing) · [Security](#security) · [License](#license)

<br>

# What is FluidNettest?


Something on the network is slow, or open when it shouldn't be, or you don't recognize it at all. Finding out why usually takes a handful of tools. One scans the ports, another reads the certificate, a third looks up the domain, and what you learned ends up in a text file you can't find a month later.

FluidNettest does those checks in one app and keeps the answers together, so a scan can turn into a finding, and the findings into a report. It runs the same on your phone, your laptop and your server, which means you can use whichever one you have with you.

<p align="center">
  <img src="docs/images/overview-light.png" width="860" alt="The overview of an engagement with findings by severity, in light mode (sample data)">
</p>

<br>

# Features


<p align="center">
  <img src="docs/images/how-it-works.svg" width="600" alt="A scan passes over four devices at home. Three are fine. The camera has an open door, and a card says how to fix it.">
</p>

It's for checking your own networks, not for breaking into others.

<table>
<tr>
<td width="50%" valign="top"><h3>📡 See who's on your network</h3>Every phone, TV and computer it can find.</td>
<td width="50%" valign="top"><h3>🚪 Find open doors</h3>See what each device leaves open.</td>
</tr>
<tr>
<td width="50%" valign="top"><h3>🌐 Check a website</h3>It gets a grade and a list of what to fix.</td>
<td width="50%" valign="top"><h3>✉️ Check your email setup</h3>See if others could fake your address.</td>
</tr>
<tr>
<td width="50%" valign="top"><h3>🖥️ Look over a server</h3>It reads the settings and changes nothing.</td>
<td width="50%" valign="top"><h3>📝 Keep your notes</h3>Problems, proof and fixes in one place.</td>
</tr>
<tr>
<td width="50%" valign="top"><h3>📄 Make a report</h3>Ready to print or send.</td>
<td width="50%" valign="top"><h3>📱 Use any device</h3>Phone, computer or browser.</td>
</tr>
</table>

<details>
<summary><b>See every feature</b></summary>
<br>

- **See what's on a network.** Find devices without root: TCP probes, mDNS/Bonjour, SSDP/UPnP, the ARP table and MAC vendors.
- **Check what they expose.** Port scans with banners, TLS and certificates, security headers, DNS, mail security, Whois/RDAP.
- **Look inside your servers.** An SSH terminal, plus read-only audits of a Linux server or a Docker host that list what to fix.
- **Keep it organized.** Each engagement has a scope, saved hosts, findings with evidence and CVSS, notes, and a report in Markdown, HTML, CSV or JSON.
- **Take it everywhere.** Android first, plus Windows, macOS, Linux, a native iPhone and iPad app, a web app, and a Docker Agent that runs scans from inside your network.

The toolkit covers the *categories* a security distribution is known for, built in and cross-platform, without bundling other tools. It's for checking and documenting, not breaking in: there are no exploits, password attacks or phishing tools.

**Discovery and reconnaissance**
- Host discovery on your own network or any range: TCP probes (a refused connection still means a live host), mDNS/Bonjour, SSDP/UPnP, ARP table, reverse DNS, MAC vendor lookup and a guess at the device type
- Port scans: common ports, lists or ranges, many hosts at once, service names and banners
- TCP ping with min/avg/max, Wake-on-LAN, subnet calculator for IPv4 and IPv6

**Names, web and mail**
- DNS lookups through the system resolver, your own server (router, Pi-hole) or DNS over HTTPS / TLS (Cloudflare, Google, Quad9)
- TLS review: protocol, cipher, ALPN, the full chain, expiry, trust, weak keys, STARTTLS for mail
- Website review with a grade: HTTPS redirects, HSTS, CSP, frame and content-type headers, cookies, server banners and the technology a site reveals
- HTTP requests with any method and headers
- Domain and email security: SPF, DMARC, DKIM selectors, MTA-STS, TLS-RPT, CAA, DNSSEC, name servers
- Whois through RDAP for domains, IP ranges and AS numbers

**Servers and containers**
- Saved hosts with an interactive SSH terminal (desktop and Android) and host-key checks on first use
- Read-only Linux audit over SSH: pending and security updates, reboot needed, SSH settings, firewall, listening services, failed units, accounts with UID 0, disk space and more
- Read-only Docker audit: privileged containers, host network and PID, Docker socket mounts, published ports, images, restart policies; secrets in environment variables are reported by name only, never their values
- Nothing is installed or changed on the server

**Engagements, findings and reports**
- A scope per engagement (CIDR, addresses, ranges, `*.domain`, exclusions); active checks outside it ask before they run, and you can record who authorized the test
- One click turns check results into findings, with evidence and its SHA-256, status (open, fixed, accepted, false positive), CWE and a CVSS 3.1 calculator
- Reports in Markdown, HTML (print to PDF), CSV and JSON; engagement files (`.fnt`) open on every platform
- Recent activity log of everything you ran

**Everywhere you are**
- The same engine (Rust) in every app, including the native SwiftUI app for iPhone and iPad
- A self-hosted Agent in the Docker image runs the tools from your server, for the browser, the iPhone, or remote networks
- Optional end-to-end encrypted sync of engagements between your devices through your own server
- Backups to as many places as you like, compressed and encrypted; in-app updates on every platform with stable and beta channels
- Works offline. No account, no telemetry, no crash reports unless you send one

</details>

<br>

# Use it responsibly

Only scan and audit networks and systems you own or have written permission to test. FluidNettest helps you stay inside the lines: every engagement has a scope, active checks outside it ask first, and the Agent can be limited to the networks you allow.

<br>

<a id="get-it"></a>

# Installation

Free. No account. No ads. File names stay the same in every release, so these links always get the newest version.

<p align="center">
  <a href="#android"><img src="docs/images/get-android.svg" height="60" alt="Get it for Android"></a>
  <a href="#windows"><img src="docs/images/get-windows.svg" height="60" alt="Get it for Windows"></a>
  <a href="#mac"><img src="docs/images/get-mac.svg" height="60" alt="Get it for macOS"></a>
  <a href="#linux"><img src="docs/images/get-linux.svg" height="60" alt="Get it for Linux"></a>
  <a href="#iphone-and-ipad"><img src="docs/images/get-iphone.svg" height="60" alt="Get it for iPhone and iPad"></a>
  <a href="#web-app-pwa"><img src="docs/images/get-web.svg" height="60" alt="The web app files"></a>
  <a href="#docker-and-self-hosting"><img src="docs/images/get-docker.svg" height="60" alt="Run it with Docker"></a>
  <br>
  <a href="https://github.com/Lin8x/FluidNettest/releases"><img src="docs/images/get-releases.svg" height="60" alt="All releases and downloads"></a>
</p>

Or with a package manager or app store:

<p align="center">
  <a href="#homebrew"><img src="docs/images/get-homebrew.svg" height="60" alt="Install with Homebrew"></a>
  <a href="#scoop"><img src="docs/images/get-scoop.svg" height="60" alt="Install with Scoop"></a>
  <a href="#android-obtainium"><img src="docs/images/get-obtainium.svg" height="60" alt="Get it with Obtainium"></a>
  <a href="#windows-stores"><img src="docs/images/store-winget.svg" height="60" alt="Coming soon to winget"></a>
  <a href="#windows-stores"><img src="docs/images/store-chocolatey.svg" height="60" alt="Coming soon to Chocolatey"></a>
  <a href="#linux-app-stores"><img src="docs/images/store-flathub.svg" height="60" alt="Coming soon to Flathub"></a>
  <a href="#linux-app-stores"><img src="docs/images/store-snap.svg" height="60" alt="Coming soon to the Snap Store"></a>
  <a href="#linux-app-stores"><img src="docs/images/store-aur.svg" height="60" alt="Coming soon to the AUR (Arch Linux)"></a>
  <a href="#android-fdroid"><img src="docs/images/store-fdroid.svg" height="60" alt="Coming soon to F-Droid"></a>
</p>

## Android

For Android 7 or newer. No root needed. Pick one:

<p align="center">
  <a href="https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest.apk"><img src="docs/images/get-github.svg" height="60" alt="Download the APK from GitHub"></a>
  <a href="#android-obtainium"><img src="docs/images/get-obtainium.svg" height="60" alt="Get it with Obtainium"></a>
  <a href="#android-fdroid"><img src="docs/images/store-fdroid.svg" height="60" alt="Coming soon to F-Droid"></a>
</p>

- **From GitHub:** download [`FluidNettest.apk`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest.apk) on your phone, open it, and tap **Install**. If your phone asks, allow installs from your browser. FluidNettest updates itself in **Settings → About and updates**.
- <a id="android-obtainium"></a>**With Obtainium:** open Obtainium, tap **Add app**, and paste `https://github.com/Lin8x/FluidNettest`. Or import [`obtainium.json`](packaging/obtainium/obtainium.json).
- <a id="android-fdroid"></a>**F-Droid:** coming soon. The metadata is ready and waiting to be accepted.

Check the signing certificate against [docs/android-cert.sha256](docs/android-cert.sha256), or look at **Settings → About and updates**, which checks it for you.

## Windows

For Windows 10 or 11 (x64 or ARM). Pick one:

<p align="center">
  <a href="https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Windows-x64-setup.exe"><img src="docs/images/get-github.svg" height="60" alt="Download the installer from GitHub"></a>
  <a href="#windows-command"><img src="docs/images/get-command.svg" height="60" alt="Install with one command"></a>
  <a href="#scoop"><img src="docs/images/get-scoop.svg" height="60" alt="Install with Scoop"></a>
</p>

- **From GitHub:** download [`FluidNettest-Windows-x64-setup.exe`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Windows-x64-setup.exe) (or [`arm64`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Windows-arm64-setup.exe)) and open it. It installs for you only, no administrator needed. It isn't code-signed yet, so Windows may warn you the first time: click **More info → Run anyway**.
- **Installer (.msi):** [`FluidNettest-Windows-x64.msi`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Windows-x64.msi), for IT departments and Group Policy.
- **Portable:** [`FluidNettest-Windows-x64-portable.zip`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Windows-x64-portable.zip). Unzip it anywhere, even a USB drive, and open **FluidNettest.exe**.
- <a id="windows-command"></a>**With one command:** open PowerShell and paste this. It checks the download against the signed checksums, installs for you only, and updates when you run it again.

  ```powershell
  irm https://github.com/Lin8x/FluidNettest/releases/latest/download/install.ps1 | iex
  ```

  To remove it: `& ([scriptblock]::Create((irm https://github.com/Lin8x/FluidNettest/releases/latest/download/install.ps1))) -Uninstall`
- <a id="scoop"></a>**With Scoop:** this repository is also a Scoop bucket:

  ```powershell
  scoop bucket add fluidnettest https://github.com/Lin8x/FluidNettest
  scoop install fluidnettest
  ```
- <a id="windows-stores"></a>**winget and Chocolatey:** coming soon (`winget install Lin8x.FluidNettest`, `choco install fluidnettest`).

## Mac

New macOS builds are paused, so these install 0.8.0, the last version for Mac.

For macOS 10.15 or newer, Apple silicon or Intel (one universal app). Pick one:

<p align="center">
  <a href="https://github.com/Lin8x/FluidNettest/releases/download/v0.8.0/FluidNettest-macOS.dmg"><img src="docs/images/get-github.svg" height="60" alt="Download the .dmg from GitHub"></a>
  <a href="#homebrew"><img src="docs/images/get-homebrew.svg" height="60" alt="Install with Homebrew"></a>
  <a href="#mac-command"><img src="docs/images/get-command.svg" height="60" alt="Install with one command"></a>
</p>

- **From GitHub:** download [`FluidNettest-macOS.dmg`](https://github.com/Lin8x/FluidNettest/releases/download/v0.8.0/FluidNettest-macOS.dmg), open it, and drag **FluidNettest** to **Applications**. It isn't notarized yet: the first time, open **System Settings → Privacy & Security** and click **Open Anyway**, or run `xattr -dr com.apple.quarantine /Applications/FluidNettest.app`.
- <a id="homebrew"></a>**With Homebrew:**

  ```bash
  brew install --cask lin8x/tap/fluidnettest
  ```
- <a id="mac-command"></a>**With one command:** checks the download first and installs to `~/Applications`. Run it again to update.

  ```bash
  curl -fsSL https://github.com/Lin8x/FluidNettest/releases/latest/download/install.sh | bash
  ```

## Linux

For x86_64 and aarch64 with WebKitGTK 4.1 (Ubuntu 22.04, Debian 12, Fedora 36 and newer). Pick one:

<p align="center">
  <a href="https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.deb"><img src="docs/images/get-deb.svg" height="60" alt="Download the .deb for Debian or Ubuntu"></a>
  <a href="https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.rpm"><img src="docs/images/get-rpm.svg" height="60" alt="Download the .rpm for Fedora or openSUSE"></a>
  <a href="https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.AppImage"><img src="docs/images/get-appimage.svg" height="60" alt="Download the AppImage for any Linux"></a>
  <a href="#linux-command"><img src="docs/images/get-command.svg" height="60" alt="Install with one command"></a>
</p>

- **From GitHub** (replace `x86_64` with `aarch64` on ARM):
  - **Debian or Ubuntu:** [`FluidNettest-Linux-x86_64.deb`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.deb), then `sudo apt install ./FluidNettest-Linux-x86_64.deb`
  - **Fedora or openSUSE:** [`FluidNettest-Linux-x86_64.rpm`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.rpm), then `sudo dnf install ./FluidNettest-Linux-x86_64.rpm`
  - **Any Linux:** [`FluidNettest-Linux-x86_64.AppImage`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.AppImage), make it executable and open it, or [`FluidNettest-Linux-x86_64.tar.gz`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Linux-x86_64.tar.gz) with nothing to install.
- <a id="linux-command"></a>**With one command:** checks the download, adds FluidNettest to your app menu with the `.fnt` file type, needs no sudo.

  ```bash
  curl -fsSL https://github.com/Lin8x/FluidNettest/releases/latest/download/install.sh | bash
  ```
- <a id="linux-app-stores"></a>**Flathub, Snap Store and the AUR** (`fluidnettest-bin`): coming soon. The packages are ready and waiting to be published.

## iPhone and iPad

A native SwiftUI app with the same engine as the other apps. New iPhone and iPad builds are paused, so these install 0.8.0, the last version for them. There's no App Store listing yet. Pick one:

<p align="center">
  <a href="#iphone-altstore"><img src="docs/images/get-altstore.svg" height="60" alt="Get it with AltStore or SideStore"></a>
  <a href="https://github.com/Lin8x/FluidNettest/releases/download/v0.8.0/FluidNettest-iOS-Xcode.zip"><img src="docs/images/get-xcode.svg" height="60" alt="Build it with Xcode"></a>
  <a href="#web-app-pwa"><img src="docs/images/get-web.svg" height="60" alt="Use the web app"></a>
</p>

- <a id="iphone-altstore"></a>**With AltStore or SideStore:** add this source. They install FluidNettest with your Apple ID and keep it updated and re-signed:

  ```
  https://raw.githubusercontent.com/Lin8x/FluidNettest/main/packaging/altstore/source.json
  ```
- **Build it yourself:** download [`FluidNettest-iOS-Xcode.zip`](https://github.com/Lin8x/FluidNettest/releases/download/v0.8.0/FluidNettest-iOS-Xcode.zip), open `FluidNettest.xcodeproj`, choose your team and press **Run**. The engine is prebuilt, so you only need Xcode. Step by step: [docs/BUILD-iOS.md](docs/BUILD-iOS.md).
- **Sideloading tools:** [`FluidNettest-iOS.ipa`](https://github.com/Lin8x/FluidNettest/releases/download/v0.8.0/FluidNettest-iOS.ipa) is unsigned, for Sideloadly and similar tools.
- **TestFlight and the App Store:** coming soon.

The iPhone app has the toolkit, Discover, findings and engagements. iOS limits apps more than other systems: pings are TCP pings, Bonjour/UPnP discovery and Wake-on-LAN need an Apple entitlement this build doesn't have yet, and SSH audits run on desktop, Android or the Agent.

## Web app (PWA)

[`FluidNettest-web.zip`](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-web.zip) has the web app's files. There's no FluidNettest website: unzip it and run `python3 serve.py` to use it on this computer at `http://localhost:8080`, then **Install app** in Chrome or Edge or **Share → Add to Home Screen** in Safari. Or copy the files to any static host you control. The Docker image serves the same app.

In a browser, FluidNettest looks up DNS and RDAP and keeps your findings and reports. Scans and audits need the desktop or Android app, or a connection to your [Agent](#the-agent).

## Docker and self-hosting

One small image serves the web app, the [Agent](#the-agent) and [end-to-end encrypted sync](#sync-between-your-devices). Images for amd64, arm64, armv7, armv6, 386, ppc64le and s390x, so a Raspberry Pi or a NAS works too.

```sh
curl -fsSLO https://raw.githubusercontent.com/Lin8x/FluidNettest/main/compose.yaml
docker compose up -d
```

Or without Compose:

```sh
docker run -d --name fluidnettest -p 8080:8080 -v fluidnettest-data:/data \
  --read-only --tmpfs /tmp --cap-drop ALL --restart unless-stopped ghcr.io/lin8x/fluidnettest:latest
```

Open <http://localhost:8080> and create the first account (it becomes the admin). For LAN discovery from the Agent, use the host's network: see the comment in [`compose.yaml`](compose.yaml). Health checks: `/healthz` and `/readyz`.

**Without Docker on Linux:** install the server as a hardened systemd service from a package (amd64 or arm64), or unpack the tarball (a static binary with no dependencies):

- [.deb (amd64)](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Linux-amd64.deb) · [arm64](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Linux-arm64.deb)
- [.rpm (amd64)](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Linux-amd64.rpm) · [arm64](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Linux-arm64.rpm)
- [tarball (amd64)](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Linux-amd64.tar.gz) · [arm64](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Linux-arm64.tar.gz)

```sh
sudo apt install ./FluidNettest-Server-Linux-amd64.deb   # or: sudo dnf install ./FluidNettest-Server-Linux-amd64.rpm
sudo systemctl enable --now fluidnettest-server
```

**macOS and Windows:** [FluidNettest-Server-macOS.zip](https://github.com/Lin8x/FluidNettest/releases/download/v0.8.0/FluidNettest-Server-macOS.zip) (Apple silicon and Intel, with a launchd agent) and [FluidNettest-Server-Windows-x64.zip](https://github.com/Lin8x/FluidNettest/releases/latest/download/FluidNettest-Server-Windows-x64.zip) (with `install-task.ps1`, which starts it at boot). See the [self-hosting guide](docs/self-hosting.md#without-docker).

Ready-made setups: [Portainer](packaging/portainer/templates.json), [Unraid](packaging/unraid/fluidnettest.xml), [TrueNAS SCALE](packaging/truenas/README.md) and [CasaOS](packaging/casaos/docker-compose.yml). [Full self-hosting guide →](docs/self-hosting.md)

## Updating and uninstalling

Every version updates from inside the app: **Settings → About and updates**. It checks once a day at a random time and tells you when there's a new version (you can have it install by itself instead, pick the **stable** or **beta** channel, or turn checks off). The Docker image only tells you; updating the container from the app is off unless you turn it on.

| Installed with | How it updates | How to remove it |
| --- | --- | --- |
| Android APK, Obtainium | In the app, or Obtainium | Like any app |
| Windows installer, .msi | In the app | **Settings → Apps** |
| Scoop | In the app, or `scoop update fluidnettest` | `scoop uninstall fluidnettest` |
| Homebrew | In the app, or `brew upgrade --cask fluidnettest` | `brew uninstall --cask fluidnettest` |
| .dmg | In the app | Drag it to the Trash |
| AppImage, .deb, .rpm, tar.gz | In the app | Delete the file, or remove the package |
| One command | In the app, or run it again | The same command with `--uninstall` |
| AltStore, SideStore | In AltStore or SideStore (the app tells you) | Like any app |
| Web app | Reloads with the new version | Remove it like any installed web app |
| Server .deb, .rpm | `sudo apt upgrade` or `sudo dnf upgrade` after downloading the new package | `sudo apt remove fluidnettest-server` (data in `/var/lib/fluidnettest` is kept) |
| Docker | Shows new versions; `FNT_UPDATE=auto` lets an admin update from the app | `docker compose down` (add `-v` to delete data) |

Your data is backed up before every update, and a failed update rolls back. [More about updating →](docs/updating.md)

<br>

---

<br>

## Verifying downloads

Every release has `SHA256SUMS` with the SHA-256 of every file, signed with the FluidNettest release key (`SHA256SUMS.asc`), an SBOM, and a container image signed with cosign (keyless, through GitHub Actions). The one-command installers and the in-app updater check these for you. To check a file yourself:

```sh
./scripts/verify.sh FluidNettest-Linux-x86_64.AppImage   # or any release file
```

The release key is **FluidNettest Releases &lt;lin8x.github@gmail.com&gt;**. Its fingerprint is in [SECURITY.md](SECURITY.md), on keys.openpgp.org and in the app's About screen, and the public key is [docs/release-key.asc](docs/release-key.asc). [How to check any download →](docs/verify.md)

## The Agent

The Docker image includes an Agent: it runs FluidNettest's tools (scans, discovery, TLS, SSH audits) from your server. The web app and the iPhone use it for checks a browser or iOS can't do, and it lets you test a remote network from inside it. Only admins can use it by default, every run is logged, and `FNT_AGENT_ALLOW` limits which networks it may touch. Sign in under **Settings → Agent and sync**. [Agent settings →](docs/self-hosting.md#the-agent)

## Sync between your devices

Engagements can sync between your devices through your own server. They're encrypted on your device with a key made from your sync passphrase (Argon2id, XChaCha20-Poly1305) before they're sent, so the server stores and relays data it can't read. Changes are saved locally first and sent when you're back online; when two devices change the same thing, the newer change wins and the other is shown so you can pick it. [How the encryption works →](docs/encryption.md)

The encryption uses well-known, reviewed building blocks, but FluidNettest itself has not had an independent security audit.

## Backups

Engagements are backed up on your device automatically, and you can add as many destinations as you like: a folder or drive, SMB/NFS, S3 and compatible storage, Google Drive, OneDrive, Dropbox, WebDAV, SFTP, FTP/FTPS, HTTP, or any rclone backend. Each has its own schedule and retention, can compress and encrypt, and every backup is test-restored before it's sent. Saved SSH passwords and keys are kept in your system keychain and are never synced. [More about backups →](docs/backups.md)

## Why I made this

The checks that people who look after networks do every week are spread over a lot of different tools, and few of them run on a phone. I wanted them in one app that somebody new to this could find their way around.

In 2022 a man told Tim Cook that he couldn't send his mum certain videos, because he had an iPhone and she didn't, and asked if Apple would fix it. Cook's answer was ["Buy your mom an iPhone."](https://www.npr.org/2022/09/08/1121756012/iphone-android-text-message-green-blue-tim-cook) Apple had already talked about this in private. Years before, one of its executives [wrote in an email](https://www.theverge.com/2021/4/9/22375128/apple-imessage-android-eddy-cue-emails-epic-deposition) that putting iMessage on Android would make it easier for iPhone families to give their kids Android phones. The green bubble was a decision, and it sells iPhones.

Samsung does its own version of this. It ran ads making fun of Apple for taking away the headphone jack, and when it took away its own, it [quietly took the ads down](https://appleinsider.com/articles/19/08/08/samsung-removes-ads-mocking-apple-after-removing-headphone-jack).

After a while you see it everywhere. Your phone or your app won't do some ordinary thing, and you assume it must be hard. Usually it isn't. Somebody worked out that they'd make more money if you couldn't. That bothers me, because tech is the one place where a person with an idea can make almost anything, and most people only ever get to see the fences. You should have some of that freedom too.

So I want there to be free, open source versions of the apps we use every day. They should be safe, with all the code out in the open so anyone can check it. You should be able to back them up, and they should feel good enough that you'd put them on your mum's phone. I build them with AI because that's the quickest way for me to get an app to that point, keep it free, and still add the things people ask for. If something is missing or broken, [tell me](https://github.com/Lin8x/FluidNettest/issues).

If you'd like to help me keep going, you can [support me on PayPal](https://paypal.me/parprogrammer) (@parprogrammer). The apps stay free either way.

<br>

## Building from source

```sh
./scripts/setup.sh          # tools and libraries
./scripts/doctor.sh         # checks your setup and says how to fix anything missing
./scripts/dev.sh            # the desktop app with hot reload (or: web, server, android)
./scripts/build.sh web      # or: app, deb, rpm, appimage, dmg, msi, nsis, server, docker, android, ios, ios-xcode
./scripts/test.sh           # the tests (all: also the engine, server and browser tests)
```

You need Node.js 20+, Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/). Android needs the Android SDK and NDK; iOS needs a Mac with Xcode and XcodeGen. More in [docs/building.md](docs/building.md) and [docs/development.md](docs/development.md).

## Documentation

| | |
|---|---|
| 📦 [Installation](docs/installation.md) | Every way to install it. |
| 🔄 [Updating](docs/updating.md) | How updates work on each platform. |
| 💾 [Backups](docs/backups.md) | Destinations, schedules, encryption and restoring. |
| 🏠 [Self-hosting](docs/self-hosting.md) | Docker, the Agent, sync, HTTPS and the admin CLI. |
| 🔐 [Encryption](docs/encryption.md) | Sync, backups and saved credentials. |
| 🧱 [Building](docs/building.md) | Build steps for every platform. |
| 📱 [Building for iOS](docs/BUILD-iOS.md) | The Xcode project, step by step. |
| 🛠️ [Development](docs/development.md) | The dev tool, releasing and the project layout. |
| 🔌 [REST API](server/openapi.json) | The server's API, including the Agent. |
| ✅ [Verifying downloads](docs/verify.md) | Checksums, signatures and the SBOM. |
| 🛡️ [Privacy](docs/privacy.md) | What the app sends, and where. |
| 📝 [Changelog](CHANGELOG.md) | What changed in each version. |

Built with <img alt="Rust" src="https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white"> <img alt="Svelte" src="https://img.shields.io/badge/Svelte-FF3E00?logo=svelte&logoColor=white"> <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white"> <img alt="Tauri" src="https://img.shields.io/badge/Tauri-24C8D8?logo=tauri&logoColor=white"> <img alt="Swift" src="https://img.shields.io/badge/Swift-F05138?logo=swift&logoColor=white"> <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white">

## Contributing

Everyone is welcome, and you don't have to write code to help.

| | |
|---|---|
| 🐛 **Report a bug** | [Open an issue](https://github.com/Lin8x/FluidNettest/issues/new?template=bug_report.yml). |
| 💡 **Suggest a check** | [Open an issue](https://github.com/Lin8x/FluidNettest/issues/new?template=feature_request.yml) with the check you'd like and why. |
| 🧑‍💻 **Write code** | Add a check or an audit rule, then open a pull request. |

Run `./scripts/setup.sh`, make your change, run `./scripts/test.sh`, and open a pull request. Please use documentation addresses (192.0.2.0/24, example.com) in screenshots and tests. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## Security

Found a security problem? Please report it privately, as described in [SECURITY.md](SECURITY.md). FluidNettest has no telemetry, no analytics and no automatic crash reports; update checks send nothing about you. [Privacy →](docs/privacy.md)

## License

FluidNettest is free and open source under the [Apache License 2.0](LICENSE). See also [NOTICE](NOTICE).

<div align="center">
<br>
<img src="public/icon.svg" width="40" alt=""><br>
<sub>Made for everyone who keeps networks running and safe.</sub>
</div>
