# Local mock extraction engine

The [extraction engine](../src/extractionIntelligence.ts) produces a typed `DocumentExtraction` for every submitted document version. It runs in the existing local IndexedDB transaction. The browser renderer and Office reader open original bytes for inspection. Classification and AI readings come from registered fixtures. Runtime processing uses no OCR service, language model, server or bank connection.

## Identity and case scope

Intake hashes the received bytes using SHA-256 and records file identity and provenance. Opening or refreshing Submit Everything keeps a newly received file pending extraction. Opening AI Intelligence processes the active versions. Direct report generation and report updates use the same preparation step for any outstanding inputs. Existing readings and examiner corrections are reused for matching document versions. Removing or replacing a file preserves its existing evidence in history. Each recorded examination stores its own extraction snapshot.

The intake preview displays the original content and file metadata. The processing centre presents extracted fields and their evidence. The engine verifies that the digest, fixture ID and trade reference agree before reading the fixture rows. Unregistered files produce an Unverified classification and zero fields.

## Processing record

| Operation | Trigger | Recorded output |
| --- | --- | --- |
| Document classification | Every file | Registered document title and medium, or Unverified |
| OCR | PDF or image | Simulated reading of page regions |
| Handwriting recognition | Handwritten fixture | Candidate text, uncertainty and source region |
| Multimodal understanding | Handwriting, photograph, scan or bank Word form | Alignment of text and layout in that source |
| Structured reading | Text, spreadsheet or Word form | Native source structure used for the evidence link |
| LLM extraction | Registered file | Candidate fields from the local fixture |
| Data normalisation | Registered file | Text, numeric or ISO values for legible readings |
| Evidence linking | Once per field | A field key and immutable source address |

Each event carries its operation, sequence and UTC transaction time. Several events can share the same time. Progress is the number of displayed events divided by the total for active uploads. The linked-field counter counts displayed link events. A document completes when its last event is reached. The **Extraction Intelligence** tab replays these stored events. Visiting **Requirement Intelligence** holds the cursor. Returning resumes an active replay and preserves a manual pause. The system motion preference applies automatically. Playback position belongs to the current view. The stored extraction contains the full event sequence. [Processing centre](../src/ProcessingCentre.jsx)

## Field contract

| Stored property | Meaning |
| --- | --- |
| `key`, `label`, `dataType` | Stable fixture field identity and type |
| `extractedValue` | Observed machine reading, including ambiguity or an intentionally wrong value |
| `normalisedValue` | A standardised string, number or null. Dates use ISO calendar form. Monetary numbers and percentages retain their field type. Currency is a separate field when present. |
| `humanCorrectedValue` | A separate nullable examiner value. It starts as null. An evidenced correction sets it and rechecks the affected observations while retaining the original reading. |
| `printedValue` | Independent fixture transcription of the source. The evidence viewer opens the actual source bytes. |
| `sourceDocument`, `sourceHash`, `location` | Document ID and version, SHA-256, page and normalised source box. Office and text evidence additionally records a cell, paragraph or line. |
| `confidenceScore`, `confidenceStatus`, `reviewStatus` | An illustrative fixture score, a confidence category and an independent human-review state |

An empty reading is **Unreadable**. A fixture marked uncertain, a score below 70, or a value that cannot be standardised is **Uncertain**. Both states receive a null normalised value and **Needs review**. Other scores of at least 90 are **High**, with **Moderate** below 90. Those fields initially remain **Unreviewed**. The scores and thresholds are demo conventions, with no statistical calibration.

## Requirement Intelligence dependency

Extraction precedes rubric construction in the same transaction. Requirement Intelligence takes usable LC and amendment terms from the extracted fields of the active, matched versions. It checks field provenance, usable normalised values and review state. The operative schedule and amendment instructions must agree with their registered clauses. The original Phase 03 authority and sequence rules still apply. An unreadable essential term or unresolved amendment leaves documentary scope pending review. Uploading other evidence independently yields fields even when an effective credit cannot be established. [Requirement rules](REQUIREMENT_INTELLIGENCE.md)

Run `npm test`, then `npm run build` and `npm run preview`. Against the running preview, `npm run test:extraction:browser` exercises case 04, case 06, original evidence navigation, both motion modes and unknown bytes. `LUCID_PREVIEW_URL` selects another local preview origin.
