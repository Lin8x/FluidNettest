# Changelog

All notable changes to FluidNettest are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- A new layout. Phones get a bottom tab bar (Network, Scan, Tools, Project, Settings) instead of
  a hidden menu; wider screens get a sidebar grouped the same way. Tools are a searchable list
  instead of a row of tab buttons, and Android's back button goes to the previous screen.
- Port scans have their own screen: pick a target in one tap (your router, this device, your
  whole network, saved hosts, recent targets) and a preset (Quick, Web, Remote access,
  Databases, IoT and cameras, Full, Custom). Results are grouped by host, explain risky ports in
  plain words, and link straight to the TLS check, website review or the service in a browser.
- Ranges like 192.168.1.0/24 and 10.0.0.1-20 now work as port scan targets.
- The first scan in a project with no scope asks once and adds your network to the scope,
  instead of asking before every scan.
- Bigger text and touch targets on phones; wide tables scroll inside themselves.

### Added
- The Network screen opens first and shows your network: local and public IP, gateway, DNS
  servers, Wi-Fi or Ethernet, network range and all interfaces, with copy buttons, plus the
  devices found on it. On Android the Wi-Fi name needs location access, asked for only when
  you tap "Show Wi-Fi name". The public IP comes from Cloudflare and can be turned off in
  Settings.

### Fixed
- Android: the menu opened as a see-through panel over the page, with its text on top of the
  page's text.
- Android: buttons stayed highlighted after being tapped.

## [0.1.1] - 2026-12-02

### Fixed
- Android: the app closed straight away on every launch. Code shrinking removed part of the
  background-task library (WorkManager) that it loads at startup. Shrinking is now off for the APK.
- Android: the top bar sat under the status bar; the app now stays clear of the status bar,
  navigation bar, notch and keyboard.
- The severity cards on the Overview no longer run off the edge of narrow phones.
- A browser or Android System WebView too old for the app now gets a message explaining how to
  update, instead of a blank page.

### Changed
- Every release is now installed and opened on Android 8 and Android 14 emulators before it is
  published, and the release stops if the app crashes or shows a blank screen.

## [0.1.0] - 2026-12-02

The first release.

### Added
- Toolkit: TCP ping, port scans with banners, DNS (system, custom server, DNS over HTTPS and TLS), TLS and certificate review with STARTTLS, website security review with a grade, HTTP requests, domain and email security (SPF, DMARC, DKIM, MTA-STS, TLS-RPT, CAA, DNSSEC), Whois/RDAP, subnet calculator and Wake-on-LAN.
- Discover: find devices without root through TCP probes, mDNS/Bonjour, SSDP/UPnP, the ARP table, reverse DNS and MAC vendors.
- Hosts: saved servers with an SSH terminal (desktop and Android) and host-key checks on first use; credentials stay in the system keychain and are never synced.
- Audits: read-only Linux server and Docker host audits over SSH, with a fix for every issue. Docker secrets are reported by name only.
- Engagements with a scope (CIDR, ranges, `*.domain`, exclusions) and a record of who authorized the test; active checks outside the scope ask first.
- Findings with evidence and its SHA-256, statuses, CWE and a CVSS 3.1 calculator; reports in Markdown, HTML, CSV and JSON.
- The Agent in the Docker image: run the tools from your server, admin-only by default, limited with `FNT_AGENT_ALLOW`, every run logged.
- End-to-end encrypted sync of engagements (Argon2id, XChaCha20-Poly1305) through your own server.
- A native SwiftUI app for iPhone and iPad sharing the Rust engine through UniFFI.
- Apps for Android, Windows, macOS and Linux, the web app files (PWA) with a localhost launcher, and the Docker image.
- Encrypted backups to many destinations, in-app updates with stable and beta channels, signed releases.
