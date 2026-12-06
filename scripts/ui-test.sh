#!/usr/bin/env bash
# Emulator UI test for مهامي (com.eslam.mahami).
#
# Flow: install the APK, open the app, add a task, restart the app and check the
# task is still there, then mark it done. A screenshot is saved for every step
# under artifacts/ and the whole folder is uploaded as a workflow artifact.
#
# The script keeps going after a failed check so one report lists every problem.
set -uo pipefail

PKG="com.eslam.mahami"
ACTIVITY="$PKG/.MainActivity"
TITLE="TEST-TASK-1"
ART="${ART_DIR:-artifacts}"
APK_DIR="${APK_DIR:-apk}"
UI_XML=/tmp/ui.xml
FAILURES=0

mkdir -p "$ART"

say() { printf '%s\n' "$*"; }
ok()  { say "PASS: $*"; }
bad() { say "FAIL: $*"; FAILURES=$((FAILURES + 1)); }

shot() {
  adb exec-out screencap -p > "$ART/$1.png"
  say "screenshot: $ART/$1.png"
}

dump() {
  local i
  for i in 1 2 3; do
    if adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 \
       && adb pull /sdcard/ui.xml "$UI_XML" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  say "WARN: uiautomator dump failed"
  return 1
}

save_texts() { python3 scripts/ui.py texts "$UI_XML" > "$ART/$1.txt" 2>&1; }

has() { python3 scripts/ui.py find "$1" "$UI_XML" >/dev/null 2>&1; }

tap() {
  local pos
  if ! pos=$(python3 scripts/ui.py find "$1" "$UI_XML"); then
    bad "element not on screen: $1"
    return 1
  fi
  case "$pos" in
    0\ *|*\ 0) bad "element '$1' has no usable box ($pos)"; return 1 ;;
  esac
  say "tap '$1' at $pos"
  adb shell input tap $pos
  sleep 1
}

scroll_down() { adb shell input swipe 540 1700 540 700 250; sleep 1; }

apk_path=$(ls "$APK_DIR"/*.apk 2>/dev/null | head -n 1)
if [ -z "$apk_path" ]; then
  bad "no APK found in $APK_DIR"
  say "RESULT: FAIL"
  exit 1
fi
say "APK: $apk_path"

adb wait-for-device
adb shell wm dismiss-keyguard >/dev/null 2>&1
adb shell input keyevent 82 >/dev/null 2>&1

say "--- install"
if adb install -r "$apk_path" > "$ART/install.log" 2>&1; then
  ok "APK installed"
else
  bad "adb install failed (see artifacts/install.log)"
  cat "$ART/install.log"
  say "RESULT: FAIL"
  exit 1
fi
adb shell pm list packages | grep -q "^package:$PKG$" && ok "package $PKG present" || bad "package $PKG missing after install"

say "--- open the app"
adb shell am force-stop "$PKG" >/dev/null 2>&1
adb shell am start -n "$ACTIVITY" > "$ART/launch.log" 2>&1
sleep 6
shot "01-launch"
dump
save_texts "01-launch-text"
if has "النهاردة"; then ok "home screen rendered"; else bad "home screen did not render"; fi

say "--- add a task"
tap "مهمة جديدة"
sleep 1
shot "02-new-task-form"
dump
save_texts "02-new-task-form-text"
if has "العنوان"; then ok "new-task form opened"; else bad "new-task form did not open"; fi

pos=$(python3 scripts/ui.py find-editable "$UI_XML" || true)
if [ -n "$pos" ]; then
  adb shell input tap $pos
  sleep 1
  adb shell input text "$TITLE"
  sleep 1
  # Tap the form heading to blur the field; that also closes the keyboard, which
  # otherwise swallows the swipes used below to reach the save button.
  dump
  tap "مهمة جديدة" || true
  sleep 1
  ok "typed the title: $TITLE"
else
  bad "title field not found"
fi

# Enter inside the only text field submits the form implicitly.
adb shell input keyevent 66 >/dev/null 2>&1
sleep 2
dump
saved=0
if has "العنوان"; then
  for i in 1 2 3 4 5 6 7 8; do
    if python3 scripts/ui.py find "حفظ" "$UI_XML" >/dev/null 2>&1; then saved=1; break; fi
    adb shell input swipe 540 1400 540 500 300
    sleep 1
    dump
  done
else
  saved=1
  say "the form closed after Enter"
fi
if [ "$saved" = 1 ]; then
  tap "حفظ"
else
  bad "save button not found"
fi
sleep 2
shot "03-after-save"
dump
save_texts "03-after-save-text"
if has "العنوان"; then bad "still on the new-task form after tapping save, so nothing was saved"; else ok "left the new-task form"; fi
if has "$TITLE"; then ok "task visible after saving"; else bad "task not visible after saving"; fi

say "--- restart the app and look for the task again"
say "--- app logcat before force-stop"
adb logcat -d -s MahamiNative:D MahamiJS:D > "$ART/logcat-before-restart.txt" 2>&1 || true
cat "$ART/logcat-before-restart.txt"
adb shell am force-stop "$PKG" >/dev/null 2>&1
sleep 1
adb shell am start -n "$ACTIVITY" >/dev/null 2>&1
sleep 6
shot "04-after-restart"
dump
save_texts "04-after-restart-text"
say "--- app logcat after restart"
adb logcat -d -s MahamiNative:D MahamiJS:D > "$ART/logcat-after-restart.txt" 2>&1 || true
cat "$ART/logcat-after-restart.txt"

# The task may have been saved but sit below the first screen (a task without a
# date lands in a lower section, and uiautomator only sees what is on screen),
# so search the whole home screen and the الكل tab before calling it missing.
say "--- search for $TITLE after the restart"
found_after_restart=0
if has "$TITLE"; then
 found_after_restart=1
 say "search: found on the first screen"
fi
if [ "$found_after_restart" = 0 ]; then
 for i in 1 2 3 4; do
 scroll_down
 dump || true
 save_texts "04-after-restart-scroll-$i"
 if has "$TITLE"; then
 found_after_restart=1
 say "search: found after scrolling down $i time(s)"
 break
 fi
 say "search: not on screen after scroll $i"
 done
fi
if [ "$found_after_restart" = 0 ]; then
 if python3 scripts/ui.py find "الكل" "$UI_XML" >/dev/null 2>&1; then
 tap "الكل" || true
 sleep 2
 shot "04b-all-tab"
 dump || true
 save_texts "04b-all-tab-text"
 if has "$TITLE"; then
 found_after_restart=1
 say "search: found under the الكل tab"
 else
 say "search: not under the الكل tab"
 fi
 else
 say "search: no الكل tab on the screen"
 fi
fi
if [ "$found_after_restart" = 1 ]; then ok "task survived the restart"; else bad "task missing after restart (searched the first screen, four scrolls and the الكل tab)"; fi

say "--- mark the task done"
tap "$TITLE"
sleep 1
shot "05-task-detail"
dump
save_texts "05-task-detail-text"
if has "أرشفة"; then ok "detail page opened"; else bad "detail page did not open"; fi
if has "جديدة"; then ok "detail page shows the task as جديدة"; else bad "detail page does not show status جديدة"; fi

tap "تم"
sleep 2
shot "06-marked-done"
dump
save_texts "06-marked-done-text"
if has "منجزة"; then ok "task now shows منجزة"; else bad "task was not marked done"; fi
if has "إعادة فتح"; then ok "action switched to إعادة فتح"; else bad "done action did not switch"; fi

say "--- restart once more to check the done state persisted"
say "--- app logcat before the second force-stop"
adb logcat -d -s MahamiNative:D MahamiJS:D > "$ART/logcat-before-restart2.txt" 2>&1 || true
cat "$ART/logcat-before-restart2.txt"
adb shell am force-stop "$PKG" >/dev/null 2>&1
sleep 1
adb shell am start -n "$ACTIVITY" >/dev/null 2>&1
sleep 6
shot "07-done-after-restart"
dump
save_texts "07-done-after-restart-text"
say "--- app logcat after the second restart"
adb logcat -d -s MahamiNative:D MahamiJS:D > "$ART/logcat-after-restart2.txt" 2>&1 || true
cat "$ART/logcat-after-restart2.txt"
done_listed=0
if has "أُنجزت اليوم"; then
 done_listed=1
 say "search: أُنجزت اليوم on the first screen"
else
 for i in 1 2 3 4; do
 scroll_down
 dump || true
 save_texts "07-done-scroll-$i"
 if has "أُنجزت اليوم"; then
 done_listed=1
 say "search: أُنجزت اليوم after scrolling down $i time(s)"
 break
 fi
 say "search: أُنجزت اليوم not on screen after scroll $i"
 done
fi
if [ "$done_listed" = 1 ]; then ok "done task listed under أُنجزت اليوم after restart"; else bad "done task not listed under أُنجزت اليوم after restart (searched the first screen and four scrolls)"; fi

say "--- device log (last 400 lines)"
adb logcat -d -t 400 > "$ART/logcat.txt" 2>&1 || true

# The dump above only lands in the artifact, so this section of the CI log used
# to be empty. Dump the whole buffer, keep the app's own lines (the WebView
# console comes through the chromium tag, plus the app process, any Java crash
# and the native bridge) and print them here as well.
say "--- app logcat"
adb logcat -d -v time > "$ART/logcat-full.txt" 2>&1 || true
app_log_filter='chromium|CONSOLE|AndroidRuntime|FATAL|eslam\.mahami|om\.eslam\.maham|Bridge|StateStore'
if grep -E "$app_log_filter" "$ART/logcat-full.txt" > "$ART/logcat-app.txt"; then
  say "app logcat lines: $(wc -l < "$ART/logcat-app.txt" | tr -d ' ')"
  cat "$ART/logcat-app.txt"
else
  say "WARN: no app lines matched in logcat (full buffer saved to $ART/logcat-full.txt)"
fi

say "--- result"
if [ "$FAILURES" -eq 0 ]; then
  say "RESULT: PASS"
  exit 0
fi
say "RESULT: FAIL ($FAILURES failed checks)"
exit 1
