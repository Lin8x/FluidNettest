# Self-hosting

The FluidNettest server is one small program (`fluidnettest-server`, about 4 MB) that serves the
web app and, if you want, keeps your labs in sync between your devices. The Docker image is that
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

Without Docker, download the binary from a release (or `./scripts/build.sh server`) and run
`FNT_WEB_DIR=/path/to/web FNT_DATA=/var/lib/fluidnettest fluidnettest-server`.

## Settings

| Variable | Default | What it does |
| --- | --- | --- |
| `FNT_PORT` | `8080` | Port to listen on |
| `FNT_LISTEN` | `0.0.0.0:$FNT_PORT` | Address and port, e.g. `127.0.0.1:8080` |
| `FNT_DATA` | `/data` (image), `data` | Where the database lives |
| `FNT_WEB_DIR` | `/web` (image) | The web app's files; without it only the API is served |
| `FNT_SYNC` | `true` | `false` serves only the web app |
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
docker exec fluidnettest /fluidnettest-server backup /data/backup.db   # consistent copy while running
```

People can see and sign out their own devices in *Settings > Sync > Linked devices*.

Back up the `/data` volume (or the file the `backup` command writes). Everything else can be
recreated.

## How sync works

Each change in a lab becomes a small operation (one per changed field: a device's position, its
configuration, a link, a note) with a hybrid logical clock timestamp. Operations wait in an outbox
on the device, which survives restarts, until the server confirms them. The server only stores
each account's operations in order; devices pull what's new and merge it. The newest change to a
field wins, deleting is a tombstone so it syncs like any change, and when two devices changed the
same field while offline, the other value is kept under *Settings > Sync > Changes that clashed*
so you can switch to it. Nothing is lost.

## Monitoring

- `GET /healthz`: the process is up. `GET /readyz`: the database answers. The image's healthcheck
  uses `fluidnettest-server healthcheck`.
- `GET /metrics`: Prometheus format (requests, rate-limited requests, failed sign-ins, operations
  pushed and pulled, accounts, devices).
- Logs are JSON lines on stderr.
- The API is described in [server/openapi.json](../server/openapi.json), also served at
  `/api/openapi.json`.
