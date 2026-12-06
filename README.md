# مهامي — سورس التطبيق واختبار الإيميوليتور

تطبيق مهام عربي (RTL) يعمل بالكامل على الجهاز داخل WebView، بدون سيرفر وبدون إنترنت.
البيانات محلية على الجهاز، وapplicationId هو `com.eslam.mahami`.

## المحتوى

- `www/` — واجهة التطبيق: `index.html` و`app.js` و`app.css` وخطوط عربية محلية.
- `android/` — مشروع أندرويد صغير: `MainActivity` و`Bridge` و`FileProviderLite` والـmanifest.
- `build.sh` — سكربت البناء. لا يحتوي على أي مفتاح ولا باسورد: يحتاج متغيرات بيئة
  `KS_PATH` و`KS_PASS` و`KS_KEY_PASS` و`KS_ALIAS` قبل التشغيل.
- `scripts/ui-test.sh` — اختبار الواجهة على الإيميوليتور، و`scripts/ui.py` مساعد بيقرأ `uiautomator dump`.
- `.github/workflows/emulator-test.yml` — تشغيل الاختبار على GitHub Actions.

## الاختبار بيعمل إيه

يثبّت الـAPK على إيميوليتور، يفتح التطبيق، يضيف مهمة اسمها `TEST-TASK-1`،
يعيد تشغيل التطبيق ويتأكد إن المهمة لسه موجودة، بعدها يعلّمها منجزة ويتأكد من الحالة.
كل خطوة ليها لقطة شاشة، واللقطات والسجلات بتترفع كـartifact اسمه `emulator-artifacts`.

## الـAPK

الـAPK نفسه مش ملف جوه الريبو، هو release asset على تاج `apk-v1`،
والـworkflow بينزّله من الـrelease قبل ما يشغّل الاختبار.
