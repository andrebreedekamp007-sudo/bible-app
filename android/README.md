# Bible – Every Chapter: Android app

This folder is the Android app. It is a **Trusted Web Activity**: the app opens
the website full screen through Chrome, with no address bar. The website and the
app always show the same content, so a new reflection on the site is in the app
straight away, with no Play Store update.

- Package: `com.andreeugene.everychapter` (permanent once published)
- Name in the Play Store: **Bible – Every Chapter**. Name under the icon: **Bible**
- Free, no ads, no permissions except internet
- Published under the MatchPad Technologies (Pty) Ltd Play Console account

## 1. Set the website address

Open `gradle.properties` and replace `REPLACE-ME.netlify.app` with the site's
host name, for example `bible-every-chapter.netlify.app` (no `https://`, no `/`).

## 2. Build the signed bundle (same as MatchPad)

1. In Android Studio choose **File > Open** and pick this `android` folder.
   Let it sync. It downloads anything it needs.
2. **Build > Generate Signed App Bundle or APK > Android App Bundle**.
3. Choose **Create new** for the key store. Make a new one for this app, not
   MatchPad's. Save the `.jks` file and both passwords somewhere safe and
   backed up, and never put them in GitHub.
4. Pick **release**. The bundle lands in `app/release/app-release.aab`.

For every later upload, raise `versionCode` by 1 in `app/build.gradle.kts`.

## 3. Create the app in Play Console

1. **Create app**: name "Bible – Every Chapter", type App, Free.
2. Upload `app-release.aab` to **Testing > Internal testing** first and
   install it on your own phone. Keep **Play App Signing** switched on.

## 4. Link the app to the website (removes the address bar)

Until this step is done, the app shows a small address bar at the top.

1. In Play Console open **Test and release > App integrity > App signing**.
2. Copy the **SHA-256 certificate fingerprint** of the *App signing key*
   (and of the *Upload key*, for testing before Play re-signs).
3. Those go into `site/.well-known/assetlinks.json` on the website, in this form:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.andreeugene.everychapter",
    "sha256_cert_fingerprints": ["AA:BB:…", "CC:DD:…"]
  }
}]
```

Play Console also shows this exact file under **App integrity > Digital Asset Links JSON**.

## 5. Before going live

The Play listing also needs a privacy policy web page, the Data safety form
(this app collects no data), a content rating questionnaire, a feature graphic
(1024 × 500) and phone screenshots.

## Moving to your own domain later

Change `twaHost` in `gradle.properties`, raise `versionCode`, upload a new
release, and put `assetlinks.json` on the new domain too.
