#!/usr/bin/env bash
set -euo pipefail
sdk="${ANDROID_HOME:?Définir ANDROID_HOME}"
tools="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
mkdir -p build/classes build/dex
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar" -d build/classes Main.java
"$tools/d8" --min-api 24 --lib "$jar" --output build/dex build/classes/fr/dancekid/*.class
"$tools/aapt2" link -I "$jar" --manifest AndroidManifest.xml -A assets -o build/base.apk
(cd build/dex && zip -q ../base.apk classes.dex)
"$tools/zipalign" -f 4 build/base.apk build/aligned.apk
if [[ ! -f build/test.jks ]]; then
 keytool -genkeypair -keystore build/test.jks -storepass android -keypass android -alias debug -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=DanceKid Debug"
fi
"$tools/apksigner" sign --ks build/test.jks --ks-pass pass:android --out build/DanceKid.apk build/aligned.apk
"$tools/apksigner" verify --verbose build/DanceKid.apk
