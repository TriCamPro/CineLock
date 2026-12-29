import fs from 'node:fs';
import path from 'node:path';

const ANDROID_DIR = path.resolve(process.argv[2] || 'android');
const CAP_CONFIG_PATH = path.resolve(process.argv[3] || 'capacitor.config.json');
const ASSETS_CAP_CONFIG_PATH = path.join(
  ANDROID_DIR,
  'app',
  'src',
  'main',
  'assets',
  'capacitor.config.json'
);

function patchCapacitorConfig(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const config = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    config.backgroundColor = '#000000';
    config.android = {
      ...(config.android || {}),
      backgroundColor: '#000000',
    };
    fs.writeFileSync(filePath, `${JSON.stringify(config, null, 2)}\n`);
    console.log(`Updated ${filePath} with #000000 backgroundColor`);
  } catch (err) {
    console.warn(`Could not update ${filePath}:`, err);
  }
}

// 1. Force pure #000000 background in both root and synced Capacitor configs
patchCapacitorConfig(CAP_CONFIG_PATH);
patchCapacitorConfig(ASSETS_CAP_CONFIG_PATH);

// 2. Patch res/values/styles.xml so Android window & launch splash are pure #000000 (never white)
const stylesPath = path.join(ANDROID_DIR, 'app', 'src', 'main', 'res', 'values', 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let xml = fs.readFileSync(stylesPath, 'utf8');

  // Replace white or default splash drawable backgrounds inside launch/app themes
  xml = xml.replace(
    /<item\s+name="android:windowBackground">[^<]*<\/item>/g,
    '<item name="android:windowBackground">#000000</item>'
  );
  xml = xml.replace(
    /<item\s+name="android:background">@drawable\/splash<\/item>/g,
    '<item name="android:background">#000000</item>'
  );

  const styleBlockRegex = /(<style\s+name="AppTheme[^"]*"[^>]*>)([\s\S]*?)(<\/style>)/g;
  xml = xml.replace(styleBlockRegex, (_match, openTag, body, closeTag) => {
    let nextBody = body;
    const isSplash = openTag.includes('NoActionBarLaunch') || openTag.includes('SplashScreen');
    const items = [
      '<item name="android:windowBackground">#000000</item>',
      '<item name="android:colorBackground">#000000</item>',
      '<item name="android:statusBarColor">#000000</item>',
      '<item name="android:navigationBarColor">#000000</item>',
    ];
    if (isSplash) {
      items.push('<item name="windowSplashScreenBackground">#000000</item>');
    }
    for (const item of items) {
      const nameMatch = item.match(/name="([^"]+)"/);
      if (nameMatch && !nextBody.includes(`name="${nameMatch[1]}"`)) {
        nextBody += `        ${item}\n    `;
      }
    }
    return `${openTag}${nextBody}${closeTag}`;
  });

  fs.writeFileSync(stylesPath, xml);
  console.log(`Patched ${stylesPath} with pure #000000 window/splash background`);
}

// 3. Patch MainActivity.java so WebView background is Color.BLACK and media/storage settings are enabled
const javaRoot = path.join(ANDROID_DIR, 'app', 'src', 'main', 'java');
function findMainActivity(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findMainActivity(full);
      if (hit) return hit;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(javaRoot);
if (mainActivityPath) {
  const pkgMatch = fs.readFileSync(mainActivityPath, 'utf8').match(/^package\s+([^;]+);/m);
  const pkgLine = pkgMatch ? `package ${pkgMatch[1]};` : 'package com.cinelock.player;';

  const mainActivitySource = `${pkgLine}

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().getDecorView().setBackgroundColor(Color.BLACK);
        getWindow().setStatusBarColor(Color.BLACK);
        getWindow().setNavigationBarColor(Color.BLACK);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(Color.BLACK);
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, mainActivitySource);
  console.log(`Updated ${mainActivityPath} with Color.BLACK WebView and safe media settings`);
}

// 4. Ensure AndroidManifest.xml includes POST_NOTIFICATIONS and WAKE_LOCK for media controls
const manifestPath = path.join(ANDROID_DIR, 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const requiredPerms = [
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.WAKE_LOCK',
  ];
  const toAdd = requiredPerms
    .filter((perm) => !manifest.includes(`android:name="${perm}"`))
    .map((perm) => `    <uses-permission android:name="${perm}" />`);

  if (toAdd.length > 0 && manifest.includes('</manifest>')) {
    manifest = manifest.replace('</manifest>', `${toAdd.join('\n')}\n</manifest>`);
    fs.writeFileSync(manifestPath, manifest);
    console.log(`Added media notification permissions to ${manifestPath}`);
  }
}
