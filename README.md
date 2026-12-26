<div dir="rtl">

<p align="center"><img src="public/logo.jpg" width="320" alt="AFD Transfer"></p>

# AFD انتقال‌یار (AFD Transfer)

انتقال فایل میان ویندوز، اندروید، آیفون و تبلت در شبکه‌ی محلی، بدون اینترنت.

## امکانات
- اتصال سریع با کد QR و کد ۶ رقمی
- ارسال چند فایل با نوار پیشرفت، دانلود و حذف
- بدون نصب برنامه روی گوشی؛ فقط مرورگر

## راه‌اندازی
1. روی یک کامپیوتر [Node.js](https://nodejs.org) نسخه‌ی ۱۸ یا بالاتر را نصب کنید.
2. از دکمه‌ی **Code** گزینه‌ی **Download ZIP** را بزنید و فایل را استخراج کنید.
3. در ویندوز `start.bat` را اجرا کنید. در مک و لینوکس بنویسید `node server.js` و آدرس `http://localhost:8080` را باز کنید.
4. اگر دیوار آتش پرسید، برای شبکه‌ی Private اجازه دهید.
5. گوشی یا تبلت را به همان Wi‑Fi وصل کنید و QR را اسکن کنید.

## نکته‌ها
- بدون مودم هم می‌توانید از هات‌اسپات استفاده کنید.
- فایل‌ها در پوشه‌ی `shared` ذخیره می‌شوند.
- آیفون: دانلودها در برنامه‌ی Files هستند.

## امنیت
دسترسی با کد اتصال محافظت می‌شود، اما ارتباط HTTP و **رمزنگاری‌نشده** است. فقط در شبکه‌ی مطمئن استفاده کنید، نه Wi‑Fi عمومی.

## مجوز
استفاده، تغییر و اشتراک‌گذاری رایگان است. **فروش این برنامه یا نسخه‌ی تغییریافته‌ی آن ممنوع است** و فقط مالک پروژه، حساب [afdownloader](https://github.com/afdownloader)، حق فروش دارد. با فروش یا عرضه برای فروش، همه‌ی اجازه‌های آن فرد فوراً لغو می‌شود. متن کامل: [LICENSE](LICENSE)

</div>

## English
Offline file transfer over your local network. Run `node server.js` (Node 18+) on one computer, then scan the QR code from any phone or tablet. Traffic is unencrypted HTTP, so use it on trusted networks only. The interface is in Persian.

## License
Free to use, modify and share. **Selling is prohibited**; only the owner, [afdownloader](https://github.com/afdownloader), may sell it. See [LICENSE](LICENSE). QR codes by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (Kazuhiko Arase, MIT).
