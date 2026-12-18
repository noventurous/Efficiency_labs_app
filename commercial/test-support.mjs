import assert from 'node:assert/strict';
import {checklist} from './support.mjs';

for (const category of ['access','payment','security','refund','privacy','technical','general']) {
  const steps = checklist(category);
  const text = steps.join('\n');
  assert.match(text,/Verify identity and account scope/);
  assert.match(text,/Never request passwords, tokens, card details or raw receipts/);
  assert.match(steps.at(-1),/resolution and follow-up/);
  assert.equal(steps[0].startsWith('Highest priority'), ['security','payment'].includes(category));
  if (category === 'privacy') assert.doesNotMatch(text,/business days/);
  else assert.ok(steps.includes('Internal acknowledgement target in business days = '+(category === 'access' ? 1 : 2)));
}
assert.match(checklist('security')[1],/containment and Privacy Officer/);
assert.match(checklist('payment').join(' '),/signed event and entitlement before any retry/);
assert.match(checklist('privacy').join(' '),/export, retention, financial records and holds/);
assert.match(checklist('refund').join(' '),/existing refund.*14 calendar day.*owner authorization.*signed refund event and access revocation/);
for (const invalid of [undefined,'','constructor','access extra']) assert.throws(()=>checklist(invalid),/listed category/);
console.log('Seven support categories and four invalid inputs passed. No cases stored or messages sent.');
