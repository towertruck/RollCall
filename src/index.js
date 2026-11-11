import { scanPage, supervisorPage, adminPage } from './pages.js';

const enc = new TextEncoder();
const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
};

/* ---------------------------------------------------------------- helpers */
const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC, ...extra } });
const html = (body) =>
  new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...SEC } });

const tzOff = (env) => Number(env.TZ_OFFSET_HOURS || 3) * 3600e3;
const kwDate = (env, ms = Date.now()) => new Date(ms + tzOff(env)).toISOString().slice(0, 10);
const kwTime = (env, ms) => new Date(ms + tzOff(env)).toISOString().slice(11, 16);
const sessionMs = (env) => Number(env.SESSION_HOURS || 8) * 3600e3;

/** digits in any script (Arabic-Indic, Persian, Devanagari) -> ASCII, then Kuwait normalisation */
export function normPhone(s) {
  let out = '';
  for (const ch of String(s || '')) {
    const c = ch.codePointAt(0);
    if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660);
    else if (c >= 0x06f0 && c <= 0x06f9) out += String(c - 0x06f0);
    else if (c >= 0x0966 && c <= 0x096f) out += String(c - 0x0966);
    else if (c >= 48 && c <= 57) out += ch;
  }
  out = out.replace(/^00/, '');
  if (out.startsWith('965') && out.length === 11) out = out.slice(3);
  return out;
}
const validPhone = (p) => p.length >= 7 && p.length <= 15;
const normTeam = (t) => (/SANJ/i.test(String(t || '')) ? 'SANJEEV' : 'FOREMAN');
const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
const cleanSite = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);

function newToken() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => abc[x % abc.length]).join('');
}
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function safeEq(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const secretKey = (env) => `${env.ADMIN_PIN}|${env.EXPORT_KEY}`;
async function adminCookie(env) {
  const exp = Date.now() + 12 * 3600e3;
  const sig = await hmac(secretKey(env), 'admin.' + exp);
  return `rc_admin=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`;
}
async function isAdmin(req, env) {
  const m = /(?:^|;\s*)rc_admin=(\d+)\.([0-9a-f]+)/.exec(req.headers.get('Cookie') || '');
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEq(await hmac(secretKey(env), 'admin.' + m[1]), m[2]);
}
async function body(req) { try { return await req.json(); } catch { return {}; } }

/* ---------------------------------------------------------------- data helpers */
const getSession = (env, token) => env.DB.prepare('SELECT * FROM sessions WHERE token=?').bind(String(token || '')).first();
const isOpen = (s) => Date.now() <= s.expires_at;

async function markAttendance(env, s, phone, lab) {
  const now = Date.now();
  const r = await env.DB.prepare('INSERT OR IGNORE INTO attendance(phone,site,date,scanned_at,token) VALUES(?,?,?,?,?)')
    .bind(phone, s.site, s.date, now, s.token).run();
  if (r.meta.changes === 0) {
    const old = await env.DB.prepare('SELECT scanned_at FROM attendance WHERE phone=? AND site=? AND date=?').bind(phone, s.site, s.date).first();
    return { status: 'already', name: lab.name, time: kwTime(env, old ? old.scanned_at : now), phone };
  }
  return { status: 'ok', name: lab.name, time: kwTime(env, now), site: s.site, date: s.date, pending: lab.confirmed ? 0 : 1, phone };
}

/* ---------------------------------------------------------------- public API */
async function apiInfo(env, url) {
  const s = await getSession(env, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });
  return json({ status: isOpen(s) ? 'open' : 'closed', site: s.site, date: s.date });
}

async function apiScan(env, req) {
  const b = await body(req);
  const s = await getSession(env, b.t);
  if (!s) return json({ status: 'invalid' });
  if (!isOpen(s)) return json({ status: 'closed', site: s.site, date: s.date });
  const phone = normPhone(b.phone);
  if (!validPhone(phone)) return json({ status: 'bad' });
  const lab = await env.DB.prepare('SELECT * FROM labourers WHERE phone=? AND is_active=1').bind(phone).first();
  if (!lab) return json({ status: 'unknown', phone });
  return json(await markAttendance(env, s, phone, lab));
}

async function apiRegister(env, req) {
  const b = await body(req);
  const s = await getSession(env, b.t);
  if (!s) return json({ status: 'invalid' });
  if (!isOpen(s)) return json({ status: 'closed' });
  const phone = normPhone(b.phone), name = cleanName(b.name);
  if (!validPhone(phone) || name.length < 2) return json({ status: 'bad' });
  let lab = await env.DB.prepare('SELECT * FROM labourers WHERE phone=?').bind(phone).first();
  if (!lab) {
    const pend = await env.DB.prepare(
      'SELECT COUNT(*) c FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.token=? AND l.confirmed=0').bind(s.token).first();
    if (pend && pend.c >= 40) return json({ status: 'bad' });
    await env.DB.prepare('INSERT INTO labourers(phone,name,team,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,1,0,?)')
      .bind(phone, name, normTeam(b.team), 1, Date.now()).run();
    lab = { phone, name, confirmed: 0 };
  } else if (!lab.is_active) {
    return json({ status: 'unknown', phone });
  }
  return json(await markAttendance(env, s, phone, lab));
}

async function apiLive(env, url) {
  const s = await getSession(env, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });
  const rows = await env.DB.prepare(
    'SELECT l.name,l.confirmed,a.scanned_at FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.token=? ORDER BY a.scanned_at DESC LIMIT 400').bind(s.token).all();
  return json({
    status: 'ok', site: s.site, date: s.date, open: isOpen(s), until: kwTime(env, s.expires_at),
    list: rows.results.map((r) => ({ name: r.name, time: kwTime(env, r.scanned_at), pending: r.confirmed ? 0 : 1 })),
  });
}

/* ---------------------------------------------------------------- export for Excel (Power Query) */
function csvCell(v) { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
async function apiExport(env, url) {
  const key = url.searchParams.get('key') || '';
  if (!env.EXPORT_KEY || !safeEq(key, env.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });
  const to = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : kwDate(env);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : kwDate(env, Date.now() - 45 * 86400e3);
  const rows = await env.DB.prepare(
    `SELECT a.phone,a.site,a.date,a.scanned_at,l.name,l.civil_id,l.team
       FROM attendance a JOIN labourers l ON l.phone=a.phone
      WHERE l.confirmed=1 AND a.date>=? AND a.date<=?
      ORDER BY a.date,a.site,a.scanned_at`).bind(from, to).all();
  const lines = ['phone,site,ymd,time,name,civil_id,team'];
  for (const r of rows.results)
    lines.push([r.phone, r.site, r.date.replace(/-/g, ''), kwTime(env, r.scanned_at), r.name, r.civil_id || '', r.team].map(csvCell).join(','));
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC } });
}

/* ---------------------------------------------------------------- admin API */
async function adminLogin(env, req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  const since = Date.now() - 15 * 60e3;
  await env.DB.prepare('DELETE FROM login_fail WHERE ts<?').bind(since).run();
  const f = await env.DB.prepare('SELECT COUNT(*) c FROM login_fail WHERE ip=?').bind(ip).first();
  if (f && f.c >= 5) return json({ error: 'Too many wrong tries. Wait 15 minutes.' }, 429);
  const b = await body(req);
  if (env.ADMIN_PIN && safeEq(String(b.pin || ''), String(env.ADMIN_PIN))) {
    await env.DB.prepare('DELETE FROM login_fail WHERE ip=?').bind(ip).run();
    return json({ ok: true }, 200, { 'Set-Cookie': await adminCookie(env) });
  }
  await env.DB.prepare('INSERT INTO login_fail(ip,ts) VALUES(?,?)').bind(ip, Date.now()).run();
  return json({ error: 'Wrong PIN' }, 401);
}

async function adminSession(env, req) {
  const b = await body(req);
  const site = cleanSite(b.site), date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : kwDate(env);
  if (site.length < 2) return json({ error: 'Type the site name' }, 400);
  let s = await env.DB.prepare('SELECT * FROM sessions WHERE lower(site)=lower(?) AND date=?').bind(site, date).first();
  const now = Date.now();
  if (!s) {
    s = { token: newToken(), site, date, created_at: now, expires_at: now + sessionMs(env) };
    await env.DB.prepare('INSERT INTO sessions(token,site,date,created_at,expires_at) VALUES(?,?,?,?,?)')
      .bind(s.token, s.site, s.date, s.created_at, s.expires_at).run();
  } else if (b.reopen || now > s.expires_at) {
    s.expires_at = now + sessionMs(env);
    await env.DB.prepare('UPDATE sessions SET expires_at=? WHERE token=?').bind(s.expires_at, s.token).run();
  }
  return json({ token: s.token, site: s.site, date: s.date, until: kwTime(env, s.expires_at) });
}

async function adminSessions(env, url) {
  const date = url.searchParams.get('date') || kwDate(env);
  const rows = await env.DB.prepare(
    `SELECT s.*, (SELECT COUNT(*) FROM attendance a WHERE a.token=s.token) AS cnt FROM sessions s WHERE s.date=? ORDER BY s.created_at`).bind(date).all();
  const sites = await env.DB.prepare('SELECT DISTINCT site FROM sessions ORDER BY site').all();
  return json({
    sites: sites.results.map((r) => r.site),
    list: rows.results.map((s) => ({ token: s.token, site: s.site, date: s.date, count: s.cnt, open: isOpen(s), until: kwTime(env, s.expires_at) })),
  });
}

async function adminAttendance(env, url) {
  const date = url.searchParams.get('date') || kwDate(env);
  const rows = await env.DB.prepare(
    `SELECT a.id,a.phone,a.site,a.scanned_at,l.name,l.team,l.confirmed FROM attendance a JOIN labourers l ON l.phone=a.phone
      WHERE a.date=? ORDER BY a.site,a.scanned_at`).bind(date).all();
  return json({ list: rows.results.map((r) => ({ id: r.id, phone: r.phone, site: r.site, name: r.name, team: r.team, confirmed: r.confirmed, time: kwTime(env, r.scanned_at) })) });
}

async function adminCasuals(env) {
  const rows = await env.DB.prepare(
    `SELECT l.phone,l.name,l.civil_id,l.team,(SELECT site FROM attendance a WHERE a.phone=l.phone ORDER BY scanned_at LIMIT 1) site,
            (SELECT date FROM attendance a WHERE a.phone=l.phone ORDER BY scanned_at LIMIT 1) date
       FROM labourers l WHERE l.confirmed=0 ORDER BY l.created_at`).all();
  return json({ list: rows.results });
}

async function adminImport(env, req) {
  const b = await body(req);
  const lines = String(b.text || '').split(/\r?\n/);
  const stmts = []; let skipped = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.includes('\t') ? line.split('\t') : line.split(',');
    const phone = normPhone(cols[0]);
    const name = cleanName(cols[1]);
    if (!validPhone(phone) || name.length < 2) { skipped++; continue; }
    const civil = String(cols[2] || '').replace(/\D/g, '') || null;
    stmts.push(env.DB.prepare(
      `INSERT INTO labourers(phone,name,civil_id,team,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,0,1,1,?)
       ON CONFLICT(phone) DO UPDATE SET name=excluded.name, civil_id=excluded.civil_id, team=excluded.team, is_active=1, confirmed=1`)
      .bind(phone, name, civil, normTeam(cols[3]), Date.now()));
  }
  if (!stmts.length) return json({ error: 'No valid lines found. Need: PHONE, NAME, CIVIL ID, TEAM' });
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return json({ imported: stmts.length, skipped });
}

async function adminRoute(env, req, url) {
  const p = url.pathname;
  if (p === '/api/admin/login') return adminLogin(env, req);
  if (!(await isAdmin(req, env))) return json({ error: 'auth' }, 401);
  if (p === '/api/admin/ping') return json({ ok: true });
  if (p === '/api/admin/logout') return json({ ok: true }, 200, { 'Set-Cookie': 'rc_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
  if (p === '/api/admin/session') return adminSession(env, req);
  if (p === '/api/admin/sessions') return adminSessions(env, url);
  if (p === '/api/admin/attendance') return adminAttendance(env, url);
  if (p === '/api/admin/attendance/delete') { const b = await body(req); await env.DB.prepare('DELETE FROM attendance WHERE id=?').bind(Number(b.id) || 0).run(); return json({ ok: true }); }
  if (p === '/api/admin/casuals') return adminCasuals(env);
  if (p === '/api/admin/casual/confirm') {
    const b = await body(req); const name = cleanName(b.name);
    if (name.length < 2) return json({ error: 'name' }, 400);
    await env.DB.prepare('UPDATE labourers SET name=?,civil_id=?,team=?,confirmed=1 WHERE phone=?')
      .bind(name, String(b.civil_id || '').replace(/\D/g, '') || null, normTeam(b.team), normPhone(b.phone)).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/casual/reject') {
    const b = await body(req); const ph = normPhone(b.phone);
    await env.DB.prepare('DELETE FROM attendance WHERE phone=? AND phone IN (SELECT phone FROM labourers WHERE confirmed=0)').bind(ph).run();
    await env.DB.prepare('DELETE FROM labourers WHERE phone=? AND confirmed=0').bind(ph).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/labourers') {
    const r = await env.DB.prepare('SELECT phone,name,civil_id,team,is_casual,is_active,confirmed FROM labourers ORDER BY name').all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/labourer') {
    const b = await body(req);
    await env.DB.prepare('UPDATE labourers SET is_active=? WHERE phone=?').bind(b.is_active ? 1 : 0, normPhone(b.phone)).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/labourers/import') return adminImport(env, req);
  if (p === '/api/admin/exporturl') return json({ url: `${url.origin}/api/export?key=${env.EXPORT_KEY}` });
  return json({ error: 'not found' }, 404);
}

/* ---------------------------------------------------------------- router */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === '/' || p === '/admin') return html(adminPage());
      if (p === '/scan') return html(scanPage());
      if (p.startsWith('/q/')) return html(supervisorPage());
      if (p === '/api/info') return await apiInfo(env, url);
      if (p === '/api/live') return await apiLive(env, url);
      if (p === '/api/export') return await apiExport(env, url);
      if (req.method === 'POST' && p === '/api/scan') return await apiScan(env, req);
      if (req.method === 'POST' && p === '/api/register') return await apiRegister(env, req);
      if (p.startsWith('/api/admin/')) return await adminRoute(env, req, url);
      return new Response('Not found', { status: 404 });
    } catch (e) {
      return json({ status: 'error', error: 'server' }, 500);
    }
  },
};
