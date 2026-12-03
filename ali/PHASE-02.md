# LUCID — Phase 02: Synthetic Documents & Upload

ابتدا AGENTS.md و مستندات Phase 01 را بخوان و قابلیت‌های موجود را حفظ کن.

شش پرونده مستقل با اطلاعات تجاری ساختگی در Project Root ایجاد کن:

    sample-cases/
      01-perfect-case/
      02-missing-documents/
      03-discrepancies/
      04-multimodal-documents/
      05-requirement-challenge/
      06-complex-ai-error/

داخل هر پرونده، پوشه‌های buyer، seller و bank ایجاد کن.

سناریوها:

1. Perfect Case: همه مدارک کامل و سازگار.
2. Missing Documents: دو مدرک الزامی مفقود.
3. Discrepancies: مغایرت واقعی مبلغ و تاریخ حمل.
4. Multimodal: اسناد اسکن‌شده، دست‌نوشته مبهم، فرم بانکی، تصویر و متن.
5. Requirement Challenge: اعتراض به الزام بیمه با ادعای وجود اصلاحیه.
6. Complex AI Error: مدرک مفقود، مغایرت واقعی و خطای عمدی استخراج AI.

برای هر پرونده، شرکت‌ها، شماره LC، کالاها، مبالغ و الزامات اختصاصی متفاوت تعریف کن.

فایل‌های واقعی و معتبر PDF، PNG، JPG، DOCX، XLSX و TXT تولید کن؛ شامل LC، Invoice، Purchase Order، Bill of Lading، Packing List، Insurance Certificate و سایر مدارک متناسب با هر معامله.

تمام اسناد با عبارت SAMPLE — SYNTHETIC DOCUMENT مشخص شوند.

مدارک تکمیلی و اصلاحیه‌های موردنیاز را در supplementary-documents قرار بده.

با Node.js اسکریپت تولید مجدد فایل‌ها و Mock Extraction Fixtureها را بساز. برای هر فایل SHA-256 Fingerprint ثبت کن. نام فایل نباید تنها مبنای شناسایی باشد.

صفحه Submit Everything شامل موارد زیر باشد:

- Buyer / Seller selection
- Multi-file upload
- Folder upload
- Drag & Drop
- Document preview
- Remove / Replace
- Duplicate detection
- Optional manual entry
- Optional written instructions

اسناد دو طرف در یک پرونده مشترک قرار گیرند. صادرکننده سند از طرف ارائه‌کننده متمایز باشد.

فقط فایل‌های واقعاً آپلودشده در پرونده لحاظ شوند. فایل ناشناخته نباید نتیجه استخراج جعلی دریافت کند.

اجازه بده حتی با یک فایل تحلیل آغاز شود.

فایل‌های واقعی را تولید کن، صرفاً اسکریپت تحویل نده.

مستندات SAMPLE_CASES.md و SYNTHETIC_DOCUMENTS.md را تکمیل کن.

بارگذاری، شناسایی فایل، اعتبار فرمت‌ها و Build را آزمایش کن. فقط Phase 02 را تکمیل کن.
