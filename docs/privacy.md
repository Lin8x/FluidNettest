# Privacy

FluidNettest doesn't collect anything about you. There's no telemetry, analytics, ads or
tracking, and no account is needed.

## What leaves your device, and only when

| What | When | Where to |
| --- | --- | --- |
| A request for the latest release metadata | Once a day if update checks are on (Settings > About and updates) | GitHub. No ID, no data about you; your IP address is visible to GitHub as with any web request |
| Downloads of updates | When you update | GitHub |
| Your engagements, end to end encrypted | Only if you turn on sync | The server you chose, which can't read them |
| The tool and its arguments (for example a host to scan) | Only when a tool runs on your Agent | Your own server |
| The addresses a schedule checks, and the answers | Only for schedules you set to run on your Agent | Your own server, readable there. It deletes each answer once an app has it, and the schedule when you turn it off or delete the project |
| The checks you run | When you run them, or when a schedule you turned on does | The hosts you scan; DNS-over-HTTPS lookups go to the resolver you pick; Whois goes to rdap.org and the registries |
| Your engagements | Only to backup destinations you add | Those destinations |
| Release metadata, from the server | Every 6 hours unless `FNT_UPDATE=off` | GitHub |

## On your device

Engagements (encrypted, see [encryption.md](encryption.md)), local backups, settings and the sync outbox are stored on the device (app data folder, or
the browser's storage). Passwords and tokens for backup destinations are kept in a file only your
user can read (desktop) or in the browser's local storage (web). Logs stay on the device and are
scrubbed of addresses, emails, tokens and home folder names. **Copy diagnostics** in
*About and updates* copies only versions, platform and settings, for you to paste into an issue.

## On a sync server

The server stores your account name, a hash of your password (Argon2id), a hash of each device's
token with its name and last-seen time, and your engagements' change history, end to end encrypted:
whoever runs the server sees which records change and when, not what's in them. With the Agent, the
server's log records who ran which tool against which target. Schedules that run on the Agent are the
exception to the encryption: it has to know which addresses to check, and holds the answers (for a
capture, the start of up to 20,000 packets) until an app fetches them. Remove your account with `fluidnettest-server user delete <name>`, which also
deletes everything synced to it.

## Crash reports

There's no automatic crash reporting. If something goes wrong, **Copy diagnostics** and a
prefilled GitHub issue are there for you to send, if you choose to.
