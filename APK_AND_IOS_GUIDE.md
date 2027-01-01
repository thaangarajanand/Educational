# SEIRA — Android APK & iOS App Launch Guide

This project is now set up for **three** ways to install and launch **SEIRA — Sai Elite India** on mobile:

## 1. Install on Android (`.apk` file)
Because your Windows PC does not have Java or Android Studio installed, we added a **free GitHub Actions Cloud APK Builder** (`.github/workflows/build-seira-apk.yml`).

1. Open your GitHub repo: `https://github.com/thaangarajanand/Educational`
2. Click the **Actions** tab at the top.
3. Click the latest **Build SEIRA Android APK** workflow run (wait ~3–5 minutes for the green ✅).
4. Scroll to **Artifacts** and download **`SEIRA-SaiEliteIndia-Android-APK`** (unzip to get `SEIRA-SaiEliteIndia-debug.apk`).
5. Copy `SEIRA-SaiEliteIndia-debug.apk` to your Android phone, tap it, allow **Install from unknown sources**, and open **SEIRA - Sai Elite India**!

*(Optional: for Google Play Store release later, open `frontend/android` in Android Studio and generate a signed `.aab` bundle with your own release keystore.)*

## 2. Launch on iPhone / iPad (iOS) — Works TODAY (No Mac Needed!)
1. Open **`https://www.saieliteindia.info`** in **Safari** on your iPhone/iPad.
2. Tap the **Share** button (square with upward arrow).
3. Tap **Add to Home Screen** → **Add**.
4. **SEIRA AI** now appears on your Home Screen with the Sai Elite India logo and launches full-screen like a native iOS app!

## 3. Native iOS App Store / TestFlight Build (When Ready on a Mac)
The native Xcode project is already generated at `frontend/ios/` (App ID: `info.saieliteindia.seira`).
1. On any Mac with **Xcode** installed:
   ```bash
   cd frontend
   npm install
   npm run build
   npx cap sync ios
   npx cap open ios
   ```
2. Select your Apple Developer Team in Xcode → click **Run** (or **Archive** for TestFlight / App Store).

## Important Note on Voice & Microphone Permissions
- **Android APK:** `INTERNET`, `RECORD_AUDIO`, and `MODIFY_AUDIO_SETTINGS` permissions are included in `AndroidManifest.xml`.
- **iOS Xcode Project:** `NSMicrophoneUsageDescription` and `NSSpeechRecognitionUsageDescription` are included in `Info.plist`.
- **Live AI API:** Native Android/iOS builds automatically call `https://www.saieliteindia.info/api/jarvis` (with CORS enabled for Capacitor WebViews).
- **Watermark Protection:** Your permanent `© Sai Elite India (R)` watermark is baked into `seira-transform.mp4`, `seira-super-animal.webp`, and `seira-avatar.gif` inside the app package too!
