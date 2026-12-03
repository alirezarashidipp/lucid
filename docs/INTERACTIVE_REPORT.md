# Interactive Report & Decision

The report is the workspace for one documentary examination. Open the third workflow stage after uploading evidence, or use **Record readiness** from any AI Intelligence tab. The assigned examiner acts on the current report. Review actions create a new examination version and decisions reference the version examined. Earlier snapshots can be reopened for evidence and exports. Reopening a current report reuses it. [Version model](DATA_MODEL.md)

## Working with a report

The current report at `#file-review` leads from **AI Executive Summary** into **Examination findings**. Use **Inspect** or **Review** for an individual finding. Once the current examination is ready, the **Case file** header tab offers **Document examination decision** and **Manage documents**. To inspect the submission details, extraction, engine observations or rubric recorded with a specific version, choose **Case file → Case history → Open report v…**. The version’s **Examination record** sits below its findings.

Open **Inspect** on a finding. The header identifies the check, the report version and the recorded status. For a field it also names the document. The **Expected** card explains the rule under **Why?**. The **Observed** card gives the submitted file, its location and its supplier under **Where?**. **AI Assessment** explains the outcome, the issue type and any potential root cause recorded for the check. An examiner-confirmed cause has its own record with the examiner, time, reason and evidence. Expand **What could change this assessment?** to see the effect of different evidence. **Next Action** gives the next step for the check.

For example, search for **Buyer Name** and open **Commercial Invoice · Buyer Name (Applicant)** in Case 01. Select either file link to see the buyer field on the original. For this Passed check, the assessment explains the match and the next action reads “No corrective action required for this check.” In Case 06 an uncertain invoice reading can show a **Potential discrepancy** when the amounts are comparable in the same currency. Each report version uses its own reading, outcome and next action.

**Detailed rule sources** starts collapsed on an ordinary inspection. Selecting a Global, LC or Bank cell in the table, or a source chip in the Expected card, opens the matching family directly.

Open **AI Executive Summary** below the result counters. It names missing documents and flags differences and uncertain readings. Expand an outcome to see its recorded reasons and open any finding for its rule and original evidence. **Review acceptance blockers** uses the same decision gate as ACCEPT, including unresolved reviews and amendments. Each outstanding prerequisite identifies the evidence or documented review needed for acceptance. Completing the required review can clear it. The next action belongs to the assigned examiner. Expected providers are shown only when recorded in the rubric.

The summary follows the selected report version, independently of table filters. Adding evidence or correcting a reading updates the current version. Selecting an older version restores the summary derived from its own findings, evidence and dispositions.

The current summary and PDF use the category totals saved in the rubric. Rows outside the applicable plan retain their own statuses in the findings table. For example, an effective amendment in Case 05 removes one document and two fields from the plan and keeps their three Not Applicable findings available for inspection.

Use **Case file → Saved cases & reset → Export case audit** to download the case history, including examiner actions and decisions.

1. Check the LC reference, goods, applicant, beneficiary, credit amount, file count, submission revision and recording time. Transaction terms come from the identified credit. An invoice or a manually declared reference alone leaves the documentary basis pending.
2. Read the status totals at the top. Each counts document, field and control findings across the full snapshot. A separate **Bank Policy Exception** total appears when an internal evidence requirement is unmet. Select a total to filter. **Filter results** also includes **Not Applicable**. The table states how many findings are visible and keeps its headers in view while scrolling.
3. Search by check, expected or observed value, status, next action, document filename or clause. Select **Inspect** or a requirement name for the five answers, possible cause, source contributions and submitted evidence.
4. Every row has **Requirement / Check**, **Expected**, **Observed**, **Global**, **LC**, **Bank**, **Result** and **Action**. Every source cell opens, including on a Passed check. A count identifies contributing references. A dash opens an explanation that this family supplied none. Bank policies remain an independent source family on every row.
5. In **Inspect**, read **Why?** beneath **Expected** for the recorded criterion and its source. The file link opens the cited credit or amendment. The Global, LC and Bank buttons open the contributing references. **Where?** beneath **Observed** lists each linked file version, its recorded supplier and its field location. Select a file to highlight the field on its original page or at its sheet cell, paragraph or line. Document identity checks may have only a file-level reference. A check without document evidence identifies the recorded submission. When a reading differs from the print or has an examiner correction, the comparison labels the values separately.
6. To revisit an earlier examination, open **Case file → Case history** and choose its **Open report v…** link. Refreshing that link reopens the same snapshot. The **Interactive Report & Decision** tab returns to the current examination. The selected version controls the table, sources, original evidence and exports. Older foundation readiness records retain their available metadata. A later authorised decision on this exact version appears as a separately dated report-level review in the drawer and exports. The stored examination snapshot retains its original evaluation. [Human review guide](HUMAN_REVIEW.md)

| Result | Meaning |
| --- | --- |
| Passed | The supported check ran and its evidence met the criterion. |
| Missing | The operative schedule requires a document and the manifest establishes its absence. An unclassified file that might satisfy the requirement leaves its presence check Uncertain. |
| Discrepancy | A supported comparison ran and found a difference. |
| Uncertain | Evidence or applicability needs clarification, for example an ambiguous or conflicting reading. |
| Not Applicable | The recorded terms or presentation make the rule inapplicable. |

## Human review in the finding drawer

**Human review** opens when there is outstanding work on the current finding, including an open follow-up on a Passed check. A routine Passed check shows **No corrective action required**. Expand its optional review to **Confirm Finding**, **Challenge Finding** or request information. A Not Applicable check also allows optional confirmation or challenge.

| Result needing review | Starting action |
| --- | --- |
| Missing required document | **Upload Missing Document**. Select the supplier and attach the file. A challenge or explanation leaves the obligation in place until the evidence or effective terms change. |
| Discrepancy | **Confirm Finding** after inspecting the difference. Choose **Dismiss Finding with Reason** when evidence supports dismissal, or **Correct Extracted Value** for a linked reading that needs correction. |
| Uncertain | Inspect the original. A correctable reading offers **Correct Extracted Value** with its source document and field selected. Otherwise **Request Further Information**. |

Choose the action before entering details. **Supporting evidence** preselects the received file versions linked to this finding. Inspect the selections and expand **Add supporting evidence** for other files already in the case. A correction retains the file being corrected. To bring in new files from disk, open **Add supporting files to case**, select their supplier and choose **Add documents**. The upload revalidates the case. Check the updated finding before recording the review action. Timing checks require a separate record of the formal presentation date.

Use **Confirm Root Cause** on a Missing, Discrepancy or Uncertain finding when the evidence establishes why it occurred. Choose **Cause category**, enter **Confirmed root cause** and give the **Examiner reason**. Revising a confirmed cause records another reason and keeps the earlier event. Confirming a problem finding, dismissing a finding, correcting a value, challenging a finding and closing a follow-up also require a reason.

**Case file → Document examination decision** requires a **Decision reason** for ACCEPT, REJECT and HOLD. ACCEPT also requires cleared acceptance blockers. REJECT requires supporting evidence. HOLD preserves the recorded deadlines. Archived versions open their evidence and recorded actions in read-only form. Return to the current report to act on a finding. [Decision gates and history](HUMAN_REVIEW.md)

## Publication and history

**Save as PDF** downloads a paginated A4 report for the selected version, including its recorded check counts, total Examination Checks, finding statuses, source contributions, evidence and outstanding acceptance blockers. The JSON report stores the same counts under its captured rubric. To download the complete case history and its recorded report versions as JSON, use **Case file → Saved cases & reset → Export case audit**. Original document bytes stay in browser storage.

A changed submission, effective amendment or relevant versioned input creates another report. Inspecting a finding, changing a filter, printing and downloading leave the recorded version intact. Reports are local to the current browser and origin.

Recording the current examination with rubric engine 1.3 appends a report when the applicable policy sources or other examination inputs change. Historical links open the saved snapshot with its original decisions and sources. A **Bank Policy Exception** has its own filter and, when present, a headline count. An additional internal certificate can be attached in its finding using **Upload Missing Document**. A policy-mandated review can block acceptance even when the underlying comparison has passed. Its confirmation requires an examiner reason and linked evidence. The decision gate also lists explicit conflicts. [Policy effects and examples](BANK_POLICIES.md)

## Demonstration and verification

Upload all initial files in one sample folder, keeping supplementary documents for a subsequent revision. The table below shows the counts for those exact initial file sets. Any partial submission has its own results.

| Package | Passed | Missing | Discrepancy | Uncertain | Not Applicable |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01 Perfect case | 23 | 0 | 0 | 0 | 0 |
| 02 Missing documents | 17 | 2 | 0 | 0 | 0 |
| 03 Discrepancies | 17 | 0 | 3 | 0 | 0 |
| 04 Multimodal documents | 23 | 0 | 0 | 1 | 0 |
| 05 Requirement challenge | 17 | 1 | 0 | 0 | 0 |
| 06 Complex AI error | 18 | 1 | 1 | 1 | 0 |

The three open checks in the first package are Cross-document consistency, Presentation expiry and Presentation period. The latter two need a formal presentation date supported by a dated record. Upload timestamps cannot establish that date. In Case 05, uploading a proposed amendment leaves the insurance obligation in place. Uploading its effective counterpart marks the withdrawn requirement Not Applicable.

The [release rehearsal](VERIFICATION_MATRIX.md) checks all six initial reports against the on-disk bytes and their displayed counts. Run `npm test` and `npm run build`. Start `npm run preview`, then run `npm run test:report:browser` in another terminal. The browser test uploads real Case 03 and Case 02 files, opens source cells on Passed results, locates the original LC and invoice fields, exercises filters, verifies the browser print layout, downloaded PDF and case audit, and reopens an archived invoice after removal and reload. Use `LUCID_PREVIEW_URL` for a different local preview origin. [Engine contract](EXPLAINABLE_AI.md) · [Sample inventory](SAMPLE_CASES.md)
