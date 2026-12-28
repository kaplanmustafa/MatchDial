# MatchDial — Ücretsiz TestFlight Kurulum Rehberi

## 1. Public GitHub Deposu Oluştur
1. GitHub'da **public** yeni bir depo aç (ör. `matchdial-ios`).
2. ZIP içindeki tüm dosya ve klasörleri (`.github/` dahil) deponun kök dizinine yükle/pushla.

## 2. Apple Developer & App Store Connect Ayarları (Tek Seferlik)
1. **App Group oluştur:** Developer portalında `Identifiers` → `+` → `App Groups`: `group.com.seninadin.matchdial`.
2. **İki App ID oluştur (ikisinde de App Groups açık):**
   - `com.seninadin.matchdial`
   - `com.seninadin.matchdial.widget`
3. **App Store Connect'te uygulama kaydı aç:** `Apps` → `+` → `New App`, Bundle ID: `com.seninadin.matchdial`.
4. **App Store Connect API Key oluştur:** `Users and Access` → `Integrations` → `App Store Connect API` → `+` (Rol: `App Manager` veya `Admin`). `.p8` dosyasını indir, **Key ID**, **Issuer ID** ve **Team ID** bilgilerini not al.

## 3. `.p8` Dosyasını Base64 Yap (Windows PowerShell)
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\yol\AuthKey_XXXX.p8")) | Set-Clipboard
```

## 4. GitHub Repository Settings → Secrets and variables → Actions
- **Variable:** `APP_BUNDLE_ID` = `com.seninadin.matchdial`
- **Secrets:**
  - `APPLE_TEAM_ID`
  - `ASC_KEY_ID`
  - `ASC_ISSUER_ID`
  - `ASC_API_KEY_BASE64`
  - *(İsteğe bağlı)* `FOOTBALL_DATA_API_KEY` (football-data.org ücretsiz anahtarı)

## 5. TestFlight Build Al
GitHub → **Actions** → **iOS Build & TestFlight** → **Run workflow**.
5–10 dakika sonra uygulama **TestFlight**'ta görünür.
