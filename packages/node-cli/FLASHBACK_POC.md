# Flashback command POC

Branch: `feature/flashback-poc`, based on `origin/master`.

Run `suitecloud account:flashback -i` to choose a saved authentication ID and a restore point. Relative time offers 10 minutes, 30 minutes, 1 hour, or a custom decimal duration in hours greater than zero and at most 48. You can also enter an exact timestamp. The last prompt shows the account ID, host, and whole-second UTC timestamp, and defaults to No.

The confirmation displays the current NetSuite account host time and the restore point in UTC. For example, at `2026-12-07T00:30:00+0000`, selecting 1 hour ago previews `2026-12-06T23:30:00+0000`. The CLI uses the HTTP `Date` header from a read-only HTTPS `HEAD /.well-known/openid-configuration` on the saved account host. It requests revalidation, requires a successful response with a valid GMT date, and rejects a positive cache age. It sends no credentials for this lookup. While awaiting confirmation it advances the sampled time using a monotonic clock. If the time lookup fails, relative submission stops. An explicit `--timestamp` with an offset works independently of this lookup.

Verified on December 6, 2026 for account `5358634`:

| Environment and discovery endpoint | Read-only result |
|---|---|
| [F](https://5358634.app.f.netsuite.com/.well-known/openid-configuration) | With the CLI running in the Los Angeles time zone, the UTC confirmation showed host time `19:49:49` and restore point `18:49:49` for **1 hour ago**. The tester canceled. |
| [Production](https://5358634.app.netsuite.com/.well-known/openid-configuration) | The public HEAD request returned HTTP 200, JSON media type and `Date: Sun, 06 Dec 2026 19:50:56 GMT`, with no `Age` header. The CLI accepted the host time. This check exercised only the clock lookup. |

The HTTP date can originate at the NetSuite web tier. NetLedger validates the recovery window against its application clock when it receives the restore. A possible future NetLedger enhancement is an authenticated, read-only Flashback response exposing the same UTC clock used for this validation, under the existing canary and access checks. This would give the CLI an application time with an explicit API contract.

For automation, supply the saved profile with `--authid`, its expected NetSuite account ID with `--account`, and one time option. The CLI checks that the two identify the same account before submitting the restore. Use `--minutesago 10` or `--minutesago 20` for short lookbacks, `--hoursago 1.5` for 90 minutes, or `--timestamp` for a fixed instant. The minutes flag accepts whole numbers from 1 through 2,880. Both relative options use the selected account host’s UTC clock and submit the resolved whole-second timestamp. When you enter 48 hours interactively, the CLI offers 47 hours 59 minutes and asks you to confirm the displayed timestamp. If it expires during confirmation or sign-in, choose a newer point. Non-interactive mode honors the supplied duration; at exactly 48 hours the point can expire in transit because the service checks the window on receipt.

```sh
suitecloud account:flashback --authid qa-admin \
  --timestamp '2026-11-04T10:00:00+0000' --account 1234567 --json
```

Use a freshly captured timestamp, replacing the example above. This restores the
entire eligible NSN ATP account database, including other changes after that time.
The saved authentication ID must use the Administrator role. The command refreshes
its credentials before submission and checks the explicit account confirmation.
It never prints the access token, accepts a host override, or retries the restore
POST. After an ambiguous response, reconcile the controller workflow before retrying.

The CLI sends `POST /api/internal/sdf/v1/environment/snapshots?action=restore`
with `restore-point-timestamp`. Use a whole second within the past 48 hours.
On HTTP 202, save the returned `operationId` outside the target account.
NetLedger binds the operation to the authenticated account and environment.
The UUID before the period is the controller workflow ID. NetLedger appends a signature that binds the workflow to the account, environment and restore purpose. After acceptance, the CLI prints the short workflow ID and the full signed `Operation ID` on its own line. For a standard auth ID, **Check progress** gives a ready-to-run status command containing the full operation ID. After an accepted interactive request, the CLI also shows its non-interactive submission equivalent with the exact UTC timestamp the user confirmed. Running that example submits a new restore.

```sh
suitecloud account:flashback:status --authid qa-admin --operationid '<operationId>' --json
```

The status command follows the restore by default. It checks immediately and waits 30 seconds between read-only lookups. Add `--interval 15` to check every 15 seconds or `--once` to fetch a single snapshot. In a terminal, a spinner runs during checks and between them. The first detected outage displays a yellow warning above the polling interval. The warning appears once per outage. Piped and JSON output omit animation. Ctrl+C stops the local monitor. To resume, run the same command with the full signed ID.

The CLI reports `PENDING` and `IN_PROGRESS`, then stops on `SUCCEEDED`, `FAILED`, or `CANCELED`. With `--json`, progress output is suppressed and the final reported state is printed as JSON. Monitoring exits with a failure code if the workflow fails or is canceled. With `--once`, a successful lookup returns the current state and exits successfully regardless of the workflow state.

Each attempt allows up to 30 seconds for authentication and the status request together. If the account is offline, NetSuite may be unable to report status. The monitor retries timeouts and recognized temporary network or service errors, including an OAuth `server_error` while the account’s database connections recover. When it needs a token, the monitor checks the saved authorization with account-specific OAuth introspection. During an F restore, discovery still returned HTTP 200 while OAuth reported an inactive token. If inspection returns the Java SDK’s ambiguous credential-check error, the CLI checks discovery on the saved host without credentials. A temporary HTTP error there makes the monitor wait. An HTTP 200 JSON response allows a browser-free token refresh attempt. Only the authenticated status request can report the workflow outcome. If the refresh requires a browser or two consecutive inspections report an inactive credential, the monitor asks you to reauthorize the selected profile separately when the account is online. Leave the terminal monitor running to resume automatically. In `--json` mode a sign-in requirement ends monitoring with an error so an unattended job can report it. With `--once`, the CLI reports the sign-in requirement immediately and exits. A timeout is retried in monitoring mode. An invalid receipt or denied permission also ends monitoring.

The lookup sends a read-only `GET /api/internal/sdf/v1/environment/operations/{operationId}`.
Possible states are `PENDING`, `IN_PROGRESS`, `SUCCEEDED`, `FAILED` and `CANCELED`.
Status requires a working OAuth session. An account taken offline during restore
may need to come back online before polling can resume. A status lookup never
submits another restore. The timestamp-based submission and status lookup were verified on F on December 6, 2026. Interactive and relative-time flows use the same endpoint.
