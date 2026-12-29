const $ = (s) => document.querySelector(s);
const ICONS = { lead: '👑', scripter: '💻', npc: '🤖', animator: '🎬', builder: '🏗️', ui: '🎨', tester: '🧪' };
const SHORT = { lead: 'Trưởng', scripter: 'Code', npc: 'NPC', animator: 'Anim', builder: 'Map', ui: 'UI', tester: 'Test' };
let ws, retry, members = {}, busy = false, online = false;

// Luôn dùng textContent: nội dung từ AI và từ game không được coi là HTML
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const send = (msg) => ws?.readyState === 1 && ws.send(JSON.stringify(msg));
const nameOf = (id) => members[id]?.name || id;

function add(node) {
  const main = $('main');
  const atBottom = main.scrollHeight - main.scrollTop - main.clientHeight < 100;
  $('#empty').hidden = true;
  $('#feed').append(node);
  if (atBottom) main.scrollTop = main.scrollHeight;
}

function refresh() {
  $('#composer button').disabled = !online || busy;
  $('#stop').hidden = !online || !busy;
}

function renderTeam() {
  $('#team').replaceChildren(...Object.keys(ICONS).map((id) => {
    const m = el('div', 'member');
    m.id = `m-${id}`;
    m.append(el('div', 'avatar', ICONS[id]), el('div', '', SHORT[id]));
    return m;
  }));
  $('#roster').replaceChildren(...Object.values(members).map((m) => {
    const card = el('div', 'card row');
    const info = el('span');
    info.append(el('b', '', m.name), el('small', '', `${m.provider} · ${m.model}`), el('small', '', m.job));
    card.append(el('div', 'avatar', ICONS[m.id]), info);
    return card;
  }));
}

const handlers = {
  hello(e) {
    members = Object.fromEntries(e.members.map((m) => [m.id, m]));
    online = true;
    busy = e.busy;
    $('#conn').textContent = 'Đã kết nối máy tính';
    $('#conn').className = 'ok';
    $('#allow').checked = e.allowAll;
    $('#feed').replaceChildren();
    $('#empty').hidden = false;
    renderTeam();
    e.log.forEach(handle);
  },
  user(e) {
    const row = el('div', 'msg me');
    row.append(el('div', 'bubble', e.text));
    add(row);
  },
  message(e) {
    const row = el('div', 'msg');
    const bubble = el('div', 'bubble');
    bubble.append(el('b', '', nameOf(e.agent)), e.text);
    row.append(el('div', 'avatar', ICONS[e.agent]), bubble);
    add(row);
  },
  delegate: (e) => add(el('div', 'note', `↳ Giao cho ${nameOf(e.agent)}: ${e.task}`)),
  tool: (e) => add(el('div', 'note', `⚡ ${nameOf(e.agent)} · ${e.tool}`)),
  error: (e) => add(el('div', 'note error', e.text)),
  status: (e) => $(`#m-${e.agent}`)?.classList.toggle('working', e.state === 'working'),
  busy(e) { busy = e.value; },
  allow_all(e) { $('#allow').checked = e.value; },
  approval(e) {
    const box = el('div', 'approval');
    box.id = `a-${e.id}`;
    const row = el('div');
    const no = el('button', '', 'Từ chối');
    const yes = el('button', 'yes', 'Cho phép');
    no.onclick = () => send({ type: 'approve', id: e.id, ok: false });
    yes.onclick = () => send({ type: 'approve', id: e.id, ok: true });
    row.append(no, yes);
    box.append(el('b', '', `${nameOf(e.agent)} muốn chạy ${e.tool}`), el('pre', '', e.detail), row);
    add(box);
  },
  approval_done: (e) => document.getElementById(`a-${e.id}`)?.remove(),
  auth_failed() {
    localStorage.removeItem('token');
    add(el('div', 'note error', 'Sai mã ghép nối. Vào Cài đặt để nhập lại.'));
  },
};

function handle(event) {
  handlers[event.type]?.(event);
  refresh();
}

function connect() {
  clearTimeout(retry);
  if (ws) { ws.onclose = null; ws.close(); }
  online = false;
  refresh();
  const host = localStorage.getItem('host');
  const token = localStorage.getItem('token');
  if (!host || !token) return;
  $('#conn').textContent = 'Đang kết nối…';
  $('#conn').className = '';
  try { ws = new WebSocket(`ws://${host}`); } catch { $('#conn').textContent = 'Địa chỉ không hợp lệ'; return; }
  ws.onopen = () => send({ type: 'auth', token });
  ws.onmessage = (m) => handle(JSON.parse(m.data));
  ws.onclose = () => {
    online = false;
    $('#conn').textContent = 'Mất kết nối';
    $('#conn').className = '';
    refresh();
    retry = setTimeout(connect, 3000);
  };
}

function show(view) {
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== view));
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
  $('#composer').hidden = view !== 'chat';
}

document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => show(b.dataset.view)));
document.querySelectorAll('.chip').forEach((c) => (c.onclick = () => {
  $('#input').value = c.textContent;
  $('#input').focus();
}));
$('#form').onsubmit = (e) => {
  e.preventDefault();
  localStorage.setItem('host', $('#host').value.trim().replace(/^wss?:\/\//, ''));
  localStorage.setItem('token', $('#token').value.trim());
  connect();
  show('chat');
};
$('#composer').onsubmit = (e) => {
  e.preventDefault();
  const text = $('#input').value.trim();
  if (!text || !online || busy) return;
  send({ type: 'task', text });
  $('#input').value = '';
};
$('#stop').onclick = () => send({ type: 'stop' });
$('#allow').onchange = (e) => send({ type: 'allow_all', value: e.target.checked });

$('#host').value = localStorage.getItem('host') || '';
$('#token').value = localStorage.getItem('token') || '';
renderTeam();
refresh();
connect();
if (!localStorage.getItem('token')) show('settings');
