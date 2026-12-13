'use strict';
const IDS = ['alex', 'casey', 'design'];
const LABELS = ['Friends', 'Work', 'Ideas'];
const MAX_BACKUP = 3 * 1024 * 1024;
const MAX_IMAGE = 700 * 1024;
const jsonSize = value => new TextEncoder().encode(JSON.stringify(value)).length;
function validImage(image) {
  return image && typeof image.name === 'string' && image.name.length <= 160 &&
    typeof image.data === 'string' && image.data.length <= Math.ceil(MAX_IMAGE * 4 / 3) + 100 &&
    /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.data);
}
function normalizeThreads(value) {
  const threads = Array.isArray(value) ? value : value?.version === 2 ? value.conversations : null;
  if (!Array.isArray(threads) || threads.length !== 3) throw new Error('Choose an IGdm chat backup with all three conversations.');
  if (jsonSize(value) > MAX_BACKUP) throw new Error('This backup is too large (3 MB maximum).');
  return IDS.map((id, index) => {
    const thread = threads[index];
    if (!thread || thread.id !== id || !Array.isArray(thread.messages) || thread.messages.length > 200) throw new Error('The backup has an invalid conversation.');
    const messages = thread.messages.map(message => {
      if (!message || typeof message.mine !== 'boolean' || typeof message.text !== 'string' || message.text.length > 2000 ||
          (message.image !== undefined && !validImage(message.image)) ||
          (!message.text.trim() && !message.image) ||
          (message.at !== undefined && (!Number.isSafeInteger(message.at) || message.at < 0 || message.at > 8640000000000000))) {
        throw new Error('The backup contains an invalid message or image.');
      }
      return { mine: message.mine, text: message.text, ...(message.at !== undefined ? { at: message.at } : {}), ...(message.image ? { image: { name: message.image.name, data: message.image.data } } : {}) };
    });
    return { id, label: LABELS.includes(thread.label) ? thread.label : index === 2 ? 'Work' : 'Friends', unread: Number.isInteger(thread.unread) ? Math.max(0, Math.min(200, thread.unread)) : 0, messages };
  });
}
if (typeof module !== 'undefined' && module.exports) module.exports = { normalizeThreads, validImage, MAX_BACKUP };
if (typeof document !== 'undefined') startDemo();

function startDemo() {
  const storageKey = 'igdm-local-demo-v2';
  const names = { alex: 'Alex', casey: 'Casey', design: 'Design group' };
  const now = Date.now();
  const sampleTexts = [
    [{ mine: false, text: 'Hey! Welcome to our little corner of the internet 👋' }, { mine: true, text: 'Already feels like home.' }, { mine: false, text: 'Try a quick reply or send a photo. This is all a local demo.' }],
    [{ mine: false, text: 'The weekend photos turned out so good!' }, { mine: true, text: 'The light was perfect ✨' }, { mine: false, text: 'Send me your favourite when you get a chance.' }],
    [{ mine: false, text: 'A fresh space for our next big idea.' }, { mine: false, text: 'What if we kept things simple, warm, and a little purple?' }]
  ];
  const samples = IDS.map((id, i) => ({ id, label: i === 2 ? 'Work' : 'Friends', unread: i === 0 ? 0 : 1, messages: sampleTexts[i].map((m, j) => ({ ...m, at: now - (8 - j) * 60000 })) }));
  let conversations = structuredClone(samples);
  let storageWarning = false;
  try {
    const saved = localStorage.getItem(storageKey) ?? localStorage.getItem('igdm-local-demo-v1');
    if (saved) conversations = normalizeThreads(JSON.parse(saved));
  } catch { storageWarning = true; }
  let activeId = 'alex';
  let generation = 0;
  let attachmentRead = 0;
  const drafts = new Map();
  const attachments = new Map();
  const pending = new Map();
  const byId = id => document.getElementById(id);
  const active = () => conversations.find(t => t.id === activeId);
  const status = text => { byId('status').textContent = text; };
  const formatTime = at => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(at);
  const announceSave = text => { if (save()) status(text); };
  function save() {
    try {
      const backup = JSON.stringify({ version: 2, conversations });
      if (jsonSize({ version: 2, conversations }) > MAX_BACKUP) throw new Error('Storage limit');
      localStorage.setItem(storageKey, backup);
      return true;
    } catch { status('Browser storage is full or unavailable. Export chats to keep this session.'); return false; }
  }
  function avatar(id) { const span = document.createElement('span'); span.className = 'avatar ' + id; span.textContent = id === 'design' ? '✳' : names[id][0]; span.setAttribute('aria-hidden', 'true'); return span; }
  function renderThreads() {
    const list = byId('threads'); list.replaceChildren();
    const query = byId('search').value.toLowerCase();
    for (const thread of conversations.filter(t => (names[t.id] + ' ' + t.label).toLowerCase().includes(query))) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'thread';
      button.setAttribute('aria-pressed', String(thread.id === activeId));
      button.setAttribute('aria-label', names[thread.id] + (thread.unread ? ', ' + thread.unread + ' unread' : ''));
      const info = document.createElement('span'); info.className = 'thread-info';
      const top = document.createElement('span'); top.className = 'thread-top';
      const name = document.createElement('strong'); name.textContent = names[thread.id]; top.append(name);
      const last = thread.messages.at(-1);
      if (last?.at !== undefined) { const time = document.createElement('time'); time.dateTime = new Date(last.at).toISOString(); time.textContent = formatTime(last.at); top.append(time); }
      const preview = document.createElement('span'); preview.className = 'preview'; preview.textContent = last?.text || (last?.image ? 'Photo attachment' : 'Start a conversation');
      const label = document.createElement('span'); label.className = 'thread-label'; label.textContent = thread.label;
      info.append(top, preview, label); button.append(avatar(thread.id), info);
      if (thread.unread) { const badge = document.createElement('span'); badge.className = 'unread'; badge.textContent = thread.unread; button.append(badge); }
      button.addEventListener('click', () => {
        drafts.set(activeId, byId('message').value); activeId = thread.id; thread.unread = 0;
        byId('message').value = drafts.get(activeId) || ''; byId('message-search').value = '';
        save(); render(); renderAttachment();
      });
      list.append(button);
    }
    if (!list.childElementCount) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'No conversations found.'; list.append(empty); }
  }
  function renderMessages(scroll = true) {
    const log = byId('messages'); log.replaceChildren();
    const query = byId('message-search').value.trim().toLowerCase();
    for (const message of active().messages.filter(m => (m.text + ' ' + (m.image?.name || '')).toLowerCase().includes(query))) {
      const row = document.createElement('div'); row.className = 'message' + (message.mine ? ' mine' : '');
      const bubble = document.createElement('div'); bubble.className = 'bubble';
      if (message.image) { const image = document.createElement('img'); image.src = message.image.data; image.alt = message.image.name; image.loading = 'lazy'; bubble.append(image); }
      if (message.text) { const text = document.createElement('span'); text.textContent = message.text; bubble.append(text); }
      row.append(bubble);
      const time = document.createElement('time');
      const sender = message.mine ? 'You' : names[activeId];
      if (message.at !== undefined) { time.dateTime = new Date(message.at).toISOString(); time.textContent = sender + ' · ' + formatTime(message.at); time.title = new Date(message.at).toLocaleString(); }
      else time.textContent = sender + ' · Earlier message';
      row.append(time); log.append(row);
    }
    if (!log.childElementCount) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = query ? 'No matching messages. Try another word.' : 'A fresh start. Say hello!'; log.append(empty); }
    if (scroll) log.scrollTop = log.scrollHeight;
  }
  function render() {
    renderThreads(); byId('name').textContent = names[activeId];
    const headingAvatar = byId('heading-avatar'); headingAvatar.className = 'avatar ' + activeId; headingAvatar.textContent = activeId === 'design' ? '✳' : names[activeId][0];
    byId('label').value = active().label;
    byId('typing').textContent = pending.has(activeId) ? names[activeId] + ' is typing… (simulated)' : '';
    renderMessages();
  }
  function renderAttachment() {
    const image = attachments.get(activeId);
    byId('attachment-preview').hidden = !image;
    byId('attachment-name').textContent = image ? 'Ready to send: ' + image.name : '';
    byId('attachment').value = '';
  }
  function cancelReplies() { generation++; for (const timer of pending.values()) clearTimeout(timer); pending.clear(); }
  function simulateReply(id, sent) {
    if (!byId('auto-reply').checked) return;
    if (pending.has(id)) clearTimeout(pending.get(id));
    const token = generation;
    pending.set(id, setTimeout(() => {
      pending.delete(id);
      if (token !== generation) return;
      const thread = conversations.find(t => t.id === id);
      const lower = sent.text.toLowerCase();
      const text = sent.image ? 'Love this little glimpse of your day 📷 (simulated reply)' : /thank/.test(lower) ? 'Anytime! That is what friends are for 💜 (simulated reply)' : /hello|hey|hi\b/.test(lower) ? 'Hey you! A little better now that you are here. (simulated reply)' : id === 'design' ? 'I like where this is going. Let us put it on the ideas board! (simulated reply)' : 'Sounds good! Tell me a little more ✨ (simulated reply)';
      thread.messages.push({ mine: false, text, at: Date.now() }); thread.messages = thread.messages.slice(-200);
      if (activeId !== id || document.hidden) thread.unread = Math.min(200, thread.unread + 1);
      save(); render();
    }, 1400));
  }
  byId('search').addEventListener('input', renderThreads);
  byId('message-search').addEventListener('input', () => renderMessages(false));
  byId('tools').addEventListener('click', () => { const panel = byId('conversation-tools'); panel.hidden = !panel.hidden; byId('tools').setAttribute('aria-expanded', String(!panel.hidden)); });
  byId('label').addEventListener('change', () => { active().label = byId('label').value; announceSave('Conversation label saved on this device.'); renderThreads(); });
  byId('auto-reply').addEventListener('change', () => { if (!byId('auto-reply').checked) cancelReplies(); render(); status(byId('auto-reply').checked ? 'Simulated replies are on.' : 'Simulated replies are off.'); });
  byId('message').addEventListener('input', () => drafts.set(activeId, byId('message').value));
  document.querySelectorAll('[data-reply]').forEach(button => button.addEventListener('click', () => { byId('message').value = button.dataset.reply; drafts.set(activeId, button.dataset.reply); byId('message').focus(); }));
  byId('compose').addEventListener('submit', event => {
    event.preventDefault();
    const text = byId('message').value.trim(); const image = attachments.get(activeId);
    if (!text && !image) { status('Write a message or attach an image first.'); byId('message').focus(); return; }
    const message = { mine: true, text: text.slice(0, 2000), at: Date.now(), ...(image ? { image } : {}) };
    // Bound the whole backup before appending an image so export remains importable.
    if (jsonSize({ version: 2, conversations }) + jsonSize(message) > MAX_BACKUP - 4096) { status('This demo is full. Export your chats, then reset sample data to make space.'); return; }
    active().messages.push(message); active().messages = active().messages.slice(-200);
    byId('message').value = ''; drafts.delete(activeId); attachments.delete(activeId); renderAttachment();
    byId('message-search').value = ''; simulateReply(activeId, message); render();
    announceSave('Saved on this device. No real message was sent.'); byId('message').focus();
  });
  byId('attachment').addEventListener('change', async () => {
    const file = byId('attachment').files[0]; if (!file) return;
    const id = activeId; const token = ++attachmentRead;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type) || file.size > MAX_IMAGE) { status('Choose a PNG, JPEG, WebP or GIF image under 700 KB.'); byId('attachment').value = ''; return; }
    try {
      const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Could not read image.')); reader.readAsDataURL(file); });
      if (token !== attachmentRead) return;
      const image = { name: file.name.slice(0, 160), data };
      if (!validImage(image)) throw new Error('Could not read this image.');
      attachments.set(id, image); if (activeId === id) renderAttachment(); status('Image ready. It stays local to this demo.');
    } catch (error) { status(error.message); }
  });
  byId('remove-attachment').addEventListener('click', () => { attachmentRead++; attachments.delete(activeId); renderAttachment(); });
  byId('export').addEventListener('click', () => {
    const backup = JSON.stringify({ version: 2, conversations });
    const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'igdm-chats-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('Chat backup exported. Keep it somewhere safe on your device.');
  });
  byId('import').addEventListener('change', async () => {
    const input = byId('import'); const file = input.files[0]; if (!file) return;
    try {
      if (file.size > MAX_BACKUP) throw new Error('Choose a backup smaller than 3 MB.');
      const imported = normalizeThreads(JSON.parse(await file.text()));
      if (!confirm('Replace all three conversations with this backup? Export your current chats first if you want to keep them.')) return;
      cancelReplies(); attachmentRead++; attachments.clear(); drafts.clear(); conversations = imported; activeId = 'alex'; active().unread = 0;
      byId('message').value = ''; byId('search').value = ''; byId('message-search').value = '';
      renderAttachment(); render(); announceSave('Chat backup imported on this device.');
    } catch (error) { status(error instanceof SyntaxError ? 'That file is not a valid JSON chat backup.' : error.message); }
    finally { input.value = ''; }
  });
  byId('reset').addEventListener('click', () => {
    if (!confirm('Reset all local demo chats? Export first to keep your messages.')) return;
    cancelReplies(); attachmentRead++; attachments.clear(); drafts.clear(); conversations = structuredClone(samples); activeId = 'alex';
    byId('message').value = ''; byId('search').value = ''; byId('message-search').value = '';
    renderAttachment(); render(); announceSave('A fresh start. Sample conversations restored.');
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && active().unread) { active().unread = 0; save(); renderThreads(); } });
  render();
  if (storageWarning) status('Saved data could not be loaded. Sample chats are shown; you can import a backup from Chat tools.');
}
