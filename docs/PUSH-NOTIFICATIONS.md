# Automatic match notifications — TestFlight pilot

1.5.0 configured the Apple App ID, APNs key and renewed EAS App Store signing profile.
The owner confirmed actual remote notification delivery on iPhone. Widget credentials are unchanged.
1.6.1 replaces the direct test sender in Settings with explicit opt-in for automatic score alerts.
Android remote delivery is not enabled.

## Architecture and consent

- The Expo token, favorite team IDs, selected event kinds and Turkish/English language are stored
  in a dedicated private MatchDial Postgres database; no account, name or contact details.
- A random per-installation 256-bit bearer is stored in the iOS Keychain and only its SHA-256 hash
  is stored by the server. Enrollment requires proof delivered to that installation via Expo push.
  The challenge expires after five minutes and is rate limited. No raw tokens or proofs are logged.
- The app remains opted in if a network operation is ambiguous, with clear status and a visible
  opt-out. A successful opt-out deletes the installation and unsent deliveries. A notification
  already in flight can still arrive. Users must open the app periodically to renew the 45-day lease.
- Updates sync favorites, alert types and language on change and foreground. Local foreground score
  alerts are suppressed when remote mode is selected; scheduled local kickoff reminders are distinct.
- The worker accepts only a signed GitHub Actions OIDC identity for this repo, main branch and
  update-matches.yml (schedule or manual dispatch). It uses that workflow's validated provider feed.
  It never accepts a caller-supplied message or arbitrary recipient.
- Only fresh ESPN/API-Football confirmed status/score observations generate transition events.
  First observations seed a baseline. Scores are described as updates, including corrections.
  Unique durable event/installation rows prevent normal duplicate sends. Reservations are committed
  before network I/O; ambiguous sends are not replayed. Tickets are not proof of device delivery.
  Receipts invalidate unregistered devices; accepted receipts indicate provider handoff, not display.
- The free-tier pilot is capped at 100 installations. Render cold starts and GitHub's existing
  ~15-minute polling window can delay or miss updates; not real-time goal alerts or guaranteed uptime.
  No synthetic match notification is sent to real users. No paid resources required.

## Deploy and test
- Render free Python web service, root push-server, health check /healthz (database readiness checked at startup; /readyz is diagnostic).
  Build: `pip install -r requirements.txt && python -m unittest -v`.
  Start: `python app.py && gunicorn --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120 app:app`.
  DATABASE_URL is set privately in Render only; never add it to source.
- Existing update workflow obtains a short-lived GitHub OIDC token; the authenticated tick runs only
  around fixture windows and is separate from fixture commit success. No persistent GitHub secret.
- In TestFlight: Settings > reminders > Match alerts when app is closed > Enable. Keep app open
  until the verification push arrives and the status is active. Verify favorites, alert kinds and
  opt-out. Then validate a real upcoming match, with app closed and screen locked, before public release.

## Live Activities 1.7

Only opted-in installations can register ActivityKit update tokens. Store APNS_PRIVATE_KEY, APNS_TEAM_ID and APNS_KEY_ID as Render service secrets, never in source. Use a production topic-scoped APNs key for MatchDial. The existing Expo key is independent. The verified fixture worker sends fresh score observations via HTTP/2; delivery is best effort at worker cadence, not a minute-by-minute score feed. Activities expire after eight hours; ending one removes its server registration. Local updates remain available without APNs.

Device acceptance: install TestFlight, enable automatic notifications, select a match within four hours, start Live Activity, wait for remote connection, lock the phone, verify a real score update and final result without reopening the app. Verify stop, opt-out and stale state; check the floating glass material on iOS 26 with reduced transparency both on and off.
