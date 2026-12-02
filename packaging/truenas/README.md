# TrueNAS SCALE

TrueNAS SCALE 24.10 and later runs Docker Compose apps directly.

1. **Apps > Discover Apps > ⋮ > Install via YAML.**
2. Name it `fluidnettest` and paste [compose.yaml](../../compose.yaml).
3. To keep the data on a dataset, replace the `fluidnettest-data` volume with a host path, for
   example `- /mnt/tank/apps/fluidnettest:/data`, and give that dataset to UID/GID 65532
   (`chown 65532:65532 /mnt/tank/apps/fluidnettest`).
4. Open `http://<truenas-ip>:8080`.

TrueNAS updates the app when you click **Update** in the Apps list. Leave `FNT_UPDATE=notify` so
the app tells you when a new version is out.
