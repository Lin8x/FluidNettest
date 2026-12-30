# UI mockups

Clickable HTML prototypes of screens and flows, made and approved **before** the real UI is
built. They are references, not app code: nothing here is built or shipped. The full process
is in [CLAUDE.md](../CLAUDE.md#uiux-mockups-first-approve-before-building).

Run `./scripts/mockup-status.sh` before using any mockup as a reference. If it says a mockup is
stale, trust the real app instead, then update the mockup or mark it superseded.

## Mockups

| Mockup | What it covers | Status | Approved | Link |
| --- | --- | --- | --- | --- |
| [app-overview](app-overview/) | The whole app, projects first: current screens plus planned features; Draft 6 adds the screen-size switch, Draft 7 the Wi‑Fi survey and five tabs with Tools by category; Draft 8 saves all hosts after a scan; Draft 9 adds History and keeps scans running | approved | 2026-12-29 (Draft 9) | [Open](https://claude.ai/artifact/6mjoPLTpGwkeGvSrxfWGuA) |
| [security-linking](security-linking/) | App lock with a PIN or password, linking devices to your server (Find nearby, QR code, type it in), two-step sign-in on the server | approved | 2026-12-06 | [Open](https://claude.ai/artifact/LKxMMkJgPKthS47eJx5E7L) |
| [intel](intel/) | Intel: OSINT and intelligence workspace (graph, entities, collectors gated by scope and rules of engagement, timeline, analysis) | superseded by network-map | 2026-12-18 | [Open](https://claude.ai/artifact/CV6RFNT1AmDkiiJjkUWbwQ) |
| [wifi](wifi/) | Wi‑Fi tab: nearby networks with recognized routers, survey heatmaps, predictive planning, issues and reports; AR ruler in Tools | approved | 2026-12-22 | [Open](https://claude.ai/artifact/NF9RJUrTBbH9FjFL6iBqCo) |
| [app-icon](app-icon/) | App icon concepts to pick from, the App icon setting, colored section tiles, device avatars and empty states; the Scope radar is the icon | approved | 2026-12-24 (Draft 3) | [Open](https://claude.ai/artifact/A38azXP4A7FCxw7MKAikWL) |
| [network-map](network-map/) | Everything (what every tool found, one record per item) and Map (network diagram made from it, editable), both in Intel; Collect, Timeline, Analysis, Findings, Unusual traffic, Schedules; Overview card | approved | 2026-12-29 (Draft 19) | [Open](https://claude.ai/artifact/5y7EiG9U9qhuJ6itXzhgTB) |

## How it works

1. **Mock it up.** For a new or reworked screen, flow or layout, make `mockups/<name>/` with a
   plain `index.html`, one stylesheet and `app.js` (no framework). Simulate the screens,
   navigation, empty, loading and error states, and the key interactions (keyboard and touch
   where the app uses them). Use made-up people and data only.
2. **Publish and review.** Publish it as a Claude Artifact, share the link and say what to try.
   Change it from feedback and republish to the same link until it's clearly approved.
3. **Record the approval.** Set `status` to `approved` with the date, app version and commit,
   and note the decisions made. Add a row to the table above.
4. **Build the real screens** in the app's own stack, then list their files in `sources`.
5. **Keep it current.** When the real UI changes, update and republish the mockup (and move
   `commit` to the commit it now matches), or set `status` to `superseded` with
   `superseded_by`.

## mockup.json

```json
{
  "name": "network-home",
  "title": "Network home screen",
  "artifact": "https://claude.ai/artifacts/…",
  "status": "approved",
  "approved": "2026-12-06",
  "app_version": "0.1.1",
  "commit": "4b7f53e45185c47a5ab5495828dcd1abded3ed16",
  "sources": ["src/ui/views/Home.svelte", "ios/FluidNettest/**/Home*.swift"],
  "screens": ["Home", "Home (empty)", "Home (scan running)"],
  "superseded_by": null,
  "notes": [
    "Devices list first, port scan presets below it",
    "No onboarding carousel"
  ]
}
```

| Field | Meaning |
| --- | --- |
| `status` | `draft` (in review), `approved`, or `superseded` |
| `approved` | Approval date, `YYYY-MM-DD` |
| `app_version`, `commit` | The app version and commit the mockup was approved at, or last brought in line with |
| `sources` | Paths or globs (`**` works) of the real files it stands for; empty until they're built |
| `screens` | The real screens it stands for |
| `superseded_by` | The mockup that replaces it, when superseded |
| `notes` | Short notes on the decisions made |

`mockup-status.sh` calls an approved mockup **stale** when any file in `sources` changed since
`commit` (committed or not), a source glob matches nothing, or the approval date or commit is
missing. It also flags mockups approved over a year ago for a check against current platform
design conventions.
