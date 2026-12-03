# مدل داده و تاریخچهٔ پرونده

واحد ذخیره‌سازی `CaseRecord` است. وضعیت جاری برای ادامهٔ کار استفاده می‌شود و هر `Report` ارزیابی یک نسخهٔ مشخص از آن پرونده را نگه می‌دارد. تعریف نوع‌ها برای پرونده، Rubric، استخراج و گزارش در چهار فایل جداست. [پرونده و تصمیم](../src/model.ts) · [Rubric](../src/rubricTypes.ts) · [استخراج](../src/extractionIntelligence.ts) · [یافته‌های گزارش](../src/explainableIntelligence.ts)

## هویت و نسخه

`case.bankPolicies[]` سیاست‌های اختصاصی همان پرونده را نگه می‌دارد. هر رکورد `key` و `caseId`، شناسه و نسخهٔ سیاست، دامنه، شرط اعمال، دستور، شاهد مورد انتظار، مرجع بند و اثر روی بررسی دارد. `sourceDocument` نام و SHA-256 فایل یا متن اصلی کارشناس را ثبت می‌کند. وضعیت از **Pending Review** به **Active** تغییر می‌کند و `approvedBy` و `approvedAt` زمان و هویت تأییدکننده را نگه می‌دارند. دریافت و تأیید، رویدادهای مستقل در تاریخچه هستند.

`rubric.policyApplications[]` فقط سیاست‌های مؤثر آن نسخه را همراه با دلیل اعمال، اثر، شناسهٔ ردیف‌ها، تعارض‌ها و ارجاع منبع ثبت می‌کند. `requiredDocuments` تعداد اسناد الزامیِ LC است. `bankRequiredDocuments` تعداد الزامات سندی افزودهٔ بانک را ثبت می‌کند. `documentChecks` تعداد بررسی‌های سندی قابل‌اعمال است. وضعیت **Bank Policy Exception**، سند مفقود LC و مغایرت اسنادی شمارنده‌های جدا دارند. گواهی تکمیلی از مسیر عادی سند و نسخهٔ گزارش جدید وارد می‌شود. [مدل سیاست](../src/bankPolicies.ts) · [قرارداد Rubric](../src/rubricTypes.ts) · [راهنمای سیاست‌ها](BANK_POLICIES.md)

| کلید | معنا و محل استفاده |
| --- | --- |
| `?case=…` | کلید بازیابی پرونده در IndexedDB. بدون پارامتر، کلید `active` استفاده می‌شود. **Start new case** یک کلید تازه می‌سازد. |
| `case.id` | شناسهٔ بررسی با پیشوند `EX-`. رویداد، گزارش و دستور کارشناس به این پرونده متصل‌اند. |
| `submission.declaredRef`، `tradeRef`، `rubric.creditRef` | اولی اظهار دستی است. دومی از فایل شناسایی‌شده می‌آید، حتی اگر آن فایل فاکتور باشد. سومی اعتباری را معرفی می‌کند که موتور توانسته مبنای برنامه قرار دهد. |
| `{ id, version }` و SHA-256 | مرجع سند نسخه‌دار به‌علاوهٔ `contentHash` برای شناسایی بایت‌های اصلی. جایگزینی پذیرفته‌شده شناسهٔ سند را حفظ و نسخه را زیاد می‌کند. |
| `case.revision`، `rubric.version`، `report.version` | سه شمارندهٔ مستقل‌اند. ویرایش اطلاعات ارائه، مدارک و اصلاح خوانش می‌تواند revision را زیاد کند. تغییر امضای برنامه نسخهٔ Rubric را زیاد می‌کند. ثبت ارزیابی تازه نسخهٔ گزارش را افزایش می‌دهد. یک اقدام انسانی می‌تواند گزارش جدیدی با همان Rubric بسازد. |

پایگاه `lucid-foundation` نسخهٔ **۲** دو مخزن دارد. `cases` رکورد ساختاریافته و `files` بایت‌ها را با کلید SHA-256 نگه می‌دارد. `CaseRecord.schemaVersion` در این انتشار **۱** است. پروفایل و origin مرورگر، شامل پورت، مرز دسترسی به این داده‌اند. بازنشانی تأییدشده فقط پروندهٔ انتخابی و بایت‌هایی را آزاد می‌کند که پروندهٔ دیگری به آن‌ها ارجاع ندارد. [پیاده‌سازی ذخیره‌سازی](../src/caseStore.ts)

## از دریافت تا گزارش ثبت‌شده

| مسیر | محتوا و زمان ایجاد |
| --- | --- |
| `case.documents[]` و `case.documentHistory[]` | فایل‌های فعال و نسخه‌های کنارگذاشته‌شده یا جایگزین‌شده. `submittedBy` ارائه‌کنندهٔ فایل، `issuer` صادرکننده و `case.analyst` کارشناس است. در میز گزارش، `Examination desk` نیز می‌تواند منبع یک فایل باشد. `fileRef` به بایت‌های اصل می‌رسد. |
| `document.extraction` | پس از آماده‌سازی تحلیل ساخته می‌شود. `fields[]` مقدار اولیهٔ ماشین در `extractedValue`، مقدار استاندارد در `normalisedValue`، تصحیح کارشناس در `humanCorrectedValue`، رونویسی منبع در `printedValue` و اطمینان و وضعیت مرور را جدا نگه می‌دارد. `sourceDocument`، `sourceHash` و `location` فیلد را به فایل، صفحه، ناحیه، سلول، پاراگراف یا خط وصل می‌کنند. |
| `case.rubric` و `case.rubricHistory[]` | برنامهٔ فعال و نسخه‌های قبلی. برنامه `state`، `signature`، `ruleVersions`، `basis`، `rows` و `counts` دارد. نوع ردیف‌های جاری Document، Field و Documentary control است. Bank control در نسخه‌های تاریخی قابل خواندن است. `case.requirements` فقط ردیف‌های نوع Document را بازتاب می‌دهد. |
| `case.sources[]` و `rubric.rows[].sources` | استخراج LC بندهای سند را به پرونده پیوند می‌دهد. برای مبنای یک کنترل به `sources.Global`، `sources.LC` و `sources.Bank` در همان ردیف مراجعه کنید. ارجاع LC می‌تواند شناسه، نسخه، اثرانگشت، صفحه و محل بند داشته باشد. |
| `report.rubric`، `report.extraction` و `report.reviewEvents` | رونوشت‌های مستقلِ زمان ثبت. در موتور ۱٫۲، counts در Rubric شامل documentChecks، fieldChecks، consistencyAndTimingChecks و examinationChecks است. requiredDocuments و expectedFields در صورت نامشخص بودن الزامات مقدار null دارند. در نسخهٔ جاری، examinationChecks مجموع documentChecks و fieldChecks است. هر گزارش تاریخی شمارنده‌های ثبت‌شدهٔ همان نسخه را نگه می‌دارد. پیگیری‌های قدیمی دو کنترل عملیاتی بانک در تاریخچهٔ پرونده و گزارش‌های قبلی حفظ می‌شوند. `report.documentRefs` نسخه‌های سند همان ارزیابی را مشخص می‌کند. برای اصل یک سند تاریخی، مرجع را میان مدارک فعال و آرشیوی پیدا کنید. |
| `report.examination` | `trade`، `files`، `basis`، `counts`، `rows` و `prerequisites`. مجموعهٔ آخر پیش‌نیازها را با شناسهٔ الزام، دلیل و شواهد همان نسخه نگه می‌دارد. شمارنده‌های نتایج از یافته‌های ثبت‌شده ساخته می‌شوند. هر ردیف مرجع الزام، نتیجه، انتظار و مشاهده، منابع، شواهد، زمان، پنج پاسخ، وضعیت علت و Replay دارد. جدول و خروجی‌های کاربر از این ردیف‌ها ساخته می‌شوند. `case.findings` می‌تواند یافتهٔ ورودیِ نسخه‌دار داشته باشد. |
| `case.history[]`، `case.reviewEvents[]` و `case.decisions[]` | تاریخچهٔ عمومی، جزئیات اقدامات بررسی و تصمیم‌ها. رویدادهای جدید با هویت Examiner ثبت می‌شوند. رکوردهای قدیمی نویسندهٔ اصلی خود را دارند. |

خوانش نامطمئن، شاهد یک اصلاح و علت تأییدشده هرکدام منشأ مستقل دارند. در پروندهٔ ۰۶ تصحیح مبلغ از `258500` به `248500` مقدار مؤثر ردیف را تغییر می‌دهد. نسخهٔ قبلی همچنان خوانش اولیه را دارد. مدرک اولیه و مبلغ چاپی حفظ می‌شوند و دیرکرد حمل مستقل می‌ماند. [قرارداد خوانش](MOCK_AI_ENGINE.md) · [آزمون تصحیح و نسخهٔ قبلی](../tests/review-browser.mjs)

## رویداد، تصمیم و خروجی

- هر `history` شمارهٔ ترتیبی، زمان UTC، شناسهٔ عامل و revision دارد. `ReviewEvent` شامل `actor`، `report`، `resultReport`، `rubricVersion`، `requirement`، `finding`، `reason` و شواهد است. `responseTo` پاسخ را به درخواست یا اعتراض مشخص پیوند می‌دهد. `correction` مقدار اولیه، استاندارد، اصلاح قبلی، مقدار تازه و رونویسی اصل را نگه می‌دارد. `causeCode` در رویداد اصلاح مقدار نوع اصلاح را ثبت می‌کند. [مدل و اعتبارسنجی بازبینی](../src/humanReview.js)
- سه فیلد جدا روی یافته و رویداد بازبینی وجود دارد. `issueType` ماهیت مسئله را مشخص می‌کند. `potentialRootCause` دارای `text` و `source` است. `confirmedRootCause` متن تأیید، دسته، شناسهٔ کارشناس، زمان و نسخه‌های شاهد را نگه می‌دارد. در اقدام‌های جدید، `reason` دلیل کارشناس است. فقدان فرضیه یا تأیید با `null` ثبت می‌شود. تغییر علت، رویداد تازه‌ای با دلیل و شواهد می‌سازد. برای نسخه‌های قدیمی، نمایش فقط از شواهد و رویدادهای همان نسخه استفاده می‌کند. [مدل علت یافته](../src/findingCauses.ts)
- `Decision` به نسخهٔ دقیق گزارش پیوند دارد. `scope` برابر `Document examination` است. `outcome` در داده یکی از `Accept`، `Hold` و `Reject` است. `withRecordedReview` هنگام نمایش یا انتشار، تصمیم‌های همان نسخه را با زمان مستقلشان به بازپخش اضافه می‌کند. گزارش‌های قدیمی از نوع `Readiness` ممکن است بخش‌های جدید را نداشته باشند. [قرارداد گزارش](INTERACTIVE_REPORT.md)
- **Case file → Saved cases & reset → Export case audit**، پرونده و همهٔ نسخه‌های ثبت‌شدهٔ گزارش را در قالب JSON نسخهٔ ۱ با ساختار `{ format, formatVersion, case }` صادر می‌کند. بایت‌های اصل در مخزن مرورگر نگهداری می‌شوند. [خروجی پرونده](../src/CaseTools.jsx)

## استفاده در Part Two

برای شمارش، ابتدا واحد را انتخاب کنید. یک پرونده با چند ارزیابی یک `case.id` و چند `report.version` دارد. برای تحلیل علت‌ها، وضعیت `cause.state` و رویداد کارشناسِ دارای شاهد را جدا نگه دارید. `elapsedMs` اقدام معمولاً از زمان گزارشِ مبنا و برای پاسخ مرتبط از زمان رویداد اولیه محاسبه می‌شود. مبدأ زمان تصمیم `case.openedAt` است. این فاصله‌ها زمان سپری‌شده را اندازه می‌گیرند. تحلیل ۱۰٬۰۰۰ پرونده و سنجش ظرفیت ذخیره‌سازی در دامنهٔ Part Two قرار دارند. [جزئیات رویدادها](HUMAN_REVIEW.md) · [حدود آزمون نسخهٔ جاری](VERIFICATION_MATRIX.md)

Document schedule items and their document-level rubric rows accept an optional `expectedProvider` (Buyer, Seller or Bank). The sample generator copies the assignment from the document template into the LC fixture. Report snapshots preserve the assignment present at capture. Its absence displays as **Unspecified**. Receipt metadata continues to use `submittedBy`.
