<div align="center">
<img src="../img/logo/original/transparent.png" height="300" alt="Philomena Multi-Booru" />
<p>
    <a href="https://www.patreon.com/JasminDreasond"><img src="https://img.shields.io/badge/donate-patreon-F96854.svg?logo=patreon" alt="Patreon" /></a>
    <a href="https://ko-fi.com/jasmindreasond"><img src="https://img.shields.io/badge/donate-ko%20fi-29ABE0.svg?logo=ko-fi" alt="Ko-Fi" /></a>
    <a href="https://chain.so/address/BTC/bc1qnk7upe44xrsll2tjhy5msg32zpnqxvyysyje2g"><img src="https://img.shields.io/badge/donate-bitcoin-F7931A.svg?logo=bitcoin" alt="Bitcoin" /></a>
    <a href="https://chain.so/address/LTC/ltc1qchk520v4u8334n5dntmgeja55gc5g5rrkgpd4f"><img src="https://img.shields.io/badge/donate-litecoin-345D9D.svg?logo=litecoin" alt="Litecoin" /></a>
</p>
</div>

# Philomena Multi-Booru 🦄

[🇺🇸 English (United States)](../README.md) · [🇬🇧 English (United Kingdom)](README.en-GB.md) · [🇧🇷 Português (Brasil)](README.pt-BR.md) · [🇵🇹 Português (Portugal)](README.pt-PT.md) · [🇷🇺 Русский](README.ru.md) · [🇪🇸 Español](README.es.md) · [🇮🇱 עברית](README.he.md) · [🇺🇦 Українська](README.uk.md) · [🇮🇹 Italiano](README.it.md) · [🇫🇷 Français](README.fr.md) · **🇸🇦 العربية** · [🇨🇳 简体中文](README.zh.md) · [🇹🇼 繁體中文](README.zh-TW.md) · [🇯🇵 日本語](README.ja.md) · [🇰🇷 한국어](README.ko.md) · [🇩🇪 Deutsch](README.de.md) · [🇵🇱 Polski](README.pl.md) · [🇹🇷 Türkçe](README.tr.md) · [🇮🇩 Bahasa Indonesia](README.id.md)

<div dir="rtl" lang="ar">

مرحبًا بك في **Philomena Multi-Booru**! اجمع Derpibooru ومواقع أخرى مبنية على Philomena في معرض واحد قابل للتخصيص. ابحث في عدة مواقع بورو وتابع فنانيك المفضلين واستمتع بالأعمال عالية الجودة دون التنقل بين علامات التبويب.

## وثائق الوكلاء

راجع [AGENTS.md](../AGENTS.md) لفهم بنية الشفرة. ابدأ دراسة المشروع بفهرس [llms.txt](../public/llms.txt) ودليل المنتج [project.md](../public/project.md). Vite → `/llms.txt` · `/project.md`

## ✨ الميزات الرئيسية

- اربط عدة مواقع بورو وتنقّل بينها.
- ابحث عن الصور في عدة مواقع معًا. تحافظ الذاكرة المؤقتة المحلية على تقسيم النتائج إلى صفحات.
- اضبط التشغيل التلقائي والتكرار والبدء بصوت مكتوم في مشغل Vidstack.
- خصّص الألوان وأنماط النص ورموز التفاعل في محرر المظهر.
- يمكنك فتح الصور وقراءة التعليقات وتصفح الملفات الشخصية داخل التطبيق.

## 🚧 قيود واجهة Philomena

يعتمد التطبيق كليًا على واجهات Philomena العامة. لا يمكن تنفيذ إلا الميزات المدعومة وسأسعى لإضافة المزيد مع تطور الواجهات.

## 🔒 الخصوصية والأمان أولًا

تُرسل طلبات البحث مباشرة إلى المواقع التي تختارها. قد تتضمن عناوين الطلبات كلمات البحث ومفاتيح API، وقد تأتي الصور والفيديوهات من خوادم خارجية. أخفِ بيانات الاعتماد قبل مشاركة السجلات أو لقطات الشاشة.

- يحفظ المتصفح سجلات البحث والتفضيلات باستخدام IndexedDB (JsStore) وlocalStorage. اضبط ذاكرة الصور المؤقتة (Service Worker افتراضيًا) من **الإعدادات → التطبيق والتخزين**. الحدّان الافتراضيان هما 150 صورة و32 MiB. [التخزين والخصوصية](../public/project.md#storage-and-privacy)
- **[مكتبة دون اتصال · OPFS](../public/project.md#offline-library-opfs)** — حفظ الملفات الأصلية عند الإضافة إلى المفضلة المحلية · حفظ دون اتصال · حفظ تلقائي عند الفتح (يتطلب تخزينًا دائمًا) · 100 MB / بلا حد للتطبيق.
- تُحفظ المفاتيح في متصفحك وتأمينها مسؤوليتك. احمِ متصفحك وجهازك ولا تشارك أبدًا بيانات مصدّرة تحتوي على مفاتيحك.

## 🚀 بدء الاستخدام

1. استنسخ المستودع وانتقل إلى مجلده.

<div dir="ltr">

```bash
git clone https://github.com/Pony-House/Philomena-Multibooru.git
cd Philomena-Multibooru
```

</div>

2. ثبّت التبعيات.

<div dir="ltr">

```bash
yarn
```

</div>

3. شغّل خادم التطوير مع إعادة التحميل التلقائي.

<div dir="ltr">

```bash
yarn dev
```

</div>

4. أنشئ نسخة الإنتاج المحسّنة في `dist/`.

<div dir="ltr">

```bash
yarn build
```

</div>

### 🌐 النشر

انشر محتويات `dist/` في جذر الموقع عبر HTTPS. بعد التفعيل يتولى عامل الخدمة `dist/sw.js` معالجة مسارات التطبيق. اضبط الخادم لتقديم `index.html` عند فتح المسارات مباشرة. تتضمن النسخة ملف `404.html` لخدمة GitHub Pages.

### ربط موقع بورو

أدخل عنوان موقع موثوق في **الإعدادات → الحسابات**. اترك مفتاح API فارغًا للتصفح المجهول أو أدخل مفتاحًا أصدره الموقع. اختر **حفظ الحساب**. يمكنك تغيير اللغة من **الإعدادات → التطبيق والتخزين → اللغة**.

## 🛠️ التقنيات المستخدمة

- [React](https://react.dev/)
- [JsStore](https://jsstore.net/) (واجهة لتسهيل استخدام IndexedDB)
- [Vidstack](https://vidstack.io/)
- [Bootstrap](https://getbootstrap.com/)

### المساهمة

ساهم برسوم أصلية لتحل محل الصور المولدة بالذكاء الاصطناعي في المشروع.

## 🦄 رسالة إلى فريق Philomena

يمكنكم نسخ أي جزء من المشروع أو تعديله أو دمجه في إصدار Philomena الرسمي. ذكر اسمي اختياري وسيسعدني كثيرًا!

---

استمتع بالتصفح! أبلغ عن المشكلات واقترح ميزات تدعمها الواجهة عبر GitHub. [فتح بلاغ](https://github.com/Pony-House/Philomena-Multibooru/issues)

> 🧠 كتب [Gemini](https://gemini.google.com)، مساعد الذكاء الاصطناعي من Google، ملف README الأصلي اعتمادًا على بنية المشروع وأوصاف المؤلف. نرحب بالتصحيحات والاقتراحات!

</div>

<div align="center">
<a href="https://github.com/Tiny-Essentials/Tiny-Essentials/tree/main/test/img"><img src="../img/5ec92aff-7a9d-4b86-bcc3-fe715def537a.png" height="300" alt="tiny-jasmini-js" /></a>

صُنع بقليل من الحب! 🍮

</div>
