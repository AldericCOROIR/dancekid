#!/usr/bin/env bash
set -euo pipefail
sdk="${ANDROID_HOME:?Définir ANDROID_HOME}"
tools="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
mkdir -p build/classes build/dex
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar" -d build/classes *.java
"$tools/d8" --min-api 24 --lib "$jar" --output build/dex build/classes/fr/dancekid/*.class
"$tools/aapt2" link -I "$jar" --manifest AndroidManifest.xml -A assets -o build/base.apk
(cd build/dex && zip -q ../base.apk classes.dex)
"$tools/zipalign" -f 4 build/base.apk build/aligned.apk
# Android only updates an app in place when every version carries the same key. SIGNING_KEY (a GitHub secret) holds it,
# as a base64 PKCS12 file. Without it, a throwaway key signs a build for tests.
if [[ -n "${SIGNING_KEY:-}" ]]; then
 store=build/release.p12
 (umask 077; printf %s "$SIGNING_KEY" | base64 -di > "$store")
 trap 'rm -f build/release.p12' EXIT
 pass=dancekid
else
 store=build/test.p12
 pass=android
 [[ -f $store ]] || keytool -genkeypair -keystore $store -storetype PKCS12 -storepass $pass -alias dancekid -keyalg EC -groupname secp256r1 -validity 10000 -dname "CN=DanceKid Debug"
fi
"$tools/apksigner" sign --ks $store --ks-key-alias dancekid --ks-pass pass:$pass --out build/DanceKid.apk build/aligned.apk
"$tools/apksigner" verify --verbose --print-certs build/DanceKid.apk | tee build/signature.txt
if [[ -n "${SIGNING_KEY:-}" ]]; then grep -q "$(cat signing-cert.sha256)" build/signature.txt; fi
