# هشت فاز LUCID و وضعیت Part One

**Part One V1.0 در وضعیت Scope Freeze است.** این فهرست درخواست‌های تاریخی را به قابلیت تحویل‌شده و شاهد اجرای آن وصل می‌کند. متن‌های `ali/PHASE-*.md` برای نگهداری سابقه‌اند. برای مشارکت روی نسخهٔ جاری، مسیر کد و آزمون را از راهنمای مشارکت بردارید. [اصول جاری](../AGENTS.md) · [راهنمای مشارکت](CONTRIBUTING.md) · [نتیجهٔ راستی‌آزمایی](VERIFICATION_MATRIX.md)

| درخواست تاریخی | آنچه در نسخهٔ جاری می‌توان دید یا اجرا کرد | مرجع تحویل |
| --- | --- | --- |
| [01 · Foundation & Architecture](../ali/PHASE-01.md) | سه مرحلهٔ اصلی، چهار مسئولیت موتور، پروندهٔ محلی و تصمیمِ نسخه‌دار دربارهٔ بررسی اسناد. تب کمکی **Case file** در هدر به تاریخچه و پرونده‌های ذخیره‌شده دسترسی می‌دهد. | [معماری](ARCHITECTURE.md) · [مدل داده](DATA_MODEL.md) |
| [02 · Synthetic Documents & Upload](../ali/PHASE-02.md) | شش بستهٔ مستقل با ۴۳ فایل اولیه و ۶ مدرک تکمیلی. ثبت فایل یا پوشه، تطبیق SHA-256، پیش‌نمایش، تعویض و حذف. کارشناس برای هر نوبت، ارائه‌کننده را تعیین می‌کند. | [فهرست سناریوها](SAMPLE_CASES.md) · [تولید سند](SYNTHETIC_DOCUMENTS.md) |
| [03 · Requirement Intelligence](../ali/PHASE-03.md) | برنامهٔ نسخه‌دار از Global، LC و Bank برای ورودی‌های همان پرونده ساخته می‌شود. بدون LC معتبر دامنهٔ اسنادی قطعی نمی‌شود. در رابط، برنامه در زیرتب **Requirement Intelligence** قرار دارد. | [موتور الزامات](REQUIREMENT_INTELLIGENCE.md) · [Dynamic Rubric](DYNAMIC_RUBRIC.md) |
| [04 · Extraction Intelligence](../ali/PHASE-04.md) | زیرتب پیش‌فرض **Extraction Intelligence** بازپخش گرافیکی، اصل فایل و شاهد قابل‌انتخاب دارد. حرکت تابع تنظیم سیستم است. ورود به تحلیل خوانش را آماده می‌کند و تعویض زیرتب موقعیت بازپخش را حفظ می‌کند. | [مرکز پردازش](EXTRACTION_INTELLIGENCE.md) · [قرارداد شبیه‌سازی](MOCK_AI_ENGINE.md) |
| [05 · Gap & Discrepancy Intelligence](../ali/PHASE-05.md) | شرح بایگانی‌شدهٔ این فاز از معماری و الزامات بازسازی شده است. مقایسه‌های پشتیبانی‌شده هنگام ثبت گزارش در `observeReport` اجرا می‌شوند. مقایسهٔ عمومیِ مستقل یک سرویس تحویلی Part One نیست. | [کد مقایسه](../src/reportObservations.ts) · [آزمون‌های وضعیت و شاهد](../tests/explainable.test.js) |
| [06 · Explainable Intelligence & Interactive Report](../ali/PHASE-06.md) | جدول، پنج پاسخ، مراجع Global / LC / Bank، فیلتر و PDF نسخهٔ انتخابی در دسترس‌اند. | [موتور توضیح](EXPLAINABLE_AI.md) · [گزارش](INTERACTIVE_REPORT.md) |
| [07 · Human Review, Resolution & Decision](../ali/PHASE-07.md) | **Examiner** تنها کاربر است. مدارک و مکاتبات دریافتی، اصلاحات، تعیین‌تکلیف، تصمیم و تاریخچه ثبت می‌شوند. پاسخ‌های قدیمی طرف‌های معامله با نویسندهٔ همان زمان خوانده می‌شوند. | [کنترل‌های انسانی](HUMAN_REVIEW.md) · [آزمون مرورگر](../tests/review-browser.mjs) |
| [08 · Final Testing & Executive Demo](../ali/PHASE-08.md) | اجرای واقعی شش بسته، مقایسهٔ خروجی با فایل‌های دیسک، بازیابی تاریخچه و تمرین ارائهٔ مدیریتی. | [راهنمای ارائه](PRESENTER_GUIDE.md) · [ماتریس آزمون](VERIFICATION_MATRIX.md) |

ترتیب تاریخی فازها با وابستگی زمان اجرا فرق دارد. در مرورگر، `prepareAnalysis` خوانش فایل را آماده می‌کند و سپس Rubric را می‌سازد. ثبت گزارش مرحلهٔ مقایسه و توضیح را انجام می‌دهد. تحلیل آماری ۱۰٬۰۰۰ پرونده برای **Part Two** پیش‌بینی شده است. [ترتیب فراخوانی‌ها](../src/engines.ts) · [قرارداد داده برای Part Two](DATA_MODEL.md)

در تصاویر قدیمی، **Acting as** برای انتخاب نقش، **Simulation Mode** برای نمایش حالت دمو، **Fast Mode / Reduced Motion** در مرکز پردازش و **Simulated readings** در پیش‌نمایش بارگذاری دیده می‌شدند. در رابط جاری، هدر هویت کارشناس را نشان می‌دهد، حرکت از تنظیمات سیستم پیروی می‌کند و خوانش فیلدها در زیرتب استخراج ظاهر می‌شود. [مسیر جاری کارشناس](PRODUCT_REQUIREMENTS.md)
