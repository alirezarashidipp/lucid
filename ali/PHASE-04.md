# LUCID — Phase 04: Extraction Intelligence

با رعایت معماری مراحل قبلی، موتور Extraction Intelligence را تکمیل کن.

این موتور باید به سؤال زیر پاسخ دهد:

What actually exists?

قابلیت‌های زیر را به‌صورت محلی شبیه‌سازی کن:

- Document Classification
- OCR
- Handwriting Recognition
- Multimodal Understanding
- LLM Extraction
- Data Normalisation
- Evidence Linking

از Fixtureهای مرتبط با SHA-256 فایل‌های واقعاً آپلودشده استفاده کن.

برای هر فیلد، مقدار استخراج‌شده، مقدار استانداردشده، مقدار اصلاح‌شده توسط انسان، سند منبع، شماره صفحه، محل شاهد، وضعیت اطمینان و وضعیت بررسی را جداگانه ذخیره کن.

فایل ناشناخته را به‌عنوان Unverified نمایش بده و اطلاعات استخراج‌شده ساختگی به آن نسبت نده.

فیلدهای مبهم یا ناخوانا را قطعی اعلام نکن.

یک AI Processing Centre بسیار حرفه‌ای طراحی کن:

- سمت چپ: مدارک و وضعیت پردازش.
- وسط: پیش‌نمایش واقعی سند با خط اسکن متحرک و Highlight فیلدها.
- سمت راست: اطلاعات استخراج‌شده که به‌تدریج ظاهر می‌شوند.

انیمیشن‌های OCR، LLM، Handwriting و تشخیص نوع سند جذاب اما حرفه‌ای باشند.

با کلیک روی هر فیلد، محل واقعی آن در سند نمونه مشخص شود.

Requirement Intelligence و Extraction Intelligence تا حد ممکن هماهنگ اجرا شوند؛ تعیین الزامات اسنادی به استخراج و احراز شرایط مؤثر LC وابسته باشد.

شمارنده‌ها، Progress Bar و رویدادهای پردازش از اطلاعات واقعی شبیه‌سازی ایجاد شوند، نه اعداد تصادفی.

Fast Mode و Reduced Motion در نظر بگیر.

هیچ OCR، LLM یا مدل واقعی اجرا نکن. Confidence Scoreها نمایشی باشند.

سناریوی Multimodal و خطای عمدی Extraction در Case 06 را آزمایش کن.

مستندات EXTRACTION_INTELLIGENCE.md و MOCK_AI_ENGINE.md را تکمیل کن.

فقط Phase 04 را تکمیل کن.
