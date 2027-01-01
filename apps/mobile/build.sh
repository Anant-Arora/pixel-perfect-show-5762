#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export APP_VARIANT="${APP_VARIANT:-demo}" CI=1 EXPO_NO_TELEMETRY=1
case "$APP_VARIANT" in
  demo|staging) TASK=assembleRelease ;;
  production) TASK=bundleRelease ;;
  *) exit 2 ;;
esac
node art.cjs
npm run prebuild
export NODE_ENV=production
if [ "$APP_VARIANT" != production ]; then
  dir=$(mktemp -d)
  trap 'rm -rf "$dir"' EXIT
  export STORE_PATH="$dir/internal.jks" STORE_PASSWORD="$(openssl rand -hex 24)" KEY_ALIAS=internal
  export KEY_PASSWORD="$STORE_PASSWORD"
  keytool -genkeypair -keystore "$STORE_PATH" -alias "$KEY_ALIAS" -storepass:env STORE_PASSWORD -keypass:env KEY_PASSWORD -keyalg RSA -keysize 3072 -validity 3650 -dname CN=CashronicleInternal
fi
: "${STORE_PATH:?}" "${STORE_PASSWORD:?}" "${KEY_PASSWORD:?}" "${KEY_ALIAS:?}"
python3 - <<'PY'
from pathlib import Path
p=Path('android/app/build.gradle')
s=p.read_text()
assert s.count('defaultConfig {') == 1
s=s.replace("defaultConfig {","defaultConfig {\n        ndk { abiFilters 'arm64-v8a', 'x86_64' }")
assert 'signingConfigs {' in s and s.count('signingConfig signingConfigs.debug')==2
s=s.replace('signingConfigs {','''signingConfigs {
        distribution {
            storeFile file(System.getenv("STORE_PATH"))
            storePassword System.getenv("STORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }''')
p.write_text(s.replace('signingConfig signingConfigs.debug','signingConfig signingConfigs.distribution'))
m=Path('android/app/src/main/AndroidManifest.xml')
m.write_text(m.read_text().replace('<application ','<application android:usesCleartextTraffic="false" '))
PY
(cd android && ./gradlew --no-daemon --max-workers=2 -PreactNativeArchitectures=arm64-v8a,x86_64 :app:"$TASK")
if [ "$TASK" = assembleRelease ]; then
  mkdir -p dist
  cp android/app/build/outputs/apk/release/app-release.apk "dist/Cashronicle-$APP_VARIANT.apk"
  cd dist
  apk=Cashronicle-$APP_VARIANT.apk
  tools="$ANDROID_HOME/build-tools/36.0.0"
  "$tools/apksigner" verify --verbose --print-certs "$apk"
  "$tools/aapt" dump badging "$apk" > manifest.txt
  grep "name='com.cashronicle.mobile.$APP_VARIANT'" manifest.txt
  grep -E 'sdkVersion|targetSdkVersion|native-code' manifest.txt
  ! grep -E 'android.permission.(READ_MEDIA_IMAGES|READ_SMS|READ_CONTACTS|MANAGE_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|READ_EXTERNAL_STORAGE|RECORD_AUDIO|ACCESS_FINE_LOCATION)' manifest.txt || exit 1
  grep -Fx "native-code: 'arm64-v8a' 'x86_64'" manifest.txt
  if [ "$APP_VARIANT" = demo ]; then
    ! grep -E "uses-permission: name='android.permission.(INTERNET|POST_NOTIFICATIONS)'" manifest.txt || exit 1
  fi
  for arch in arm64-v8a x86_64; do
    unzip -t "$apk" "lib/$arch/libexpo-modules-core.so" "lib/$arch/libhermes.so" "lib/$arch/libreactnative.so"
  done
  unzip -t "$apk" assets/index.android.bundle
  sha256sum "$apk" | tee "$apk.sha256"
  stat --format=%s "$apk"
fi
