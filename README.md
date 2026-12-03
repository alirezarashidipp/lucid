# LUCID — Requirement-Driven Trade Finance Intelligence

**Part One V1.0** یک دموی محلی بررسی اسناد اعتبار اسنادی است. مدیر می‌تواند ببیند یک یافته دقیقاً به کدام فایل، کدام بند اعتبار و کدام نسخهٔ بررسی متصل است. افزودن بیمه‌نامه، دریافت اصلاحیهٔ مؤثر یا تصحیح خوانش فاکتور، گزارش همان پرونده را به‌روز می‌کند. تنها نقش کاربری **Examiner** است. کارشناس مدارک خریدار و فروشنده را ثبت می‌کند، یافته‌ها را بررسی می‌کند و رأی نهایی می‌دهد.

**برای مشارکت توسعه‌دهنده یا عامل AI**، ابتدا اصول پروژه را بخوانید. راهنمای انگلیسی مشارکت، مسیر اجرای محلی، یک مثال دو‌فایلی و جدول «کدام بخش کد و کدام آزمون» را دارد. شرح هشت فاز در پوشهٔ `ali/` سابقهٔ درخواست‌های پروژه است. [AGENTS.md](AGENTS.md) · [راهنمای مشارکت](docs/CONTRIBUTING.md) · [نقشهٔ راه و سابقهٔ فازها](docs/IMPLEMENTATION_ROADMAP.md)

در **Examination Plan** جمع بررسی‌های سند و فیلد نمایش داده می‌شود. در Perfect Case، پنج بررسی سند و ۱۸ بررسی فیلد در مجموع ۲۳ بررسی می‌شوند. شرایط اعتبار و اصلاحیه‌های مؤثر، نسخهٔ قواعد و شواهد هر ردیف در دسترس‌اند. [روش محاسبهٔ برنامه](docs/DYNAMIC_RUBRIC.md)

**برای ارائه**، راهنمای شش پرونده شامل نام دقیق فایل‌ها، ترتیب بارگذاری، اعداد مورد انتظار و یک مسیر پنج‌دقیقه‌ای است. نتایج اجرای آزمون و محدودیت‌های هر قابلیت در ماتریس آمده‌اند. [راهنمای ارائه](docs/PRESENTER_GUIDE.md) · [ماتریس راستی‌آزمایی V1.0](docs/VERIFICATION_MATRIX.md)

در **Requirement Intelligence**، بخش **Transaction overview** از روی مدارک بارگذاری‌شده توضیح می‌دهد چه کسی چه کالایی را با چه مبلغی سفارش داده یا برایش فاکتور صادر کرده و اسناد چه تاریخی را برای حمل ثبت کرده‌اند. با **Source documents** می‌توانید اصل مدارک خلاصه را باز کنید. دو کارت برنامه تعداد بررسی‌های سند و فیلد را نشان می‌دهند. در جدول **Documentary requirements** می‌توانید فیلدهای هر سند و منابع الزام آن را باز کنید. در گزارش، **AI Executive Summary** یافته‌های همان نسخه، شواهد، مانع‌های پذیرش و اقدام بعدی کارشناس را نشان می‌دهد. [خلاصهٔ معامله](docs/REQUIREMENT_INTELLIGENCE.md#transaction-overview) · [توضیح اعداد](docs/DYNAMIC_RUBRIC.md) · [خلاصهٔ گزارش](docs/INTERACTIVE_REPORT.md)

برای نمایش اثر سیاست بانک در Perfect Case، ابتدا گزارش ۲۳ بررسی را بسازید. سپس از **Submit Everything → Bank Policies & Examination Instructions** سیاست صنعتی را اضافه و تأیید کنید. بررسی بیست‌وچهارم گواهی بازرسی مستقل را درخواست می‌کند. [فایل‌های سیاست و گواهی](docs/BANK_POLICIES.md#presenter-files) · [مراحل نمایش](docs/PRESENTER_GUIDE.md)

## اجرا

روی سیستم جدید، Git و Node.js 24 یا جدیدتر را نصب کنید. برنامه با Node.js 24.18.0 و npm 11.16.0 بررسی شده است. در ترمینال اجرا کنید.

```sh
git clone https://github.com/alirezarashidipp/lucid.git
cd lucid
```

برای دیدن اسلایدها، فایل [ارائهٔ LUCID](docs/PRESENTATION/index.html) را مستقیماً در مرورگر باز کنید. برای اجرای خود برنامه، از ریشهٔ پروژه دستورهای زیر را اجرا کنید.

```powershell
npm ci
npm run build
npm run preview -- --port 4173 --strictPort
```

پس از بالا آمدن preview، از همان پورت در طول ارائه استفاده کنید. اگر preview همین پروژه قبلاً روی ۴۱۷۳ اجرا شده، کافی است صفحه را باز کنید. برای توسعه، `npm run dev` سرور Vite را اجرا می‌کند. [باز کردن دموی محلی](http://127.0.0.1:4173/#submit)

از تب **Case file** در سمت راست هدر می‌توانید مشخصات و تاریخچهٔ پرونده را ببینید، پروندهٔ تازه بسازید یا پروندهٔ ذخیره‌شده را باز کنید.

| صفحه | مسیر ارائه |
| --- | --- |
| Submit Everything | ثبت Buyer یا Seller به‌عنوان ارائه‌کنندهٔ فایل و بارگذاری دستی از دیسک. یادداشت و مرجع دستی در بخش اختیاری قرار دارند. |
| AI Intelligence | زیرتب **Extraction Intelligence** با بازپخش گرافیکی، اصل سند و فیلدهای خوانده‌شده باز می‌شود. در **Extracted Data** مدارک و فیلدها را به تفکیک ارائه‌کننده ببینید. در زیرتب **Requirement Intelligence** الزامات همان پرونده و منابع Global، LC و Bank را ببینید. **Record readiness** از هر سه زیرتب گزارش را باز می‌کند. |
| Interactive Report & Decision | مقایسهٔ شرایط با شواهد، پیگیری کسری یا بررسی مکاتبات دریافتی، اصلاح هر یافته با دلیل و دریافت PDF. برای ثبت تصمیم نهایی، مدیریت مدارک کل پرونده و مشاهدهٔ نسخه‌های قبلی، تب **Case file** را باز کنید. |

پوشهٔ `sample-cases` شامل ۴۳ فایل اولیه برای شش معامله است. پوشهٔ `supplementary-documents` شامل ۶ مدرک تکمیلی سناریوها و یک گواهی بازرسی برای سناریوی سیاست بانک است. سه نمونهٔ سیاست بانک هم در [sample-policies](sample-policies/) قرار دارند. یک یادداشت دستی برای نمایش تصمیم مثبت نیز در راهنمای ارائه موجود است. فایل‌های نمونه آمادهٔ بارگذاری‌اند و اجرای دمو به تولید مجدد آن‌ها وابسته نیست. [پرونده‌های اولیه](sample-cases/) · [اسناد تکمیلی](supplementary-documents/) · [مشخصات تولید و SHA-256](docs/SYNTHETIC_DOCUMENTS.md)

## بازاجرای آزمون

در یک پایانهٔ دیگر با preview در حال اجرا، دستورهای زیر را اجرا کنید. آزمون مرورگر از Chrome نصب‌شده در مسیر استاندارد ویندوز یا Chromium مربوط به Playwright استفاده می‌کند. برای نصب Chromium روی ماشینی که فاقد مرورگر آزمون است، `npx playwright install chromium` را اجرا کنید.

```powershell
npm test
npm run test:browser
```

`test:browser` شش مجموعه را اجرا می‌کند، از بارگذاری و Rubric گرفته تا گردش انسانی و گزارش کامل هر شش معامله. اجرای مجزای دموی شش‌پرونده‌ای با `npm run test:executive:browser` ممکن است. با متغیر `LUCID_PREVIEW_URL` می‌توان origin دیگری را انتخاب کرد. آزمون مستقل Playwright CLI برای مسیر پایه، ورودی ناقص، برگشت مرورگر و دو تب نیز در [ماتریس](docs/VERIFICATION_MATRIX.md) آمده است.

## دامنه و نگهداری

داده‌های ساختگی و قواعد نمونه در مرورگر پردازش می‌شوند. تطبیق SHA-256 امکان شناسایی فایل تغییرنام‌یافته را می‌دهد. خوانش AI از Fixture محلی می‌آید. شواهد و نسخه‌ها در IndexedDB همان پروفایل، آدرس و پورت ذخیره می‌شوند. تصمیم فقط مربوط به بررسی اسناد در دمو است. تحلیل ۱۰٬۰۰۰ پرونده مربوط به Part Two است.

- [الزامات محصول](docs/PRODUCT_REQUIREMENTS.md) · [معماری](docs/ARCHITECTURE.md) · [مدل داده](docs/DATA_MODEL.md) · [نقشهٔ راه](docs/IMPLEMENTATION_ROADMAP.md) · [اصول توسعه و Scope Freeze](AGENTS.md)
- [موتور الزامات](docs/REQUIREMENT_INTELLIGENCE.md) · [Dynamic Rubric](docs/DYNAMIC_RUBRIC.md) · [شفافیت منابع](docs/REQUIREMENT_TRANSPARENCY.md)
- [موتور استخراج](docs/EXTRACTION_INTELLIGENCE.md) · [قرارداد شبیه‌سازی](docs/MOCK_AI_ENGINE.md) · [فهرست سناریوها](docs/SAMPLE_CASES.md)
- [Explainable Intelligence](docs/EXPLAINABLE_AI.md) · [گزارش تعاملی](docs/INTERACTIVE_REPORT.md) · [رفتار و اختیارات بررسی انسانی](docs/HUMAN_REVIEW.md)

رابط انگلیسی با React، JavaScript، TypeScript، HTML و CSS ساخته شده است. در سربرگ هر سه مرحله، نشان LUCID و لوگوی رسمی Capgemini از فایل‌های محلی نمایش داده می‌شوند. نوار مراحل سرمه‌ای است، اقدام اصلی قرمز است و پیوندهای شواهد آبی‌اند. تصویر بنر از عکس بندر پروژه با شناسهٔ Unsplash `photo-1578575437130-527eed3abbec` ساخته شده است. [فایل‌ها و منابع لوگوها](docs/CONTRIBUTING.md#presentation-assets) · [مجوز فونت Inter](public/licenses/Inter-OFL.txt)
