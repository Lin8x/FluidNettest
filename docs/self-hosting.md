# Self-hosting

The FluidNettest server is one small program (`fluidnettest-server`, about 4 MB) that serves the
web app and, if you want, keeps your engagements in sync between your devices. The Docker image is that
program and the web files, nothing else: no shell, no package manager, about 8 MB.

Sync is optional. Everything in the app works without an account or a server.

## Run it

```sh
curl -fsSLO https://raw.githubusercontent.com/Lin8x/FluidNettest/main/compose.yaml
docker compose up -d
```

Open `http://<host>:8080`, then *Settings > Sync > Set up*. The server address is filled in;
create an account. The first account becomes the admin, and after that nobody else can sign up
(`FNT_SIGNUP`). On your other devices, sign in to the same server in *Settings > Sync*.

### Without Docker

**Linux (systemd).** Every release has `.deb` and `.rpm` packages and a tarball for amd64 and arm64
(`FluidNettest-Server-Linux-<arch>.{deb,rpm,tar.gz}`), built from the same static binary as the
image. The packages install:

| Path | What |
| --- | --- |
| `/usr/bin/fluidnettest-server` | The server |
| `/usr/share/fluidnettest/web` | The web app |
| `/usr/lib/systemd/system/fluidnettest-server.service` | A hardened service: its own throwaway user (`DynamicUser`), read-only system, no extra privileges |
| `/etc/fluidnettest/server.env` | Your settings (kept on upgrade) |
| `/var/lib/fluidnettest` | Your data (kept when you remove the package) |

```sh
sudo apt install ./FluidNettest-Server-Linux-amd64.deb     # Debian, Ubuntu
sudo dnf install ./FluidNettest-Server-Linux-amd64.rpm     # Fedora, RHEL, openSUSE (zypper)
sudo systemctl enable --now fluidnettest-server
journalctl -u fluidnettest-server -f                       # logs
```

Installing needs root because it sets up a system service; the server itself runs unprivileged.
The tarball has the same files and a `README.txt` with the copy steps, for other distributions.
Native installs don't update themselves: the server tells you about a new version, and you
install the new package over the old one (the service restarts on its own).

**macOS (launchd).** New macOS builds are paused; the last one is in
[0.8.0](https://github.com/Lin8x/FluidNettest/releases/tag/v0.8.0). Download `FluidNettest-Server-macOS.zip` (Apple silicon and Intel). Copy
`fluidnettest-server` to `~/.local/bin` and the `web` folder to `~/.local/share/fluidnettest/web`,
then load the included launchd agent for your user, no admin needed (steps in
[`io.github.lin8x.fluidnettest-server.plist`](../deploy/launchd/io.github.lin8x.fluidnettest-server.plist)).
The binary isn't notarized yet, so macOS asks once: right-click it › Open, or run
`xattr -d com.apple.quarantine fluidnettest-server`.

**Windows.** Download `FluidNettest-Server-Windows-x64.zip`, unzip it, and run
`install-task.ps1` in an elevated PowerShell. It copies the server to `Program Files`, keeps data in
`C:\ProgramData\FluidNettest Server` (readable only by the server and administrators) and starts
it at boot as a scheduled task under the low-privilege LOCAL SERVICE account, restarting it if it
stops. `install-task.ps1 -Uninstall` removes it and keeps the data. A native Windows service is
planned. SmartScreen may warn because the binary isn't code-signed yet.

**Anything else.** Run `FNT_WEB_DIR=/path/to/web FNT_DATA=/path/to/data fluidnettest-server`.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `FNT_PORT` | `8080` | Port to listen on |
| `FNT_LISTEN` | `0.0.0.0:$FNT_PORT` | Address and port, e.g. `127.0.0.1:8080` |
| `FNT_DATA` | `/data` (image), `data` | Where the database lives |
| `FNT_WEB_DIR` | `/web` (image) | The web app's files; without it only the API is served |
| `FNT_SYNC` | `true` | `false` turns off sync |
| `FNT_AGENT` | `true` | The Agent: signed-in admins can run FluidNettest's tools from this server. `false` turns it off |
| `FNT_DISCOVERY` | `true` | Announce the server on the local network so apps can *Find nearby* it (mDNS, UDP 5353) |
| `FNT_NAME` | the host name | The name shown in *Find nearby* |
| `FNT_AGENT_USERS` | `admins` | `all` lets every account use the Agent |
| `FNT_AGENT_ALLOW` | (any) | Comma-separated CIDRs the Agent may touch, e.g. `192.168.1.0/24,10.0.0.0/8`. Names are resolved first, then checked |
| `FNT_SIGNUP` | `first` | `first`: only the first account; `open`: anyone; `closed`: admins add accounts with the CLI |
| `FNT_TRUSTED_PROXIES` | (none) | Addresses or ranges of your reverse proxy, e.g. `172.16.0.0/12`. Only they may set `X-Forwarded-For` and the SSO header |
| `FNT_AUTH_HEADER` | (none) | Header with the signed-in user from your SSO proxy, e.g. `Remote-User` |
| `FNT_RATE_LIMIT` | `600` | API requests per minute per address (0 = no limit) |
| `FNT_RATE_LIMIT_AUTH` | `10` | Sign-in attempts per minute per address |
| `FNT_MAX_BODY_MB` | `16` | Largest request |
| `FNT_METRICS_TOKEN` | (none) | When set, `/metrics` needs `Authorization: Bearer <token>` |
| `FNT_UPDATE` | `notify` | `off`: no outbound requests; `notify`: show new releases; `auto`: admins can update from the app |
| `FNT_IMAGE` | `ghcr.io/lin8x/fluidnettest:latest` | Image name shown in update instructions |
| `FNT_WATCHTOWER_IMAGE` | `nickfedor/watchtower:latest` | Image that performs the update with `FNT_UPDATE=auto` |
| `FNT_CONTAINER` | the hostname | This container's name or ID, if you changed the hostname |

The old `docker-compose.yml` settings (read-only, `/var/cache/nginx` tmpfs, 64 MB) keep working.

## HTTPS

Put a reverse proxy in front and set `FNT_TRUSTED_PROXIES` to its address. Examples:
[Caddy](../docker/proxy/Caddyfile) (gets certificates by itself),
[nginx](../docker/proxy/nginx.conf), [Traefik](../docker/proxy/traefik.compose.yaml).
Browsers need HTTPS for the PWA and offline use on anything but `localhost`.

## Single sign-on

Run oauth2-proxy, Authelia, Authentik or similar in front, have it pass the user name in a header,
and set `FNT_AUTH_HEADER` to that header and `FNT_TRUSTED_PROXIES` to the proxy. The header is
ignored from any other address. *Settings > Sync* then shows **Sign in with single sign-on**, and
accounts are created on first sign-in (the first one is the admin). The examples above show the
forward-auth setup, commented out.

## Accounts, devices and backups of the server

```sh
docker exec fluidnettest /fluidnettest-server user list
docker exec -e FNT_PASSWORD='…' fluidnettest /fluidnettest-server user add sam
docker exec -it fluidnettest /fluidnettest-server user passwd sam
docker exec fluidnettest /fluidnettest-server device list sam
docker exec fluidnettest /fluidnettest-server device revoke sam <id>
docker exec fluidnettest /fluidnettest-server user reset-2fa sam    # locked out of two-step sign-in
docker exec fluidnettest /fluidnettest-server backup /data/backup.db   # consistent copy while running
```

People can see and sign out their own devices in *Settings › Agent and sync › Linked devices*,
including "Sign out all other devices".

### Linking more devices

Sign in once with a name and password, then link every other device with a **pairing code**: on a
linked device, *Settings › Agent and sync › Link another device* shows the address and a code like
`K7QM-4XRT`. On the new device, choose *Use a pairing code* and enter them with the same sync
passphrase. A code works once, for 10 minutes, and is stored only as a hash. Each device gets its
own token, so linking one never signs out another. The linked device also shows a QR code of the
same link (`fluidnettest://pair?u=…&c=…`) that the new device can scan where its browser has a
built-in QR reader (Chrome and Edge, Android); otherwise type it in.

### Find nearby

The server announces itself on the local network with mDNS/DNS-SD (`_fluidnettest._tcp.local`,
with its version and name; never codes or keys). In the desktop and Android apps, *Find nearby* on
the sign-in screen lists servers on the same network (private addresses only) and fills in the
address. It needs UDP 5353 and the server's port open on the LAN. In Docker it only reaches the
LAN with host networking (see `compose.yaml`). Turn it off with `FNT_DISCOVERY=off`; `FNT_NAME`
sets the name shown. Addresses found this way are plain `http://`, so the app warns you; prefer
your server's https address where you have one. The browser version can't search the network.

### Two-step sign-in

*Settings › Agent and sync › Two-step sign-in* adds a code from an authenticator app (TOTP,
6 digits, 30 seconds) to password sign-ins. Setup shows the key in groups of 4 and an
`otpauth://` link, then gives 10 one-time recovery codes (stored as hashes). Each code works once,
and one step of clock drift is allowed. Linked devices use their own tokens and are never asked
for codes. Turning it off needs the password and a code. If someone loses their phone and their
recovery codes, an admin runs `fluidnettest-server user reset-2fa NAME`.

Back up the `/data` volume (or the file the `backup` command writes). Everything else can be
recreated.

## The Agent

The Agent runs FluidNettest's tools (DNS, TLS, web review, ping, port scans, discovery, SSH and the
server and Docker audits) on this server. The web app and the iPhone app use it for checks they
can't do themselves, and it lets you test a network from inside it.

- Only admins can use it unless `FNT_AGENT_USERS=all`. Every run is written to the server log with
  the user, tool and targets.
- It can run schedules while the apps are closed (Tools > Schedules, Run on: Your Agent). The app
  sends the exact checks and times; the Agent never adds a target, never signs in to a device on a
  schedule, and stops at the end of the client's permission. Checks of a local network only run while
  the server has the same router as the project, so use `network_mode: host` for those. Answers wait
  in the database, at most 100 per tool and 64 MB per account, until an app fetches them.
- `FNT_AGENT_ALLOW` limits the networks it can reach. Tools can't audit the server itself
  (`via: local` is refused).
- To discover devices on your LAN (mDNS, SSDP, Wake-on-LAN), run the container with the host's
  network (`network_mode: host`). Port scans and the other checks work without it. No extra
  capabilities are needed: scans use ordinary TCP connections, not raw sockets.
- Packet capture on the Agent (the Capture tab, used by iPhone and the browser) needs a raw
  socket. The image runs as an unprivileged user, so add `user: "0:0"` to the service (Docker
  grants NET_RAW by default) and use `network_mode: host` to see your LAN rather than the
  container's own traffic. With the native Linux packages, the systemd unit is locked down, so
  allow it with `sudo systemctl edit fluidnettest-server`:

  ```ini
  [Service]
  AmbientCapabilities=CAP_NET_RAW
  CapabilityBoundingSet=CAP_NET_RAW
  RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_PACKET
  ```

  Without it, the Capture tab says what's missing.
- The API: `GET /api/v1/agent` lists the tools, `POST /api/v1/agent/tools/{name}` runs one with a
  JSON body. Both need a device token (`Authorization: Bearer ...`). See
  [openapi.json](../server/openapi.json).

## How sync works

Every change to an engagement becomes a small operation (one per changed field of the engagement, a
host, a finding or a note) with a hybrid logical clock timestamp. Its value is encrypted on the
device with your sync key ([encryption.md](encryption.md)), so the server only stores sealed values
in order. Operations wait in an outbox on the device, which survives restarts, until the server
confirms them. The newest change to a field wins, deleting is a tombstone so it syncs like any
change, and when two devices changed the same field while offline, the other value is kept under
*Settings > Agent and sync > Changes that clashed* so you can switch to it. Nothing is lost.

## Monitoring

- `GET /healthz`: the process is up. `GET /readyz`: the database answers. The image's healthcheck
  uses `fluidnettest-server healthcheck`.
- `GET /metrics`: Prometheus format (requests, rate-limited requests, failed sign-ins, operations
  pushed and pulled, accounts, devices).
- Logs are JSON lines on stderr.
- The API is described in [server/openapi.json](../server/openapi.json), also served at
  `/api/openapi.json`.
