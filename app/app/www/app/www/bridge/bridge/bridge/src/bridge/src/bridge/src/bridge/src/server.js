import { randomUUID, timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';

const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export function startServer({ port, token, makeTeam, host = '0.0.0.0' }) {
  const wss = new WebSocketServer({ port, host, maxPayload: 64 * 1024 });
  const clients = new Set();
  const log = [];
  const pending = new Map();
  const failures = new Map();
  let abort = null;
  let allowAll = false;

  const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
  const emit = (msg) => {
    log.push(msg);
    if (log.length > 300) log.shift();
    clients.forEach((ws) => send(ws, msg));
  };

  const approve = (agent, call, signal) => {
    if (allowAll) return Promise.resolve(true);
    const id = randomUUID();
    return new Promise((resolve) => {
      const done = (ok) => {
        if (!pending.delete(id)) return;
        clearTimeout(timer);
        emit({ type: 'approval_done', id, ok });
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), 10 * 60_000);
      pending.set(id, done);
      signal?.addEventListener('abort', () => done(false), { once: true });
      // Gửi toàn bộ nội dung để người duyệt thấy đúng thứ sẽ chạy
      emit({ type: 'approval', id, agent, tool: call.name, detail: JSON.stringify(call.args, null, 2) });
    });
  };

  const team = makeTeam({ emit, approve });

  wss.on('connection', (ws, req) => {
    const ip = req.socket.remoteAddress;
    let authed = false;
    const deadline = setTimeout(() => !authed && ws.close(), 10_000);
    ws.on('error', () => {});
    ws.on('close', () => { clients.delete(ws); clearTimeout(deadline); });
    ws.on('message', async (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg !== 'object') return;

      if (!authed) {
        if ((failures.get(ip) || 0) >= 10 || msg.type !== 'auth' || !same(msg.token, token)) {
          failures.set(ip, (failures.get(ip) || 0) + 1);
          send(ws, { type: 'auth_failed' });
          return ws.close();
        }
        authed = true;
        failures.delete(ip);
        clients.add(ws);
        return send(ws, {
          type: 'hello', members: Object.values(team.members), log, busy: Boolean(abort), allowAll,
        });
      }

      if (msg.type === 'approve') pending.get(msg.id)?.(msg.ok === true);
      else if (msg.type === 'allow_all') {
        allowAll = msg.value === true;
        if (allowAll) [...pending.values()].forEach((done) => done(true));
        emit({ type: 'allow_all', value: allowAll });
      } else if (msg.type === 'stop') abort?.abort();
      else if (msg.type === 'task' && typeof msg.text === 'string' && msg.text.trim()) {
        if (abort) return send(ws, { type: 'error', text: 'Đội đang làm việc, hãy chờ hoặc bấm Dừng.' });
        abort = new AbortController();
        emit({ type: 'user', text: msg.text.trim() });
        emit({ type: 'busy', value: true });
        try {
          await team.run(msg.text.trim(), abort.signal);
        } catch (e) {
          emit({ type: 'error', text: abort.signal.aborted ? 'Đã dừng.' : e.message });
        } finally {
          abort = null;
          emit({ type: 'busy', value: false });
        }
      }
    });
  });
  return wss;
}
