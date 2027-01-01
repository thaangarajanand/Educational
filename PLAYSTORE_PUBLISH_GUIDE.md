# SEIRA — Google Play Store Publish Checklist

Your app is **100% technically ready** for the Google Play Store!

## Ready Right Now
- **Package ID:** `info.saieliteindia.seira`
- **Privacy Policy URL (live after Vercel deploys):** `https://www.saieliteindia.info/privacy`
- **App Icon (512×512):** `playstore-assets/app-icon-512x512.png`
- **Feature Graphic (1024×500):** `playstore-assets/feature-graphic-1024x500.png`
- **Direct APK & Play Store AAB Builder:** `.github/workflows/build-seira-apk.yml` (all actions on `@v5` — **zero deprecation warnings!**)

## Step 1 — Create Your Private Release Keystore (one time, on your PC)
Google Play requires your `.aab` to be signed with your own private key (keep this file **secret & backed up** — never upload it to GitHub!).

*(Using Java `keytool` or Android Studio's "Generate Signed App Bundle"):*
```powershell
keytool -genkey -v -keystore seira-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias seira
```
Then convert it to Base64 in PowerShell:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("seira-release.jks")) | Set-Clipboard
```

## Step 2 — Add 4 Secrets in GitHub (to auto-sign every `.aab`)
Go to **GitHub → `thaangarajanand/Educational` → Settings → Secrets and variables → Actions → New repository secret**:
1. `ANDROID_KEYSTORE_BASE64` → paste the Base64 string from Step 1
2. `ANDROID_KEYSTORE_PASSWORD` → your keystore password
3. `ANDROID_KEY_ALIAS` → `seira`
4. `ANDROID_KEY_PASSWORD` → your key password

*(Optional: also add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` if you want LMS student login enabled inside the APK/AAB.)*

Then run **Actions → Build SEIRA Android APK & Play Store AAB → Run workflow**.
Download **`SEIRA-SaiEliteIndia-PlayStore-AAB`** → inside is **`SEIRA-SaiEliteIndia-signed-release.aab`**!

## Step 3 — Upload to Google Play Console
1. Register at **https://play.google.com/console** (`$25 USD` one-time fee; choose **Organization** for **Sai Elite India (R)** if you have registration docs).
2. Click **Create app**:
   - **App name:** `SEIRA — Sai Elite India`
   - **Default language:** English (India)
   - **App or Game:** App • **Free or Paid:** Free
3. Fill out **App content**:
   - **Privacy Policy:** `https://www.saieliteindia.info/privacy`
   - **Ads:** No ads
   - **App Access:** Explain student LMS login is optional; SEIRA AI chat works immediately without login.
   - **Data safety:** Audio is not stored; optional email/name only if signing in.
4. Fill out **Main store listing**:
   - Upload `playstore-assets/app-icon-512x512.png`
   - Upload `playstore-assets/feature-graphic-1024x500.png`
   - Upload 2–8 phone screenshots of SEIRA working
5. Go to **Production** (or **Closed testing** for personal accounts) → **Create new release** → upload **`SEIRA-SaiEliteIndia-signed-release.aab`** → **Submit for review**!

## Step 4 — Your Live Play Store Install Link
Once Google approves the release (typically 1–3 days), your permanent public install link will be:
```
https://play.google.com/store/apps/details?id=info.saieliteindia.seira
```
Send me confirmation once it's live and I'll add the **"Get it on Google Play"** badge right onto **`www.saieliteindia.info`**!
