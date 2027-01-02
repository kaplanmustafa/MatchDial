# MatchDial — GitHub Actions + Expo EAS Kurulumu

Bu mimaride **GitHub Actions** (`ubuntu-latest` — macOS kuyruğu yok) kodu ve veriyi denetler, ardından **Expo EAS** uygulamayı (ve SwiftUI WidgetKit eklentisini) bulut Mac'te derleyip **TestFlight**'a yükler.

## 1. Expo Token Oluştur (Tek Seferlik)
1. [expo.dev](https://expo.dev) → **Account Settings → Access Tokens → Create Token** (ör. `matchdial-ci`).
2. Token'ı GitHub Secret olarak ekle:
   ```powershell
   gh secret set EXPO_TOKEN --repo kaplanmustafa/MatchDial --body "EXPO_TOKEN_BURAYA"
   ```

## 2. `ascAppId` Hazır
`eas.json` içine MatchDial'ın gerçek Apple ID'si (`6853154365`) ve Team ID'si (`48WKZWRQFQ`) doğrudan işlendi.

## 3. İlk EAS Bağlantısı (Windows PowerShell)
```powershell
npm install
npx eas-cli init
npx eas-cli credentials -p ios
```
Ardından `main` branch'ine push attığında:
1. **GitHub Actions** (`ci-and-eas.yml`) TypeScript, testler ve sunucu kontrolünü yapar. Maç verisi için bkz. `docs/DATA-SOURCE.md`.
2. Kontroller yeşilse **Expo EAS** (`.eas/workflows/release-ios.yml`) iOS build'i alıp otomatik **TestFlight**'a gönderir.
