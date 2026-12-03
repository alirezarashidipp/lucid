# Explainable Intelligence

LUCID answers **Why and what's next?** for one recorded examination of one submission. Every finding belongs to a versioned requirement in that case's Dynamic Rubric. The engine runs in the browser when an examination is recorded. The sample rules, source transcriptions and simulated confidence measures serve this demonstration.

## From case evidence to an explanation

For each applicable Bank policy, the requirement summary gives its scope, the transaction facts or examiner-confirmed condition, and the affected checks. The report uses the saved version of each policy citation and its original. An unmet internal requirement receives **Bank Policy Exception**. [Policy examples and limits](BANK_POLICIES.md)

The in-page summaries are deterministic JavaScript views. [PlanSummary](../src/PlanSummary.jsx) reads the dynamic rubric. [ExecutiveSummary](../src/ExecutiveSummary.jsx) groups recorded findings by status and reason, reuses the examination acceptance gate, and opens the existing evidence drawer. Both run locally. Neither generates new evidence or infers a confirmed cause. The report summary is derived on display, so it needs no additional storage and can explain previous examination snapshots.

Inside **Inspect**, the [finding presentation](../src/findingPresentation.ts) reads the selected report's rubric, finding and citations. For **Buyer Name (Applicant)**, it explains a match when the Passed finding links the matching invoice reading to the applicant in the LC. The cards carry the expected and observed values. **AI Assessment** gives the comparison in words and identifies any recorded cause. **What could change this assessment?** opens the recorded counterfactual. **Detailed rule sources** opens the references by family. The full five answers are stored in the examination snapshot, and examiner dispositions have their own review record.

1. Intake retains the submitted bytes, SHA-256 digest, submitting party and document version. The extraction engine links recognised fields to those bytes. The requirement engine resolves the credit and any effective amendment and records the independent Global, LC and Bank contributions.
2. The report reads those two versioned outputs and any upstream finding explicitly bound to this submission revision and requirement version. A referenced document must still be active. Otherwise the report evaluates the supported checks against the current manifest. V1.0 runs the supported comparisons in [reportObservations.ts](../src/reportObservations.ts) during report capture.
3. Supported checks include required document presence and issuer, literal field comparisons, invoice amount against the credit ceiling, shipment date against the latest permitted date, and insurance cover against the verified invoice amount and percentage. A monetary comparison needs comparable currency. A simulated misread or an ambiguous mark receives an uncertainty explanation. The consistency check awaits a documented comparison. The two timing checks await an evidenced formal presentation date.
4. The engine counts each published finding under its recorded outcome. A check waiting for evidence or examiner review becomes a decision prerequisite with its reason and source. It copies source contributions, observed evidence, explanation, replay and the credit basis into the report. Earlier versions keep their own records.

In the initial Case 01 report, all 23 findings contain a **Rule Evaluation** event. The three outstanding consistency and timing checks each have an explanation for their blocker. [Readiness counters](../src/engines.ts) · [Initial case totals](INTERACTIVE_REPORT.md)

| Question | Content in a finding |
| --- | --- |
| What? | The check, result and observation. |
| Where? | The submitted document version and page, paragraph, cell or line. For an absent document, the submission revision and manifest size identify the set examined. |
| Why? | The comparison, blocker or applicability rule. The source panel gives the clause, source edition, role and reason for applying it. |
| What if? | The change in evidence or effective terms that would change the comparison or permit it to run. |
| What's next? | A specific evidence request, verification or retention step. |

The finding stores its issue type, possible explanation and examiner confirmation separately. For example, an invoice above the credit ceiling establishes a documentary discrepancy. If the simulation suggests a different pricing basis, **AI Assessment** labels that explanation as a hypothesis. Only an explicit examiner confirmation backed by source evidence establishes a **Confirmed root cause**. Its panel identifies the examiner and date, the reason and the evidence. The original hypothesis remains available alongside the confirmation. Revising the cause creates a new review record. A change to the finding’s basis or a withdrawn supporting version requires fresh verification. [Attribution logic](../src/findingCauses.ts) · [Human review guide](HUMAN_REVIEW.md)

## Recorded steps and evidence

The structured JSON record follows the dependency order below. Each recorded step contains a stored time and one or more references. Steps can share a timestamp because the local simulation records related operations in one transaction.

| Stage | Evidence needed for inclusion |
| --- | --- |
| Document | At least one actual observed file version with its SHA-256. |
| Extraction | A recorded classification or field-link event from that same file. Selecting an original or credit citation opens the recorded file and field anchor. |
| Requirement | A row in the recorded Dynamic Rubric and its contributing source editions. |
| Rule Evaluation | A check executed while recording this report, including a manifest search establishing absence. A blocked check has no such step. |
| Finding | The observation and result recorded for the report, or the identified upstream finding. |
| Human Review | An examiner action recorded for this requirement or a correction linked to this exact field, or a documented decision on this report version. Each step identifies the human record. |

A missing insurance certificate has a manifest check but no extracted insurance field. Its dependent coverage check records the absent certificate as a decision prerequisite. A late shipment can show the observed bill of lading, extracted date, operative LC deadline, executed date comparison and resulting difference.

## Reproducible examples

- Upload the initial Case 03 files. The invoice shows USD 210,500 against USD 205,500. The shipment occurred on 9 December against the credit's 5 December deadline. Select the relevant LC contribution to inspect the source page. [Case 03 files](../sample-cases/03-discrepancies/)
- Use Case 06 to inspect the deliberate invoice misread. The captured reading is 258500, the source transcription is USD 248,500.00 and the invoice amount check is Uncertain. The shipment-date discrepancy remains a separate finding. [Case 06 files](../sample-cases/06-complex-ai-error/)
- Upload Case 02 and then its supplementary insurance certificate. The second examination acquires actual certificate evidence. Version one retains the earlier absence and dependent blocker. [Initial package](../sample-cases/02-missing-documents/) · [Supplementary evidence](../supplementary-documents/)

Run `npm test` for the six-package source, evidence and count checks. For the UI and publication journey, see the [interactive report guide](INTERACTIVE_REPORT.md).
