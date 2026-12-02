FluidNettest as a web app (PWA)
===============================

These are the app's files. Nothing here contacts a FluidNettest website: there isn't one.

Run it on this computer
  1. Unzip this folder anywhere.
  2. Run:  python3 serve.py        (Windows: py serve.py)
  3. Your browser opens http://localhost:8080. Choose "Install app" in Chrome or Edge,
     or Share > Add to Home Screen in Safari, to use it like an app. It works offline.

Put it on your own server
  Copy every file to any static web host or folder served over HTTPS (nginx, Caddy,
  Apache, a NAS). Or run the Docker image, which serves these same files and adds the
  Agent and end-to-end encrypted sync: see docs/self-hosting.md in the repository.

In a browser, FluidNettest can look up DNS and registration data and keep your findings.
Port scans, discovery, TLS checks and server audits need the desktop or Android app, or
a FluidNettest Agent (the Docker image) that the browser connects to.

Check the download: SHA256SUMS and SHA256SUMS.asc on the release page (docs/verify.md).
