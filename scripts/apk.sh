#!/usr/bin/env bash
set -euo pipefail
: "${ANDROID_HOME:?Set Android SDK directory}"
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
jar=$ANDROID_HOME/platforms/android-35/android.jar
out=$(mktemp -d)
src=android/app/src/main
mkdir -p build "$out/classes"
sed 's/<manifest /<manifest package="com.mywork.app" android:versionCode="11" android:versionName="1.0.0" /;s/<application /<uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"\/><application /' "$src/AndroidManifest.xml" > "$out/AndroidManifest.xml"
aapt2 compile --dir "$src/res" -o "$out/res.zip"
aapt2 link -I "$jar" --manifest "$out/AndroidManifest.xml" -A dist -o "$out/raw.apk" "$out/res.zip"
javac --release 17 -classpath "$jar" -d "$out/classes" "$src/java/com/mywork/app/MainActivity.java"
d8 --min-api 26 --lib "$jar" --output "$out" "$out"/classes/com/mywork/app/*.class
(cd "$out" && zip -q raw.apk classes.dex)
zipalign -f 4 "$out/raw.apk" "$out/aligned.apk"
ks="${APK_KEYSTORE:-$out/mywork-debug.jks}"
if [[ ! -f "$ks" ]]; then
 keytool -genkeypair -keystore "$ks" -alias debug -keyalg RSA -validity 3650 -dname CN=myWork -storepass:env APK_PASS
fi
apk=build/myWork-1.0.0-test.apk
apksigner sign --ks "$ks" --ks-pass env:APK_PASS --out "$apk" "$out/aligned.apk"
apksigner verify --verbose "$apk"
aapt dump badging "$apk" | head -1 || true
