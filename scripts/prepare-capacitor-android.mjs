import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const appMainDir = path.join(androidDir, 'app', 'src', 'main');
const manifestPath = path.join(appMainDir, 'AndroidManifest.xml');
const resDir = path.join(appMainDir, 'res');

if (!fs.existsSync(manifestPath)) {
  throw new Error('Android project not found. Run `npx cap add android` first.');
}

// 1. Read appId from capacitor.config.json so package path matches automatically
const capConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'capacitor.config.json'), 'utf8'));
const appId = capConfig.appId || 'studio.ai.lionchat00.app';
const appUrl = capConfig.server?.url || 'https://lionchat00.ai.studio';
const appHost = new URL(appUrl).hostname;
const pkgRelPath = appId.split('.').join(path.sep);
const mainActivityPath = path.join(appMainDir, 'java', pkgRelPath, 'MainActivity.java');

// Copy google-services.json into android/app/ when available
const rootGoogleServices = path.join(rootDir, 'google-services.json');
if (fs.existsSync(rootGoogleServices)) {
  fs.copyFileSync(rootGoogleServices, path.join(androidDir, 'app', 'google-services.json'));
}

// 2. Patch AndroidManifest.xml with voice-chat permissions & mobile polish
let manifest = fs.readFileSync(manifestPath, 'utf8');

const requiredPermissions = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.ACCESS_WIFI_STATE',
  'android.permission.WAKE_LOCK',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MICROPHONE',
  'android.permission.READ_MEDIA_AUDIO',
];

for (const perm of requiredPermissions) {
  if (!manifest.includes(`android:name="${perm}"`)) {
    manifest = manifest.replace(
      /<application\b/,
      `    <uses-permission android:name="${perm}" />\n\n    <application`
    );
  }
}

if (!manifest.includes('android:name="android.permission.READ_EXTERNAL_STORAGE"')) {
  manifest = manifest.replace(
    /<application\b/,
    `    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n\n    <application`
  );
}

// Declare microphone hardware optional so tablets/devices without mic stay compatible on Play Store
if (!manifest.includes('android.hardware.microphone')) {
  manifest = manifest.replace(
    /<application\b/,
    `    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n\n    <application`
  );
}

// Helper to insert an attribute onto an XML opening tag only if it is not already present
function ensureXmlAttr(xml, tagName, attrName, attrValue) {
  const tagRe = new RegExp(`<${tagName}\\b([^>]*)>`, 's');
  const match = xml.match(tagRe);
  if (!match) return xml;
  const attrs = match[1];
  if (new RegExp(`\\b${attrName}\\s*=`).test(attrs)) return xml;
  return xml.replace(tagRe, `<${tagName}\n        ${attrName}="${attrValue}"$1>`);
}

// Enforce HTTPS-only, hardware acceleration, largeHeap, and classic OnBackPressedDispatcher support
manifest = ensureXmlAttr(manifest, 'application', 'android:usesCleartextTraffic', 'false');
manifest = ensureXmlAttr(manifest, 'application', 'android:hardwareAccelerated', 'true');
manifest = ensureXmlAttr(manifest, 'application', 'android:largeHeap', 'true');
manifest = ensureXmlAttr(manifest, 'application', 'android:enableOnBackInvokedCallback', 'false');

// Lock MainActivity to portrait, singleTask for deep-link auth return, & smooth keyboard resizing
manifest = ensureXmlAttr(manifest, 'activity', 'android:screenOrientation', 'portrait');
manifest = ensureXmlAttr(manifest, 'activity', 'android:launchMode', 'singleTask');
manifest = ensureXmlAttr(manifest, 'activity', 'android:windowSoftInputMode', 'adjustResize');

// Register lionchat://auth deep link so Chrome returns straight back to the app after Google Sign-In
if (!manifest.includes('android:scheme="lionchat"')) {
  manifest = manifest.replace(
    /<\/activity>/,
    `            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="lionchat" android:host="auth" />
            </intent-filter>
        </activity>`
  );
}

// Register RoomVoiceForegroundService so voice rooms stay connected when the screen turns off
if (!manifest.includes('RoomVoiceForegroundService')) {
  manifest = manifest.replace(
    /<\/application>/,
    `        <service
            android:name=".RoomVoiceForegroundService"
            android:enabled="true"
            android:exported="false"
            android:stopWithTask="false"
            android:foregroundServiceType="microphone" />
    </application>`
  );
}

fs.writeFileSync(manifestPath, manifest, 'utf8');

// 2b. Auto-bump versionCode/versionName and configure permanent release signing (with debug keystore fallback)
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');

  const rawVersionCode = process.env.ANDROID_VERSION_CODE || process.env.GITHUB_RUN_NUMBER || '1';
  const parsedVersionCode = Number.parseInt(rawVersionCode, 10);
  const versionCode = Number.isFinite(parsedVersionCode) && parsedVersionCode >= 1 ? parsedVersionCode : 1;
  const rawVersionName = (process.env.ANDROID_VERSION_NAME || `1.0.${versionCode}`).trim();
  const versionName = rawVersionName.replace(/[^0-9A-Za-z._-]/g, '') || `1.0.${versionCode}`;

  gradle = gradle.replace(/\bversionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/\bversionName\s+["'][^"']*["']/, `versionName "${versionName}"`);

  const useReleaseKeystore = process.env.USE_RELEASE_KEYSTORE === 'true';
  if (useReleaseKeystore) {
    if (!gradle.includes('signingConfigs {')) {
      gradle = gradle.replace(
        /(android\s*\{)/,
        `$1\n    signingConfigs {\n        release {\n            storeFile file("release.jks")\n            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")\n            keyAlias System.getenv("ANDROID_KEY_ALIAS")\n            keyPassword System.getenv("ANDROID_KEY_PASSWORD")\n        }\n    }`
      );
    }
    if (!gradle.includes('signingConfig signingConfigs.release') && !gradle.includes('signingConfig signingConfigs.debug')) {
      gradle = gradle.replace(
        /(buildTypes\s*\{\s*release\s*\{)/,
        '$1\n            signingConfig signingConfigs.release\n            debuggable false'
      );
    }
  } else if (!gradle.includes('signingConfig signingConfigs.debug') && !gradle.includes('signingConfig signingConfigs.release')) {
    gradle = gradle.replace(
      /(buildTypes\s*\{\s*release\s*\{)/,
      '$1\n            signingConfig signingConfigs.debug\n            debuggable false'
    );
  }

  console.log(
    `[prepare-capacitor-android] versionCode=${versionCode} versionName=${versionName} signing=${useReleaseKeystore ? 'release' : 'debug-fallback'}`
  );

  if (!gradle.includes('noCompress')) {
    gradle = gradle.replace(
      /(android\s*\{)/,
      `$1\n    androidResources {\n        noCompress 'mp4', 'webm', 'webp', 'png', 'jpg', 'jpeg', 'mp3', 'm4a', 'ogg', 'svga', 'zip'\n    }`
    );
  }
  if (!gradle.includes('androidx.credentials:credentials:')) {
    gradle = gradle.replace(
      /(dependencies\s*\{)/,
      `$1\n    implementation "androidx.credentials:credentials:1.3.0"\n    implementation "androidx.credentials:credentials-play-services-auth:1.3.0"\n    implementation "com.google.android.libraries.identity.googleid:googleid:1.1.1"`
    );
  }
  if (!gradle.includes('androidx.browser:browser:')) {
    gradle = gradle.replace(
      /(dependencies\s*\{)/,
      `$1\n    implementation "androidx.browser:browser:1.8.0"`
    );
  }
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
}

// 3. Write enhanced MainActivity.java for mic permission, autoplay audio, native back handling, & dark system bars
const mainActivitySource = `package ${appId};

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.media.AudioAttributes;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.os.CancellationSignal;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import android.content.pm.PackageInfo;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int AUDIO_PERMISSION_REQUEST_CODE = 1001;
    private static final int NOTIFICATION_PERMISSION_REQUEST_CODE = 1002;
    private static final int MEDIA_AUDIO_PERMISSION_REQUEST_CODE = 1003;
    private static final String ALLOWED_HOST = "${appHost}";
    private boolean roomKeepScreenOn = false;
    private boolean voiceRoomAudioActive = false;
    private boolean voiceRoomSpeakerPreferred = true;
    private boolean voiceRoomMicActive = false;
    private boolean didBoostInitialCallVol = false;
    private long lastSpeakerPinMs = 0L;
    private AudioFocusRequest voiceAudioFocusRequest = null;
    private AudioFocusRequest mediaAudioFocusRequest = null;
    private final Handler voiceAudioHandler = new Handler(Looper.getMainLooper());
    private AudioDeviceCallback voiceAudioDeviceCallback = null;
    private Object voiceCommDeviceListener = null;
    private final AudioManager.OnAudioFocusChangeListener voiceFocusChangeListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_GAIN && voiceRoomAudioActive) {
            voiceAudioHandler.post(() -> {
                if (voiceRoomAudioActive) {
                    applyVoiceRoomAudioRouting(true, voiceRoomSpeakerPreferred);
                }
            });
        }
    };
    private final Runnable reassertSpeakerRunnable = () -> {
        if (voiceRoomAudioActive) {
            enforceSpeakerRoutingOnUiThread();
        }
    };
    private PermissionRequest pendingWebAudioPermissionRequest = null;
    private int lastSafeTopPx = 0;
    private int lastSafeBottomPx = 0;
    private int lastPushedTopDp = -1;
    private int lastPushedBottomDp = -1;
    private boolean lastLightStatusIcons = true;
    private boolean lastLightNavIcons = true;
    private final Handler musicProgressHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean isScanningDeviceMusic = new AtomicBoolean(false);
    private volatile String cachedDeviceMusicJson = "[]";
    private MediaPlayer nativeMediaPlayer = null;
    private String currentNativeMediaUri = null;
    private boolean nativeMediaPrepared = false;
    private long nativePlayerGeneration = 0L;
    private float nativePlayerVolume = 0.85f;
    private final Runnable musicProgressTicker = new Runnable() {
        @Override
        public void run() {
            if (nativeMediaPlayer != null && nativeMediaPrepared) {
                try {
                    boolean playing = nativeMediaPlayer.isPlaying();
                    emitNativeMusicProgress(
                        currentNativeMediaUri,
                        nativeMediaPlayer.getCurrentPosition() / 1000.0,
                        Math.max(0, nativeMediaPlayer.getDuration()) / 1000.0,
                        playing,
                        false,
                        false
                    );
                    if (playing) {
                        musicProgressHandler.postDelayed(this, 500L);
                    }
                } catch (Exception ignored) {
                }
            }
        }
    };

    private void emitNativeGoogleAuthEvent(final JSONObject payload) {
        runOnUiThread(() -> {
            try {
                if (bridge == null || bridge.getWebView() == null) return;
                String js = "window.dispatchEvent(new CustomEvent('lion-native-google-auth',{detail:" + payload.toString() + "}));";
                bridge.getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {
            }
        });
    }

    private String getAppSigningSha1() {
        try {
            PackageManager pm = getPackageManager();
            String pkg = getPackageName();
            Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo signingInfo = info.signingInfo;
                if (signingInfo != null) {
                    sigs = signingInfo.hasMultipleSigners()
                        ? signingInfo.getApkContentsSigners()
                        : signingInfo.getSigningCertificateHistory();
                }
            } else {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                sigs = info.signatures;
            }
            if (sigs == null || sigs.length == 0) return "";
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(sigs[0].toByteArray());
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < digest.length; i++) {
                if (i > 0) sb.append(':');
                sb.append(String.format(Locale.US, "%02X", digest[i]));
            }
            return sb.toString();
        } catch (Exception ignored) {
            return "";
        }
    }

    private void emitGoogleAuthFallback(String message, String errorClass) {
        try {
            JSONObject err = new JSONObject();
            err.put("ok", false);
            err.put("code", "fallback");
            err.put("errorClass", errorClass != null ? errorClass : "");
            err.put("message", message != null ? message : "Credential error");
            err.put("sha1", getAppSigningSha1());
            emitNativeGoogleAuthEvent(err);
        } catch (Exception ignored) {
        }
    }

    private void requestGoogleCredential(
        final CredentialManager credentialManager,
        final GetCredentialRequest request,
        final Runnable onFallbackOption
    ) {
        credentialManager.getCredentialAsync(
            MainActivity.this,
            request,
            new CancellationSignal(),
            ContextCompat.getMainExecutor(MainActivity.this),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    try {
                        Credential credential = response.getCredential();
                        if (credential instanceof CustomCredential &&
                            GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                            GoogleIdTokenCredential googleCred = GoogleIdTokenCredential.createFrom(credential.getData());
                            JSONObject ok = new JSONObject();
                            ok.put("ok", true);
                            ok.put("idToken", googleCred.getIdToken());
                            emitNativeGoogleAuthEvent(ok);
                            return;
                        }
                        if (onFallbackOption != null) {
                            onFallbackOption.run();
                            return;
                        }
                        emitGoogleAuthFallback("Unsupported credential type", "UnsupportedCredential");
                    } catch (Exception ex) {
                        if (onFallbackOption != null) {
                            onFallbackOption.run();
                            return;
                        }
                        emitGoogleAuthFallback(ex.getMessage(), ex.getClass().getSimpleName());
                    }
                }

                @Override
                public void onError(GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        try {
                            JSONObject err = new JSONObject();
                            err.put("ok", false);
                            err.put("code", "cancelled");
                            err.put("message", e.getMessage() != null ? e.getMessage() : "Cancelled");
                            emitNativeGoogleAuthEvent(err);
                        } catch (Exception ignored) {
                        }
                        return;
                    }
                    if (onFallbackOption != null) {
                        onFallbackOption.run();
                        return;
                    }
                    emitGoogleAuthFallback(e.getMessage(), e.getClass().getSimpleName());
                }
            }
        );
    }

    public class NativeAuthBridge {
        @JavascriptInterface
        public boolean hasNativeGoogleSheet() {
            return true;
        }

        @JavascriptInterface
        public String getAppSha1() {
            return getAppSigningSha1();
        }

        @JavascriptInterface
        public void signInWithGoogle(final String serverClientId) {
            runOnUiThread(() -> {
                try {
                    if (serverClientId == null || serverClientId.trim().isEmpty()) {
                        emitGoogleAuthFallback("Missing server client id", "MissingClientId");
                        return;
                    }
                    final String cleanClientId = serverClientId.trim();
                    final CredentialManager credentialManager = CredentialManager.create(MainActivity.this);

                    // 1) Explicit Google Sign-In button modal sheet (always shows accounts, no One Tap cooldown)
                    GetSignInWithGoogleOption signInWithGoogleOption =
                        new GetSignInWithGoogleOption.Builder(cleanClientId).build();
                    GetCredentialRequest explicitRequest = new GetCredentialRequest.Builder()
                        .addCredentialOption(signInWithGoogleOption)
                        .build();

                    // 2) Secondary GetGoogleIdOption sheet if explicit option is unavailable on this Play Services build
                    Runnable secondaryAttempt = () -> {
                        try {
                            GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
                                .setFilterByAuthorizedAccounts(false)
                                .setServerClientId(cleanClientId)
                                .setAutoSelectEnabled(false)
                                .build();
                            GetCredentialRequest secondaryRequest = new GetCredentialRequest.Builder()
                                .addCredentialOption(googleIdOption)
                                .build();
                            requestGoogleCredential(credentialManager, secondaryRequest, null);
                        } catch (Exception ex2) {
                            emitGoogleAuthFallback(ex2.getMessage(), ex2.getClass().getSimpleName());
                        }
                    };

                    requestGoogleCredential(credentialManager, explicitRequest, secondaryAttempt);
                } catch (Exception ex) {
                    emitGoogleAuthFallback(ex.getMessage(), ex.getClass().getSimpleName());
                }
            });
        }

        @JavascriptInterface
        public void openExternalAuth(final String url) {
            runOnUiThread(() -> {
                try {
                    if (url == null) return;
                    Uri uri = Uri.parse(url);
                    String scheme = uri.getScheme();
                    if (!"https".equalsIgnoreCase(scheme) || !isTrustedOrigin(uri)) {
                        return;
                    }
                    try {
                        CustomTabColorSchemeParams darkParams = new CustomTabColorSchemeParams.Builder()
                            .setToolbarColor(Color.parseColor("#0D0A18"))
                            .setNavigationBarColor(Color.parseColor("#0D0A18"))
                            .build();
                        int sheetHeightPx = (int) (getResources().getDisplayMetrics().heightPixels * 0.68f);
                        CustomTabsIntent.Builder builder = new CustomTabsIntent.Builder()
                            .setShowTitle(false)
                            .setUrlBarHidingEnabled(true)
                            .setColorScheme(CustomTabsIntent.COLOR_SCHEME_DARK)
                            .setColorSchemeParams(CustomTabsIntent.COLOR_SCHEME_DARK, darkParams)
                            .setDefaultColorSchemeParams(darkParams)
                            .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                            .setInstantAppsEnabled(false)
                            .setToolbarCornerRadiusDp(16);
                        if (sheetHeightPx > 320) {
                            builder.setInitialActivityHeightPx(
                                sheetHeightPx,
                                CustomTabsIntent.ACTIVITY_HEIGHT_ADJUSTABLE
                            );
                        }
                        CustomTabsIntent customTabsIntent = builder.build();
                        customTabsIntent.launchUrl(MainActivity.this, uri);
                        return;
                    } catch (Exception ignored) {
                    }
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                }
            });
        }
    }

    public class NativeRoomBridge {
        @JavascriptInterface
        public void setKeepScreenOn(final boolean keepOn) {
            roomKeepScreenOn = keepOn;
            runOnUiThread(() -> applyKeepScreenOnFlag(keepOn));
        }

        @JavascriptInterface
        public void setVoiceRoomAudioMode(final boolean active, final boolean speakerOn) {
            voiceRoomAudioActive = active;
            voiceRoomSpeakerPreferred = speakerOn;
            if (!active) {
                voiceRoomMicActive = false;
                didBoostInitialCallVol = false;
            }
            runOnUiThread(() -> applyVoiceRoomAudioRouting(active, speakerOn));
        }

        @JavascriptInterface
        public void setVoiceRoomMicActive(final boolean micActive) {
            voiceRoomMicActive = micActive;
            runOnUiThread(() -> {
                if (voiceRoomAudioActive) {
                    applyVoiceRoomAudioRouting(true, voiceRoomSpeakerPreferred);
                    if (micActive) {
                        scheduleSpeakerReassertions();
                    }
                }
            });
        }

        @JavascriptInterface
        public void startRoomService(final String roomName) {
            voiceRoomAudioActive = true;
            runOnUiThread(() -> {
                applyVoiceRoomAudioRouting(true, voiceRoomSpeakerPreferred);
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                        ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                            != PackageManager.PERMISSION_GRANTED) {
                        ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{ Manifest.permission.POST_NOTIFICATIONS },
                            NOTIFICATION_PERMISSION_REQUEST_CODE
                        );
                    }
                    Intent serviceIntent = new Intent(MainActivity.this, RoomVoiceForegroundService.class);
                    serviceIntent.putExtra(
                        RoomVoiceForegroundService.EXTRA_ROOM_NAME,
                        roomName != null && !roomName.trim().isEmpty() ? roomName.trim() : "غرفة صوتية"
                    );
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        ContextCompat.startForegroundService(MainActivity.this, serviceIntent);
                    } else {
                        startService(serviceIntent);
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void setActiveRoomSession(final String roomId, final String userId, final String apiBaseUrl, final String authToken) {
            RoomVoiceForegroundService.setActiveRoomSession(roomId, userId, apiBaseUrl, authToken);
        }

        @JavascriptInterface
        public void clearActiveRoomSession() {
            RoomVoiceForegroundService.clearActiveRoomSession();
        }

        @JavascriptInterface
        public void stopRoomService() {
            roomKeepScreenOn = false;
            voiceRoomAudioActive = false;
            voiceRoomMicActive = false;
            didBoostInitialCallVol = false;
            RoomVoiceForegroundService.clearActiveRoomSession();
            runOnUiThread(() -> {
                applyKeepScreenOnFlag(false);
                applyVoiceRoomAudioRouting(false, false);
                try {
                    Intent serviceIntent = new Intent(MainActivity.this, RoomVoiceForegroundService.class);
                    stopService(serviceIntent);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void setSystemBarAppearance(final boolean lightStatusIcons, final boolean lightNavIcons) {
            lastLightStatusIcons = lightStatusIcons;
            lastLightNavIcons = lightNavIcons;
            runOnUiThread(() -> applySystemBarAppearance(lightStatusIcons, lightNavIcons));
        }

        @JavascriptInterface
        public void syncSafeAreaInsets() {
            runOnUiThread(() -> {
                lastPushedTopDp = -1;
                lastPushedBottomDp = -1;
                pushSafeAreaInsetsToWebView(lastSafeTopPx, lastSafeBottomPx);
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> finish());
        }
    }

    private String getMediaAudioPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return Manifest.permission.READ_MEDIA_AUDIO;
        }
        return Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private boolean hasMediaAudioPermission() {
        return ContextCompat.checkSelfPermission(this, getMediaAudioPermission())
            == PackageManager.PERMISSION_GRANTED;
    }

    private void emitNativeMusicReady(final boolean ok, final boolean permissionDenied, final int count) {
        runOnUiThread(() -> {
            try {
                if (bridge == null || bridge.getWebView() == null) return;
                JSONObject detail = new JSONObject();
                detail.put("ok", ok);
                detail.put("permissionDenied", permissionDenied);
                detail.put("count", count);
                String js = "window.dispatchEvent(new CustomEvent('lion-native-music-ready',{detail:" + detail.toString() + "}));";
                bridge.getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {
            }
        });
    }

    private void emitNativeMusicProgress(
        final String uri,
        final double currentSec,
        final double durationSec,
        final boolean isPlaying,
        final boolean ended,
        final boolean error
    ) {
        runOnUiThread(() -> {
            try {
                if (bridge == null || bridge.getWebView() == null) return;
                JSONObject detail = new JSONObject();
                detail.put("uri", uri != null ? uri : "");
                detail.put("currentSec", Math.max(0.0, currentSec));
                detail.put("durationSec", Math.max(0.0, durationSec));
                detail.put("isPlaying", isPlaying);
                detail.put("ended", ended);
                detail.put("error", error);
                String js = "window.dispatchEvent(new CustomEvent('lion-native-music-progress',{detail:" + detail.toString() + "}));";
                bridge.getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {
            }
        });
    }

    private String queryDeviceAudioJson() {
        JSONArray list = new JSONArray();
        if (!hasMediaAudioPermission()) {
            return "[]";
        }
        Cursor cursor = null;
        try {
            ContentResolver resolver = getContentResolver();
            Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
            List<String> proj = new ArrayList<>();
            proj.add(MediaStore.Audio.Media._ID);
            proj.add(MediaStore.Audio.Media.TITLE);
            proj.add(MediaStore.Audio.Media.DISPLAY_NAME);
            proj.add(MediaStore.Audio.Media.ARTIST);
            proj.add(MediaStore.Audio.Media.SIZE);
            proj.add(MediaStore.Audio.Media.DURATION);
            proj.add(MediaStore.Audio.Media.MIME_TYPE);
            proj.add(MediaStore.Audio.Media.DATE_ADDED);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                proj.add(MediaStore.Audio.Media.BUCKET_DISPLAY_NAME);
            }
            String selection =
                MediaStore.Audio.Media.SIZE + " >= ? AND " +
                MediaStore.Audio.Media.DURATION + " >= ? AND " +
                MediaStore.Audio.Media.IS_RINGTONE + " = 0 AND " +
                MediaStore.Audio.Media.IS_NOTIFICATION + " = 0 AND " +
                MediaStore.Audio.Media.IS_ALARM + " = 0";
            String[] selectionArgs = new String[]{ "4096", "5000" };
            String sortOrder = MediaStore.Audio.Media.DATE_ADDED + " DESC";

            cursor = resolver.query(
                collection,
                proj.toArray(new String[0]),
                selection,
                selectionArgs,
                sortOrder
            );
            if (cursor != null) {
                int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                int titleCol = cursor.getColumnIndex(MediaStore.Audio.Media.TITLE);
                int nameCol = cursor.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME);
                int artistCol = cursor.getColumnIndex(MediaStore.Audio.Media.ARTIST);
                int sizeCol = cursor.getColumnIndex(MediaStore.Audio.Media.SIZE);
                int durCol = cursor.getColumnIndex(MediaStore.Audio.Media.DURATION);
                int mimeCol = cursor.getColumnIndex(MediaStore.Audio.Media.MIME_TYPE);
                int dateCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATE_ADDED);
                int bucketCol = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? cursor.getColumnIndex(MediaStore.Audio.Media.BUCKET_DISPLAY_NAME)
                    : -1;

                int maxCount = 500;
                while (cursor.moveToNext() && list.length() < maxCount) {
                    long id = cursor.getLong(idCol);
                    Uri contentUri = ContentUris.withAppendedId(collection, id);
                    String displayName = nameCol >= 0 ? cursor.getString(nameCol) : null;
                    String rawTitle = titleCol >= 0 ? cursor.getString(titleCol) : null;
                    String title = (rawTitle != null && !rawTitle.trim().isEmpty())
                        ? rawTitle.trim()
                        : (displayName != null ? displayName.replaceFirst("\\\\.[a-zA-Z0-9]{2,5}$", "").trim() : "مقطع موسيقي");
                    if (title.isEmpty()) title = "مقطع موسيقي";
                    String name = (displayName != null && !displayName.trim().isEmpty())
                        ? displayName.trim()
                        : (title + ".mp3");
                    String artist = artistCol >= 0 ? cursor.getString(artistCol) : "";
                    if (artist == null || "<unknown>".equalsIgnoreCase(artist.trim())) {
                        artist = "";
                    }
                    long size = sizeCol >= 0 ? Math.max(0L, cursor.getLong(sizeCol)) : 0L;
                    long durationMs = durCol >= 0 ? Math.max(0L, cursor.getLong(durCol)) : 0L;
                    String mime = mimeCol >= 0 ? cursor.getString(mimeCol) : "audio/mpeg";
                    if (mime == null || mime.trim().isEmpty()) mime = "audio/mpeg";
                    long dateAddedSec = dateCol >= 0 ? Math.max(0L, cursor.getLong(dateCol)) : 0L;
                    String folder = (bucketCol >= 0 ? cursor.getString(bucketCol) : null);
                    if (folder == null || folder.trim().isEmpty()) {
                        folder = "موسيقى الهاتف";
                    }

                    JSONObject item = new JSONObject();
                    item.put("id", "native:" + id);
                    item.put("uri", contentUri.toString());
                    item.put("name", name);
                    item.put("title", title);
                    item.put("artist", artist.trim());
                    item.put("size", size);
                    item.put("durationSec", durationMs / 1000.0);
                    item.put("type", mime);
                    item.put("folder", folder.trim());
                    item.put("addedAt", dateAddedSec > 0L ? dateAddedSec * 1000L : System.currentTimeMillis());
                    list.put(item);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) {
                try { cursor.close(); } catch (Exception ignored) {}
            }
        }
        String result = list.toString();
        cachedDeviceMusicJson = result;
        return result;
    }

    private void scanDeviceMediaStoreAsync() {
        if (!isScanningDeviceMusic.compareAndSet(false, true)) {
            return;
        }
        new Thread(() -> {
            int count = 0;
            boolean ok = false;
            try {
                String json = queryDeviceAudioJson();
                JSONArray arr = new JSONArray(json);
                count = arr.length();
                ok = true;
            } catch (Exception ignored) {
            } finally {
                isScanningDeviceMusic.set(false);
            }
            emitNativeMusicReady(ok, false, count);
        }, "LionMediaStoreScan").start();
    }

    private void stopAndReleaseNativePlayer(boolean emitEvent) {
        nativePlayerGeneration++;
        musicProgressHandler.removeCallbacks(musicProgressTicker);
        String oldUri = currentNativeMediaUri;
        nativeMediaPrepared = false;
        currentNativeMediaUri = null;
        if (nativeMediaPlayer != null) {
            try {
                if (nativeMediaPlayer.isPlaying()) {
                    nativeMediaPlayer.stop();
                }
            } catch (Exception ignored) {
            }
            try {
                nativeMediaPlayer.release();
            } catch (Exception ignored) {
            }
            nativeMediaPlayer = null;
        }
        if (emitEvent) {
            emitNativeMusicProgress(oldUri, 0.0, 0.0, false, false, false);
        }
    }

    public class NativeMusicBridge {
        @JavascriptInterface
        public boolean hasNativeMusicScanner() {
            return true;
        }

        @JavascriptInterface
        public boolean hasAudioLibraryPermission() {
            return hasMediaAudioPermission();
        }

        @JavascriptInterface
        public void requestAndScanDeviceAudio() {
            if (hasMediaAudioPermission()) {
                scanDeviceMediaStoreAsync();
                return;
            }
            runOnUiThread(() -> {
                try {
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{ getMediaAudioPermission() },
                        MEDIA_AUDIO_PERMISSION_REQUEST_CODE
                    );
                } catch (Exception ignored) {
                    emitNativeMusicReady(false, true, 0);
                }
            });
        }

        @JavascriptInterface
        public String getAudioList() {
            if (!hasMediaAudioPermission()) {
                return "[]";
            }
            if (cachedDeviceMusicJson == null || "[]".equals(cachedDeviceMusicJson)) {
                return queryDeviceAudioJson();
            }
            return cachedDeviceMusicJson;
        }

        @JavascriptInterface
        public String scanDeviceAudio() {
            return hasMediaAudioPermission() ? queryDeviceAudioJson() : "[]";
        }

        @JavascriptInterface
        public String getTrackCoverBase64(final String contentUri) {
            if (contentUri == null || contentUri.trim().isEmpty()) return "";
            try {
                Uri uri = Uri.parse(contentUri.trim());
                if (!"content".equalsIgnoreCase(uri.getScheme())) return "";
                Bitmap bmp = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    try {
                        bmp = getContentResolver().loadThumbnail(uri, new Size(128, 128), null);
                    } catch (Exception ignored) {
                        bmp = null;
                    }
                }
                byte[] jpegBytes = null;
                if (bmp != null) {
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    bmp.compress(Bitmap.CompressFormat.JPEG, 76, baos);
                    jpegBytes = baos.toByteArray();
                    try { bmp.recycle(); } catch (Exception ignored) {}
                } else {
                    MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                    try {
                        mmr.setDataSource(MainActivity.this, uri);
                        byte[] embedded = mmr.getEmbeddedPicture();
                        if (embedded != null && embedded.length > 0 && embedded.length <= 260 * 1024) {
                            jpegBytes = embedded;
                        }
                    } catch (Exception ignored) {
                    } finally {
                        try { mmr.release(); } catch (Exception ignored) {}
                    }
                }
                if (jpegBytes != null && jpegBytes.length > 0) {
                    return "data:image/jpeg;base64," + Base64.encodeToString(jpegBytes, Base64.NO_WRAP);
                }
            } catch (Exception ignored) {
            }
            return "";
        }

        @JavascriptInterface
        public String readAudioFileBase64(final String contentUri) {
            if (contentUri == null || contentUri.trim().isEmpty()) return "";
            try {
                Uri uri = Uri.parse(contentUri.trim());
                ContentResolver resolver = getContentResolver();
                try (java.io.InputStream is = resolver.openInputStream(uri)) {
                    if (is == null) return "";
                    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                    byte[] chunk = new byte[32768];
                    int read;
                    long total = 0;
                    while ((read = is.read(chunk, 0, chunk.length)) != -1) {
                        buffer.write(chunk, 0, read);
                        total += read;
                        if (total > 35 * 1024 * 1024) break;
                    }
                    byte[] bytes = buffer.toByteArray();
                    return Base64.encodeToString(bytes, Base64.NO_WRAP);
                }
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public int getAudioFileSize(final String contentUri) {
            if (contentUri == null || contentUri.trim().isEmpty()) return 0;
            try {
                Uri uri = Uri.parse(contentUri.trim());
                android.content.res.AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r");
                if (afd != null) {
                    long len = afd.getLength();
                    afd.close();
                    return (int) Math.max(0, len);
                }
            } catch (Exception ignored) {}
            return 0;
        }

        @JavascriptInterface
        public String readAudioChunkBase64(final String contentUri, final int offset, final int length) {
            if (contentUri == null || contentUri.trim().isEmpty() || length <= 0) return "";
            try {
                Uri uri = Uri.parse(contentUri.trim());
                try (java.io.InputStream is = getContentResolver().openInputStream(uri)) {
                    if (is == null) return "";
                    if (offset > 0) {
                        long skipped = 0;
                        while (skipped < offset) {
                            long s = is.skip(offset - skipped);
                            if (s <= 0) break;
                            skipped += s;
                        }
                    }
                    byte[] buf = new byte[Math.min(length, 1024 * 1024)];
                    int totalRead = 0;
                    while (totalRead < buf.length) {
                        int r = is.read(buf, totalRead, buf.length - totalRead);
                        if (r == -1) break;
                        totalRead += r;
                    }
                    if (totalRead <= 0) return "";
                    return Base64.encodeToString(buf, 0, totalRead, Base64.NO_WRAP);
                }
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public void playUri(final String contentUri, final double positionSec, final double volume) {
            runOnUiThread(() -> {
                if (contentUri == null || contentUri.trim().isEmpty()) return;
                final String trimmedUri = contentUri.trim();
                final Uri uri = Uri.parse(trimmedUri);
                if (!"content".equalsIgnoreCase(uri.getScheme())) {
                    emitNativeMusicProgress(trimmedUri, 0.0, 0.0, false, false, true);
                    return;
                }
                final float clampedVol = (float) Math.max(0.0, Math.min(1.0, Double.isFinite(volume) ? volume : 0.85));
                nativePlayerVolume = clampedVol;

                if (nativeMediaPlayer != null && nativeMediaPrepared && trimmedUri.equals(currentNativeMediaUri)) {
                    try {
                        nativeMediaPlayer.setVolume(clampedVol, clampedVol);
                        if (positionSec >= 0.0) {
                            int targetMs = (int) Math.max(0, Math.round(positionSec * 1000.0));
                            int durMs = Math.max(0, nativeMediaPlayer.getDuration());
                            if (durMs <= 0 || targetMs < durMs) {
                                nativeMediaPlayer.seekTo(targetMs);
                            }
                        }
                        nativeMediaPlayer.start();
                        musicProgressHandler.removeCallbacks(musicProgressTicker);
                        musicProgressHandler.post(musicProgressTicker);
                        return;
                    } catch (Exception ignored) {
                    }
                }

                stopAndReleaseNativePlayer(false);
                final long gen = ++nativePlayerGeneration;
                currentNativeMediaUri = trimmedUri;
                try {
                    final MediaPlayer mp = new MediaPlayer();
                    nativeMediaPlayer = mp;
                    mp.setAudioAttributes(
                        new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
                    );
                    mp.setDataSource(MainActivity.this, uri);
                    mp.setVolume(clampedVol, clampedVol);
                    mp.setOnPreparedListener(player -> {
                        if (gen != nativePlayerGeneration || nativeMediaPlayer != player) return;
                        nativeMediaPrepared = true;
                        try {
                            player.setVolume(nativePlayerVolume, nativePlayerVolume);
                            int durMs = Math.max(0, player.getDuration());
                            if (positionSec > 0.2) {
                                int targetMs = (int) Math.round(positionSec * 1000.0);
                                if (durMs <= 0 || targetMs < durMs) {
                                    player.seekTo(targetMs);
                                }
                            }
                            player.start();
                            musicProgressHandler.removeCallbacks(musicProgressTicker);
                            musicProgressHandler.post(musicProgressTicker);
                        } catch (Exception ignored) {
                            emitNativeMusicProgress(trimmedUri, 0.0, 0.0, false, false, true);
                        }
                    });
                    mp.setOnCompletionListener(player -> {
                        if (gen != nativePlayerGeneration || nativeMediaPlayer != player) return;
                        musicProgressHandler.removeCallbacks(musicProgressTicker);
                        double dur = 0.0;
                        try { dur = Math.max(0, player.getDuration()) / 1000.0; } catch (Exception ignored) {}
                        emitNativeMusicProgress(trimmedUri, dur, dur, false, true, false);
                    });
                    mp.setOnErrorListener((player, what, extra) -> {
                        if (gen != nativePlayerGeneration || nativeMediaPlayer != player) return true;
                        stopAndReleaseNativePlayer(false);
                        emitNativeMusicProgress(trimmedUri, 0.0, 0.0, false, false, true);
                        return true;
                    });
                    mp.prepareAsync();
                } catch (Exception ignored) {
                    stopAndReleaseNativePlayer(false);
                    emitNativeMusicProgress(trimmedUri, 0.0, 0.0, false, false, true);
                }
            });
        }

        @JavascriptInterface
        public void pausePlayback() {
            runOnUiThread(() -> {
                if (nativeMediaPlayer == null || !nativeMediaPrepared) return;
                try {
                    musicProgressHandler.removeCallbacks(musicProgressTicker);
                    if (nativeMediaPlayer.isPlaying()) {
                        nativeMediaPlayer.pause();
                    }
                    emitNativeMusicProgress(
                        currentNativeMediaUri,
                        nativeMediaPlayer.getCurrentPosition() / 1000.0,
                        Math.max(0, nativeMediaPlayer.getDuration()) / 1000.0,
                        false,
                        false,
                        false
                    );
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void resumePlayback() {
            runOnUiThread(() -> {
                if (nativeMediaPlayer == null || !nativeMediaPrepared) return;
                try {
                    nativeMediaPlayer.setVolume(nativePlayerVolume, nativePlayerVolume);
                    nativeMediaPlayer.start();
                    musicProgressHandler.removeCallbacks(musicProgressTicker);
                    musicProgressHandler.post(musicProgressTicker);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void seekTo(final double positionSec) {
            runOnUiThread(() -> {
                if (nativeMediaPlayer == null || !nativeMediaPrepared) return;
                try {
                    int targetMs = (int) Math.max(0, Math.round(positionSec * 1000.0));
                    int durMs = Math.max(0, nativeMediaPlayer.getDuration());
                    if (durMs > 0) targetMs = Math.min(targetMs, durMs);
                    nativeMediaPlayer.seekTo(targetMs);
                    emitNativeMusicProgress(
                        currentNativeMediaUri,
                        targetMs / 1000.0,
                        durMs / 1000.0,
                        nativeMediaPlayer.isPlaying(),
                        false,
                        false
                    );
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void setVolume(final double volume) {
            runOnUiThread(() -> {
                float clampedVol = (float) Math.max(0.0, Math.min(1.0, Double.isFinite(volume) ? volume : 0.85));
                nativePlayerVolume = clampedVol;
                if (nativeMediaPlayer != null) {
                    try {
                        nativeMediaPlayer.setVolume(clampedVol, clampedVol);
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void stopPlayback() {
            runOnUiThread(() -> stopAndReleaseNativePlayer(true));
        }

        @JavascriptInterface
        public String getPlaybackState() {
            try {
                JSONObject st = new JSONObject();
                st.put("uri", currentNativeMediaUri != null ? currentNativeMediaUri : "");
                if (nativeMediaPlayer != null && nativeMediaPrepared) {
                    st.put("currentSec", nativeMediaPlayer.getCurrentPosition() / 1000.0);
                    st.put("durationSec", Math.max(0, nativeMediaPlayer.getDuration()) / 1000.0);
                    st.put("isPlaying", nativeMediaPlayer.isPlaying());
                } else {
                    st.put("currentSec", 0.0);
                    st.put("durationSec", 0.0);
                    st.put("isPlaying", false);
                }
                return st.toString();
            } catch (Exception ignored) {
                return "{}";
            }
        }
    }

    private void applyKeepScreenOnFlag(boolean keepOn) {
        try {
            Window window = getWindow();
            if (window == null) return;
            if (keepOn) {
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        } catch (Exception ignored) {
        }
    }

    private boolean isExternalHeadsetConnected(AudioManager am) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                AudioDeviceInfo[] outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
                for (AudioDeviceInfo dev : outputs) {
                    int t = dev.getType();
                    if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET
                        || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                        || t == AudioDeviceInfo.TYPE_USB_HEADSET
                        || t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO
                        || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP) {
                        return true;
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && t == AudioDeviceInfo.TYPE_BLE_HEADSET) {
                        return true;
                    }
                }
            }
            return am.isWiredHeadsetOn() || am.isBluetoothScoOn() || am.isBluetoothA2dpOn();
        } catch (Exception ignored) {
            return false;
        }
    }

    private static final class CommDeviceHelper {
        static Object register(final AudioManager am, final android.content.Context ctx, final Runnable onUnexpectedReset) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null;
            AudioManager.OnCommunicationDeviceChangedListener listener = device -> {
                if (device == null || device.getType() == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) {
                    onUnexpectedReset.run();
                }
            };
            am.addOnCommunicationDeviceChangedListener(ContextCompat.getMainExecutor(ctx), listener);
            return listener;
        }

        static void unregister(final AudioManager am, final Object rawListener) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || rawListener == null) return;
            if (rawListener instanceof AudioManager.OnCommunicationDeviceChangedListener) {
                am.removeOnCommunicationDeviceChangedListener(
                    (AudioManager.OnCommunicationDeviceChangedListener) rawListener
                );
            }
        }
    }

    private void scheduleSpeakerReassertions() {
        voiceAudioHandler.removeCallbacks(reassertSpeakerRunnable);
        voiceAudioHandler.postDelayed(reassertSpeakerRunnable, 220L);
        voiceAudioHandler.postDelayed(reassertSpeakerRunnable, 750L);
    }

    private void registerVoiceAudioMonitors(AudioManager am) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && voiceAudioDeviceCallback == null) {
                voiceAudioDeviceCallback = new AudioDeviceCallback() {
                    @Override
                    public void onAudioDevicesAdded(AudioDeviceInfo[] addedDevices) {
                        if (voiceRoomAudioActive) {
                            voiceAudioHandler.removeCallbacks(reassertSpeakerRunnable);
                            voiceAudioHandler.postDelayed(reassertSpeakerRunnable, 120L);
                        }
                    }

                    @Override
                    public void onAudioDevicesRemoved(AudioDeviceInfo[] removedDevices) {
                        if (voiceRoomAudioActive) {
                            voiceAudioHandler.removeCallbacks(reassertSpeakerRunnable);
                            voiceAudioHandler.postDelayed(reassertSpeakerRunnable, 120L);
                        }
                    }
                };
                am.registerAudioDeviceCallback(voiceAudioDeviceCallback, voiceAudioHandler);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && voiceCommDeviceListener == null) {
                voiceCommDeviceListener = CommDeviceHelper.register(am, this, () -> {
                    if (voiceRoomAudioActive) {
                        enforceSpeakerRoutingOnUiThread();
                    }
                });
            }
        } catch (Exception ignored) {
        }
    }

    private void unregisterVoiceAudioMonitors(AudioManager am) {
        voiceAudioHandler.removeCallbacks(reassertSpeakerRunnable);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && voiceAudioDeviceCallback != null) {
                am.unregisterAudioDeviceCallback(voiceAudioDeviceCallback);
                voiceAudioDeviceCallback = null;
            }
        } catch (Exception ignored) {
            voiceAudioDeviceCallback = null;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && voiceCommDeviceListener != null) {
                CommDeviceHelper.unregister(am, voiceCommDeviceListener);
                voiceCommDeviceListener = null;
            }
        } catch (Exception ignored) {
            voiceCommDeviceListener = null;
        }
    }

    @SuppressWarnings("deprecation")
    private void pinBuiltInSpeaker(AudioManager am, boolean useSpeaker) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                if (useSpeaker) {
                    List<AudioDeviceInfo> devices = am.getAvailableCommunicationDevices();
                    AudioDeviceInfo speaker = null;
                    for (AudioDeviceInfo d : devices) {
                        if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                            speaker = d;
                            break;
                        }
                    }
                    if (speaker != null) {
                        AudioDeviceInfo current = am.getCommunicationDevice();
                        if (current == null || current.getType() != AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                            am.setCommunicationDevice(speaker);
                        }
                    }
                } else {
                    am.clearCommunicationDevice();
                }
            } catch (Exception ignored) {}
        }
        try {
            if (am.isSpeakerphoneOn() != useSpeaker) {
                am.setSpeakerphoneOn(useSpeaker);
            }
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private void enforceSpeakerRoutingOnUiThread() {
        if (!voiceRoomAudioActive) return;
        long now = SystemClock.uptimeMillis();
        if (now - lastSpeakerPinMs < 180L) return;
        lastSpeakerPinMs = now;
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            boolean external = isExternalHeadsetConnected(am);
            boolean useSpeaker = voiceRoomSpeakerPreferred && !external;
            boolean inCommMode = am.getMode() == AudioManager.MODE_IN_COMMUNICATION
                || am.getMode() == AudioManager.MODE_IN_CALL;
            if (voiceRoomMicActive || inCommMode) {
                pinBuiltInSpeaker(am, useSpeaker);
            }
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private void applyVoiceRoomAudioRouting(boolean active, boolean preferSpeaker) {
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null) return;

            if (!active) {
                voiceRoomMicActive = false;
                didBoostInitialCallVol = false;
                unregisterVoiceAudioMonitors(am);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    try { am.clearCommunicationDevice(); } catch (Exception ignored) {}
                }
                try { am.setSpeakerphoneOn(false); } catch (Exception ignored) {}
                try { am.setMode(AudioManager.MODE_NORMAL); } catch (Exception ignored) {}
                try { setVolumeControlStream(AudioManager.USE_DEFAULT_STREAM_TYPE); } catch (Exception ignored) {}
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if (voiceAudioFocusRequest != null) {
                        try { am.abandonAudioFocusRequest(voiceAudioFocusRequest); } catch (Exception ignored) {}
                        voiceAudioFocusRequest = null;
                    }
                    if (mediaAudioFocusRequest != null) {
                        try { am.abandonAudioFocusRequest(mediaAudioFocusRequest); } catch (Exception ignored) {}
                        mediaAudioFocusRequest = null;
                    }
                } else {
                    try { am.abandonAudioFocus(voiceFocusChangeListener); } catch (Exception ignored) {}
                }
                return;
            }

            registerVoiceAudioMonitors(am);

            if (!voiceRoomMicActive) {
                // Pure listener mode: keep full-volume media loudspeaker routing without MediaTek VoIP HAL attenuation
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if (mediaAudioFocusRequest == null) {
                        AudioAttributes mediaAttrs = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build();
                        mediaAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                            .setAudioAttributes(mediaAttrs)
                            .setWillPauseWhenDucked(false)
                            .setOnAudioFocusChangeListener(voiceFocusChangeListener)
                            .build();
                    }
                    am.requestAudioFocus(mediaAudioFocusRequest);
                } else {
                    am.requestAudioFocus(
                        voiceFocusChangeListener,
                        AudioManager.STREAM_MUSIC,
                        AudioManager.AUDIOFOCUS_GAIN
                    );
                }

                try {
                    am.setMode(AudioManager.MODE_NORMAL);
                } catch (Exception ignored) {}
                try {
                    setVolumeControlStream(AudioManager.STREAM_MUSIC);
                } catch (Exception ignored) {}

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    try { am.clearCommunicationDevice(); } catch (Exception ignored) {}
                }
                try { am.setSpeakerphoneOn(false); } catch (Exception ignored) {}
                scheduleSpeakerReassertions();
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (voiceAudioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    voiceAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attrs)
                        .setWillPauseWhenDucked(false)
                        .setOnAudioFocusChangeListener(voiceFocusChangeListener)
                        .build();
                }
                am.requestAudioFocus(voiceAudioFocusRequest);
            } else {
                am.requestAudioFocus(
                    voiceFocusChangeListener,
                    AudioManager.STREAM_VOICE_CALL,
                    AudioManager.AUDIOFOCUS_GAIN
                );
            }

            try {
                am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            } catch (Exception ignored) {}
            try {
                setVolumeControlStream(AudioManager.STREAM_VOICE_CALL);
                if (!didBoostInitialCallVol) {
                    didBoostInitialCallVol = true;
                    int curCallVol = am.getStreamVolume(AudioManager.STREAM_VOICE_CALL);
                    int maxCallVol = am.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL);
                    if (maxCallVol > 0 && curCallVol <= Math.max(1, maxCallVol / 3)) {
                        int safeTarget = Math.max(1, (int) Math.ceil(maxCallVol * 0.60));
                        am.setStreamVolume(AudioManager.STREAM_VOICE_CALL, safeTarget, 0);
                    }
                }
            } catch (Exception ignored) {}

            boolean useSpeaker = preferSpeaker && !isExternalHeadsetConnected(am);
            lastSpeakerPinMs = SystemClock.uptimeMillis();
            pinBuiltInSpeaker(am, useSpeaker);
            scheduleSpeakerReassertions();
        } catch (Exception ignored) {
        }
    }

    private void applySystemBarAppearance(boolean darkStatusIcons, boolean darkNavIcons) {
        try {
            Window window = getWindow();
            if (window == null) return;
            WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(window, window.getDecorView());
            controller.setAppearanceLightStatusBars(darkStatusIcons);
            controller.setAppearanceLightNavigationBars(darkNavIcons);
        } catch (Exception ignored) {
        }
    }

    private void pushSafeAreaInsetsToWebView(int topPx, int bottomPx) {
        try {
            if (bridge == null || bridge.getWebView() == null) return;
            float density = getResources().getDisplayMetrics().density;
            if (density <= 0f) density = 1f;
            int topDp = Math.max(0, Math.round(topPx / density));
            int bottomDp = Math.max(0, Math.round(bottomPx / density));
            if (topDp == lastPushedTopDp && bottomDp == lastPushedBottomDp) return;
            lastPushedTopDp = topDp;
            lastPushedBottomDp = bottomDp;
            String js = "(function(){" +
                "var r=document.documentElement;" +
                "if(!r)return;" +
                "r.style.setProperty('--lion-safe-top','" + topDp + "px');" +
                "r.style.setProperty('--lion-safe-bottom','" + bottomDp + "px');" +
                "window.__LION_SAFE_INSETS__={top:" + topDp + ",bottom:" + bottomDp + "};" +
                "})();";
            bridge.getWebView().evaluateJavascript(js, null);
        } catch (Exception ignored) {
        }
    }

    private void setupEdgeToEdgeWindow() {
        try {
            Window window = getWindow();
            if (window == null) return;
            // Draw app content edge-to-edge behind both the status bar and navigation bar
            WindowCompat.setDecorFitsSystemWindows(window, false);
            window.setBackgroundDrawable(new ColorDrawable(Color.parseColor("#5B21B6")));
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(lp);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }
            applySystemBarAppearance(lastLightStatusIcons, lastLightNavIcons);

            final View decorView = window.getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(decorView, (v, windowInsets) -> {
                Insets sysBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                Insets cutout = windowInsets.getInsets(WindowInsetsCompat.Type.displayCutout());
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

                int topPx = Math.max(sysBars.top, cutout.top);
                int bottomNavPx = Math.max(sysBars.bottom, cutout.bottom);
                lastSafeTopPx = topPx;
                lastSafeBottomPx = bottomNavPx;

                // Apply only keyboard (IME) inset as bottom padding so inputs stay visible
                // while artwork remains truly edge-to-edge behind status and nav bars.
                int imeOverlapPx = Math.max(0, ime.bottom - bottomNavPx);
                View contentRoot = findViewById(android.R.id.content);
                if (contentRoot != null && contentRoot.getPaddingBottom() != imeOverlapPx) {
                    contentRoot.setPadding(0, 0, 0, imeOverlapPx);
                }

                pushSafeAreaInsetsToWebView(topPx, ime.bottom > bottomNavPx ? 0 : bottomNavPx);
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(decorView);
        } catch (Exception ignored) {
        }
    }

    private void ensureNoMediaMarkers() {
        try {
            File[] dirs = new File[] {
                getFilesDir(),
                getCacheDir(),
                getExternalFilesDir(null),
                getExternalCacheDir()
            };
            for (File dir : dirs) {
                if (dir == null) continue;
                if (!dir.exists()) {
                    dir.mkdirs();
                }
                File marker = new File(dir, ".nomedia");
                if (!marker.exists()) {
                    marker.createNewFile();
                }
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        new Thread(this::ensureNoMediaMarkers, "LionNoMedia").start();

        lastLightStatusIcons = false;
        lastLightNavIcons = false;
        setupEdgeToEdgeWindow();

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(Color.parseColor("#5B21B6"));
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setFadingEdgeLength(0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                } catch (Exception ignored) {
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                webView.setForceDarkAllowed(false);
            }

            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            settings.setSupportMultipleWindows(false);
            settings.setGeolocationEnabled(false);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                settings.setOffscreenPreRaster(false);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                try {
                    settings.setForceDark(WebSettings.FORCE_DARK_OFF);
                } catch (Exception ignored) {
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                try {
                    settings.setAlgorithmicDarkeningAllowed(false);
                } catch (Exception ignored) {
                }
            }

            try {
                CookieManager cookieManager = CookieManager.getInstance();
                cookieManager.setAcceptCookie(true);
                cookieManager.setAcceptThirdPartyCookies(webView, true);
            } catch (Exception ignored) {
            }

            webView.addJavascriptInterface(new NativeAuthBridge(), "LionNativeAuth");
            webView.addJavascriptInterface(new NativeRoomBridge(), "LionNativeRoom");
            webView.addJavascriptInterface(new NativeMusicBridge(), "LionAndroidMusic");

            webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        if (isTrustedAudioOrigin(request.getOrigin())) {
                            List<String> allowed = new ArrayList<>();
                            for (String res : request.getResources()) {
                                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                                    allowed.add(res);
                                }
                            }
                            if (!allowed.isEmpty()) {
                                if (hasAudioPermission()) {
                                    request.grant(allowed.toArray(new String[0]));
                                    return;
                                }
                                if (pendingWebAudioPermissionRequest != null && pendingWebAudioPermissionRequest != request) {
                                    try { pendingWebAudioPermissionRequest.deny(); } catch (Exception ignored) {}
                                }
                                pendingWebAudioPermissionRequest = request;
                                ActivityCompat.requestPermissions(
                                    MainActivity.this,
                                    new String[]{
                                        Manifest.permission.RECORD_AUDIO,
                                        Manifest.permission.MODIFY_AUDIO_SETTINGS
                                    },
                                    AUDIO_PERMISSION_REQUEST_CODE
                                );
                                return;
                            }
                        }
                        super.onPermissionRequest(request);
                    });
                }
            });
        }

        // Route hardware Back / swipe-back straight to Lion Chat's in-app navigation stack
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    final WebView webView = bridge.getWebView();
                    webView.evaluateJavascript(
                        "(function(){return (typeof window.__lionHandleAndroidBack==='function') ? window.__lionHandleAndroidBack() : 'MISSING';})()",
                        result -> {
                            if ("true".equals(result)) {
                                return;
                            }
                            if ("false".equals(result)) {
                                finish();
                                return;
                            }
                            if (webView.canGoBack()) {
                                webView.goBack();
                            } else {
                                finish();
                            }
                        }
                    );
                } else {
                    finish();
                }
            }
        });

        handleDeepLinkIntent(getIntent());

        if (!hasAudioPermission()) {
            ActivityCompat.requestPermissions(
                this,
                new String[]{
                    Manifest.permission.RECORD_AUDIO,
                    Manifest.permission.MODIFY_AUDIO_SETTINGS
                },
                AUDIO_PERMISSION_REQUEST_CODE
            );
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == AUDIO_PERMISSION_REQUEST_CODE) {
            PermissionRequest pending = pendingWebAudioPermissionRequest;
            pendingWebAudioPermissionRequest = null;
            if (pending != null) {
                try {
                    if (hasAudioPermission()) {
                        List<String> allowed = new ArrayList<>();
                        for (String res : pending.getResources()) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                                allowed.add(res);
                            }
                        }
                        if (!allowed.isEmpty()) {
                            pending.grant(allowed.toArray(new String[0]));
                        } else {
                            pending.deny();
                        }
                    } else {
                        pending.deny();
                    }
                } catch (Exception ignored) {
                }
            }
            if (voiceRoomAudioActive) {
                applyVoiceRoomAudioRouting(true, voiceRoomSpeakerPreferred);
            }
            return;
        }
        if (requestCode == MEDIA_AUDIO_PERMISSION_REQUEST_CODE) {
            boolean granted = grantResults != null && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                scanDeviceMediaStoreAsync();
            } else {
                emitNativeMusicReady(false, true, 0);
            }
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        applyKeepScreenOnFlag(roomKeepScreenOn);
        if (voiceRoomAudioActive) {
            applyVoiceRoomAudioRouting(true, voiceRoomSpeakerPreferred);
        }
        applySystemBarAppearance(lastLightStatusIcons, lastLightNavIcons);
        View decor = getWindow() != null ? getWindow().getDecorView() : null;
        if (decor != null) {
            ViewCompat.requestApplyInsets(decor);
        }
    }

    @Override
    public void onDestroy() {
        try {
            if (!isChangingConfigurations()) {
                RoomVoiceForegroundService.dispatchLeaveAsync();
            }
            stopAndReleaseNativePlayer(false);
            applyKeepScreenOnFlag(false);
            voiceRoomAudioActive = false;
            applyVoiceRoomAudioRouting(false, false);
            stopService(new Intent(this, RoomVoiceForegroundService.class));
        } catch (Exception ignored) {
        }
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleDeepLinkIntent(intent);
    }

    private void handleDeepLinkIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if (!"lionchat".equalsIgnoreCase(data.getScheme()) || !"auth".equalsIgnoreCase(data.getHost())) {
            return;
        }
        final String code = data.getQueryParameter("code");
        final String state = data.getQueryParameter("state");
        if (code == null || code.isEmpty() || state == null || state.isEmpty()) {
            return;
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            final WebView webView = this.bridge.getWebView();
            final String jsCode = JSONObject.quote(code);
            final String jsState = JSONObject.quote(state);
            webView.post(() -> webView.evaluateJavascript(
                "(function(){if(typeof window.__lionHandleMobileAuthCallback==='function'){window.__lionHandleMobileAuthCallback(" + jsCode + "," + jsState + ");}})()",
                null
            ));
        }
    }

    private boolean hasAudioPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isTrustedAudioOrigin(Uri origin) {
        if (origin == null) return false;
        String host = origin.getHost();
        if (host == null) return false;
        return host.equalsIgnoreCase("localhost")
            || host.equals("127.0.0.1")
            || isTrustedOrigin(origin);
    }

    private boolean isTrustedOrigin(Uri origin) {
        if (origin == null) return false;
        String host = origin.getHost();
        if (host == null) return false;
        return host.equalsIgnoreCase(ALLOWED_HOST)
            || host.endsWith(".ai.studio")
            || host.endsWith(".run.app");
    }
}
`;

fs.mkdirSync(path.dirname(mainActivityPath), { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivitySource, 'utf8');

// 3b. Write RoomVoiceForegroundService.java for reliable room voice/seat persistence while screen is off
const fgServicePath = path.join(appMainDir, 'java', pkgRelPath, 'RoomVoiceForegroundService.java');
const fgServiceSource = `package ${appId};

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class RoomVoiceForegroundService extends Service {
    public static final String EXTRA_ROOM_NAME = "room_name";
    private static final String CHANNEL_ID = "lion_chat_room_voice";
    private static final int NOTIFICATION_ID = 4101;
    private static final long MAX_WAKE_LOCK_MS = 3L * 60L * 60L * 1000L; // 3h safety cap
    private static final Object SESSION_LOCK = new Object();
    private static volatile String activeRoomId = null;
    private static volatile String activeUserId = null;
    private static volatile String activeApiBaseUrl = null;
    private static volatile String activeAuthToken = null;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    public static void setActiveRoomSession(String roomId, String userId, String apiBaseUrl, String authToken) {
        synchronized (SESSION_LOCK) {
            activeRoomId = roomId != null ? roomId.trim() : null;
            activeUserId = userId != null ? userId.trim() : null;
            activeApiBaseUrl = apiBaseUrl != null ? apiBaseUrl.trim().replaceAll("/+$", "") : null;
            activeAuthToken = authToken != null && !authToken.trim().isEmpty() ? authToken.trim() : null;
        }
    }

    public static void clearActiveRoomSession() {
        synchronized (SESSION_LOCK) {
            activeRoomId = null;
            activeUserId = null;
            activeApiBaseUrl = null;
            activeAuthToken = null;
        }
    }

    private static boolean isTrustedLeaveBaseUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty()) return false;
        try {
            Uri uri = Uri.parse(rawUrl);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || host == null) return false;
            if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) return false;
            String lowerHost = host.toLowerCase();
            return lowerHost.equals("lionchat00.ai.studio")
                || lowerHost.endsWith(".ai.studio")
                || lowerHost.endsWith(".run.app");
        } catch (Exception ignored) {
            return false;
        }
    }

    public static Thread dispatchLeaveAsync() {
        final String roomId;
        final String userId;
        final String apiBaseUrl;
        final String authToken;
        synchronized (SESSION_LOCK) {
            roomId = activeRoomId;
            userId = activeUserId;
            apiBaseUrl = activeApiBaseUrl;
            authToken = activeAuthToken;
            // Clear immediately so onTaskRemoved + onDestroy never send duplicate leave requests
            activeRoomId = null;
            activeUserId = null;
            activeApiBaseUrl = null;
            activeAuthToken = null;
        }
        if (roomId == null || userId == null || roomId.isEmpty() || userId.isEmpty()) {
            return null;
        }
        if (!roomId.matches("[A-Za-z0-9_-]+")) {
            return null;
        }
        final String baseUrl = isTrustedLeaveBaseUrl(apiBaseUrl)
            ? apiBaseUrl
            : "https://lionchat00.ai.studio";

        Thread worker = new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(baseUrl + "/api/rooms/" + roomId + "/leave");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(2500);
                conn.setReadTimeout(2500);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                if (authToken != null && !authToken.isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + authToken);
                }
                JSONObject payload = new JSONObject();
                try {
                    payload.put("userId", Long.parseLong(userId));
                } catch (Exception e) {
                    payload.put("userId", userId);
                }
                byte[] body = payload.toString().getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(body.length);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(body);
                    os.flush();
                }
                conn.getResponseCode();
            } catch (Exception ignored) {
            } finally {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Exception ignored) {
                    }
                }
            }
        }, "LionChat-LeaveOnSwipe");
        worker.start();
        return worker;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String roomName = intent != null ? intent.getStringExtra(EXTRA_ROOM_NAME) : null;
        if (roomName == null || roomName.trim().isEmpty()) {
            roomName = "غرفة صوتية";
        }
        Notification notification = buildNotification(roomName.trim());
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                boolean hasMic = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;
                if (hasMic) {
                    startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
                } else {
                    stopSelf();
                    return START_NOT_STICKY;
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
            acquirePartialWakeLock();
            acquireLowLatencyWifiLock();
        } catch (Exception ignored) {
            stopSelf();
            return START_NOT_STICKY;
        }
        return START_NOT_STICKY;
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "الغرفة الصوتية النشطة",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("يحافظ على بقائك متصلاً داخل الغرفة الصوتية عند إطفاء الشاشة");
            channel.setSound(null, null);
            channel.enableVibration(false);
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String roomName) {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, launchIntent, piFlags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Lion Chat")
            .setContentText("متصل داخل: " + roomName)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setContentIntent(pendingIntent)
            .build();
    }

    private void acquirePartialWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) return;
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LionChat:RoomVoiceWakeLock");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire(MAX_WAKE_LOCK_MS);
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
        } finally {
            wakeLock = null;
        }
    }

    private void acquireLowLatencyWifiLock() {
        try {
            if (wifiLock != null && wifiLock.isHeld()) return;
            WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                    : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                wifiLock = wm.createWifiLock(mode, "LionChat:RoomVoiceWifiLock");
                wifiLock.setReferenceCounted(false);
                wifiLock.acquire();
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseWifiLock() {
        try {
            if (wifiLock != null && wifiLock.isHeld()) {
                wifiLock.release();
            }
        } catch (Exception ignored) {
        } finally {
            wifiLock = null;
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        Thread worker = dispatchLeaveAsync();
        releaseWifiLock();
        releaseWakeLock();
        stopForeground(true);
        if (worker != null) {
            try {
                worker.join(1400);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        releaseWifiLock();
        releaseWakeLock();
        stopForeground(true);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;
fs.writeFileSync(fgServicePath, fgServiceSource, 'utf8');

// 4. Update strings.xml & colors.xml for matching app title, adaptive icon purple background, and dark window
const valuesDir = path.join(resDir, 'values');
fs.mkdirSync(valuesDir, { recursive: true });
const bgColorXml = path.join(valuesDir, 'ic_launcher_background.xml');
fs.writeFileSync(
  bgColorXml,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#430998</color>\n</resources>\n`,
  'utf8'
);

const stylesPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (styles.includes('android:statusBarColor">#0D0A18')) {
    styles = styles.replace(/android:statusBarColor">#0D0A18/g, 'android:statusBarColor">@android:color/transparent');
  }
  if (styles.includes('android:navigationBarColor">#0D0A18')) {
    styles = styles.replace(/android:navigationBarColor">#0D0A18/g, 'android:navigationBarColor">@android:color/transparent');
  }
  if (!styles.includes('android:statusBarColor')) {
    styles = styles.replace(
      /(<style name="AppTheme\.NoActionBar"[^>]*>)/,
      `$1\n        <item name="android:windowBackground">#5B21B6</item>\n        <item name="android:statusBarColor">@android:color/transparent</item>\n        <item name="android:navigationBarColor">@android:color/transparent</item>\n        <item name="android:windowTranslucentStatus">false</item>\n        <item name="android:windowTranslucentNavigation">false</item>`
    );
  }
  if (styles.includes('AppTheme.NoActionBarLaunch') && !styles.includes('windowSplashScreenBackground')) {
    styles = styles.replace(
      /(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)/,
      `$1\n        <item name="windowSplashScreenBackground">#5B21B6</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>`
    );
  }
  styles = styles.replace(/Theme\.AppCompat\.DayNight\.NoActionBar/g, 'Theme.AppCompat.Light.NoActionBar');
  fs.writeFileSync(stylesPath, styles, 'utf8');
}

const valuesV28Dir = path.join(resDir, 'values-v28');
fs.mkdirSync(valuesV28Dir, { recursive: true });
fs.writeFileSync(
  path.join(valuesV28Dir, 'styles.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">#5B21B6</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowTranslucentStatus">false</item>
        <item name="android:windowTranslucentNavigation">false</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>
</resources>
`,
  'utf8'
);

const valuesV29Dir = path.join(resDir, 'values-v29');
fs.mkdirSync(valuesV29Dir, { recursive: true });
fs.writeFileSync(
  path.join(valuesV29Dir, 'styles.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">#5B21B6</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowTranslucentStatus">false</item>
        <item name="android:windowTranslucentNavigation">false</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:enforceStatusBarContrast">false</item>
        <item name="android:enforceNavigationBarContrast">false</item>
        <item name="android:forceDarkAllowed">false</item>
    </style>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="windowSplashScreenBackground">#5B21B6</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:forceDarkAllowed">false</item>
    </style>
</resources>
`,
  'utf8'
);

// 5. Generate real Lion Chat launcher icons & splash screen from official logo (public/pwa-512x512.png)
const srcIcon = fs.existsSync(path.join(rootDir, 'public', 'pwa-512x512.png'))
  ? path.join(rootDir, 'public', 'pwa-512x512.png')
  : path.join(rootDir, 'public', 'pwa-192x192.png');

function hasCmd(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const useConvert = hasCmd('convert');

function resizePng(input, output, size) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (useConvert) {
    execFileSync('convert', [input, '-filter', 'Lanczos', '-resize', `${size}x${size}!`, '-depth', '8', '-strip', output], { stdio: 'ignore' });
  } else {
    fs.copyFileSync(input, output);
  }
}

function makeRoundedIcon(input, output, size, radiusPct) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (!useConvert) {
    fs.copyFileSync(input, output);
    return;
  }
  const rad = Math.max(2, Math.round((size * radiusPct) / 100));
  const tmpLogo = `${output}.logo.tmp.png`;
  const tmpMask = `${output}.mask.tmp.png`;
  try {
    execFileSync('convert', [input, '-filter', 'Lanczos', '-resize', `${size}x${size}!`, '-alpha', 'set', tmpLogo], { stdio: 'ignore' });
    execFileSync('convert', ['-size', `${size}x${size}`, 'xc:black', '-fill', 'white', '-draw', `roundrectangle 0,0 ${size - 1},${size - 1} ${rad},${rad}`, tmpMask], { stdio: 'ignore' });
    execFileSync('convert', [tmpLogo, tmpMask, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', '-depth', '8', '-strip', output], { stdio: 'ignore' });
  } finally {
    fs.rmSync(tmpLogo, { force: true });
    fs.rmSync(tmpMask, { force: true });
  }
}

function makeAdaptiveForeground(input, output, size) {
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (!useConvert) {
    fs.copyFileSync(input, output);
    return;
  }
  // Place the rounded official logo at 62% of the 108dp foreground so neither the lion
  // nor "LION CHAT" text gets clipped by circular or squircle Android launcher masks.
  const inner = Math.round(size * 0.62);
  const rad = Math.max(4, Math.round(inner * 0.21));
  const tmpLogo = `${output}.logo.tmp.png`;
  const tmpMask = `${output}.mask.tmp.png`;
  const tmpMasked = `${output}.masked.tmp.png`;
  try {
    execFileSync('convert', [input, '-filter', 'Lanczos', '-resize', `${inner}x${inner}!`, '-alpha', 'set', tmpLogo], { stdio: 'ignore' });
    execFileSync('convert', ['-size', `${inner}x${inner}`, 'xc:black', '-fill', 'white', '-draw', `roundrectangle 2,2 ${inner - 3},${inner - 3} ${rad},${rad}`, '-blur', '0x1', tmpMask], { stdio: 'ignore' });
    execFileSync('convert', [tmpLogo, tmpMask, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', tmpMasked], { stdio: 'ignore' });
    execFileSync(
      'convert',
      ['-size', `${size}x${size}`, '-depth', '8', 'gradient:#48099F-#370588', tmpMasked, '-gravity', 'center', '-composite', '-depth', '8', '-strip', output],
      { stdio: 'ignore' }
    );
  } finally {
    fs.rmSync(tmpLogo, { force: true });
    fs.rmSync(tmpMask, { force: true });
    fs.rmSync(tmpMasked, { force: true });
  }
}

const densities = [
  { name: 'mipmap-mdpi', launcher: 48, foreground: 108 },
  { name: 'mipmap-hdpi', launcher: 72, foreground: 162 },
  { name: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
  { name: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
  { name: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
];

if (fs.existsSync(srcIcon)) {
  for (const d of densities) {
    const dir = path.join(resDir, d.name);
    resizePng(srcIcon, path.join(dir, 'ic_launcher.png'), d.launcher);
    makeRoundedIcon(srcIcon, path.join(dir, 'ic_launcher_round.png'), d.launcher, 50);
    makeAdaptiveForeground(srcIcon, path.join(dir, 'ic_launcher_foreground.png'), d.foreground);
  }

  // Generate vibrant wavy multi-color splash image (large centered official logo, zero dark scrim)
  const splashTarget = path.join(resDir, 'drawable', 'splash.png');
  fs.mkdirSync(path.dirname(splashTarget), { recursive: true });
  if (useConvert) {
    const tmpSplashLogo = `${splashTarget}.logo.tmp.png`;
    const tmpSplashWave = `${splashTarget}.wave.tmp.png`;
    try {
      makeRoundedIcon(srcIcon, tmpSplashLogo, 540, 22);
      execFileSync(
        'convert',
        [
          '-size', '1080x1920',
          '-depth', '8',
          'gradient:#4F46E5-#EC4899',
          '(', '-size', '1080x1920', 'radial-gradient:#F59E0B-#000000', ')',
          '-geometry', '+220-340',
          '-compose', 'Screen',
          '-composite',
          '(', '-size', '1080x1920', 'radial-gradient:#38BDF8-#000000', ')',
          '-geometry', '-240+380',
          '-compose', 'Screen',
          '-composite',
          '-compose', 'Over',
          tmpSplashWave,
        ],
        { stdio: 'ignore' }
      );
      execFileSync(
        'convert',
        [tmpSplashWave, tmpSplashLogo, '-gravity', 'center', '-composite', '-depth', '8', '-strip', splashTarget],
        { stdio: 'ignore' }
      );
    } catch {
      execFileSync(
        'convert',
        ['-size', '1080x1920', '-depth', '8', 'gradient:#5B21B6-#EC4899', tmpSplashLogo, '-gravity', 'center', '-composite', '-depth', '8', '-strip', splashTarget],
        { stdio: 'ignore' }
      );
    } finally {
      fs.rmSync(tmpSplashLogo, { force: true });
      fs.rmSync(tmpSplashWave, { force: true });
    }
  } else {
    fs.copyFileSync(srcIcon, splashTarget);
  }

  // Replace Capacitor's default density-specific splash images so our vibrant wavy Lion Chat splash always wins
  if (fs.existsSync(resDir)) {
    for (const entry of fs.readdirSync(resDir, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith('drawable-')) {
        const candidate = path.join(resDir, entry.name, 'splash.png');
        if (fs.existsSync(candidate)) {
          fs.copyFileSync(splashTarget, candidate);
        }
      }
    }
  }
}

console.log(`Prepared Capacitor Android project for ${appId} -> ${appUrl}`);
