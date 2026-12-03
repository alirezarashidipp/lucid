# Synthetic documents and upload contract

On **Submit Everything**, the Buyer, Seller and Bank cards show how many active files each supplier provided. **Total received** counts all active files, including unverified uploads. Any Examination desk or Unassigned receipts appear below the cards. Replacement and removal update the counts from the current submission.

The original six packages and their supplements contain 49 registered trade files. The adaptive policy demonstration adds one independent inspection certificate, bringing the total to 50 trade files (33 PDFs, 6 Excel workbooks, 6 JPEGs, 2 PNGs, 2 text documents and 1 Word document). The three separately registered sample policy files carry **SAMPLE — SYNTHETIC BANK POLICY** and enter through the policy panel. The trade manifest counts only submitted trade evidence. [Case inventory](SAMPLE_CASES.md) · [Policy and certificate files](BANK_POLICIES.md)

The [independent desk record](presenter-materials/Independent-desk-review.txt) is an additional presenter handout for the manual checks in Case 01. It is uploaded from disk as unregistered evidence. Intake computes its SHA-256 and stores the original. The mock engine supplies zero fields for it.

## Rebuilding the packages

Use Node.js 24 or later. Install from the project lockfile with `npm ci` and run `npm run generate:samples`. The generator uses local Chrome on Windows when available. On another machine, install the pinned Playwright Chromium binary with `npx playwright install chromium`. Generation uses local document templates, Inter, Caveat, Chromium printing, pdf-lib and fflate. A change to the browser renderer or fonts can change the bytes. Regenerate files, previews and the registry together.

The shipped packages can be uploaded directly. For an intentional change to a single scenario, the generator accepts a case folder name, for example `npm run generate:samples -- --case=04-multimodal-documents`. The deliverables are the files under `sample-cases/` and `supplementary-documents/`, the corresponding images under `public/evidence-previews/` and the entries in `src/generated/file-fixtures.json`. The runtime registry also reads earlier Case 06 fingerprints for compatibility with saved evidence. [Generator](../scripts/generate-sample-cases.mjs) · [Runtime lookup](../src/fixtureRegistry.ts)

[Scenario terms](../scripts/sample-transactions.mjs) supply the counterparty pair, LC reference, amounts, shipment terms, issuer, specific clauses, missing documents and deliberate reading errors. [Document generation](../scripts/generate-sample-cases.mjs) stages the outputs, checks page layout and computes SHA-256 on the final file bytes. [Office documents](../scripts/sample-office.mjs) have actual Office Open XML content, package relationships and worksheet cells or Word paragraphs. The JPG order photograph, scanned receipt and handwritten instruction are synthetic visual renderings. The first-page preview is generated alongside each document. Page two of the supplementary insurance certificate in case 06 is available in the downloadable PDF original.

[Mock extraction fixtures](../src/generated/file-fixtures.json) contain one record per file. Each record names the transaction, source path, issuer, file format, byte length and SHA-256. Each source row retains a printed value, simulated reading, confidence and location. Excel values have worksheet/cell references, Word values have paragraph locations and TXT values have line numbers. Rendering boxes use normalized page coordinates. In case 04 one handwritten mark is deliberately ambiguous. In case 06 the printed invoice and its simulated reading are intentionally different.

## Intake and persistence

For issued credits, invoices and purchase orders, the generator also records the issue date printed in the page header. The transaction overview reads this optional metadata through the uploaded file's SHA-256 match. Earlier fixtures without a recorded header date omit it from the narrative. Field counts continue to count the extraction rows. [Document generator](../scripts/generate-sample-cases.mjs) · [Transaction overview](REQUIREMENT_INTELLIGENCE.md#transaction-overview)

- The browser hashes the bytes of each selected file. An exact match enables that file’s fixture. Changing the filename preserves recognition. Unknown files retain their original bytes and an unverified status with no invented readings.
- At intake the examiner records Buyer, Seller or Bank as the supplier of each batch. The report also accepts Examination desk as the source of an internal record. File origin, the issuer established by the fixture and the examiner who recorded receipt are stored independently.
- A case binds to the trade reference of its first recognised upload. Other recognised transactions are skipped with a visible reason. Unverified files can still be added. Opening a new examination keeps the existing case at its URL.
- The file picker, directory picker and drag-and-drop share the same ingestion function. A batch records a result per file. Active duplicate hashes are skipped across both parties. A rejected replacement leaves the existing version available.
- IndexedDB database `lucid-foundation` version 2 stores the received bytes, document versions and receipt events together. AI Intelligence processes the active versions in a separate transaction and records their extracted fields and LC references. Report generation also prepares any pending evidence. Removed and superseded versions remain available to the reports that reference them. Browser storage is local to this origin and limited by the browser quota.
- A recognised LC contributes only its own recorded clauses. The report takes references from the active uploaded versions. Generated files and supplements on disk enter the report only after upload.
- PDF, image and text previews are available in the browser. Recognised Office files have a generated visual preview. Unregistered Office files can show Word paragraph text or first-sheet cell text where supported. Other unrecognised formats offer the original file for download. The original bytes remain separately accessible.

## Verification

Run `npm test` for the foundation, document structure, scenario values, hash matching and version-history tests. Run `npm run build` followed by `npm run preview`. In another terminal run `npm run test:uploads:browser` against the preview. Its default origin is `http://127.0.0.1:4173`. Set `LUCID_PREVIEW_URL` when using a different port. The browser journey uses fresh browser storage and uploads the actual six packages, then exercises renaming, duplicates, a foreign trade, dropping an unknown file, preview, replacement, removal and earlier report versions.

The font licences are included with the project. [Inter](../public/licenses/Inter-OFL.txt) · [Caveat](../public/licenses/Caveat-OFL.txt)
