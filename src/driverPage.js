/**
 * driverPage()
 * Add this export to your existing pages.js file in the development branch.
 * URL: /driver
 *
 * Flow:
 *  1. Enter phone → verified against supervisors table (role='driver')
 *  2. See today's trips + open trip indicator
 *  3. Select site + vehicle + notes → Punch IN
 *  4. Active trip shown → Punch OUT (calculates hours + OT)
 */

export function driverPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>RollCall – Driver</title>
<style>
  :root {
    --bg:#0f172a; --card:#1e293b; --card2:#263045;
    --accent:#3b82f6; --accent2:#1d4ed8;
    --green:#22c55e; --red:#ef4444; --amber:#f59e0b;
    --text:#f1f5f9; --muted:#94a3b8; --border:#334155;
    --radius:14px; --font:'Inter',system-ui,sans-serif;
  }
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--text);font-family:var(--font);
       min-height:100vh;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0)
       env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)}
  .wrap{max-width:480px;margin:0 auto;padding:24px 16px 48px}
  h1{font-size:1.4rem;font-weight:700;margin-bottom:4px}
  .sub{color:var(--muted);font-size:.85rem;margin-bottom:24px}
  .card{background:var(--card);border-radius:var(--radius);padding:20px;margin-bottom:16px;
        border:1px solid var(--border)}
  label{display:block;font-size:.8rem;color:var(--muted);margin-bottom:6px;font-weight:500;text-transform:uppercase;letter-spacing:.04em}
  input,select{width:100%;padding:12px 14px;background:var(--card2);border:1px solid var(--border);
               border-radius:10px;color:var(--text);font-size:1rem;outline:none;transition:border .15s}
  input:focus,select:focus{border-color:var(--accent)}
  select option{background:var(--card2)}
  .btn{display:block;width:100%;padding:14px;border:none;border-radius:10px;
       font-size:1rem;font-weight:600;cursor:pointer;transition:opacity .15s;margin-top:12px}
  .btn:active{opacity:.8}
  .btn-primary{background:var(--accent);color:#fff}
  .btn-green  {background:var(--green);color:#fff}
  .btn-red    {background:var(--red);color:#fff}
  .btn-amber  {background:var(--amber);color:#111}
  .hidden{display:none}
  .pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;
        border-radius:999px;font-size:.78rem;font-weight:600}
  .pill-green{background:#14532d;color:#4ade80}
  .pill-red  {background:#450a0a;color:#fca5a5}
  .pill-amber{background:#451a03;color:#fcd34d}
  .trip-row{background:var(--card2);border-radius:10px;padding:12px 14px;margin-bottom:10px;
            border-left:4px solid var(--border)}
  .trip-row.open{border-left-color:var(--green)}
  .trip-row.closed{border-left-color:var(--muted)}
  .trip-name{font-weight:600;font-size:.95rem}
  .trip-meta{color:var(--muted);font-size:.82rem;margin-top:4px}
  .msg{padding:12px 14px;border-radius:10px;font-size:.9rem;margin-top:12px;text-align:center;font-weight:500}
  .msg-ok  {background:#14532d;color:#4ade80}
  .msg-err {background:#450a0a;color:#fca5a5}
  .msg-info{background:#1e3a5f;color:#93c5fd}
  .divider{border:none;border-top:1px solid var(--border);margin:20px 0}
  .name-badge{background:var(--accent2);color:#fff;border-radius:8px;padding:8px 14px;
              font-weight:600;margin-bottom:16px;text-align:center}
</style>
</head>
<body>
<div class="wrap">

  <!-- ── LOGIN SCREEN ── -->
  <div id="screen-login">
    <h1>🚗 RollCall Driver</h1>
    <p class="sub">Punch in & out for your daily trips</p>
    <div class="card">
      <label>Your Phone Number</label>
      <input id="login-phone" type="tel" placeholder="e.g. 60012345" inputmode="numeric">
      <button class="btn btn-primary" onclick="doLogin()">Login →</button>
      <div id="login-msg"></div>
    </div>
  </div>

  <!-- ── MAIN SCREEN ── -->
  <div id="screen-main" class="hidden">
    <h1>🚗 RollCall Driver</h1>
    <p class="sub" id="main-date"></p>
    <div class="name-badge" id="driver-name-badge"></div>

    <!-- Active trip banner -->
    <div id="active-trip-card" class="card hidden">
      <label>⚡ ACTIVE TRIP — IN PROGRESS</label>
      <div class="trip-row open" id="active-trip-info"></div>
      <button class="btn btn-red" onclick="doPunchOut()">Punch OUT</button>
      <div id="punch-out-msg"></div>
    </div>

    <!-- New trip form -->
    <div class="card" id="new-trip-card">
      <label>New Trip — Punch IN</label>
      <div style="margin-bottom:12px">
        <label>Site</label>
        <select id="trip-site">
          <option value="">— select site —</option>
        </select>
      </div>
      <div style="margin-bottom:12px">
        <label>Vehicle</label>
        <select id="trip-vehicle">
          <option value="">— select vehicle —</option>
        </select>
      </div>
      <div style="margin-bottom:4px">
        <label>Notes (optional)</label>
        <input id="trip-notes" type="text" placeholder="e.g. delivery to Wafra camp">
      </div>
      <button class="btn btn-green" onclick="doPunchIn()">Punch IN ▶</button>
      <div id="punch-in-msg"></div>
    </div>

    <hr class="divider">

    <!-- Today's trips -->
    <label style="font-size:.8rem;color:var(--muted);text-transform:uppercase;letter-spacing:.04em">
      Today's Trips
    </label>
    <div id="trips-list" style="margin-top:10px"></div>
  </div>

</div>

<script>
const BASE = '';
let myPhone = '';
let myName  = '';
let activeTrip = null;
let sites    = [];
let vehicles = [];

/* ── Helpers ── */
const $  = (id) => document.getElementById(id);
const fmt = (ms) => ms ? new Date(ms).toLocaleTimeString('en-KW',{hour:'2-digit',minute:'2-digit'}) : '—';
function msg(elId, text, type='info') {
  const el = $(elId);
  el.className = 'msg msg-'+type;
  el.textContent = text;
  el.style.display = 'block';
}
function hideMsg(elId) { const el=$(elId); el.textContent=''; el.style.display='none'; }

/* ── Login ── */
async function doLogin() {
  const phone = $('login-phone').value.trim();
  if (!phone) return msg('login-msg','Enter your phone number','err');
  msg('login-msg','Checking…','info');
  try {
    const r = await fetch(BASE+'/api/driver/login?phone='+encodeURIComponent(phone));
    const d = await r.json();
    if (d.error) return msg('login-msg', d.error==='not_found' ? 'Phone not registered as a driver.' : d.error, 'err');
    myPhone = phone;
    myName  = d.name;
    hideMsg('login-msg');
    $('screen-login').classList.add('hidden');
    $('screen-main').classList.remove('hidden');
    renderMain(d);
  } catch(e) {
    msg('login-msg','Connection error — try again','err');
  }
}

/* ── Render main screen ── */
async function loadSitesVehicles() {
  const [sRes, vRes] = await Promise.all([
    fetch(BASE+'/api/driver/vehicles').then(r=>r.json()),
    fetch(BASE+'/api/admin/sessions').then(r=>r.json()).catch(()=>({list:[]})),
  ]);
  // Vehicles
  vehicles = (sRes.list || []);
  const vSel = $('trip-vehicle');
  vSel.innerHTML = '<option value="">— select vehicle —</option>';
  vehicles.forEach(v => {
    const o = document.createElement('option');
    o.value = v.id; o.textContent = v.name + (v.plate ? ' ('+v.plate+')' : '');
    vSel.appendChild(o);
  });
  // Sites — from active sessions today
  const sSel = $('trip-site');
  sSel.innerHTML = '<option value="">— select site —</option>';
  const today = new Date().toISOString().slice(0,10);
  (vRes.list||[]).filter(s=>s.open).forEach(s=>{
    const o=document.createElement('option'); o.value=s.site; o.textContent=s.site; sSel.appendChild(o);
  });
}

function renderMain(d) {
  const today = new Date();
  $('main-date').textContent = today.toDateString();
  $('driver-name-badge').textContent = '👤 ' + d.name;

  loadSitesVehicles();

  activeTrip = (d.trips||[]).find(t => t.punch_out === null);
  renderActiveTrip();
  renderTripsList(d.trips||[]);
}

function renderActiveTrip() {
  if (!activeTrip) {
    $('active-trip-card').classList.add('hidden');
    $('new-trip-card').classList.remove('hidden');
    return;
  }
  $('active-trip-card').classList.remove('hidden');
  $('new-trip-card').classList.add('hidden');
  $('active-trip-info').innerHTML =
    '<div class="trip-name">📍 '+activeTrip.site+' &nbsp;🚙 '+activeTrip.vehicle+'</div>'+
    '<div class="trip-meta">IN: '+activeTrip.punch_in+'&nbsp;&nbsp;|&nbsp;&nbsp;'+
    (activeTrip.notes ? '📝 '+activeTrip.notes : '')+'</div>';
}

function renderTripsList(trips) {
  const el = $('trips-list');
  if (!trips.length) { el.innerHTML='<p style="color:var(--muted);font-size:.88rem">No trips yet today.</p>'; return; }
  el.innerHTML = trips.map(t => {
    const isOpen = !t.punch_out;
    const hrs    = t.hours !== null ? t.hours+'h' : '—';
    const ot     = t.ot_hours ? ' &nbsp;<span class="pill pill-amber">OT '+t.ot_hours+'h</span>' : '';
    return '<div class="trip-row '+(isOpen?'open':'closed')+'">'+
      '<div class="trip-name">'+t.site+' &nbsp;🚙 '+t.vehicle+ot+'</div>'+
      '<div class="trip-meta">IN: '+(t.punch_in||'—')+'&nbsp;&nbsp;OUT: '+(t.punch_out||'<span class="pill pill-green">Active</span>')+
      '&nbsp;&nbsp;'+hrs+'</div>'+
      (t.notes?'<div class="trip-meta">📝 '+t.notes+'</div>':'')+
      '</div>';
  }).join('');
}

/* ── Punch IN ── */
async function doPunchIn() {
  const site      = $('trip-site').value;
  const vehicleId = $('trip-vehicle').value;
  const notes     = $('trip-notes').value.trim();
  if (!site)      return msg('punch-in-msg','Select a site','err');
  if (!vehicleId) return msg('punch-in-msg','Select a vehicle','err');

  msg('punch-in-msg','Recording…','info');
  try {
    const r = await fetch(BASE+'/api/driver/punch',{
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ phone:myPhone, action:'in', site, vehicle_id:Number(vehicleId), notes }),
    });
    const d = await r.json();
    if (d.error) return msg('punch-in-msg', d.error, 'err');
    msg('punch-in-msg','✅ Punched IN at '+d.time,'ok');
    // Reload trips
    const trips = await fetch(BASE+'/api/driver/trips?phone='+myPhone).then(r=>r.json());
    activeTrip = (trips.list||[]).find(t=>t.punch_out===null);
    renderActiveTrip();
    renderTripsList(trips.list||[]);
  } catch(e) {
    msg('punch-in-msg','Connection error','err');
  }
}

/* ── Punch OUT ── */
async function doPunchOut() {
  msg('punch-out-msg','Recording…','info');
  try {
    const r = await fetch(BASE+'/api/driver/punch',{
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ phone:myPhone, action:'out' }),
    });
    const d = await r.json();
    if (d.error) return msg('punch-out-msg', d.error, 'err');
    const otTxt = d.ot_hours > 0 ? ' | OT: '+d.ot_hours+'h' : '';
    msg('punch-out-msg','✅ Punched OUT '+d.time+' | '+d.total_hours+'h worked'+otTxt,'ok');
    activeTrip = null;
    const trips = await fetch(BASE+'/api/driver/trips?phone='+myPhone).then(r=>r.json());
    renderActiveTrip();
    renderTripsList(trips.list||[]);
  } catch(e) {
    msg('punch-out-msg','Connection error','err');
  }
}

/* ── Enter key on login ── */
$('login-phone').addEventListener('keydown', e => { if(e.key==='Enter') doLogin(); });
</script>
</body>
</html>`;
}
