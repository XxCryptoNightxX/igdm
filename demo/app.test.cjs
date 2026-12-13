'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeThreads, validImage } = require('./app.js');
const fixture = () => ['alex', 'casey', 'design'].map(id => ({ id, label: 'Friends', unread: 1, messages: [{ mine: true, text: 'Hello 👋', at: 1797190000000 }] }));
test('backups round-trip messages, labels, unread counts and local images', () => {
  const threads = fixture(); threads[1].label = 'Ideas';
  threads[0].messages.push({ mine: false, text: '', at: 0, image: { name: 'pixel.png', data: 'data:image/png;base64,iVBORw0KGgo=' } });
  assert.deepEqual(normalizeThreads(JSON.parse(JSON.stringify({ version: 2, conversations: threads }))), threads);
});
test('old text-only backups migrate without inventing timestamps', () => {
  const threads = fixture(); threads.forEach(t => { delete t.label; delete t.unread; delete t.messages[0].at; });
  const result = normalizeThreads(threads);
  assert.equal(result[2].label, 'Work'); assert.equal(result[0].unread, 0); assert.equal(result[0].messages[0].at, undefined);
});
test('import rejects broken schemas, oversized content and executable attachments', () => {
  assert.throws(() => normalizeThreads({ version: 3, conversations: fixture() }));
  assert.throws(() => normalizeThreads(fixture().reverse()));
  for (const mutation of [m => m.text = 'x'.repeat(2001), m => m.at = 'yesterday', m => m.mine = 'yes', m => m.image = { name: 'x', data: 'https://example.com/tracker.png' }, m => m.image = { name: 'x.svg', data: 'data:image/svg+xml;base64,PHN2Zz4=' }]) {
    const threads = fixture(); mutation(threads[0].messages[0]); assert.throws(() => normalizeThreads(threads));
  }
  const threads = fixture(); threads[0].messages = Array(201).fill({ mine: true, text: 'Hi' }); assert.throws(() => normalizeThreads(threads));
  const oversized = fixture(); oversized[0].messages[0].image = { name: 'x.png', data: 'data:image/png;base64,' + 'A'.repeat(1000000) }; assert.throws(() => normalizeThreads(oversized));
  assert.equal(validImage({ name: 'x', data: 'javascript:alert(1)' }), false);
});
test('import keeps text literal and discards unrecognized fields', () => {
  const threads = fixture(); threads[0].messages[0].text = '<img src=x onerror=alert(1)>'; threads[0].messages[0].html = '<script>bad()</script>';
  const result = normalizeThreads(threads); assert.equal(result[0].messages[0].text, '<img src=x onerror=alert(1)>'); assert.equal(result[0].messages[0].html, undefined);
});
