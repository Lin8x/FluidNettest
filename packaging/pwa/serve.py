#!/usr/bin/env python3
"""Serves FluidNettest from this folder on http://localhost:8080 (this computer only).

Browsers only allow offline apps (PWAs) on https:// or on localhost, so opening index.html as
a file doesn't work. Run this, open the address, and use "Install app" (Chrome, Edge) or
"Share > Add to Home Screen" (Safari). Needs only Python 3. Stop it with Ctrl+C.
"""
import functools, http.server, os, sys, webbrowser

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
here = os.path.dirname(os.path.abspath(__file__))
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=here)
handler.extensions_map.update({".webmanifest": "application/manifest+json", ".js": "text/javascript", ".wasm": "application/wasm"})
with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as s:
    url = f"http://localhost:{port}/"
    print(f"FluidNettest is at {url}  (Ctrl+C to stop)")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass
