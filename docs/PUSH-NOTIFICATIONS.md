# Remote match alerts — requirements and release gate

MatchDial 1.5.0 enables the production APNs entitlement and adds an explicit iOS remote-delivery diagnostic. The Apple App ID and EAS production credentials were configured on 2027-01-02. The widget credentials are unchanged.
Scheduled favorite-team reminders (including scheduled kickoff) work even when the app is closed;
verified score/start/final alerts continue to require the app to be active. A scheduled kickoff is
not confirmation that the match actually started. No remote delivery infrastructure is deployed.

## Required Apple / EAS configuration
- Enable Push Notifications on the explicit App ID `com.kaplanmustafa.matchdial` in
  Apple Developer > Certificates, Identifiers & Profiles.
- Regenerate the app's App Store distribution provisioning profile and update EAS credentials
  (do not change the widget App ID, revoke shared keys, or expose credentials).
- Configure the APNs push key with Expo EAS. Remove the local-only entitlement plugin **only**
  when a new signed build has a matching entitlement. Test on a real iPhone.
- Confirm remote delivery in TestFlight, with the app terminated and screen locked.

Apple: https://developer.apple.com/help/account/provisioning-profiles/edit-download-or-delete-profiles/
Expo: https://docs.expo.dev/push-notifications/push-notifications-setup/

## TestFlight diagnostic
In Settings > reminders, tap Test remote notification. The diagnostic requests notification permission
and obtains the installation Expo token only on user action. It sends a fixed short message to that
token using Expo, with a one-minute local cooldown, a 60-second expiration and no match/user data.
It does not persist or display tokens or embed API secrets. An accepted Expo ticket is **not** proof
of device delivery. Confirm actual delivery on the iPhone; production closed-app verification remains
a release gate for the future automated alert system. Android remote notifications are not enabled.
The diagnostic is temporary and should be removed or moved behind the authenticated server before
public App Store release.

## Server design (not deployed)
- Private storage of opt-in installation tokens, selected team IDs, event kinds, language;
  authenticate installation changes and deletions; never commit tokens to the public repo.
- Register tokens only after explicit consent and a successful push credential setup. Provide
  disable/delete, handle token rotation and invalid token receipts.
- Use the already verified fixture-score feed to detect transitions. Store an idempotent
  event identifier and previous confirmed score per fixture. Do not notify on stale observations
  or first observation; score corrections are labelled score updates, not goals. Avoid sending
  duplicate local foreground alerts if remote delivery is active.
- Send only opted-in favorite-team notifications using Expo Push API, handle tickets and receipts,
  rate limit registration, retry transient failures, and remove invalid tokens.
- Run the worker near known kickoff using durable storage; current data source is roughly
  15-minute scheduled polling, not real-time goal or halftime data. Confirm provider limits.
- Enable delivery only after private server, APNs production credentials, and real-device
  tests succeed. Do not publish a non-working toggle or claim guaranteed immediate delivery.
