// Saved hosts: building SSH connections from the record and the credentials vault.

import { secrets } from "../backup/env";
import type { HostRec } from "../core/project";
import { app } from "./state.svelte";

export const secretId = (h: HostRec) => `host:${h.id}`;

export async function connOf(h: HostRec) {
  const id = secretId(h);
  return {
    host: h.address,
    port: h.port || 22,
    username: h.user,
    password: h.auth === "password" ? (await secrets.get(id, "password")) || null : null,
    privateKey: h.auth === "key" ? (await secrets.get(id, "key")) || null : null,
    passphrase: h.auth === "key" ? (await secrets.get(id, "passphrase")) || null : null,
    fingerprint: h.fingerprint || null,
  };
}

/** Trust on first use: remember the host key fingerprint after the first good connection. */
export function rememberFingerprint(h: HostRec, fp: string | undefined) {
  if (fp && !h.fingerprint) {
    h.fingerprint = fp;
    app.touch();
    app.toast(`Saved ${h.name}'s host key: ${fp}`, "info");
  }
}
