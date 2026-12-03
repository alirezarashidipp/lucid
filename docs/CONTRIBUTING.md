# Contributing to LUCID Part One

Start at the directory containing `package.json`, `src/` and `sample-cases/`. The [project instructions](../AGENTS.md) set the product scope. The [architecture](ARCHITECTURE.md) follows one case from intake to decision. UI labels below match the English application.

## Run a working copy

Use Node.js 24 or later. On a fresh checkout install the locked dependencies with `npm ci`. For interactive development run `npm run dev` and open the local URL printed by Vite. The six sample packs are included and ready to upload. [Package scripts](../package.json) · [Sample inventory](SAMPLE_CASES.md)

For a production check, run these commands at the same root. Keep the preview running while executing browser tests in a second terminal.

```powershell
npm test
npm run build
npm run preview -- --port 4173 --strictPort
```

If this project's preview already occupies port 4173, rebuilding updates the files it serves. Browser suites default to this origin. For a different port, set `LUCID_PREVIEW_URL` in the test terminal to the actual preview origin. Browser storage belongs to the profile and origin, including the port. On Windows the suites use a standard local Google Chrome installation when available. Elsewhere or without that installation, provision Chromium with `npx playwright install chromium`. [Open the preview](http://127.0.0.1:4173/#submit)

## Follow one case through the system

Use **Case file → Start new case**. This example uses two files from Case 02, uploaded separately. It exercises extraction, the LC basis and report history without changing another case.

1. In **Submit Everything**, select **Seller** as supplier and upload only the [commercial invoice](../sample-cases/02-missing-documents/seller/Commercial_Invoice.pdf). **Preview** opens the submitted document. Choose **Continue to analysis**.
2. **Extraction Intelligence** opens with one file in its processing centre. Select **Requirement Intelligence**. The basis is **Undetermined**. The summary explains the pending documentary scope and all three check categories show zero. Establishing the operative credit is still a prerequisite for acceptance. Choose **Record readiness** to save version 1.
3. Return to **Submit Everything** in the same case. Select **Bank** as supplier and upload the [issued LC](../sample-cases/02-missing-documents/bank/Issued_LC.pdf). Choose **Continue to analysis → Requirement Intelligence**. The basis is now **Established** with **4 Document Checks + 16 Field Checks = 20 Examination Checks**. In the Insurance Certificate row, open **LC → Open submitted source** to inspect the actual credit. Close the preview and source detail.
4. Choose **Record readiness**. Version 2 references both uploads. **Insurance Certificate** is **Missing**. Under **Case file → Document examination decision**, the insurance coverage prerequisite identifies the absent source. Open **Case file → Case history → Open report v1**. Its manifest still contains just the invoice. [Data and version ownership](DATA_MODEL.md)

Those totals apply to the two files above. The complete five-file Case 02 pack includes an optional packing list and produces different field and control totals. [Full scenario and supplements](PRESENTER_GUIDE.md) · [Rubric count definitions](DYNAMIC_RUBRIC.md)

## Presentation assets

The shared masthead displays the LUCID home link, the Capgemini mark and the assigned examiner. The Capgemini mark uses a local SVG with descriptive alternative text. Preserve its colours and proportions when adjusting its size or spacing. The red action colour, navy navigation and blue evidence links are defined in the [shared stylesheet](../src/style.css).

| Asset | Local file | Original |
| --- | --- | --- |
| Capgemini | [capgemini.svg](../public/assets/capgemini.svg) | [Capgemini corporate masthead SVG](https://www.capgemini.com/wp-content/themes/capgemini2025/assets/images/capgeminiBlue.svg) |
| Harbour study | [harbour-study.webp](../public/assets/harbour-study.webp) | [Original LUCID photograph](../public/assets/harbour.jpg) |

The stage banner uses a static WebP with a JPEG fallback. To regenerate the artwork, run `npm run generate:harbour` with the project dependencies and a Playwright-compatible Chrome or Chromium installed. The [authoring script](../scripts/render-harbour.mjs) loads the photograph with Three.js TextureLoader in sRGB and derives the blue crane and container outlines from the photograph. The app and production build serve the finished artwork directly. Sample documents keep their own synthetic issuers and identities.

## Find the change and its tests

| Task | Implementation entry points | Focused verification |
| --- | --- | --- |
| Header, stage routing, AI subtabs or Case file | Start with `stages` and `viewFromHash`, then `StageNav`, `Intelligence`, `CaseFile` and `App`. Saved cases and audit export live in a separate component. [Routing](../src/workflow.js) · [Application shell](../src/main.jsx) · [Case tools](../src/CaseTools.jsx) | [Foundation browser smoke](../tests/browser-smoke.js) for routing and saved state. [Rubric](../tests/rubric-browser.mjs) and [extraction](../tests/extraction-browser.mjs) journeys for the three AI tabs, including the [supplier-grouped extraction view](../src/ExtractedData.jsx). |
| File selection, folders, receipts, original preview or replacement | All intake paths reach `identifyFile` and `receiveFiles`. Byte identity resolves through the fixture registry. [Intake UI](../src/UploadPanel.jsx) · [Upload operations](../src/uploads.js) · [Hash registry](../src/fixtureRegistry.ts) · [Preview](../src/FilePreview.jsx) | [Upload unit tests](../tests/uploads.test.js) and `npm run test:uploads:browser`. |
| Reading, confidence, animation or field highlights | `extractDocument` records fields and events. The processing centre replays them. The viewer opens the stored document at the field's evidence address. [Engine](../src/extractionIntelligence.ts) · [Processing centre](../src/ProcessingCentre.jsx) · [Viewer](../src/EvidenceViewer.jsx) · [Office and text content](../src/sourceContent.js) | [Extraction unit tests](../tests/extraction.test.js) and `npm run test:extraction:browser`. |
| Rule, amendment, source cell or rubric counter | `buildRubric` derives rows and counts. `syncRubric` archives changes. Edit the Global/Bank catalogue or the relevant LC fixture definition according to its source. [Rules](../src/requirementRules.ts) · [Engine](../src/requirementIntelligence.ts) · [Types](../src/rubricTypes.ts) · [Rubric UI](../src/DynamicRubric.jsx) | [Requirement unit tests](../tests/requirements.test.js) and `npm run test:rubric:browser`. |
| Finding status, explanation, decision replay or report export | Trace `recordReadiness` → `explainReport` → `observeReport`. The report workspace and drawer consume the selected snapshot. Print and PDF share its publication sections. [Orchestration](../src/engines.ts) · [Comparisons](../src/reportObservations.ts) · [Explanations and JSON](../src/explainableIntelligence.ts) · [Workspace](../src/ReportWorkspace.jsx) · [Drawer](../src/FindingDrawer.jsx) · [Publication](../src/reportPublication.js) · [PDF](../src/reportPdf.js) | [Finding and evidence tests](../tests/explainable.test.js) and `npm run test:report:browser`. |
| Examiner correction, follow-up, decision, storage or history | Follow the report command into `applyReview` inside `updateCase`. Read the record and version contracts before changing this path. [Review UI](../src/ReviewControls.jsx) · [Command validation](../src/humanReview.js) · [Case model](../src/model.ts) · [IndexedDB](../src/caseStore.ts) | [Review unit tests](../tests/human-review.test.js), [foundation tests](../tests/foundation.test.js) and `npm run test:review:browser`. Include the foundation smoke for persistence changes. |
| Synthetic files, printed terms or deliberate AI errors | Transaction definitions own the sample terms and source rows. Field formatting and page layouts determine how they print. Regenerate the affected files, previews and registry together. [Transactions](../scripts/sample-transactions.mjs) · [Field formatting](../scripts/sample-fields.mjs) · [Layouts](../scripts/sample-layouts.mjs) · [Generator and outputs](SYNTHETIC_DOCUMENTS.md) | [On-disk format and fingerprint tests](../tests/sample-files.test.js) and `npm run test:executive:browser`. |

For a full release check, `npm run test:browser` runs seven browser suites, including the adaptive policy journey. Run the separate foundation smoke for desktop and laptop navigation. The [verification matrix](VERIFICATION_MATRIX.md) gives its exact command, results and environment. Use the [presenter guide](PRESENTER_GUIDE.md) for the six original cases and the optional industrial policy demonstration. The [policy guide](BANK_POLICIES.md) describes catalogue changes, fixtures and approval. Use the [roadmap](IMPLEMENTATION_ROADMAP.md) when tracing a historical phase request.
