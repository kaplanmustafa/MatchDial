# Wearable support

## 1.3.0: phone notification mirroring

MatchDial uses ordinary local OS notifications. It neither connects directly to a watch nor reads health data. No account, Bluetooth permission, APNs key, paid service or vendor SDK is added.

Open **Settings → Smart watches**, choose the manufacturer, enable phone/watch notification mirroring, and schedule the 15-second test. Lock the phone. Verify the test on the actual paired watch; scheduling a phone notification alone does not establish successful wearable delivery. Favorite-match reminders include abbreviations, kickoff time in Türkiye and channel. Score-change alerts remain foreground-only, as in 1.2.

- Huawei Watch GT 7 series: [Huawei's iOS/Android compatibility table](https://consumer.huawei.com/en/support/content/en-us16108031/) documents message notifications and AppGallery on supported paired phones. Use Huawei Health notification mirroring and the selected watch.
- Apple Watch: ordinary mirrored iPhone notifications; no native watchOS app/complication yet.
- Garmin: [Garmin notification guidance](https://support.garmin.com/en-US/?faq=TLeDN92ZU0AgN4df6HakwA) covers compatible iOS models.
- Samsung/Wear OS and other watches: compatibility depends on watch + phone pairing and the companion app; no broad iOS compatibility claim.

## Native apps (separate future releases)

Do not represent a mirrored notification as an installed watch app.

Huawei GT 7 Pro is a Lite Wearable. Its native app needs the corresponding Huawei Lite Wearable SDK, signed HAP and vendor-approved installation/testing path. See [Huawei's Lite Wearable developer guide](https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide/) and [device debugging guidance](https://forums.developer.huawei.com/forumPortal/en/topic/0205227215730963052). Native deployment and actual GT 7 Pro notification delivery have not been verified. Apple Watch requires a separately signed watchOS companion and complications target, physical-device testing and provisioning. Garmin/Wear OS require their own ecosystems; no unsupported installation methods.

Suggested first native screen: next fixture, kickoff, countdown, channel, explicit stale state, using the same verified fixture contract. No fake scores or private credentials in clients. Keep native builds independent of the existing iOS TestFlight workflow until signing and device support are proven.
