# Extraction Intelligence

**What actually exists?** In Submit Everything, the examiner can preview each original file. Entering AI Intelligence starts the local extraction of the active uploads. The AI Processing Centre shows the source material and the fields linked to it. An invoice, a handwritten note or an unknown document can be examined on its own.

## Following a field back to the source

1. Upload one or more files through Submit Everything and choose **Continue to analysis**. The **Extraction Intelligence** tab opens the AI Processing Centre. Its queue uses the uploaded filenames. Classification comes from the registered content fingerprint. Credits and amendments appear first in playback.
2. Local events play automatically. Switch to **Requirement Intelligence** to inspect the case plan. Playback waits at the current event and resumes when you return. A manual pause stays in effect until you choose **Resume processing**. **Replay processing** restarts a completed sequence. When the system requests reduced motion, the completed record appears immediately.
3. Select a document in the left column to keep it in focus. The right column reveals each field when its evidence-link event is reached. Selecting a field opens its source in the centre, enlarges the view and highlights the exact location. Use **Fit page** to return to the full page, or **Open original document** for the downloadable original.
4. Inspect the source transcription, simulated reading, normalised value, human correction, confidence and review status independently. Scores are fixture values supplied for the demonstration. A high score can accompany an erroneous reading.
5. Choose **Record readiness** beside the three tabs to save the extraction and current rubric together. To see what was captured, open the version from **Case file → Case history**, then expand **Recorded extraction** in its **Examination record**. It lists the files, versions, field counts and items needing review at that time.

| Source | What opens in the central viewer |
| --- | --- |
| PDF | A local PDF.js worker paints the original uploaded PDF page. A box marks the source region. Both pages of the supplementary case 06 insurance certificate are available. |
| PNG and JPG | The original image bytes. A box over the source image marks the selected field. |
| XLSX | The actual cells of the sample's first worksheet, with the source cell highlighted. |
| DOCX | Text from the uploaded Word XML. The selected paragraph is highlighted and the detail identifies the table row and column when present. |
| TXT | Lines from the original file. Selecting a field marks its source line. |

The Office and text views display document structure, independent of desktop Word or Excel pagination. Unknown formats can be opened through the original-file action when the browser supports them. An unregistered fingerprint has the explicit classification status **Unverified**, zero extracted fields and one classification event.

At the final replay event, **Document Processing Complete** appears above the queue. The three totals show the number of active documents processed, the distinct recorded suppliers and the number of events in the processing log. The **AI Extraction Summary** names the suppliers, counts fields with evidence-link events and calls out unverified files. Files with an unknown supplier count towards documents processed and their events count towards processing events. Only identified suppliers count towards submission sources. The next step depends on whether the rubric has an established credit basis. The narrative is generated locally from the case and disappears when replay starts again.

## Two demonstrations

**Case 04.** Upload the eleven initial files. Together they yield 95 fields. Select **Handwritten Shipping Instruction → Handwritten crate mark**. The candidate reading is `LK–?7`, the score is 52%, its normalised value is undetermined and its review status is **Needs review**. In the packing list, quantity links to `Packing list · B10`. The amount on the Word application links to paragraph 13, table 1, row 4, column 2. The body of the written instruction links to line 12. [Case 04 files](../sample-cases/04-multimodal-documents)

**Case 06.** Upload the invoice and select **Invoice amount**. The original reads **USD 248,500.00**. The fixture intentionally produces **258500**, which normalises to the number **258500** and carries an illustrative confidence of 92%. The human-corrected value is empty and the review status is **Unreviewed**. Add the issued LC to see its independently extracted credit ceiling of **249000**. Phase 04 supplies the evidence for subsequent documentary comparison. [Case 06 invoice](../sample-cases/06-complex-ai-error/seller/Commercial_Invoice.pdf) · [Case 06 credit](../sample-cases/06-complex-ai-error/bank/Issued_LC.pdf)

The [engine contract](MOCK_AI_ENGINE.md) describes data, processing operations and integration with Requirement Intelligence. The [browser journey](../tests/extraction-browser.mjs) checks the classification, OCR, handwriting and extraction animations on the handwritten document at normal speed. It then uploads the eleven-file case and opens individual sources. For case 06 it reloads the examination and checks the source transcription, normalised amount, human correction, confidence, review status and page reference individually.

## Extracted Data

The middle AI Intelligence tab lists active uploaded document versions. Each supplier total sums the files and their current extracted fields. Bank, Buyer and Seller remain visible with zero counts. A missing or unrecognised supplier appears under **Unassigned**. The recorded **Examination desk** supplier has its own group when present.

The **AI Extraction Summary** above the supplier cards uses these same groups. It states how many fields were extracted and how many active documents contributed them. If only some files contributed fields, the summary gives both the contributing and received counts. It names suppliers with recorded receipts, identifies unassigned or unverified files when present and invites the examiner to inspect a value in the original document. The text is generated locally and labelled **Simulated AI summary**.

Open a filename to see its issuer and the actor in the receipt or replacement event for that version. A missing actor displays **Unrecorded**. The table shows **Field Name**, **Extracted Value**, **Confidence** and **Source Evidence**. Select a value or its evidence address to view the original page, region, cell, paragraph or line. Any examiner correction appears beneath the machine reading. Confidence is simulated. Unknown files have zero fields. This read-only view uses the prepared extraction independently of replay progress and does not evaluate the rubric.
