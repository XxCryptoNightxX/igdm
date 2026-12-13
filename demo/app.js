'use strict';
const storageKey = 'igdm-local-demo-v1';
const samples = [
  { id: 'alex', name: 'Alex', messages: [{ mine: false, text: 'Hey! Want to try out the new chat demo?' }, { mine: true, text: 'Yes — everything runs locally.' }, { mine: false, text: 'Perfect. Try writing a message below.' }] },
  { id: 'casey', name: 'Casey', messages: [{ mine: false, text: 'The weekend photos turned out great!' }, { mine: true, text: 'They did! This is a sample conversation.' }] },
  { id: 'design', name: 'Design group', messages: [{ mine: false, text: 'The new layout is ready for a quick review.' }, { mine: false, text: 'Search, switch conversations, or send a demo message.' }] }
];
let conversations = structuredClone(samples);
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved) && saved.length === samples.length && saved.every((thread, i) => thread.id === samples[i].id && Array.isArray(thread.messages) && thread.messages.length <= 200 && thread.messages.every(message => typeof message.text === 'string' && message.text.length <= 2000 && typeof message.mine === 'boolean'))) {
    conversations = saved.map((thread, i) => ({ ...samples[i], messages: thread.messages }));
  }
} catch { /* Missing or unavailable browser storage uses the bundled samples. */ }
let activeId = conversations[0].id;
const byId = id => document.getElementById(id);
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(conversations)); return true; }
  catch { byId('status').textContent = 'Browser storage is unavailable. Messages will last until this page closes.'; return false; }
}
function renderThreads() {
  const list = byId('threads');
  list.replaceChildren();
  const query = byId('search').value.toLowerCase();
  for (const thread of conversations.filter(thread => thread.name.toLowerCase().includes(query))) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'thread'; button.setAttribute('aria-pressed', String(thread.id === activeId));
    const avatar = document.createElement('span'); avatar.className = 'avatar'; avatar.setAttribute('aria-hidden', 'true'); avatar.textContent = thread.name[0];
    const info = document.createElement('span');
    const name = document.createElement('strong'); name.textContent = thread.name;
    const preview = document.createElement('span'); preview.className = 'preview'; preview.textContent = thread.messages.at(-1)?.text || 'Start a demo conversation';
    info.append(name, preview); button.append(avatar, info);
    button.addEventListener('click', () => { activeId = thread.id; render(); byId('message').focus(); });
    list.append(button);
  }
  if (!list.childElementCount) { const empty = document.createElement('p'); empty.textContent = 'No conversations found.'; list.append(empty); }
}
function render() {
  renderThreads();
  const thread = conversations.find(thread => thread.id === activeId);
  byId('name').textContent = thread.name;
  const log = byId('messages'); log.replaceChildren();
  for (const message of thread.messages) {
    const bubble = document.createElement('p'); bubble.className = 'bubble' + (message.mine ? ' mine' : '');
    bubble.setAttribute('aria-label', (message.mine ? 'You: ' : thread.name + ': ') + message.text);
    bubble.textContent = message.text; log.append(bubble);
  }
  log.scrollTop = log.scrollHeight;
}
byId('search').addEventListener('input', renderThreads);
byId('compose').addEventListener('submit', event => {
  event.preventDefault();
  const text = byId('message').value.trim();
  if (!text) { byId('status').textContent = 'Write a message first.'; return; }
  const thread = conversations.find(thread => thread.id === activeId);
  thread.messages.push({ mine: true, text: text.slice(0, 2000) });
  thread.messages = thread.messages.slice(-200);
  byId('message').value = '';
  if (save()) byId('status').textContent = 'Saved locally. This demo does not send real messages.';
  render(); byId('message').focus();
});
byId('reset').addEventListener('click', () => {
  if (!confirm('Reset all local demo messages to the sample conversations?')) return;
  conversations = structuredClone(samples); activeId = conversations[0].id;
  if (save()) byId('status').textContent = 'Sample conversations restored.';
  render();
});
render();
