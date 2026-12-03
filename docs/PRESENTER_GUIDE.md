# راهنمای ارائهٔ مدیریتی LUCID · Part One V1.0

برای معرفی پروژه، [ارائهٔ تعاملی LUCID](PRESENTATION/index.html) را در مرورگر باز کنید. روی جلد، **Explore LUCID** نقشهٔ شش بخش یک یافته را باز می‌کند. سند سه‌بعدی در مرکز نقشه قرار دارد. با انتخاب هر دایره، نور از سند به همان دایره می‌رسد و پرسش مرتبط در جدول برجسته می‌شود. دکمهٔ مکث در گوشهٔ نقشه، حرکت سند و نور را متوقف می‌کند. با کلیدهای جهت یا نوار بالای صفحه پیش بروید. در **Four engines**، چهار لایهٔ سند را از بالا به پایین دنبال کنید. خط هر لایه به سؤال آن موتور می‌رسد و هر چهار سؤال هم‌زمان دیده می‌شوند. در **Decision** سه مسیر نورانی، سند را به گزینه‌های ممیز (**Hold**، **Reject** و **Accept**) وصل می‌کنند. دکمهٔ مکث در گوشهٔ بالا سمت راست تصویر، حرکت سند و مسیرها را متوقف می‌کند.

در پروندهٔ ۰۱، در **Requirement Intelligence** جمع برنامه را نشان دهید. پنج بررسی سند و ۱۸ بررسی فیلد در مجموع ۲۳ **Examination Checks** می‌سازند. در جدول **Documentary requirements** ردیف فاکتور را باز کنید تا هشت فیلد آن را ببینید. ستون‌های همان جدول ارائه‌کنندهٔ مورد انتظار و منابع الزام هر مدرک را نشان می‌دهند. پس از ثبت گزارش، دلیل و شاهد لازم برای هر بررسی باز را در **Case file → Document examination decision** ببینید. برای دیدن نسخهٔ اعتبار، منبع **LC** یکی از مدارک را باز کنید و **Open submitted source** را بزنید. در پروندهٔ ۰۲، پس از افزودن بیمه‌نامه، خلاصهٔ گزارش جاری و نسخهٔ قبلی را مقایسه کنید.

از **پروندهٔ ۰۲** برای ارائهٔ پنج‌دقیقه‌ای استفاده کنید. ابتدا دو مدرک مفقود را نشان دهید، مبنای بیمه را باز کنید، بیمه‌نامه را اضافه کنید و نسخهٔ قدیمی را دوباره باز کنید. برای نمایش مرز اختیار AI و کارشناس، مسیر **پروندهٔ ۰۶** را ادامه دهید.

## آماده‌سازی میز ارائه

1. Node.js 24 یا جدیدتر و Chrome دسکتاپ را آماده کنید. از ریشهٔ پروژه `npm ci`، سپس `npm run build` و `npm run preview -- --port 4173 --strictPort` را اجرا کنید. اگر همین preview در حال اجراست، از همان پنجره استفاده کنید. [ورود به دمو](http://127.0.0.1:4173/#submit)
2. ریشهٔ پروژه پوشه‌ای است که `package.json` و `sample-cases` را کنار هم دارد. دو پنجرهٔ File Explorer برای بسته‌های اولیه و مدارک تکمیلی باز کنید. داده‌ها ساختگی‌اند. همان مرورگر و پورت را برای ادامهٔ ارائه نگه دارید. [فایل‌های اولیه](../sample-cases/) · [مدارک تکمیلی](../supplementary-documents/)
3. برای هر سناریو تب **Case file** را در سمت راست هدر باز کنید و **Start new case** را بزنید. در **Submit Everything**، برای **Documents supplied by** ابتدا **Bank** را انتخاب کنید و فایل پوشهٔ `bank` را با **Choose files** وارد کنید. سپس **Buyer** را برای فایل‌های پوشهٔ `buyer` انتخاب کنید. برای سری بعدی فایل‌ها **Seller** را به‌عنوان ارائه‌کننده انتخاب کنید و با **Choose folder** پوشهٔ `seller` را انتخاب کنید. این ترتیب، ارائه‌کننده را درست ثبت می‌کند. صادرکنندهٔ LC همچنان بانک است.
4. با **Continue to analysis** وارد مرحلهٔ دوم، **AI Intelligence**، شوید. زیرتب **Extraction Intelligence** باز می‌شود. یک سند و سپس یک فیلد را انتخاب کنید تا محل آن روی سند مشخص شود. در **Extracted Data** تعداد فایل‌ها و فیلدهای BANK، BUYER و SELLER را ببینید. یک فایل را باز کنید و روی مقدار استخراج‌شده کلیک کنید تا محل آن روی نسخهٔ اصلی مشخص شود. سپس به **Requirement Intelligence** بروید. در **What should exist?** تعداد مدارک ضروری، فیلدها و کنترل‌ها را ببینید و روی یکی از منابع **Global**، **LC** یا **Bank** کلیک کنید. با برگشت به زیرتب اول، همان سند و فیلد در دسترس‌اند. از هر سه زیرتب، **Record readiness** نسخه را ثبت و گزارش را باز می‌کند.
5. در **Interactive Report & Decision**، **Inspect** شاهد و **Global / LC / Bank** بند، نسخه و نقش هر منبع را باز می‌کنند. خانهٔ بدون ارجاع هم قابل کلیک است. ستون نتیجه وضعیت ارزیابی را نشان می‌دهد. گزارش مستقیماً با کارشناس همان پرونده، **Maya Chen · Document examiner**، باز می‌شود. برای نمایش جزئیات ثبت‌شدهٔ یک نسخه، از **Case file → Case history** روی **Open report v…** بزنید و **Examination record** را در همان نسخه ببینید.

### نتیجهٔ شروع با تمام فایل‌های اولیه

در تب **Extraction Intelligence** پروندهٔ ۰۱، صبر کنید تا نوار به ۱۰۰٪ برسد و **Document Processing Complete** ظاهر شود. در این پرونده **۷ سند، ۳ ارائه‌کننده و ۱۰۶ رویداد پردازش** ثبت می‌شود. سپس **Extracted Data** را باز کنید. خلاصهٔ بالای این تب نشان می‌دهد که ۷۷ فیلد از ۷ سند دریافتی از بانک، خریدار و فروشنده استخراج شده است. برای دیدن یک نمونه، یک فایل را باز کنید و روی یکی از مقدارهای آن بزنید.

| پرونده | فایل | Passed | Missing | Discrepancy | Uncertain | Not Applicable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 01 Perfect Case | 7 | 23 | 0 | 0 | 0 | 0 |
| 02 Missing Documents | 5 | 17 | 2 | 0 | 0 | 0 |
| 03 Discrepancies | 7 | 17 | 0 | 3 | 0 | 0 |
| 04 Multimodal Documents | 11 | 23 | 0 | 0 | 1 | 0 |
| 05 Requirement Challenge | 7 | 17 | 1 | 0 | 0 | 0 |
| 06 Complex AI Error | 6 | 18 | 1 | 1 | 1 | 0 |

شمارنده‌ها تعداد **کنترل‌ها** را نشان می‌دهند. یک سند می‌تواند چند کنترل داشته باشد. در بالای گزارش چهار وضعیت اصلی دیده می‌شود. **Not Applicable** از فیلتر نتایج در دسترس است. جدول برای پروندهٔ تازه، پیش از دریافت مدرک تکمیلی یا اقدام کارشناس است.

## 01 · Perfect Case

در **AI Intelligence → Requirement Intelligence** از بخش **Transaction overview** شروع کنید. فاکتور نشان می‌دهد که Nordwerk Maschinenbau GmbH در ۲ دسامبر ۲۰۲۶ برای ۵۰۰ واحد مجموعه‌پمپ هیدرولیک صنعتی، به مبلغ ۲۴۸٬۵۰۰ دلار آمریکا، برای Alderbrook Industrial Supplies Ltd فاکتور صادر کرده است. بارنامه تاریخ بارگیری در هامبورگ را ۳ دسامبر ثبت کرده و مقصد را فلیکس‌ستو نشان می‌دهد. آخرین مهلت حمل در LC، ۵ دسامبر است. **Source documents** را باز کنید و روی نام فاکتور یا بارنامه بزنید تا مدیران اصل همان سند را ببینند.

پوشهٔ اولیه در [sample-cases/01-perfect-case](../sample-cases/01-perfect-case/) است.

پس از بارگذاری سه پوشه با ارائه‌کنندهٔ مربوط به هرکدام، در **Submit Everything** تعداد فایل‌های خریدار ۱، فروشنده ۵ و بانک ۱ است. کنار عنوان **Documents**، جمع پرونده را با عبارت **Total received · 7 documents** می‌بینید.

| پوشه | ارائه‌کنندهٔ فایل | فایل‌های دقیق |
| --- | --- | --- |
| `bank/` | Bank | [Issued_LC.pdf](../sample-cases/01-perfect-case/bank/Issued_LC.pdf) |
| `buyer/` | Buyer | [Purchase_Order_Photo.jpg](../sample-cases/01-perfect-case/buyer/Purchase_Order_Photo.jpg) |
| `seller/` | Seller | [Bill_of_Lading.pdf](../sample-cases/01-perfect-case/seller/Bill_of_Lading.pdf)، [Certificate_of_Origin.pdf](../sample-cases/01-perfect-case/seller/Certificate_of_Origin.pdf)، [Commercial_Invoice.pdf](../sample-cases/01-perfect-case/seller/Commercial_Invoice.pdf)، [Insurance_Certificate.pdf](../sample-cases/01-perfect-case/seller/Insurance_Certificate.pdf)، [Packing_List.xlsx](../sample-cases/01-perfect-case/seller/Packing_List.xlsx) |

**نمایش.** بعد از بارگذاری هفت فایل، در گزارش **Buyer Name** را جست‌وجو کنید و روی **Inspect** بزنید. عنوان پنجره **Buyer Name (Applicant)** و وضعیت آن **Passed** است. در دو کارت، نام **Alderbrook Industrial Supplies Ltd** را ببینید. زیر **Why?** لینک `Issued_LC.pdf` را باز کنید تا نام خریدار در صفحهٔ اول اعتبار مشخص شود. زیر **Where?** لینک `Commercial_Invoice.pdf` همان فیلد را روی فاکتور ارائه‌شده توسط فروشنده نشان می‌دهد. **AI Assessment** تطابق دو نام را توضیح می‌دهد. **Human review** برای این ردیف جمع و اختیاری است. با بازکردن آن عبارت **No corrective action required** و امکان **Challenge Finding** را می‌بینید. روی **LC** بزنید تا **Detailed rule sources** مستقیماً بندهای اعتبار را باز کند. برای دیدن سه بررسی باز پرونده، در **Case file → Document examination decision** دلایل بازماندن پذیرش را ببینید.

**رسیدن به ACCEPT.** در ردیف **Cross-document consistency** از بخش موانع تصمیم و مسیر **Human review → Add supporting files to case** منبع **Examination desk** را انتخاب کنید. فایل `Independent-desk-review.txt` را در **Supporting files** وارد کنید و **Add documents** را بزنید. نسخهٔ جدید گزارش را بازبینی کنید. فایل برای همین یافته به‌عنوان شاهد ثبت می‌شود. کارشناس متن آن را از روی اصل فایل می‌خواند. [یادداشت مستقل بررسی](presenter-materials/Independent-desk-review.txt)

پیش‌نیاز موردنظر را در بخش موانع تصمیم باز کنید. در **Human review** هر ردیف، اقدام **Complete Manual Check** را ببینید. زیر **Supporting evidence** فایل‌های مرتبط از پیش انتخاب شده‌اند. اگر طبق جدول زیر به یادداشت میز بررسی نیاز دارید، آن را از **Add supporting evidence** انتخاب کنید. **Examiner reason** و اطلاعات مخصوص همان کنترل را وارد کنید و **Record action** را بزنید.

| کنترل | شاهدی که انتخاب می‌کنید | آنچه ثبت می‌کنید |
| --- | --- | --- |
| Cross-document consistency | Independent-desk-review.txt | تطبیق طرف‌ها، کالا و تعداد ۵۰۰ واحد در بررسی ثبت‌شده |
| Presentation expiry و Presentation period | Independent-desk-review.txt برای هر دو ردیف | تاریخ ارائهٔ `2026-12-07` و دلیل بررسی هر مهلت |

پس از رفع موانع، در **Case file → Document examination decision** گزینهٔ **ACCEPT** را انتخاب کنید. در **Decision reason** مبنای تصمیم را ثبت کنید، مثلاً «I verified the cross-document comparison and both presentation deadlines against the dated desk record.» سپس **Record decision** را بزنید. از **Case file → Saved cases & reset → Export case audit** می‌توانید تاریخچهٔ بررسی و تصمیم را دریافت کنید.

### نمایش سیاست اختصاصی بانک در همین Perfect Case

1. هفت فایل اولیهٔ بالا را با ارائه‌کنندهٔ هر پوشه بارگذاری و گزارش اولیه را ثبت کنید. در **Requirement Intelligence** روی فیلد Currency فاکتور و ستون **Bank** بزنید تا راهنمای عمومی بانک را ببینید. در این نقطه ۵ بررسی سند، ۱۸ فیلد و ۳ بررسی سازگاری و زمان‌بندی دارید.
2. به **Submit Everything** برگردید. در پنل **Bank Policies & Examination Instructions** فایل [Industrial_Equipment_Policy.pdf](../sample-policies/Industrial_Equipment_Policy.pdf) را انتخاب کنید و **Submit for review** را بزنید. وضعیت **Pending Review** است. شمار اسناد معامله همچنان ۷ و جمع بررسی‌ها ۲۳ است.
3. **Review policy → Activate policy** را بزنید. در **Requirement Intelligence** گواهی بازرسی مستقل را باز کنید. ستون **Bank** بند **HTB-IND-04 § 4.1** را به PDF اصلی وصل می‌کند. تعداد بررسی‌های سند به ۶ و جمع به ۲۴ می‌رسد. همان LC همچنان ۵ سند الزامی دارد.
4. در **Interactive Report & Decision**، **Bank Policy Exception** را انتخاب و یافتهٔ گواهی را باز کنید. در **Human review → Upload Missing Document**، **Seller** را انتخاب و [Independent_Inspection_Certificate.pdf](../supplementary-documents/01-perfect-case/seller/Independent_Inspection_Certificate.pdf) را پیوست کنید. **Record action** را بزنید. پرونده اکنون ۸ فایل معامله دارد. بررسی گواهی **Passed** و شمار استثناهای بانک صفر است.
5. از **Case file → Case history** نسخهٔ پیش از بارگذاری گواهی را باز کنید تا استثنا و همان سیاست اصلی را ببینید. برای نمونهٔ بررسی انسانی پزشکی یا سیاست نامرتبط کشاورزی، از [راهنمای سه سیاست](BANK_POLICIES.md) استفاده کنید.

## 02 · Missing Documents

پوشهٔ اولیه در [sample-cases/02-missing-documents](../sample-cases/02-missing-documents/) است.

| پوشه | ارائه‌کنندهٔ فایل | فایل‌های دقیق |
| --- | --- | --- |
| `bank/` | Bank | [Issued_LC.pdf](../sample-cases/02-missing-documents/bank/Issued_LC.pdf) |
| `buyer/` | Buyer | [Purchase_Order_Photo.jpg](../sample-cases/02-missing-documents/buyer/Purchase_Order_Photo.jpg) |
| `seller/` | Seller | [Bill_of_Lading.pdf](../sample-cases/02-missing-documents/seller/Bill_of_Lading.pdf)، [Commercial_Invoice.pdf](../sample-cases/02-missing-documents/seller/Commercial_Invoice.pdf)، [Packing_List.xlsx](../sample-cases/02-missing-documents/seller/Packing_List.xlsx) |

**نمایش.** **Missing** دو ردیف می‌دهد، **Insurance Certificate** و **Certificate of Origin**. در بخش موانع تصمیم دلیل بازماندن بررسی مبلغ پوشش بیمه را ببینید. وجود بیمه‌نامه الزام دارد ولی برای مقایسهٔ مبلغ آن شاهدی نرسیده است.

1. در ردیف **Insurance Certificate** روی **Review** بزنید و بند LC و وضعیت Missing را نشان دهید.
2. در همان ردیف **Upload Missing Document** را انتخاب کنید. در **Document supplier** گزینهٔ **Seller** را بزنید و از **Attach evidence** فایل را اضافه کنید. [بیمه‌نامهٔ تکمیلی](../supplementary-documents/02-missing-documents/seller/Insurance_Certificate.pdf) را انتخاب و **Record action** کنید. وجود بیمه و کنترل پوشش Passed می‌شوند. گزارش اکنون **20 Passed و 1 Missing** دارد.
3. همین اقدام را روی ردیف مبدأ با [گواهی مبدأ تکمیلی](../supplementary-documents/02-missing-documents/seller/Certificate_of_Origin.pdf) تکرار کنید. گزارش اکنون **23 Passed و 0 Missing** دارد. بعد از Refresh از مسیر **Case file → Case history → Open report v1** نسخهٔ اول را باز کنید تا هر دو کسری را دوباره ببینید.

**مقایسهٔ LC.** در دو پروندهٔ تازه فقط LC دریایی ۰۲ و فقط LC هوایی ۰۴ را بارگذاری کنید. برنامهٔ ۰۲ با ۴ بررسی سند و ۱۶ بررسی فیلد، ۲۰ بررسی دارد. برنامهٔ ۰۴ با ۵ بررسی سند و ۱۹ بررسی فیلد به ۲۴ می‌رسد. وقتی فهرست بسته‌بندی اختیاری ۰۲ را هم ارائه کنید، برنامهٔ آن ۵ + ۱۸ = ۲۳ بررسی دارد. تعداد مدارک الزامی همان چهار مدرک است.

## 03 · Discrepancies

پوشهٔ اولیه در [sample-cases/03-discrepancies](../sample-cases/03-discrepancies/) است.

| پوشه | ارائه‌کنندهٔ فایل | فایل‌های دقیق |
| --- | --- | --- |
| `bank/` | Bank | [Issued_LC.pdf](../sample-cases/03-discrepancies/bank/Issued_LC.pdf) |
| `buyer/` | Buyer | [Purchase_Order_Photo.jpg](../sample-cases/03-discrepancies/buyer/Purchase_Order_Photo.jpg) |
| `seller/` | Seller | [Bill_of_Lading.pdf](../sample-cases/03-discrepancies/seller/Bill_of_Lading.pdf)، [Certificate_of_Origin.pdf](../sample-cases/03-discrepancies/seller/Certificate_of_Origin.pdf)، [Commercial_Invoice.pdf](../sample-cases/03-discrepancies/seller/Commercial_Invoice.pdf)، [Insurance_Certificate.pdf](../sample-cases/03-discrepancies/seller/Insurance_Certificate.pdf)، [Packing_List.xlsx](../sample-cases/03-discrepancies/seller/Packing_List.xlsx) |

**نمایش.** فیلتر **Discrepancy** سه ردیف دارد. قیمت واحد فاکتور USD 421 در برابر USD 411، مبلغ کل USD 210,500 در برابر سقف USD 205,500 و تاریخ حمل ۹ دسامبر ۲۰۲۶ در برابر آخرین مهلت ۵ دسامبر هستند. قیمت و مبلغ کل دو کنترل روی همان فاکتورند.

برای نمایش رسیدگی کارشناس، روی مغایرت تاریخ حمل بزنید. **Confirm Finding** در **Human review** از پیش انتخاب شده است. شاهدهای انتخاب‌شده را ببینید و در **Examiner reason** بنویسید کدام دو تاریخ را مقایسه کردید. برای ثبت *علت* تأخیر، اقدام جداگانهٔ **Confirm Root Cause** به شاهد و دلیل نیاز دارد. اختلاف تاریخ به‌تنهایی فقط وقوع تأخیر را نشان می‌دهد.

در ردیف **Commercial Invoice · Invoice amount** روی **Inspect** بزنید. در ستون **Expected**، زیر **Why?** لینک `Issued_LC.pdf` را باز کنید تا سقف USD 205,500 روی صفحهٔ اول اعتبار مشخص شود. در ستون **Observed**، زیر **Where?** روی فیلد **Invoice amount** از `Commercial_Invoice.pdf` بزنید تا مبلغ USD 210,500 را روی اصل فاکتور ببینید. اختلاف دو مبلغ USD 5,000 است. برای نمایش اثر حذف، در **Submit Everything** فقط `Commercial_Invoice.pdf` را **Remove** کنید و به گزارش برگردید. فاکتور Missing می‌شود، کنترل مبلغ به دریافت فاکتور نیاز دارد و تاریخ حمل همچنان Discrepancy است. پس از Refresh نسخهٔ اول هنوز فاکتور اولیه را باز می‌کند. **Save as PDF** کل نسخهٔ انتخاب‌شده را صادر می‌کند.

## 04 · Multimodal Documents

پوشهٔ اولیه در [sample-cases/04-multimodal-documents](../sample-cases/04-multimodal-documents/) است.

| پوشه | ارائه‌کنندهٔ فایل | فایل‌های دقیق |
| --- | --- | --- |
| `bank/` | Bank | [Issued_LC.pdf](../sample-cases/04-multimodal-documents/bank/Issued_LC.pdf) |
| `buyer/` | Buyer | [Bank_Application_Form.docx](../sample-cases/04-multimodal-documents/buyer/Bank_Application_Form.docx)، [Purchase_Order_Photo.jpg](../sample-cases/04-multimodal-documents/buyer/Purchase_Order_Photo.jpg)، [Warehouse_Receipt_Scan.png](../sample-cases/04-multimodal-documents/buyer/Warehouse_Receipt_Scan.png)، [Written_Trade_Instructions.txt](../sample-cases/04-multimodal-documents/buyer/Written_Trade_Instructions.txt) |
| `seller/` | Seller | [Air_Waybill.pdf](../sample-cases/04-multimodal-documents/seller/Air_Waybill.pdf)، [Commercial_Invoice.pdf](../sample-cases/04-multimodal-documents/seller/Commercial_Invoice.pdf)، [Handwritten_Shipping_Instruction.png](../sample-cases/04-multimodal-documents/seller/Handwritten_Shipping_Instruction.png)، [Inspection_Certificate.pdf](../sample-cases/04-multimodal-documents/seller/Inspection_Certificate.pdf)، [Packing_List.xlsx](../sample-cases/04-multimodal-documents/seller/Packing_List.xlsx)، [Quality_Certificate.pdf](../sample-cases/04-multimodal-documents/seller/Quality_Certificate.pdf) |

**نمایش.** هر ۱۱ فایل را بدهید. در مرکز پردازش، مراحل خواندن اسناد را دنبال کنید. در پایان **95 fields linked** دیده می‌شود. **Handwritten_Shipping_Instruction.png → Handwritten crate mark** را باز کنید. شاهد روی دست‌نوشته، خوانش `LK–?7` و امتیاز نمایشی ۵۲٪ قابل مشاهده‌اند. مقدار استاندارد نامعین است. در گزارش ردیف **Handwritten Trade Instruction · Crate mark** تنها Uncertain است.

در **Packing_List.xlsx** تعداد ۲۴۰ به سلول **B10** وصل است. مبلغ فرم Word به پاراگراف ۱۳ و متن راهنمای خریدار به خط ۱۲ وصل است.

## 05 · Requirement Challenge

پوشهٔ اولیه در [sample-cases/05-requirement-challenge](../sample-cases/05-requirement-challenge/) است.

| پوشه | ارائه‌کنندهٔ فایل | فایل‌های دقیق |
| --- | --- | --- |
| `bank/` | Bank | [Issued_LC.pdf](../sample-cases/05-requirement-challenge/bank/Issued_LC.pdf) |
| `buyer/` | Buyer | [Purchase_Order_Photo.jpg](../sample-cases/05-requirement-challenge/buyer/Purchase_Order_Photo.jpg)، [Written_Trade_Instructions.txt](../sample-cases/05-requirement-challenge/buyer/Written_Trade_Instructions.txt) |
| `seller/` | Seller | [Bill_of_Lading.pdf](../sample-cases/05-requirement-challenge/seller/Bill_of_Lading.pdf)، [Certificate_of_Origin.pdf](../sample-cases/05-requirement-challenge/seller/Certificate_of_Origin.pdf)، [Commercial_Invoice.pdf](../sample-cases/05-requirement-challenge/seller/Commercial_Invoice.pdf)، [Packing_List.xlsx](../sample-cases/05-requirement-challenge/seller/Packing_List.xlsx) |

**نمایش.** ادعای خریدار را از فایل `Written_Trade_Instructions.txt` بخوانید. بند D04 اعتبار هنوز بیمه می‌خواهد. در **Case file → Manage documents** منبع **Buyer** را انتخاب کنید و [پیشنهاد اصلاحیه](../supplementary-documents/05-requirement-challenge/buyer/Proposed_Insurance_Amendment.pdf) را با **Add documents** ثبت کنید. به **Interactive Report & Decision** برگردید. گزارش همچنان **1 Missing** و چهار مدرک ضروری دارد.

دوباره **Case file → Manage documents** را باز کنید. **Bank** را به‌عنوان ارائه‌کنندهٔ نسخه انتخاب کنید و [اصلاحیهٔ مؤثر بانک](../supplementary-documents/05-requirement-challenge/bank/Effective_Insurance_Amendment.pdf) را ثبت کنید. به گزارش برگردید. برنامه اکنون سه مدرک ضروری دارد و ردیف **Insurance Certificate** به **Not Applicable** تغییر می‌کند. برای تأیید اختیاری، **Inspect → Human review → Confirm Finding** را باز کنید و انتخاب نسخهٔ مؤثر اصلاحیه را در **Supporting evidence** بررسی کنید. دلیل در این تأیید اختیاری است.

**مسیر دوم برای همین معامله.** با هفت فایل اولیه در یک پروندهٔ تازه شروع کنید. روی ردیف **Insurance Certificate**، اقدام **Upload Missing Document** را انتخاب کنید. ارائه‌کننده را **Seller** بگذارید، بیمه‌نامهٔ تکمیلی را انتخاب کنید و **Record action** را بزنید. نسخهٔ دوم ۸ فایل و همان ۴ مدرک الزامی دارد. وجود بیمه‌نامه و پوشش آن هر دو **Passed** هستند. شمار **Missing** به صفر می‌رسد. [بیمه‌نامهٔ تکمیلی پروندهٔ ۰۵](../supplementary-documents/05-requirement-challenge/seller/Insurance_Certificate.pdf)

## 06 · Complex AI Error

پوشهٔ اولیه در [sample-cases/06-complex-ai-error](../sample-cases/06-complex-ai-error/) است.

| پوشه | ارائه‌کنندهٔ فایل | فایل‌های دقیق |
| --- | --- | --- |
| `bank/` | Bank | [Issued_LC.pdf](../sample-cases/06-complex-ai-error/bank/Issued_LC.pdf) |
| `buyer/` | Buyer | [Purchase_Order_Photo.jpg](../sample-cases/06-complex-ai-error/buyer/Purchase_Order_Photo.jpg) |
| `seller/` | Seller | [Bill_of_Lading.pdf](../sample-cases/06-complex-ai-error/seller/Bill_of_Lading.pdf)، [Certificate_of_Origin.pdf](../sample-cases/06-complex-ai-error/seller/Certificate_of_Origin.pdf)، [Commercial_Invoice.pdf](../sample-cases/06-complex-ai-error/seller/Commercial_Invoice.pdf)، [Packing_List.xlsx](../sample-cases/06-complex-ai-error/seller/Packing_List.xlsx) |

**نمایش.** در ردیف **Commercial Invoice · Invoice amount** روی **Inspect** بزنید. وضعیت **Uncertain** کنار عنوان دیده می‌شود. زیر دو کارت، **AI Assessment** می‌گوید خوانش نمایشی USD 258,500 است و ۹٬۵۰۰ دلار از سقف اعتبار USD 249,000 بیشتر است. لینک فاکتور را باز کنید تا مبلغ چاپی USD 248,500 دیده شود. در **Human review** اقدام **Correct Extracted Value**، سند فاکتور و فیلد مبلغ از پیش انتخاب شده‌اند. در **Corrected value** مقدار `USD 248,500` و در **Examiner reason** دلیل تطبیق با جمع چاپی صفحهٔ اول را بنویسید. با **Record action** نسخهٔ تازه محاسبه می‌شود.

فقط یک نتیجه تغییر می‌کند. **19 Passed، 1 Missing، 1 Discrepancy، 0 Uncertain** دیده می‌شود. تاریخ واقعی حمل همچنان دیر است و بیمه‌نامه همچنان مفقود است. [بیمه‌نامهٔ تکمیلی](../supplementary-documents/06-complex-ai-error/seller/Insurance_Certificate.pdf) را برای این نمایش بارگذاری نکنید. در نسخهٔ اول خوانش اصلی و اصل فاکتور را ببینید. برای تصمیم دربارهٔ نسخهٔ جاری، **Case file → Document examination decision** را باز کنید. کارشناس می‌تواند **HOLD** را با دلیل ثبت کند یا **REJECT** را با دلیل تأخیر و شاهد `Bill_of_Lading.pdf` ثبت کند. HOLD تغییری در مهلت‌ها نمی‌دهد.

## پرسش‌های متداول در جلسه

- **اگر فقط یک فاکتور برسد؟** در پروندهٔ تازه فقط فاکتور را بدهید. تحلیل شروع می‌شود و بخش گزارش **Documentary basis pending** نشان می‌دهد. برنامهٔ قطعی مدارک تا دریافت شرایط احرازشدهٔ LC تشکیل نمی‌شود.
- **اگر نام یا محتوا عوض شود؟** یک کپی از فاکتور ۰۶ را در پروندهٔ تازه با نام دیگری بدهید. محتوای یکسان با SHA-256 شناسایی می‌شود. نسخهٔ اصلی در همان پرونده Duplicate است. یک فایل متنی شخصی با محتوای جدید در مرکز پردازش **Unverified** و دارای صفر فیلد است.
- **چطور پرونده را دوباره نشان بدهم؟** در تب **Case file**، بخش **Saved cases & reset** پروندهٔ ذخیره‌شده را باز می‌کند. از **Case history** نسخهٔ قبلی را برای مشاهدهٔ شاهدها و اقدامات ثبت‌شده باز کنید. برای اقدام تازه، به **Interactive Report & Decision** برگردید تا نسخهٔ جاری باز شود. **Start new case** یک پروندهٔ تازه می‌سازد. **Reset Demo** پس از تأیید، دادهٔ پروندهٔ انتخابی را پاک می‌کند.
- **این تصمیم چه اثری دارد؟** رأی در این دمو فقط نتیجهٔ بررسی اسناد است. قواعد بانکی و اطمینان‌های AI نمونه‌اند. تاریخ‌ها و اشخاص تجاری در اسناد ساختگی‌اند. [ماتریس آزمون و محدودیت‌ها](VERIFICATION_MATRIX.md)

در تب **Requirement Intelligence** و جدول **Documentary requirements**، ستون **Expected Provider** را نشان دهید. در پروندهٔ ۰۲ برای **Bill of Lading** مقدار **Seller** دیده می‌شود، حتی وقتی فقط LC را بارگذاری کرده‌اید. در پروندهٔ ۰۴ برای **Air Waybill** مقدار **Unspecified** دیده می‌شود، چون سناریو ارائه‌کننده‌ای تعیین نکرده است. گزینهٔ **Documents supplied by** هنگام بارگذاری، تحویل‌دهندهٔ واقعی همان نسخه را ثبت می‌کند.
