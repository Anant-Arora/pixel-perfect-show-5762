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
