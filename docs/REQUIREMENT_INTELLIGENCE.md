# Requirement Intelligence

Requirement Intelligence answers **What should exist for this presentation?** It produces the versioned plan shown in **AI Intelligence → Requirement Intelligence**. The engine runs after extraction when preparing the case for analysis or a report. The examiner can start with one file and switch among the three AI tabs without recalculating the plan.

## Transaction overview

At the top of **AI Requirement Summary**, a short English paragraph identifies the parties, goods, quantity, amount and dates evidenced by the current uploads. The commercial invoice supplies the billing details. If the invoice cites an uploaded purchase order, the overview includes the order reference and its printed date. A purchase order alone describes what the buyer ordered. An established credit can describe the planned trade and its shipment deadline. A bill of lading or air waybill supplies the recorded shipment date and route. Where the invoice and credit amounts differ, each amount is attributed to its own document. Open **Source documents** beneath the paragraph to see the submitted originals. [Narrative](../src/transactionStory.ts) · [Planning summary](../src/PlanSummary.jsx)

For example, the Case 01 invoice is dated 2 December 2026. The bill of lading records shipment on 3 December and the LC allows shipment until 5 December. Uploading the LC alone shows its terms. Adding the invoice and bill of lading supplies the billing and shipment history. The overview follows active file versions and examiner-reviewed corrections. An uncertain invoice amount awaits verification. An unrecognised file or a typed submission note supplies no trade facts. Supporting documents can describe the evidence available in a partial case.

## How a case acquires an operative basis

1. Read the active document versions from the shared case. Reconcile each SHA-256 digest with the registered fixture, fixture identity and credit reference. Use only the matched inputs. The full sample catalogue is a lookup table. Selecting one credit never admits its companion documents.
2. Find one issued credit and read its printed conditions and document schedule. Each fixture schedule entry must correspond to a legible row in the received credit. Use the credit's own document types, issuers, particulars, mandatory or optional wording and conditional triggers. A description of cargo, a route or a user declaration cannot supply a schedule clause.
3. Resolve registered amendments against the same credit. Inspect the stated status, authority, change and sequence. The delivered change operation removes a schedule item and its dependent checks. A proposal contributes evidence of a request. An effective removal cites both the original schedule and the amendment.
4. Link the applicable Global, LC and Bank sources to each row. Sum the applicable Document Checks and Field Checks for the examination total. The decision gate tracks outstanding consistency and timing reviews.
5. Save the plan with the case. A recorded readiness report holds a copy of its plan, source editions and documentary references. Replacing a document changes the current evidence and preserves the earlier file and report.

| Basis displayed | When the engine uses it | What the examiner sees |
| --- | --- | --- |
| Established | One recognised issued credit and resolvable effective terms | A cited plan and computed totals |
| Undetermined | No recognised credit or amendment and no identified pending credit document | The summary explains that documentary obligations are undetermined. No examination checks are scheduled |
| Needs review | Examples include conflicting credits, a possible unverified amendment, an orphan amendment or an unresolved amendment sequence | The reason is shown. If the effective schedule is unresolved, documentary rows are withheld. An unresolved individual condition is marked for review and the two documentary totals are withheld |

A filename can flag an **unverified** possible credit or amendment for review. A neutral unknown file supplies no LC terms or extracted fields. Replacing a previously recognised basis document with an unregistered file also triggers review, even when its new name is neutral. Following removal at intake, the next analysis or report preparation rebuilds the plan from the remaining active evidence.

Timing matters for a newly supplied, unverified file labelled as a possible amendment. If the case already has an **Established** rubric when the file is received, intake can mark it `pendingAmendment`. The plan retains the verified terms, displays a verification note, and acceptance is blocked until the evidence is resolved. An unresolved potential basis document submitted before there is an established plan can leave the basis at **Needs review**. [Receipt logic](../src/uploads.js) · [Basis resolution](../src/requirementIntelligence.ts) · [Acceptance gates](../src/humanReview.js)

## Three independently maintained inputs

| Family | Input and scope |
| --- | --- |
| Global | The local demo profile selects and paraphrases examples from UCP 600 and ISBP 821. It supplies interpretation of invoice currency, goods descriptions, contextual consistency, expiry and amendment acceptance. Source detail shows the publication edition and the demo profile version. |
| LC | An issued credit and its effective amendment chain. The local reference carries a document ID, version, SHA-256 digest, clause, page and row anchor. |
| Bank | Engine 1.3 combines applicable General policies from catalogue 1.1 with approved Case-Specific instructions. Sources include scope, clause, version, approval and the original. Guidance can contribute to an existing check. Each report captures its own sources. |

The historical policies were **Record operative basis** (`bank.basis`) and **Second monetary review** (`bank.amount`). The engine continues to resolve the issued credit and its effective amendments before planning any documentary checks. New reports use the resulting operative terms directly. Desk-policy follow-ups remain attributable in the case audit.

For LC-2026-0001 the General invoice currency policy guides a field already in the 23-check baseline. Activating the applicable industrial policy adds a sixth **Document Check** for an internal inspection certificate. The LC still requires five documents. **AI Requirement Summary** identifies the applied policies, reasons, affected rows and conflicts. The new document can record a **Bank Policy Exception** while all original documentary findings retain their outcomes. [Policy definitions and effects](BANK_POLICIES.md)

The Global profile illustrates selected documentary practices. It does not establish incorporation into a particular credit or reproduce a complete regulatory examination. The source cards link to the ICC publications for context. [ICC UCP 600](https://library.iccwbo.org/content/tfb/RULES/tfb-ucp600-rules.htm) · [ICC ISBP 821](https://library.iccwbo.org/content/tfb/RULES/tfb-isbp-2023-rules.htm)

## Implementation and verification

The [engine](../src/requirementIntelligence.ts) reads the [hash registry](../src/fixtureRegistry.ts) and [versioned rule catalogues](../src/requirementRules.ts). The [unit tests](../tests/requirements.test.js) open the actual fixture files through the intake recogniser. The [browser journey](../tests/rubric-browser.mjs) uploads files through Submit Everything and inspects the visible plan, source detail and historical report.

Run `npm test` and `npm run build`. With the built preview running at `http://127.0.0.1:4173`, run `npm run test:rubric:browser`. The optional environment variable `LUCID_PREVIEW_URL` selects another preview origin.

The six synthetic cases are self-contained. For case 05 the demo treats the recorded issue and acceptance on 11 December 2026 as the amendment's effective state for that synthetic presentation. Upload time and the computer's current date do not determine that state. The recorded examination consumes the plan and observed evidence. The report stores examiner actions and decisions against their reviewed version. [Rubric model and examples](DYNAMIC_RUBRIC.md) · [Reading source columns](REQUIREMENT_TRANSPARENCY.md)
