'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeThreads, normalizeExtras, advancePlans, validImage, MAX_BACKUP } = require('./app.js');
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
test('plans and editable replies survive backups; older backups get safe defaults', () => {
  const extras = { tasks: [{ id: 'plan-1', threadId: 'casey', type: 'message', text: 'Later 👋', at: 2000, state: 'pending' }], quickReplies: [{ title: 'Welcome', text: 'So glad you are here.' }], autoReply: false };
  assert.deepEqual(normalizeExtras(JSON.parse(JSON.stringify(extras))), extras);
  assert.equal(normalizeExtras({ version: 2 }).quickReplies.length, 3);
  for (const change of [t => t.threadId = 'stranger', t => t.at = NaN, t => t.state = 'sent', t => t.id = '../x', t => t.text = '']) {
    const bad = structuredClone(extras); change(bad.tasks[0]); assert.throws(() => normalizeExtras(bad));
  }
  assert.throws(() => normalizeExtras({ tasks: [extras.tasks[0], extras.tasks[0]] }));
  assert.throws(() => normalizeExtras({ quickReplies: [{ title: 'x', text: 'x'.repeat(501) }] }));
  assert.throws(() => normalizeExtras({ autoReply: 'yes' }));
});
test('overdue messages catch up once, reminders remain due until acknowledged', () => {
  const threads = fixture();
  const plans = [
    { id: 'later', threadId: 'alex', type: 'message', text: 'Future', at: 5000, state: 'pending' },
    { id: 'now', threadId: 'casey', type: 'message', text: 'Catch up', at: 1000, state: 'pending' },
    { id: 'nudge', threadId: 'design', type: 'reminder', text: 'Follow up', at: 1500, state: 'pending' }
  ];
  const result = advancePlans(threads, plans, 2000);
  assert.equal(result.delivered.length, 1); assert.equal(result.conversations[1].messages.at(-1).text, 'Catch up');
  assert.equal(result.conversations[1].messages.at(-1).at, 2000); assert.deepEqual(result.reminders, ['nudge']);
  assert.equal(plans[1].state, 'pending'); assert.equal(threads[1].messages.length, 1);
  const again = advancePlans(result.conversations, result.tasks, 3000);
  assert.equal(again.delivered.length, 0); assert.equal(again.reminders.length, 0); assert.equal(again.tasks[2].state, 'due');
  assert.equal(advancePlans(again.conversations, again.tasks, 5000).delivered.length, 1);
});
test('scheduled sending respects message retention and backup storage limits', () => {
  const threads = fixture(); threads[0].messages = Array.from({ length: 200 }, () => ({ mine: false, text: 'Old' }));
  const plan = { id: 'one', threadId: 'alex', type: 'message', text: 'New', at: 1, state: 'pending' };
  const result = advancePlans(threads, [plan], 2);
  assert.equal(result.conversations[0].messages.length, 200); assert.equal(result.conversations[0].messages.at(-1).text, 'New');
  const full = advancePlans(threads, [plan], 2, { padding: 'x'.repeat(MAX_BACKUP) });
  assert.equal(full.delivered.length, 0); assert.equal(full.tasks[0].state, 'pending'); assert.equal(full.full, true);
});
