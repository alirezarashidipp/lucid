# Dynamic Rubric

**AI Requirement Summary** identifies the expected providers, required documents, expected fields and total examination checks using the effective credit and the current rubric. If the documentary scope is unresolved, the summary gives the recorded reason.

Under **Examination plan**, the **Document Checks** and **Field Checks** cards each show the count of applicable checks. **Total Examination Checks** adds those two counts. After recording the examination, use **Case file → Document examination decision** to inspect outstanding consistency and timing reviews.

An internal Bank document can add a document check while the LC-required document total stays the same. General guidance and mandatory examiner review can attach to an existing row. The plan records the policy reference, reason, affected rows and any conflicts in `policyApplications`. [Bank policy contract](BANK_POLICIES.md)

The counts use the applicable rows from [planBreakdown.ts](../src/planBreakdown.ts). In **Documentary requirements**, select a document or expand its fields to inspect the criteria and the contributing Global, LC and Bank sources. The evidence note beneath the cards gives the recorded basis and any qualifications.

An LC-optional document contributes its document and field checks when presented. If the Bank independently requires the same document, a single **Document Check** tracks its availability, labelled **Optional under LC · Required by Bank**. Its absence produces a Bank Policy Exception. The LC-required document count keeps its original meaning. An undetermined total stays undetermined. A report's recorded rubric uses the rows saved with that version.

The rubric is a case-specific set of checks to perform. In **AI Intelligence**, select **Requirement Intelligence** to open **What should exist?** Expand a document's field checks and select a row to inspect its evaluation criteria. The row stays expanded when you visit **Extraction Intelligence** to check the source document and return.

## What a row carries

| Property | Meaning |
| --- | --- |
| Identity and kind | A stable row ID and rubric version. Current rows store Document, Field or Documentary control. A historical rubric can also contain Bank control. |
| Classification | Mandatory, Optional or Conditional as required by the source. A conditional row retains that classification when its trigger is satisfied. |
| Applicability and condition | Applicable, If presented, Not applicable or Needs review. The separate condition explains the trigger or operative withdrawal. |
| Expected value | A literal drawn from the credit, a formula using future evidence, or a description of what must be present when the credit specifies no literal. |
| Criterion and evidence | What the examiner would compare and which documentary or internal records are needed. |
| Prerequisites and blockers | Dependencies such as the invoice amount and outstanding evidence that prevents a later evaluation. |
| Sources | Fixed Global, LC and Bank entries. Each contributor includes its role, reason, clause and edition. |

For example, a scheduled insurance certificate can require cover of **at least 110% of the presented invoice value**. The credit supplies the percentage. The planned field check lists the certificate and invoice amount as dependencies. The current submission can therefore yield a precise plan while still lacking evidence for a future comparison. The upload timestamp cannot establish the date of a documentary presentation.

An optional packing list contributes checks when a matching file is presented. It never raises the number of required documents. In LC-2026-0003 the packing-list clause applies when the credit quantity exceeds 400 units. The stated 500 units activate it. At exactly 400 the condition is false. An illegible quantity requires review.

## How totals are calculated

- **Required documents** counts applicable mandatory and triggered conditional document rows.
- **Expected fields** counts applicable field rows, including those of an optional document actually presented. Repeated field names in different documents represent distinct checks.
- **Document Checks** counts each applicable document once, including an optional document when presented. **Field Checks** counts its applicable fields.
- The total is the sum of document and field checks. With no operative credit the plan has zero scheduled checks and the required documents and fields are undetermined. A pending individual condition leaves the known applicable checks visible.
- Withdrawn rows stay visible with their source history and the applicability **Not applicable**. They contribute zero checks to the active plan.

## Reproduce the case-specific totals

Start a new case for each credit. As the examiner, select **Bank** as supplier for the file from the bank folder. Upload just the linked PDF, choose **Continue to analysis**, then open **Requirement Intelligence** to read the document and field cards and the calculation beneath **Total Examination Checks**.

| File(s) actually submitted | Document Checks | Field Checks | Total Examination Checks |
| --- | ---: | ---: | ---: |
| [LC-2026-0001](../sample-cases/01-perfect-case/bank/Issued_LC.pdf) | 5 | 18 | 23 |
| [LC-2026-0002](../sample-cases/02-missing-documents/bank/Issued_LC.pdf) | 4 | 16 | 20 |
| [LC-2026-0004](../sample-cases/04-multimodal-documents/bank/Issued_LC.pdf) | 5 | 19 | 24 |
| [LC-2026-0005](../sample-cases/05-requirement-challenge/bank/Issued_LC.pdf) | 4 | 16 | 20 |
| Same 0005 plus the [applicant's proposal](../supplementary-documents/05-requirement-challenge/buyer/Proposed_Insurance_Amendment.pdf) | 4 | 16 | 20 |
| Same 0005 plus the [effective amendment](../supplementary-documents/05-requirement-challenge/bank/Effective_Insurance_Amendment.pdf) | 3 | 14 | 17 |

The 0002 schedule includes a bill of lading, insurance and origin. The 0004 schedule calls for an air waybill, quality and inspection certificates and a handwritten instruction. Both require an invoice. For 0002, presenting its optional packing list gives 5 document checks and 18 field checks, for a total of 23. Four documents remain required. In 0005, withdrawing insurance removes one presence check and two fields. Removing the effective amendment restores those three checks.

## Persistence

The case stores its current rubric, archived rubrics, document versions and readiness reports in IndexedDB. Each rubric records the case ID, generating case revision, UTC creation time, rubric version, input signature and independent catalogue versions. Document changes or rule-version changes create a new plan. Reopening an unchanged case reuses its plan. Reporting stores an independent snapshot. A previously saved case acquires its first plan from its existing evidence. Older readiness reports retain the content they originally recorded.

The typed contract is in [rubricTypes.ts](../src/rubricTypes.ts). The [source transparency guide](REQUIREMENT_TRANSPARENCY.md) explains how to inspect a plan and its historical evidence.

The Documentary requirements table shows **Expected Provider** for each document. The recognised LC fixture carries an explicit scenario assignment for that schedule item. A missing assignment displays **Unspecified**, including in older snapshots. Expanded field checks share their parent document and show a dash in this column. The provider is planning metadata. Issuer identity, receipt attribution and the Global / LC / Bank citations are recorded separately. A difference from the actual supplier does not create a finding.
