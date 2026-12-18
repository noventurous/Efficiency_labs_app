import {pathToFileURL} from 'node:url';

const common = [
  'Log a case ID, receipt date, category, owner, status and next action privately.',
  'Use sanitized references only. Never request passwords, tokens, card details or raw receipts.',
  'Verify identity and account scope before disclosure or account action.'
];
const categories = new Map([
  ['access', ['Check session recovery, workspace membership and entitlement separately. Never bypass sign-in.']],
  ['payment', ['Reconcile the order, payment, signed event and entitlement before any retry. Escalate discrepancies immediately.']],
  ['security', ['Escalate immediately for containment and Privacy Officer assessment. Do not wait for acknowledgement.']],
  ['refund', [
    'Verify the payment and check for an existing refund before any further step.',
    'Review the 14 calendar day window and escalate exceptions for rights review. Never automatically deny.',
    'Require explicit owner authorization before any live refund.',
    'Keep open until the signed refund event and access revocation are both confirmed for the same order.'
  ]],
  ['privacy', ['Route to the Privacy Officer. Review scope, export, retention, financial records and holds before any deletion decision.']],
  ['technical', ['Reproduce with synthetic examples only. Route suspected exposure to security immediately.']],
  ['general', ['Use approved product information. Escalate uncertain commitments.']]
]);

export function checklist(category) {
  if (!categories.has(category)) throw Error('Choose one listed category.');
  const urgent = category === 'security' || category === 'payment';
  const days = category === 'access' ? 1 : category === 'privacy' ? null : 2;
  return [
    ...(urgent ? ['Highest priority. Escalate to the owner to pause sales if integrity is in doubt.'] : []),
    ...(category === 'security' ? categories.get(category) : []),
    days === null ? 'Refer timing to the Privacy Officer promptly.' :
      'Internal acknowledgement target in business days = '+days,
    ...common,
    ...(category === 'security' ? [] : categories.get(category)),
    'Record resolution and follow-up privately. Keep unresolved checks open.'
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const category = process.argv[2];
  if (process.argv.length !== 3 || !categories.has(category)) {
    console.error('Choose one category only from '+[...categories.keys()].join(', '));
    process.exitCode = 2;
  } else {
    console.log(checklist(category).join('\n'));
  }
}
