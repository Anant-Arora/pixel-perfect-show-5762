const variant = process.env.APP_VARIANT || "demo";
if (!["demo", "staging", "production"].includes(variant)) throw Error("Unknown variant");
const live = variant !== "demo",
  id = "com.cashronicle.mobile" + (variant === "production" ? "" : "." + variant);
const cfg = live
  ? {
      api: process.env.API_ORIGIN,
      url: process.env.SUPABASE_URL,
      key: process.env.SUPABASE_PUBLISHABLE_KEY,
    }
  : {};
if (
  live &&
  (![cfg.api, cfg.url].every((s) => /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s || "")) ||
    !cfg.key?.startsWith("sb_publishable_"))
)
  throw Error("Set HTTPS origins and a public sb_publishable_ key");
module.exports = {
  name: "Cashronicle",
  slug: "cashronicle",
  scheme: id,
  version: "1.0.0",
  orientation: "default",
  userInterfaceStyle: "automatic",
  icon: "./generated/icon.png",
  newArchEnabled: false,
  android: {
    package: id,
    versionCode: 1,
    allowBackup: false,
    adaptiveIcon: { foregroundImage: "./generated/foreground.png", backgroundColor: "#073937" },
    blockedPermissions: [
      ...(live
        ? []
        : [
            "android.permission.INTERNET",
            "android.permission.POST_NOTIFICATIONS",
            "android.permission.USE_FINGERPRINT",
            "android.permission.USE_BIOMETRIC",
          ]),
      "android.permission.ACCESS_WIFI_STATE",
      "android.permission.RECEIVE_BOOT_COMPLETED",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.DETECT_SCREEN_CAPTURE",
      "android.permission.WAKE_LOCK",
      "com.google.android.c2dm.permission.RECEIVE",
      "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
      "com.sec.android.provider.badge.permission.READ",
      "com.sec.android.provider.badge.permission.WRITE",
      "com.htc.launcher.permission.READ_SETTINGS",
      "com.htc.launcher.permission.UPDATE_SHORTCUT",
      "com.sonyericsson.home.permission.BROADCAST_BADGE",
      "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
      "com.anddoes.launcher.permission.UPDATE_COUNT",
      "com.majeur.launcher.permission.UPDATE_BADGE",
      "com.huawei.android.launcher.permission.CHANGE_BADGE",
      "com.huawei.android.launcher.permission.READ_SETTINGS",
      "com.huawei.android.launcher.permission.WRITE_SETTINGS",
      "android.permission.READ_APP_BADGE",
      "com.oppo.launcher.permission.READ_SETTINGS",
      "com.oppo.launcher.permission.WRITE_SETTINGS",
      "me.everything.badger.permission.BADGE_COUNT_READ",
      "me.everything.badger.permission.BADGE_COUNT_WRITE",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.SCHEDULE_EXACT_ALARM",
      "android.permission.USE_EXACT_ALARM",
    ],
  },
  plugins: [
    "expo-secure-store",
    "expo-local-authentication",
    [
      "expo-splash-screen",
      { backgroundColor: "#073937", image: "./generated/splash.png", imageWidth: 132 },
    ],
  ],
  extra: { variant, id, ...cfg },
};
