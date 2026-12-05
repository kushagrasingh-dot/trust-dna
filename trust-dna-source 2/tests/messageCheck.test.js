import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage } from '../src/lib/messageCheck.js';

test('classic impersonation message is flagged strongly', () => {
  const r = checkMessage("Mum this is my new number. Urgent, send ₹20,000 right now and don't tell dad.");
  assert.equal(r.level, 'high');
  for (const id of ['identity', 'urgency', 'money', 'secrecy']) assert.ok(r.found.some((f) => f.id === id), id);
});
test('OTP request is flagged', () => assert.ok(checkMessage('Please share the OTP').found.some((f) => f.id === 'secrets')));
test('ordinary message has no flags', () => assert.equal(checkMessage('Dinner at 8? I will bring dessert.').level, 'none'));
test('highlight segments rebuild the original text', () => {
  const s = 'URGENT: click this link http://bit.ly/x to verify your KYC immediately';
  assert.equal(checkMessage(s).segments.map((x) => x.text).join(''), s);
});
test('repeat calls give identical results', () => assert.deepEqual(checkMessage('urgent'), checkMessage('urgent')));
