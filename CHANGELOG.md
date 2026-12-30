# Changelog

All notable changes to FluidNettest are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.10.0] - 2026-12-30

### Added
- Intel opens on Everything: one record for each device, website, person, account and file, put together from what every tool found, with its problems, its sources and who looks after it. Port scans, Find devices, TLS, DNS, web, ping, Wi‑Fi and the other tools now all save what they find there
- Map: a network diagram made by itself from the same records, with an org chart of the people. It's locked until you choose Edit map; then drag things on a grid (or off it), draw, move and delete connections, and add what a scan can't see. Tidy up straightens your arrangement, Auto layout starts over, and undo keeps 1,000 steps, also after a restart
- Every connection says whether it is confirmed or assumed, and To check asks about the assumed ones. What you set is never changed by a scan
- Who has what, What's leaking and Someone leaving: who looks after and can get into what, what outsiders can learn about the company, and a checklist for when a person goes
- Find accounts by name opens each social network's own search in your browser, and you save the right profile. Nothing is scraped or signed in to. Read a file shows what is inside documents, photos, video, sound and email
- Unusual traffic: captures are checked for things to be aware of, such as logins in clear text, a changed router address or a device that calls out at a steady beat, with what could be harmless and what to do
- Schedules: every tool that adds to Intel or Findings can run by itself, all at once or at its own times, and tells you what changed. Set it in Schedules or on the tool. They follow the project's scope, network and the end date of the client's permission
- Schedules can run on your Agent while the app is closed. The results arrive when you open the app. This needs the server from this version
- Export the map as a picture, drawing, draw.io diagram or table, with addresses and names hidden if you want, or put it in the report. Reports can be made on a schedule
- A Network map card on Overview

### Changed
- Timeline shows every run, change and problem by day. Analysis says what stands out and what nobody has looked at yet
- Findings shows who fixes each one, and Check again marks the ones that look fixed for you to confirm
- Entities and Graph in Intel are now Everything and Map. What you had is still there

## [0.9.0] - 2026-12-29

### Added
- History: every port scan, Find devices, server audit, Intel playbook and tool run in a project is listed with its results, also after you close the app. Open it from Overview, Scan, Tools or the search, find a run by target, tool or result, and open it to see what it found or run it again. Each tool lists its own earlier runs under the results
- History keeps the last 200 runs of each project, on this device only. Checked passwords, factory passwords that worked, SSH commands, captured packets, and the body and sign-in details of HTTP requests are never saved in it
- A dot on a tab shows that something in it is running, and a message with Show appears when a scan or tool ends while you're somewhere else

### Changed
- Recent activity on Overview shows only the open project, and tapping a line opens its results. Activity from older versions moves to the project it belongs to when that's clear, without results
- Leaving a quick test asks whether to keep it when you ran anything in it
- Tabs remember the screen you had open in them, such as a tool or a device. Tap the tab you're on to go back to its start
- New builds for macOS, iPhone and iPad are paused. 0.8.0 stays available for them

### Fixed
- On Windows, the app icon fills its space instead of looking small on the desktop, in the taskbar and in the Start menu, and it's sharp in the title bar and taskbar at every display scale
- Switching to another tab or screen no longer loses anything: scans and tools keep running, and their progress, results and what you typed are there when you come back. This covers port scans, Find devices, every tool, server audits, SSH terminals, Intel, the Wi-Fi survey and half-filled forms
- On phones, the five tabs use the full width of the bar
- Results always go into the project a scan was started in, even when you open another project before it ends

## [0.8.0] - 2026-12-25

### Added
- Save all hosts after a port scan: one button on the results puts every host found into the project's devices, with its open ports and a login entry to fill in later. Undo takes them out again, and devices you already have keep their name and notes. On iPhone, Discover and Port scan save all hosts to the engagement

### Fixed
- Changes made just before you leave the app are saved right away

## [0.7.2] - 2026-12-25

### Fixed
- Projects, settings and saved passwords are saved on Android again

## [0.7.1] - 2026-12-24

### Changed
- New app icon: a radar scope with one contact in red replaces the magnifier, on every platform and in all eight versions
- The Lagoon icon is now Forest, in green, because the default icon is teal. If you had picked Lagoon, you get Forest

## [0.7.0] - 2026-12-24

### Added
- New app icon: a magnifier over a network with the problem in red, in a macOS Big Sur-style 3D look, drawn for every platform and size, with themed, dark and tinted versions for phones and an Android TV banner
- Pick your app icon in Settings, General: the default, dark, light, minimal and four colors. Android and iPhone switch the Home screen icon; Mac, Windows and Linux change the Dock or window icon while the app is open; the web app changes the browser tab. Each platform says what it can't switch
- Colored icon tiles for tools, settings and projects, with one color per section, also on iPhone
- Pictures for devices (router, computer, phone, printer, server, TV and more) and for empty screens
- Linux packages install the icon at every size, plus scalable and symbolic versions
- Icon standard (`docs/icons.md`) and `./scripts/icons.sh`, which exports every icon from the layered sources in `design/icons/`

### Added
- The Loupe app icon on every platform, an App icon setting, colored tiles and device pictures
- Four refined takes on Loupe, the icon Dan chose
- Add the Big Sur icon standard, twelve app icon concepts and the export script

## [0.6.0] - 2026-12-22

### Added
- Wi‑Fi survey, opened from Tools: Nearby lists the networks around you with the router or device type recognized (access points, printers, phone hotspots), signal, band, channel, security and Wi‑Fi standard, with channel graphs and issues such as open or WEP networks and possible rogue copies
- Survey heatmaps from a phone: pick a site and floor, add a photo or file of the floor plan (or use a grid), set the scale, then tap where you stand or walk and tap turns. 14 views, including signal, backup signal for roaming, signal to noise, interference, bands, standards, link rate and, with "Speed test at each point", download, upload, latency, jitter and loss. A threshold slider, only-problems view, colour-blind safe colours, compare two surveys, and issues you can add to findings
- Predictive planning: draw walls by material, place access points from generic models, see predicted coverage for each band, "Suggest access points" for a coverage target with channels that don't overlap, and start a plan from a survey
- Wi‑Fi reports with the heatmaps and sections you pick: HTML (print to PDF), Markdown, CSV of points, or saved to the project notes
- Tools grouped by category (Wireless, Traffic, Reachability, Web and TLS, DNS and domains, Passwords and vulnerabilities, Measure and calculate), with Packet capture and Wi‑Fi survey as big tiles. Five project tabs: Overview, Scan, Tools, Intel and Findings
- New tools: traceroute, speed test against your own Agent, VPN and DNS leak test, password breach check (only a hash prefix leaves the device), passive recon, default passwords, known vulnerabilities (built-in rules for well-known flaws and an NVD lookup), Bluetooth scanner with tracker detection, channel advisor, and a ruler that saves measurements to the project
- Android: Wi‑Fi scan, Bluetooth LE scan, cellular info (LTE, 5G, WCDMA, GSM) and an NFC tag reader, asking for each permission when it's first needed
- iPhone and iPad: traceroute, speed test, leak test, known vulnerabilities, default passwords, password breach check, Bluetooth scanner and an AR ruler with ARKit. Wi‑Fi survey isn't on iPhone because iOS doesn't let apps list nearby networks
- Server: speed test endpoints for the Agent (`/api/v1/agent/speed/down` and `/up`)

### Added
- Wi-Fi survey and planning, tools by category, and the planned tools

### Fixed
- Link libc on every Unix so traceroute builds for macOS and iOS
- Clear the two clippy errors in the capture tunnel test

## [0.5.0] - 2026-12-21

### Added
- Adaptive layout: the app picks its layout from the window's width and height, on every platform, and switches live as the window changes. Narrow and tall windows get the phone layout (bottom tabs, bottom sheets, bigger touch targets); medium and short windows a side rail; wide ones the full sidebar with list and detail side by side; very wide ones more room at a readable width. Short windows shrink the bars and headers, and very short ones hide decorations first. Switching keeps the open screen, scroll position and anything being typed, and is instant with Reduce motion
- The on-screen keyboard no longer covers what you're typing: the tab bar steps aside and sheets fit above it
- iOS and iPadOS: the same breakpoints, and the tab bar becomes a sidebar when there's room (iOS 18)
- Layout tests: every screen at six window shapes and a drag from full screen to phone size and back, with screenshots

### Fixed
- The Intel tab no longer fails to open in a new project or a quick test

### Added
- Adaptive layout that follows the window in width and height

## [0.4.0] - 2026-12-18

### Added
- Intel tab: an OSINT and intelligence workspace in every project, with a relationship graph you can view as of any date, entities with sources and confidence grades, playbooks that only collect inside the scope and the rules of engagement, a timeline, possible findings, contradictions, MITRE ATT&CK coverage and an optional local assistant
- Intel engine and data model: collection gated by scope and rules of engagement, certificate logs, site crawl, document metadata, email pattern, breach exposure, duplicate finder, provenance with SHA-256 and Admiralty grades, report section and STIX export

### Added
- Intel tab with graph, entities, collect, timeline and analysis
- Engine and data model for the Intel module

## [0.3.0] - 2026-12-14

### Added
- Live capture on Android through the VPN slot, no root
- Live packet capture on Linux desktop and the Agent

### Fixed
- Scan results no longer crash the app when a port sends no banner

## [0.2.0] - 2026-12-07

### Added
- Camera permission for scanning pairing QR codes
- MacOS and Windows server downloads
- Write the changelog and pick the version from Conventional Commits
- Find nearby, the server announces itself and apps list it
- QR codes for pairing and two-step setup, scan to link
- Seal saved SSH passwords, keys and backup credentials under the app lock
- Link devices with pairing codes, two-step sign-in settings
- Two-step sign-in, one-time pairing codes, sign out other devices
- App lock with a PIN or password that also protects the workspace
- Linux .deb, .rpm and tarballs with a hardened systemd service
- Add status.sh, start releases from a clean main, Releases button
- Use 64 MiB Argon2id on phones and in browsers

### Fixed
- Open Settings with no projects; update browser tests for the projects-first UI
- Pass the GPG passphrase on a file descriptor, keep debug files out

## [0.1.2] - 2026-12-06

### Changed
- A new layout, projects first. The app opens on Projects; inside a project there are five tabs
  (Overview, Scan, Capture, Tools, Findings), at the bottom on phones and in the sidebar on
  wider screens. Every other screen is one step from a tab, and Android's back button goes to
  the previous screen. Tools are a searchable list.
- Port scans have their own screen: pick a target in one tap (your router, this device, your
  whole network, saved hosts, recent targets) and a preset (Quick, Web, Remote access,
  Databases, IoT and cameras, Full, Custom). Results are grouped by host, explain risky ports in
  plain words, and link straight to the TLS check, website review or the service in a browser.
- Ranges like 192.168.1.0/24 and 10.0.0.1-20 now work as port scan targets.
- The first scan in a project with no scope asks once and adds your network to the scope,
  instead of asking before every scan.
- Bigger text and touch targets on phones; wide tables scroll inside themselves.

### Added
- Projects screen, built for dozens of projects: search by name, client, IP or range (an IP
  finds the project whose scope holds it), filter chips (pinned, clients, home, servers,
  archived), sort, pins, and pin, rename, duplicate, archive, export and delete from each
  project's menu. New projects start from a template (my home network, client engagement,
  servers, blank). A banner opens the project your current network belongs to.
- Quick test: an empty project that isn't saved. Leaving it asks whether to keep it as a project
  or discard it.
- Overview tab: scope, your network (local and public IP, gateway, DNS, Wi-Fi or Ethernet,
  interfaces), devices and saved logins in one list, alerts that open the device or finding
  they're about with actions on them (name it, it's mine, scan), and recent activity.
- Devices are kept per project, with your own name and notes for each (your name is shown
  everywhere, the hostname stays underneath), known or unknown, and identity: the IP now, MACs,
  hostnames and any address you link to it. A device is followed by MAC or hostname when its IP
  changes, so your name and notes move with it. Forget a device to clear your name, notes,
  links and login (findings stay). Add a device by address from the Overview, and add a login
  for it prefilled.
- Capture tab: open .pcap and .pcapng files and inspect them in the app, on every platform.
  Wireshark-style display filters (dns, ip.addr == x, tcp.port == 23, &&, ||, !), decoded layers
  (Ethernet, ARP, IPv4, IPv6, TCP, UDP, ICMP, DNS, TLS server names, HTTP), a hex view, follow
  stream, conversations and protocol shares. Logins sent in clear text (Telnet, FTP, HTTP basic
  auth and others) are flagged and can be added to findings with the packets as evidence.
- Settings are grouped into categories (this project, general, notifications and background,
  Agent and sync, backups, security and privacy, integrations, about) with search across all of
  them, two panes on wide screens, and a gear on every screen.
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
