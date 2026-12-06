#!/bin/bash
# Signing values come from the secrets at build time. Set before running:
#   KS_PATH (keystore file), KS_PASS, KS_KEY_PASS, KS_ALIAS. Never write them in this file.
: "${KS_PATH:?set KS_PATH}"; : "${KS_PASS:?set KS_PASS}"; : "${KS_KEY_PASS:?set KS_KEY_PASS}"; : "${KS_ALIAS:?set KS_ALIAS}"
set -e
SDK=/tmp/sdk
BT=$SDK/android-14
PLATFORM=$SDK/android-35/android.jar
SRC=/tmp/mapp
OUT=$SRC/out
rm -rf $OUT && mkdir -p $OUT/res $OUT/classes $OUT/dex $OUT/gen $OUT/assets && cp -r $SRC/www $OUT/assets/www

$BT/aapt2 compile --dir $SRC/android/res -o $OUT/res/res.zip
$BT/aapt2 link -o $OUT/base.apk -I $PLATFORM --manifest $SRC/android/AndroidManifest.xml -R $OUT/res/res.zip -A $OUT/assets --java $OUT/gen --min-sdk-version 23 --target-sdk-version 34 --version-code 2 --version-name 1.0.1 --auto-add-overlay
java -jar $SDK/ecj.jar -nowarn -source 1.7 -target 1.7 -proc:none -bootclasspath $PLATFORM -classpath $PLATFORM -d $OUT/classes $(find $SRC/android/java -name '*.java') $(find $OUT/gen -name '*.java')
$BT/d8 --min-api 23 --lib $PLATFORM --output $OUT/dex $(find $OUT/classes -name '*.class')
cp $OUT/base.apk $OUT/unsigned.apk
(cd $OUT/dex && zip -q -X $OUT/unsigned.apk classes.dex)
$BT/zipalign -f -p 4 $OUT/unsigned.apk $OUT/aligned.apk
$BT/apksigner sign --ks "$KS_PATH" --ks-pass env:KS_PASS --key-pass env:KS_KEY_PASS --ks-key-alias "$KS_ALIAS" --out $OUT/maktab-office.apk $OUT/aligned.apk
$BT/apksigner verify --print-certs $OUT/maktab-office.apk | head -4
ls -la $OUT/maktab-office.apk
