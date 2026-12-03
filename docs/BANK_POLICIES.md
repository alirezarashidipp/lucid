# Adaptive Bank Policy Intelligence

Bank policies contribute to the **Bank** column of Requirement Intelligence. The examiner can use the six original cases with the built-in catalogue alone. An approved case-specific instruction affects the current case when its conditions match. All supplied policies and evidence are synthetic.

## Intake and approval

In **Submit Everything**, open **Bank Policies & Examination Instructions** beneath the trade upload area.

1. **View General Policies** opens the versioned catalogue. Catalogue 1.1 contains **Invoice currency review**. Its instruction and evidence requirements appear on the existing invoice currency check whenever the operative credit calls for it.
2. Under **Case-Specific Policies**, choose or drop PDF, DOCX, UTF-8 TXT or JSON files, or enter **Additional examination instructions**. Select **Submit for review**. The case stores the exact original and a receipt. Trade supplier counts, extraction and the active examination stay on their existing evidence.
3. Select **Review policy**. A registered fingerprint supplies the printed definition for review. For an unregistered file, open the original and enter the policy definition manually. Free text is preserved verbatim with the reviewed definition. The examiner can record a conflict before activation.
4. **Activate policy** records the assigned examiner and time. An operative credit, any goods condition and the targeted check or document determine applicability. When an applied instruction changes the rubric, an already recorded case gets a new report automatically. Findings from earlier versions remain available from **Case file → Case history**.

The source inspector identifies the scope, policy ID, version, reference, approval and original. Select **Bank** on a check in either the rubric or the report. The **AI Requirement Summary** explains applicability and links to the affected checks. Case-wide guidance with no affected row links to its source in the summary. A fingerprint already assigned to a policy or an active trade file in this case can appear in only one intake register.

## What a policy changes

| Reviewed effect | Examination behaviour |
| --- | --- |
| Required document | An additional internal document adds one document check. Missing recognised evidence produces **Bank Policy Exception**. A document already required by the LC can receive another citation on the existing check. |
| Field check | A distinct internal expectation gets its own field check. Compatible existing requirements can share a check. A missing prerequisite document blocks acceptance until its field can be checked. An unreliable reading gives **Uncertain**. |
| Examination guidance | Adds an instruction and a source to a matching check, or provides case-wide guidance. The count can stay the same. |
| Human review | A matching check requires an examiner disposition supported by evidence. Its underlying comparison can pass while acceptance still awaits review. |

Conflict detection compares supported structured expectations, including conflicting invoice currencies. The source inspector shows the competing references. Reviewers can also record a conflict in their own words. Conflicts appear in the summary and acceptance blockers. The existing LC terms continue to govern LC findings. Arbitrary legal or policy prose requires examiner interpretation.

## Presenter files

| File | Where to upload it | When it applies |
| --- | --- | --- |
| [Industrial_Equipment_Policy.pdf](../sample-policies/Industrial_Equipment_Policy.pdf) | Policy panel | **HTB-IND-04 § 4.1** requests an independent inspection certificate for Industrial Hydraulic Pump Assemblies in Perfect Case. |
| [Medical_Equipment_Policy.docx](../sample-policies/Medical_Equipment_Policy.docx) | Policy panel | **HTB-MED-02 § 2.3** requires examiner review of the batch identifier and conformance statement on the Quality Certificate for Medical Optical Calibration Kits in Case 04. |
| [Agricultural_Trade_Policy.txt](../sample-policies/Agricultural_Trade_Policy.txt) | Policy panel | **HTB-AGR-03 § 3.2** gives country-of-origin guidance for Milling Wheat. None of the six original credits contains those goods. |
| [Independent_Inspection_Certificate.pdf](../supplementary-documents/01-perfect-case/seller/Independent_Inspection_Certificate.pdf) | **Upload Missing Document**, supplier **Seller**, or the regular Seller trade upload | Evidence for the industrial policy in LC-2026-0001. The original identifies Keelmark Technical Inspection GmbH as issuer. |

## Implementation and verification

- The [general catalogue](../knowledge-base/bank-policies/general-policies.json) supplies independently versioned rules. The [sample generator](../scripts/generate-bank-policies.mjs) writes the three policy files, the certificate and two separate SHA-256 registries. Run `npm run generate:bank-policies` to reproduce them.
- [Policy file identification](../src/policyFiles.ts) and [case receipt and approval](../src/bankPolicies.ts) keep policy sources separate from the trade manifest. [Policy planning](../src/policyRubric.ts) contributes to the existing requirement engine. [Report observations](../src/reportObservations.ts) evaluate the resulting rows.
- Run `npm test` and `npm run build`. With the preview running, `npm run test:policies:browser` exercises activation, the exception, evidence downloads, the supplement and report history. [Browser regression](../tests/bank-policies-browser.mjs) · [Recorded results](VERIFICATION_MATRIX.md)
