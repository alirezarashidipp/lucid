import generalCatalogue from '../knowledge-base/bank-policies/general-policies.json' with { type: 'json' };

// Version each catalogue separately. The Global profile is illustrative for these synthetic cases.
export const versions = { engine: '1.4', global: '1.0', bank: generalCatalogue.version } as const;
const ucp = 'https://library.iccwbo.org/content/tfb/RULES/tfb-ucp600-rules.htm';
const isbp = 'https://library.iccwbo.org/content/tfb/RULES/tfb-isbp-2023-rules.htm';

export const globalRules = {
  expiry: {
    clause: 'UCP 600 · 6(d)(i), 6(e)',
    edition: 'UCP 600 (2007)',
    url: ucp,
    text: 'Use the presentation expiry specified in the credit and consider applicable exceptions when examining timeliness.',
  },
  consistency: {
    clause: 'UCP 600 · 14(d)',
    edition: 'UCP 600 (2007)',
    url: ucp,
    text: 'Read presented data in context. Wording can differ if the information is consistent with the credit and the other documents.',
  },
  currency: {
    clause: 'UCP 600 · 18(a)(iii)',
    edition: 'UCP 600 (2007)',
    url: ucp,
    text: 'Examine the invoice currency against the currency specified by the credit.',
  },
  goods: {
    clause: 'UCP 600 · 18(c)',
    edition: 'UCP 600 (2007)',
    url: ucp,
    text: 'Compare the invoice description of the goods, services or performance with the description in the credit.',
  },
  dollar: {
    clause: 'ISBP 821 · C7',
    edition: 'ISBP 821 (2023)',
    url: isbp,
    text: 'For a USD credit, interpret an unqualified dollar symbol in the context of the other evidence. Investigate indications of another dollar currency.',
  },
  amendment: {
    clause: 'UCP 600 · 10(c)',
    edition: 'UCP 600 (2007)',
    url: ucp,
    text: 'Consider the beneficiary’s acceptance when determining which amended terms govern the presentation.',
  },
};
// These reference policies were used in archived rubrics. Neither creates a current examination check.
export const bankPolicies = {
  basis: {
    clause: 'INT-01 §1',
    text: 'Record the operative credit and amendment versions before internal sign-off.',
  },
  amount: {
    clause: 'INT-02 §2',
    threshold: 200000,
    currency: 'USD',
    text: 'For a USD credit of at least 200,000, plan a second examiner review of the monetary basis.',
  },
};
