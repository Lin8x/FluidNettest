// Password breach check with Have I Been Pwned's k-anonymity range API: only the first five
// hex characters of the password's SHA-1 leave the device, and the match happens here.

export async function sha1Hex(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** How many times the range answer lists this hash's suffix (0 when it doesn't). */
export function countIn(range: string, suffix: string): number {
  for (const line of range.split(/\r?\n/)) {
    const [s, n] = line.trim().split(":");
    if (s?.toUpperCase() === suffix) return Number(n) || 0;
  }
  return 0;
}

export async function pwnedCount(password: string): Promise<number> {
  const h = await sha1Hex(password);
  const res = await fetch(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, { headers: { "Add-Padding": "true" } });
  if (!res.ok) throw new Error(`Have I Been Pwned answered ${res.status}. Try again in a moment.`);
  return countIn(await res.text(), h.slice(5));
}
