import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate } from '../scripts/validate-data.ts';

test('schema validator rejects missing required fields and invalid URLs', () => {
  const schema = { type: 'object', required: ['url'], properties: { url: { type: 'string', format: 'uri' } } };
  assert.deepEqual(validate({}, schema), ['$.url: required']);
  assert.deepEqual(validate({ url: 'not a url' }, schema), ['$.url: invalid uri']);
  assert.deepEqual(validate({ url: 'https://example.com' }, schema), []);
});

test('schema validator supports JSON Schema integer values', () => {
  assert.deepEqual(validate(1, { type: 'integer' }), []);
  assert.deepEqual(validate(1.5, { type: 'integer' }), ['$: expected integer']);
});
