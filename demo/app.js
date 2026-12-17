'use strict';
const IDS = ['alex', 'casey', 'design'];
const LABELS = ['Friends', 'Work', 'Ideas'];
const MAX_BACKUP = 3 * 1024 * 1024;
const MAX_IMAGE = 700 * 1024;
const DEFAULT_REPLIES = [
  { title: 'Say hello 👋', text: 'Hey! How’s your day going?' },
  { title: 'Sounds good ✨', text: 'That sounds like a plan!' },
  { title: 'Say thanks 💜', text: 'Thanks — I appreciate it!' }
];
const jsonSize = value => new TextEncoder().encode(JSON.stringify(value)).length;
function normalizeExtras(value) {
  const tasks = value?.tasks ?? [];
  const quickReplies = value?.quickReplies ?? DEFAULT_REPLIES;
  if (!Array.isArray(tasks) || tasks.length > 30 || !Array.isArray(quickReplies) || quickReplies.length > 8) throw new Error('The backup has too many plans or quick replies.');
  const seen = new Set();
  const cleanTasks = tasks.map(task => {
    if (!task || typeof task.id !== 'string' || !/^[a-zA-Z0-9-]{1,60}$/.test(task.id) || seen.has(task.id) || !IDS.includes(task.threadId) || !['message', 'reminder'].includes(task.type) ||
        typeof task.text !== 'string' || !task.text.trim() || task.text.length > 2000 || !Number.isSafeInteger(task.at) || task.at < 0 || task.at > 8640000000000000 || !['pending', 'done', 'due'].includes(task.state) || (task.type === 'message' && task.state === 'due')) {
      throw new Error('The backup contains an invalid plan.');
    }
    seen.add(task.id);
    return { id: task.id, threadId: task.threadId, type: task.type, text: task.text, at: task.at, state: task.state };
  });
  const cleanReplies = quickReplies.map(reply => {
    if (!reply || typeof reply.title !== 'string' || !reply.title.trim() || reply.title.length > 30 || typeof reply.text !== 'string' || !reply.text.trim() || reply.text.length > 500) throw new Error('The backup contains an invalid quick reply.');
    return { title: reply.title, text: reply.text };
  });
  if (value?.autoReply !== undefined && typeof value.autoReply !== 'boolean') throw new Error('The simulated reply setting is invalid.');
  return { tasks: cleanTasks, quickReplies: cleanReplies, autoReply: value?.autoReply ?? true };
}
// Deterministic queue processing also catches up after a closed or suspended tab.
function advancePlans(threads, tasks, now, extras = {}) {
  const conversations = structuredClone(threads);
  const plans = structuredClone(tasks);
  const delivered = [];
  const reminders = [];
  let full = false;
  for (const plan of plans.filter(p => p.state === 'pending' && p.at <= now).sort((a, b) => a.at - b.at)) {
    if (plan.type === 'reminder') { plan.state = 'due'; reminders.push(plan.id); continue; }
    const thread = conversations.find(t => t.id === plan.threadId);
    const previous = thread.messages;
    thread.messages = [...previous, { mine: true, text: plan.text, at: now }].slice(-200);
    plan.state = 'done';
    if (jsonSize({ version: 2, ...extras, conversations, tasks: plans }) > MAX_BACKUP) { thread.messages = previous; plan.state = 'pending'; full = true; continue; }
    delivered.push({ threadId: plan.threadId, message: thread.messages.at(-1) });
  }
  return { conversations, tasks: plans, delivered, reminders, full };
}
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
if (typeof module !== 'undefined' && module.exports) module.exports = { normalizeThreads, normalizeExtras, advancePlans, validImage, MAX_BACKUP };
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
  let extras = normalizeExtras(null);
  let storageWarning = false;
  let unsaved = false;
  let lastStored = null;
  try {
    lastStored = localStorage.getItem(storageKey);
    const saved = lastStored ?? localStorage.getItem('igdm-local-demo-v1');
    if (saved) {
      const parsed = JSON.parse(saved);
      const loadedThreads = normalizeThreads(parsed);
      const loadedExtras = normalizeExtras(parsed);
      conversations = loadedThreads; extras = loadedExtras;
    }
  } catch { storageWarning = true; }
  let activeId = 'alex';
  let inboxFilter = 'all';
  let renderedThread = null;
  let selectedToolTab = 'overview';
  let generation = 0;
  let attachmentRead = 0;
  const drafts = new Map();
  const attachments = new Map();
  const pending = new Map();
  const byId = id => document.getElementById(id);
  const active = () => conversations.find(t => t.id === activeId);
  const status = text => { byId('status').textContent = text; };
  const clockFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const formatTime = at => clockFormat.format(at);
  const backup = () => ({ version: 2, conversations, ...extras });
  const announceSave = text => { if (save()) status(text); };
  function resizeComposer() { const input = byId('message'); input.style.height = 'auto'; input.style.height = Math.min(120, Math.max(44, input.scrollHeight)) + 'px'; }
  function selectThread(id) {
    drafts.set(activeId, byId('message').value); activeId = id; active().unread = 0;
    byId('message').value = drafts.get(id) || ''; byId('message-search').value = '';
    document.querySelector('.app').classList.remove('inbox-open');
    save(); render(); renderAttachment(); resizeComposer();
    if (matchMedia('(max-width:760px)').matches) byId('name').focus({ preventScroll: true });
  }
  function activateToolTab(id, focus = false) {
    selectedToolTab = id;
    for (const tab of document.querySelectorAll('[role=tab][data-panel]')) {
      const selected = tab.dataset.panel === id; tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
      byId('panel-' + tab.dataset.panel).hidden = !selected;
      if (selected && focus) tab.focus();
    }
    document.querySelector('.drawer-content').scrollTop = 0;
  }
  function openTools() {
    activateToolTab(extras.tasks.some(t => t.state === 'due') ? 'planner' : selectedToolTab);
    byId('conversation-tools').showModal(); byId('tools').setAttribute('aria-expanded', 'true');
  }
  function closeTools() { byId('conversation-tools').close(); }
  function save() {
    try {
      const serialized = JSON.stringify(backup());
      if (new TextEncoder().encode(serialized).length > MAX_BACKUP) throw new Error('Storage limit');
      localStorage.setItem(storageKey, serialized); lastStored = serialized;
      unsaved = false;
      return true;
    } catch { unsaved = true; status('Browser storage is full or unavailable. Export chats to keep this session.'); return false; }
  }
  function avatar(id) { const span = document.createElement('span'); span.className = 'avatar ' + id; span.textContent = id === 'design' ? '✳' : names[id][0]; span.setAttribute('aria-hidden', 'true'); return span; }
  function renderThreads() {
    const list = byId('threads'); list.replaceChildren();
    const query = byId('search').value.toLowerCase();
    byId('unread-count').textContent = conversations.filter(t => t.unread > 0).length;
    const filtered = conversations.filter(t => (names[t.id] + ' ' + t.label).toLowerCase().includes(query) && (inboxFilter !== 'unread' || t.unread > 0));
    byId('thread-count').textContent = String(filtered.length).padStart(2, '0');
    for (const thread of filtered) {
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
      button.addEventListener('click', () => selectThread(thread.id));
      list.append(button);
    }
    if (!list.childElementCount) { const empty = document.createElement('p'); empty.className = 'empty'; const title = document.createElement('strong'); title.textContent = query ? 'No matches, yet.' : 'You are all caught up.'; const text = document.createElement('span'); text.textContent = query ? 'Try another name or conversation label.' : 'Your unread conversations will appear here.'; empty.append(title, text); list.append(empty); }
  }
  function renderMessages(scroll = true) {
    const log = byId('messages'); const oldScroll = log.scrollTop;
    const followLatest = renderedThread !== activeId || log.scrollHeight - log.scrollTop - log.clientHeight < 90;
    log.replaceChildren();
    const query = byId('message-search').value.trim().toLowerCase();
    let lastDay;
    for (const message of active().messages.filter(m => (m.text + ' ' + (m.image?.name || '')).toLowerCase().includes(query))) {
      const day = message.at === undefined ? 'Earlier messages' : new Date(message.at).toDateString();
      if (day !== lastDay) {
        const divider = document.createElement('div'); divider.className = 'date-divider';
        const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
        divider.textContent = day === new Date().toDateString() ? 'Today' : day === yesterday.toDateString() ? 'Yesterday' : message.at === undefined ? day : new Date(message.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        log.append(divider); lastDay = day;
      }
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
    log.scrollTop = scroll ? (followLatest ? log.scrollHeight : oldScroll) : 0;
    renderedThread = activeId;
  }
  function render() {
    renderThreads(); byId('name').textContent = names[activeId];
    const headingAvatar = byId('heading-avatar'); headingAvatar.className = 'avatar ' + activeId; headingAvatar.textContent = activeId === 'design' ? '✳' : names[activeId][0];
    byId('label').value = active().label;
    byId('typing').textContent = pending.has(activeId) ? names[activeId] + ' is typing… (simulated)' : '';
    renderMessages();
    renderPlanner(); renderActivity();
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
  byId('tools').addEventListener('click', openTools);
  byId('close-tools').addEventListener('click', closeTools);
  byId('conversation-tools').addEventListener('close', () => { byId('tools').setAttribute('aria-expanded', 'false'); byId('tools').focus({ preventScroll: true }); });
  const tabs = [...document.querySelectorAll('[role=tab][data-panel]')];
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateToolTab(tab.dataset.panel));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) { event.preventDefault(); activateToolTab(tabs[next].dataset.panel, true); }
    });
  });
  for (const kind of ['all', 'unread']) byId('filter-' + kind).addEventListener('click', () => {
    inboxFilter = kind; byId('filter-all').setAttribute('aria-pressed', String(kind === 'all')); byId('filter-unread').setAttribute('aria-pressed', String(kind === 'unread')); renderThreads();
  });
  byId('back-inbox').addEventListener('click', () => { document.querySelector('.app').classList.add('inbox-open'); byId('filter-all').focus({ preventScroll: true }); });
  document.querySelector('.skip-link').addEventListener('click', () => document.querySelector('.app').classList.remove('inbox-open'));
  byId('label').addEventListener('change', () => { active().label = byId('label').value; announceSave('Conversation label saved on this device.'); renderThreads(); });
  byId('auto-reply').addEventListener('change', () => { extras.autoReply = byId('auto-reply').checked; if (!extras.autoReply) cancelReplies(); render(); announceSave(extras.autoReply ? 'Simulated replies are on.' : 'Simulated replies are off.'); });
  byId('message').addEventListener('input', () => { drafts.set(activeId, byId('message').value); resizeComposer(); });
  byId('message').addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) { event.preventDefault(); byId('compose').requestSubmit(); } });
  function useReply(reply) { byId('message').value = reply.text; drafts.set(activeId, reply.text); resizeComposer(); byId('message').focus(); }
  function renderQuickReplies() {
    const strip = byId('quick-replies'); const list = byId('saved-replies'); strip.replaceChildren(); list.replaceChildren();
    extras.quickReplies.forEach((reply, index) => {
      const chip = document.createElement('button'); chip.type = 'button'; chip.textContent = reply.title; chip.addEventListener('click', () => useReply(reply)); strip.append(chip);
      const row = document.createElement('div'); row.className = 'saved-reply';
      const info = document.createElement('div'); info.className = 'saved-reply-info';
      const title = document.createElement('strong'); title.textContent = reply.title;
      const text = document.createElement('p'); text.textContent = reply.text; info.append(title, text);
      const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit'; edit.setAttribute('aria-label', 'Edit reply ' + reply.title);
      edit.addEventListener('click', () => { editingReply = index; byId('reply-title').value = reply.title; byId('reply-text').value = reply.text; byId('save-reply').textContent = 'Update quick reply'; byId('reply-title').focus(); });
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove'; remove.setAttribute('aria-label', 'Remove reply ' + reply.title);
      remove.addEventListener('click', () => { extras.quickReplies.splice(index, 1); resetReplyEditor(); renderQuickReplies(); announceSave('Quick reply removed.'); });
      row.append(info, edit, remove); list.append(row);
    });
  }
  let editingReply = null;
  function resetReplyEditor() { editingReply = null; byId('reply-title').value = ''; byId('reply-text').value = ''; byId('save-reply').textContent = 'Save quick reply'; }
  byId('save-reply').addEventListener('click', () => {
    const title = byId('reply-title').value.trim(); const text = byId('reply-text').value.trim();
    if (!title || !text) { status('Give your quick reply a name and some text.'); return; }
    if (editingReply === null && extras.quickReplies.length >= 8) { status('You can save up to eight quick replies. Edit or remove one first.'); return; }
    const reply = { title: title.slice(0, 30), text: text.slice(0, 500) };
    if (editingReply === null) extras.quickReplies.push(reply); else extras.quickReplies[editingReply] = reply;
    resetReplyEditor(); renderQuickReplies(); announceSave('Your quick reply is saved on this device.');
  });
  byId('compose').addEventListener('submit', event => {
    event.preventDefault();
    const text = byId('message').value.trim(); const image = attachments.get(activeId);
    if (!text && !image) { status('Write a message or attach an image first.'); byId('message').focus(); return; }
    const message = { mine: true, text: text.slice(0, 2000), at: Date.now(), ...(image ? { image } : {}) };
    // Bound the whole backup before appending an image so export remains importable.
    if (jsonSize(backup()) + jsonSize(message) > MAX_BACKUP - 65536) { status('This demo is full. Export your chats, then reset sample data to make space.'); return; }
    active().messages.push(message); active().messages = active().messages.slice(-200);
    byId('message').value = ''; drafts.delete(activeId); attachments.delete(activeId); renderAttachment(); resizeComposer();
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
    const exported = JSON.stringify(backup());
    const url = URL.createObjectURL(new Blob([exported], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'igdm-chats-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('Chat backup exported. Keep it somewhere safe on your device.');
  });
  byId('import').addEventListener('change', async () => {
    const input = byId('import'); const file = input.files[0]; if (!file) return;
    try {
      if (file.size > MAX_BACKUP) throw new Error('Choose a backup smaller than 3 MB.');
      const parsed = JSON.parse(await file.text());
      const imported = normalizeThreads(parsed); const importedExtras = normalizeExtras(parsed);
      if (!confirm('Replace all chats, plans and quick replies with this backup? Export your current data first if you want to keep it. Overdue scheduled messages will run after import.')) return;
      cancelReplies(); attachmentRead++; attachments.clear(); drafts.clear(); conversations = imported; activeId = 'alex'; active().unread = 0;
      extras = importedExtras; byId('auto-reply').checked = extras.autoReply;
      byId('message').value = ''; byId('search').value = ''; byId('message-search').value = '';
      resetReplyEditor(); renderQuickReplies(); renderAttachment(); render(); announceSave('Chat backup imported on this device.');
      tickPlanner();
    } catch (error) { status(error instanceof SyntaxError ? 'That file is not a valid JSON chat backup.' : error.message); }
    finally { input.value = ''; }
  });
  byId('reset').addEventListener('click', () => {
    if (!confirm('Reset all local demo chats, plans and quick replies? Export first to keep your data.')) return;
    cancelReplies(); attachmentRead++; attachments.clear(); drafts.clear(); conversations = structuredClone(samples); activeId = 'alex';
    extras = normalizeExtras(null); byId('auto-reply').checked = extras.autoReply;
    byId('message').value = ''; byId('search').value = ''; byId('message-search').value = '';
    resetReplyEditor(); renderQuickReplies(); renderAttachment(); render(); announceSave('A fresh start. Sample conversations restored.');
  });
  function renderActivity() {
    const messages = conversations.flatMap(t => t.messages);
    const values = [
      [messages.filter(m => m.mine).length, 'Messages from you'],
      [messages.filter(m => !m.mine).length, 'Demo replies'],
      [messages.filter(m => m.image).length, 'Photos shared'],
      [extras.tasks.filter(t => t.state === 'pending').length, 'Plans ahead']
    ];
    const area = byId('activity'); area.replaceChildren();
    for (const [number, label] of values) { const stat = document.createElement('div'); stat.className = 'stat'; const count = document.createElement('strong'); count.textContent = number; const text = document.createElement('span'); text.textContent = label; stat.append(count, text); area.append(stat); }
  }
  function renderPlanner() {
    const list = byId('plans'); list.replaceChildren();
    const due = extras.tasks.filter(t => t.state === 'due').length;
    byId('tools').textContent = due ? 'Tools · ' + due : 'Chat tools';
    byId('tools').setAttribute('aria-label', due ? 'Chat tools, ' + due + ' reminder' + (due === 1 ? '' : 's') : 'Chat tools');
    byId('tools').classList.toggle('has-reminders', due > 0);
    const order = { due: 0, pending: 1, done: 2 };
    for (const plan of [...extras.tasks].sort((a, b) => order[a.state] - order[b.state] || a.at - b.at)) {
      const row = document.createElement('div'); row.className = 'plan ' + plan.state;
      const info = document.createElement('div'); info.className = 'plan-info';
      const title = document.createElement('strong'); title.textContent = names[plan.threadId] + ' · ' + (plan.type === 'message' ? 'Demo message' : 'Reminder');
      const text = document.createElement('p'); text.textContent = plan.text;
      const date = document.createElement('small'); date.textContent = (plan.state === 'done' ? (plan.type === 'message' ? 'Sent locally' : 'Completed') : plan.state === 'due' ? 'Ready for your follow-up' : 'Planned') + ' · ' + new Date(plan.at).toLocaleString();
      info.append(title, text, date);
      const actions = document.createElement('div'); actions.className = 'plan-actions';
      if (plan.state === 'due') {
        const open = document.createElement('button'); open.type = 'button'; open.textContent = 'Open chat'; open.addEventListener('click', () => { closeTools(); selectThread(plan.threadId); });
        const done = document.createElement('button'); done.type = 'button'; done.textContent = 'Done'; done.addEventListener('click', () => { plan.state = 'done'; renderPlanner(); announceSave('Follow-up marked complete.'); }); actions.append(open, done);
      }
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = plan.state === 'pending' ? 'Cancel' : 'Remove'; remove.setAttribute('aria-label', remove.textContent + ' plan: ' + plan.text);
      remove.addEventListener('click', () => { extras.tasks = extras.tasks.filter(t => t.id !== plan.id); renderPlanner(); renderActivity(); announceSave('Plan removed.'); }); actions.append(remove);
      row.append(info, actions); list.append(row);
    }
    if (!list.childElementCount) { const empty = document.createElement('p'); empty.className = 'plan-empty'; empty.textContent = 'Nothing on the horizon. Plan a message or a gentle nudge.'; list.append(empty); }
  }
  byId('plan-delay').addEventListener('change', () => { byId('custom-time-label').hidden = byId('plan-delay').value !== 'custom'; });
  byId('add-plan').addEventListener('click', () => {
    const text = byId('plan-text').value.trim();
    if (!text) { status('Write the message or follow-up you want to plan.'); byId('plan-text').focus(); return; }
    if (extras.tasks.length >= 30) { status('The planner holds 30 items. Remove an old plan first.'); return; }
    const at = byId('plan-delay').value === 'custom' ? new Date(byId('plan-time').value).getTime() : Date.now() + Number(byId('plan-delay').value) * 1000;
    if (!Number.isFinite(at) || at <= Date.now()) { status('Choose a date and time in the future.'); return; }
    const plan = { id: crypto.randomUUID(), threadId: activeId, type: byId('plan-type').value, text: text.slice(0, 2000), at, state: 'pending' };
    if (jsonSize(backup()) + jsonSize(plan) > MAX_BACKUP - 65536) { status('Storage is nearly full. Export your chats and clear old data before adding a plan.'); return; }
    extras.tasks.push(plan); byId('plan-text').value = ''; renderPlanner(); renderActivity();
    announceSave((plan.type === 'message' ? 'Demo message scheduled for ' : 'Follow-up reminder set for ') + names[activeId] + '. Keep the demo open, or reopen it to catch up.');
  });
  let ticking = false;
  async function tickPlanner() {
    if (ticking) return;
    ticking = true;
    const process = () => {
      // Read the latest persisted queue inside the lock so another tab cannot send it twice.
      try {
        const saved = localStorage.getItem(storageKey);
        if (!unsaved && saved && saved !== lastStored) {
          const parsed = JSON.parse(saved); const updated = normalizeThreads(parsed); const nextExtras = normalizeExtras(parsed);
          conversations = updated; extras = nextExtras; lastStored = saved; byId('auto-reply').checked = extras.autoReply;
          if (!extras.autoReply) cancelReplies();
          renderQuickReplies(); render();
        }
      } catch { /* An unavailable store keeps this tab's current session intact. */ }
      if (!extras.tasks.some(t => t.state === 'pending' && t.at <= Date.now())) return;
      const result = advancePlans(conversations, extras.tasks, Date.now(), extras);
      if (result.full) status('A scheduled message needs more storage space. Export chats and clear old data to continue.');
      if (!result.delivered.length && !result.reminders.length) return;
      conversations = result.conversations; extras.tasks = result.tasks;
      for (const delivered of result.delivered) simulateReply(delivered.threadId, delivered.message);
      render();
      announceSave(result.reminders.length ? result.reminders.length + ' follow-up reminder(s) ready. Open Chat tools to review.' : result.delivered.length + ' scheduled demo message(s) sent locally.');
    };
    try {
      if (navigator.locks) await navigator.locks.request('igdm-demo-planner', { ifAvailable: true }, lock => { if (lock) process(); });
      else process();
    } finally { ticking = false; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tickPlanner(); if (active().unread) { active().unread = 0; save(); renderThreads(); } } });
  window.addEventListener('storage', event => { if (event.key === storageKey) tickPlanner(); });
  let appearance = 'system';
  try { const preference = localStorage.getItem('igdm-appearance'); if (['light', 'dark', 'system'].includes(preference)) appearance = preference; } catch { /* Appearance still works when storage is unavailable. */ }
  function applyAppearance() {
    if (appearance === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = appearance;
    const next = { system: 'light', light: 'dark', dark: 'system' }[appearance];
    document.querySelectorAll('.theme-switch').forEach(button => { button.textContent = { system: '◐', light: '☀', dark: '◒' }[appearance]; button.setAttribute('aria-label', 'Appearance: ' + appearance + '. Switch to ' + next + '.'); button.title = 'Appearance: ' + appearance; });
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  }
  document.querySelectorAll('.theme-switch').forEach(button => button.addEventListener('click', () => { appearance = { system: 'light', light: 'dark', dark: 'system' }[appearance]; try { localStorage.setItem('igdm-appearance', appearance); } catch { /* Keep the selected appearance for this session. */ } applyAppearance(); }));
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', applyAppearance);
  function fitViewport() { if (window.visualViewport && Math.abs(visualViewport.scale - 1) < .01) document.documentElement.style.setProperty('--viewport-height', Math.round(visualViewport.height) + 'px'); }
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.addEventListener('resize', resizeComposer);
  applyAppearance(); fitViewport();
  byId('auto-reply').checked = extras.autoReply;
  renderQuickReplies(); render(); tickPlanner();
  setInterval(tickPlanner, 1000);
  if (storageWarning) status('Saved data could not be loaded. Sample chats are shown; you can import a backup from Chat tools.');
}
