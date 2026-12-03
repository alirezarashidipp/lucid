import { acceptanceBarriers } from './humanReview.js';
import { confirmationLinks, findingCauses } from './findingPresentation.ts';
import { documentAndFieldTotal, examinationCategories } from './planBreakdown.ts';

function causeLines(report, finding) {
  const { issueType, potential, confirmed } = findingCauses(report, finding);
  const lines = [];
  if (issueType) lines.push('Issue type · ' + issueType);
  if (potential) lines.push('Potential root cause · ' + potential.text + ' (' + potential.source + ')');
  if (!potential && !confirmed && finding.cause?.state === 'unknown') lines.push(finding.cause.text);
  if (confirmed) {
    lines.push('Confirmed root cause · ' + confirmed.text);
    if (confirmed.category) lines.push('Cause category · ' + confirmed.category);
    lines.push('Confirmed by ' + confirmed.actorId + ' · ' + confirmed.confirmedAt);
    if (confirmed.reason) lines.push('Examiner reason · ' + confirmed.reason);
    for (const proof of confirmed.evidence)
      for (const link of confirmationLinks(report, proof)) lines.push('Confirmation evidence · ' + link.label);
  }
  return lines;
}

export function publicationSections(report) {
  const e = report.examination,
    t = e.trade;
  const counts = report.rubric?.counts;
  const total = counts?.examinationChecks == null ? null : documentAndFieldTotal(counts);
  const barriers = e.prerequisites ? acceptanceBarriers(report) : [];
  return [
    {
      heading: t.credit ?? 'Credit basis pending',
      lines: [
        'Case ' +
          report.caseId +
          '  /  Report v' +
          report.version +
          '  /  Submission revision ' +
          report.revision,
        'Recorded ' + report.createdAt,
        'Applicant · ' + (t.buyer ?? 'Undetermined'),
        'Beneficiary · ' + (t.seller ?? 'Undetermined'),
        'Goods · ' + (t.goods ?? 'Undetermined'),
        'Credit amount · ' + (t.amount ?? 'Undetermined'),
        e.basis,
        ...(total == null ? [] : [
          (counts.examinationChecks === total ? 'Total Examination Checks' : 'Document and field checks') + ' · ' + total,
          ...examinationCategories.map(({ key, label }) => label + ' · ' + counts[key]),
        ]),
        Object.entries(e.counts)
          .map(([k, v]) => k + ' ' + v)
          .join('   |   '),
        ...(report.submission.note ? ['Submission note · ' + report.submission.note] : []),
      ],
    },
    {
      heading: 'Submission manifest',
      lines: e.files.length
        ? e.files.map(
            (f) => f.name + ' · v' + f.version + ' · ' + f.submittedBy + ' · SHA-256 ' + f.hash,
          )
        : ['No documents received.'],
    },
    ...(report.rubric?.policyApplications?.length ? [{
      heading: 'Applicable bank policies',
      lines: report.rubric.policyApplications.flatMap((p) => [
        p.scope + ' · ' + p.policyId + ' · ' + p.name + ' · Version ' + p.source.policyVersion,
        p.reason, p.impact, 'Source · ' + p.source.clause + ' · ' + p.source.policySource.name,
        ...(p.source.policySource.hash ? ['SHA-256 · ' + p.source.policySource.hash] : []),
        ...(p.source.approvedBy ? ['Approved by ' + p.source.approvedBy] : []),
        ...p.conflicts.map((conflict) => 'Policy conflict · ' + conflict),
      ]),
    }] : []),
    ...(barriers.length ? [{
      heading: 'Acceptance blockers',
      lines: barriers.map((item) => item.label),
    }] : []),
    ...(report.reviewEvents?.length
      ? [
          {
            heading: 'Human review and resolution',
            lines: report.reviewEvents.map(
              (a) =>
                a.at +
                ' · ' +
                a.actor.role +
                ' · ' +
                a.kind +
                ' · v' +
                a.report.version +
                ' → v' +
                a.resultReport.version +
                ' · ' +
                a.reason +
                (a.correction ? ' · ' + a.correction.original + ' → ' + a.correction.value : '') +
                ' · ' +
                a.evidence.map((p) => p.name + ' v' + p.version).join(', '),
            ),
          },
        ]
      : []),
    ...(e.reviews?.length
      ? [
          {
            heading: 'Document examination decisions',
            lines: e.reviews.map(
              (d) =>
                d.outcome.toUpperCase() +
                ' · ' +
                d.decidedAt +
                ' · ' +
                d.actorId +
                ' · ' +
                d.reason +
                ' · ' +
                (d.evidence ?? []).map((p) => p.name + ' v' + p.version).join(', '),
            ),
          },
        ]
      : []),
    ...e.rows.map((r) => ({
      heading: r.title + '  /  ' + r.status,
      lines: [
        'Expected · ' + r.expected,
        'Observed · ' + r.observed,
        'What? ' + r.answers.what,
        'Where? ' + r.answers.where,
        'Why? ' + r.answers.why,
        'What if? ' + r.answers.whatIf,
        "What's next? " + r.answers.next,
        ...causeLines(report, r),
        ...Object.entries(r.sources).flatMap(([family, citations]) =>
          citations.length
            ? citations.map(
                (s) =>
                  family +
                  ' · ' +
                  s.clause +
                  ' · ' +
                  s.edition +
                  ' · ' +
                  s.role +
                  '. ' +
                  s.reason +
                  ' ' +
                  s.text,
              )
            : [family + ' · No contribution'],
        ),
        ...r.evidence.map(
          (e) =>
            'Evidence · ' +
            e.name +
            ' · v' +
            e.document.version +
            ' · ' +
            e.locator +
            (e.fieldKey ? ' · ' + e.fieldKey + ' · reading ' + e.read + ' · source ' + e.printed : ''),
        ),
      ],
    })),
  ];
}
