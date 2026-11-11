import { QR_JS } from './qrbundle.js';

const BASE_CSS = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Arabic","Noto Sans Devanagari",Arial,sans-serif;background:#eef2f8;color:#14213d}
.top{background:#14213d;color:#fff;padding:10px 14px;display:flex;align-items:center;justify-content:space-between}
.top b{font-size:18px;letter-spacing:.5px}
.langs{display:flex;gap:6px}
.langs button{border:0;border-radius:8px;padding:8px 12px;font-size:15px;font-weight:700;background:#2f4a73;color:#fff}
.langs button.on{background:#fca311;color:#14213d}
.wrap{max-width:520px;margin:0 auto;padding:14px}
.chips{display:flex;gap:8px;margin:6px 0 14px}
.chip{flex:1;background:#fff;border-radius:12px;padding:10px 12px;text-align:center;box-shadow:0 1px 3px #0001}
.chip small{display:block;color:#6b7a90;font-size:12px}
.chip b{font-size:20px}
.card{background:#fff;border-radius:18px;padding:20px 16px;box-shadow:0 2px 8px #0002;text-align:center}
.card h2{margin:6px 0 14px;font-size:22px}
input.big{width:100%;font-size:34px;text-align:center;padding:14px 8px;border:3px solid #2f6690;border-radius:14px;letter-spacing:3px;direction:ltr}
input.txt{width:100%;font-size:20px;padding:12px;border:2px solid #c3cddd;border-radius:12px;margin:6px 0}
button.go{width:100%;margin-top:14px;font-size:28px;font-weight:800;padding:18px;border:0;border-radius:16px;background:#1e8e5a;color:#fff}
button.go:active{transform:scale(.98)}
button.go[disabled]{opacity:.5}
.ico{font-size:84px;line-height:1}
.ok{background:#e6f6ee}.warn{background:#fff4e0}.bad{background:#fde8e8}.gray{background:#eceff4}.blue{background:#e5f0fb}
.nm{font-size:26px;font-weight:800;margin:8px 0}
.sub{color:#51607a;font-size:16px}
.teams{display:flex;gap:8px;margin:8px 0}
.teams button{flex:1;padding:14px;border-radius:12px;border:3px solid #c3cddd;background:#fff;font-size:17px;font-weight:700}
.teams button.on{border-color:#1d4e89;background:#dce8f5}
.hide{display:none}
`;

/* ------------------------------------------------------------------ labourer scan page */
export function scanPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RollCall</title><style>${BASE_CSS}</style></head><body>
<div class="top"><b>RollCall</b><div class="langs"><button data-l="en">EN</button><button data-l="ar">عربي</button><button data-l="hi">हिन्दी</button></div></div>
<div class="wrap">
 <div class="chips"><div class="chip"><small id="lSite"></small><b id="vSite">…</b></div><div class="chip"><small id="lDate"></small><b id="vDate">…</b></div></div>
 <div id="view"></div>
</div>
<script>
var T={
en:{site:"SITE",date:"DATE",title:"Type your phone number",btn:"SUBMIT",ok:"Attendance marked",already:"Already marked today",unknown:"Number not found",unknown2:"Give this phone to your supervisor",closed:"Attendance is closed for today",invalid:"Wrong or old QR code",bad:"Check the number and try again",net:"No internet. Try again.",sup:"SUPERVISOR ONLY – new worker",nm:"Worker name",team:"Team",t1:"Sanjeev",t2:"Foreman",save:"SAVE",pend:"Will be confirmed by office",ph:"Phone number"},
ar:{site:"الموقع",date:"التاريخ",title:"اكتب رقم هاتفك",btn:"إرسال",ok:"تم تسجيل حضورك",already:"تم تسجيلك مسبقاً اليوم",unknown:"الرقم غير موجود",unknown2:"اعطِ هذا الهاتف للمشرف",closed:"تم إغلاق التسجيل لهذا اليوم",invalid:"رمز QR خاطئ أو قديم",bad:"تحقق من الرقم وحاول مرة أخرى",net:"لا يوجد إنترنت. حاول مرة أخرى.",sup:"للمشرف فقط – عامل جديد",nm:"اسم العامل",team:"الفريق",t1:"سانجيف",t2:"فورمان",save:"حفظ",pend:"سيتم تأكيده من المكتب",ph:"رقم الهاتف"},
hi:{site:"साइट",date:"तारीख",title:"अपना फ़ोन नंबर लिखें",btn:"जमा करें",ok:"आपकी हाज़िरी लग गई",already:"आज की हाज़िरी पहले से लगी है",unknown:"नंबर नहीं मिला",unknown2:"यह फ़ोन अपने सुपरवाइज़र को दें",closed:"आज की हाज़िरी बंद हो गई है",invalid:"गलत या पुराना QR कोड",bad:"नंबर जाँचें और फिर कोशिश करें",net:"इंटरनेट नहीं है। फिर कोशिश करें।",sup:"सिर्फ़ सुपरवाइज़र – नया कर्मचारी",nm:"कर्मचारी का नाम",team:"टीम",t1:"संजीव",t2:"फ़ोरमैन",save:"सेव करें",pend:"ऑफ़िस पुष्टि करेगा",ph:"फ़ोन नंबर"}};
var lang=localStorage.getItem('rc_lang')||(/^ar/.test(navigator.language)?'ar':/^hi/.test(navigator.language)?'hi':'en');
var tok=new URLSearchParams(location.search).get('t')||'';
var info=null,state='form',res=null,team='FOREMAN',phone='';
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtDate(d){return d?d.split('-').reverse().join('/'):''}
function render(){
  var t=T[lang];document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.querySelectorAll('.langs button').forEach(function(b){b.className=b.dataset.l===lang?'on':''});
  $('lSite').textContent=t.site;$('lDate').textContent=t.date;
  $('vSite').textContent=info&&info.site?info.site:'…';$('vDate').textContent=info&&info.date?fmtDate(info.date):'…';
  var h='';
  if(state==='invalid')h=box('bad','⛔',t.invalid);
  else if(state==='closed')h=box('gray','⏰',t.closed);
  else if(state==='ok')h='<div class="card ok"><div class="ico">✅</div><h2>'+t.ok+'</h2><div class="nm">'+esc(res.name)+'</div><div class="sub">'+esc(res.time)+'</div>'+(res.pending?'<div class="sub">'+t.pend+'</div>':'')+'</div>';
  else if(state==='already')h='<div class="card blue"><div class="ico">☑️</div><h2>'+t.already+'</h2><div class="nm">'+esc(res.name)+'</div><div class="sub">'+esc(res.time)+'</div></div>';
  else if(state==='unknown'){
    h='<div class="card warn"><div class="ico">📵</div><h2>'+t.unknown+'</h2><div class="sub">'+t.unknown2+'</div><div class="nm" dir="ltr">'+esc(phone)+'</div></div>'+
    '<div class="card" style="margin-top:12px;text-align:start"><div class="sub"><b>'+t.sup+'</b></div><input class="txt" id="wn" placeholder="'+t.nm+'" maxlength="60">'+
    '<div class="sub">'+t.team+'</div><div class="teams"><button id="b1" class="'+(team==='SANJEEV'?'on':'')+'" onclick="setTeam(\\'SANJEEV\\')">'+t.t1+'</button><button id="b2" class="'+(team==='FOREMAN'?'on':'')+'" onclick="setTeam(\\'FOREMAN\\')">'+t.t2+'</button></div>'+
    '<button class="go" style="font-size:22px" onclick="reg()">'+t.save+'</button></div>';
  } else {
    h='<div class="card"><div class="ico">📱</div><h2>'+t.title+'</h2><input class="big" id="ph" type="tel" inputmode="numeric" autocomplete="tel" maxlength="20" placeholder="'+t.ph+'" value="'+esc(phone)+'">'+(state==='bad'?'<div class="sub" style="color:#c00;margin-top:8px">'+t.bad+'</div>':'')+(state==='net'?'<div class="sub" style="color:#c00;margin-top:8px">'+t.net+'</div>':'')+'<button class="go" id="go" onclick="send()">'+t.btn+'</button></div>';
  }
  $('view').innerHTML=h;
  var p=$('ph');if(p)p.addEventListener('keydown',function(e){if(e.key==='Enter')send()});
}
function box(c,i,txt){return '<div class="card '+c+'"><div class="ico">'+i+'</div><h2>'+txt+'</h2></div>'}
function setTeam(x){team=x;var n=$('wn')?$('wn').value:'';render();if($('wn'))$('wn').value=n}
function post(url,body){return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json()})}
function send(){var p=$('ph');phone=p?p.value:phone;var b=$('go');if(b)b.disabled=true;
  post('/api/scan',{t:tok,phone:phone}).then(function(r){handle(r)}).catch(function(){state='net';render()})}
function handle(r){res=r;phone=r.phone||phone;
  if(r.status==='ok'){state='ok';if(navigator.vibrate)navigator.vibrate(250)}
  else if(r.status==='already')state='already';
  else if(r.status==='unknown')state='unknown';
  else if(r.status==='closed')state='closed';
  else if(r.status==='invalid')state='invalid';
  else state='bad';
  render()}
function reg(){var n=($('wn').value||'').trim();if(n.length<2){$('wn').focus();return}
  post('/api/register',{t:tok,phone:phone,name:n,team:team}).then(handle).catch(function(){state='net';render()})}
document.querySelectorAll('.langs button').forEach(function(b){b.onclick=function(){var n=$('wn')?$('wn').value:'';lang=b.dataset.l;localStorage.setItem('rc_lang',lang);render();if($('wn'))$('wn').value=n}});
fetch('/api/info?t='+encodeURIComponent(tok)).then(function(r){return r.json()}).then(function(r){info=r;if(r.status==='invalid')state='invalid';else if(r.status==='closed')state='closed';render()}).catch(function(){render()});
render();
</script></body></html>`;
}

/* ------------------------------------------------------------------ supervisor page (shows the QR) */
export function supervisorPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RollCall – QR</title><style>${BASE_CSS}
#qr{display:block;margin:6px auto;width:min(86vw,440px);height:auto;image-rendering:pixelated;border-radius:8px;background:#fff}
.big{font-size:26px;font-weight:800}
table{width:100%;border-collapse:collapse;font-size:15px}td{padding:6px 4px;border-bottom:1px solid #e4e9f1}td:last-child{text-align:end;color:#6b7a90}
</style></head><body>
<div class="top"><b>RollCall</b><span id="clock" style="font-size:14px;opacity:.8"></span></div>
<div class="wrap">
 <div class="chips"><div class="chip"><small>SITE</small><b id="vSite">…</b></div><div class="chip"><small>DATE</small><b id="vDate">…</b></div></div>
 <div class="card" id="qrCard"><canvas id="qr"></canvas><div class="sub" id="valid" style="margin-top:8px"></div></div>
 <div class="card" style="margin-top:12px;text-align:start"><div class="big" id="cnt">Present: 0</div><div style="max-height:46vh;overflow:auto;margin-top:6px"><table id="list"></table></div></div>
</div>
<script>${QR_JS}</script>
<script>
var tok=decodeURIComponent((location.pathname.split('/')[2]||''));
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function load(){fetch('/api/live?t='+encodeURIComponent(tok)).then(function(r){return r.json()}).then(function(r){
  if(r.status==='invalid'){$('qrCard').innerHTML='<div class="ico">⛔</div><h2>Wrong or old link</h2>';return}
  $('vSite').textContent=r.site;$('vDate').textContent=r.date.split('-').reverse().join('/');
  if(!window.__drawn){try{RCQRdraw($('qr'),location.origin+'/scan?t='+tok,520);window.__drawn=1}catch(e){$('qrCard').innerHTML+='<div class="sub">'+esc(location.origin+'/scan?t='+tok)+'</div>'}}
  $('valid').innerHTML=r.open?'✅ QR is valid until <b>'+esc(r.until)+'</b>':'⏰ QR closed (expired at '+esc(r.until)+')';
  $('cnt').textContent='Present: '+r.list.length;
  $('list').innerHTML=r.list.map(function(x,i){return '<tr><td>'+(r.list.length-i)+'</td><td>'+esc(x.name)+(x.pending?' <small>(new)</small>':'')+'</td><td>'+esc(x.time)+'</td></tr>'}).join('');
}).catch(function(){})}
load();setInterval(load,15000);
setInterval(function(){$('clock').textContent=new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})},1000);
try{if(navigator.wakeLock)navigator.wakeLock.request('screen')}catch(e){}
document.addEventListener('visibilitychange',function(){try{if(!document.hidden&&navigator.wakeLock)navigator.wakeLock.request('screen')}catch(e){}});
</script></body></html>`;
}

/* ------------------------------------------------------------------ admin page */
export function adminPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RollCall Admin</title><style>${BASE_CSS}
.wrap{max-width:1100px}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
.tabs button{border:0;border-radius:10px;padding:10px 16px;font-size:15px;font-weight:700;background:#dce4f0;color:#14213d}
.tabs button.on{background:#14213d;color:#fff}
.panel{background:#fff;border-radius:14px;padding:16px;box-shadow:0 1px 4px #0002;margin-bottom:14px}
.panel h3{margin:0 0 10px}
label{display:block;font-size:13px;color:#51607a;margin:8px 0 3px;font-weight:600}
input,select,textarea{font-size:16px;padding:9px 10px;border:2px solid #c3cddd;border-radius:10px;width:100%;font-family:inherit}
.row{display:flex;gap:10px;flex-wrap:wrap}.row>div{flex:1;min-width:180px}
button.b{border:0;border-radius:10px;padding:10px 16px;font-size:15px;font-weight:700;background:#1d4e89;color:#fff;cursor:pointer}
button.b.g{background:#1e8e5a}button.b.r{background:#c0392b}button.b.o{background:#e07a1f}button.b.s{background:#6b7a90}
button.sm{padding:6px 10px;font-size:13px}
table.t{width:100%;border-collapse:collapse;font-size:14px}
table.t th{background:#14213d;color:#fff;text-align:left;padding:8px;position:sticky;top:0}
table.t td{padding:7px 8px;border-bottom:1px solid #e4e9f1;vertical-align:middle}
.pill{display:inline-block;border-radius:20px;padding:2px 10px;font-size:12px;font-weight:700}
.pill.g{background:#d9f2e4;color:#16774a}.pill.r{background:#fde0e0;color:#b3261e}.pill.o{background:#ffe8cc;color:#a85a00}
#modal{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center;z-index:9}
#modal .box{background:#fff;border-radius:16px;padding:18px;text-align:center;max-width:94vw}
#modal canvas{width:min(80vw,420px);height:auto;image-rendering:pixelated}
.muted{color:#6b7a90;font-size:13px}.hide{display:none}
code{background:#eef2f8;padding:2px 6px;border-radius:6px;word-break:break-all}
</style></head><body>
<div class="top"><b>RollCall · Admin</b><button class="b s sm" id="logout" onclick="logout()">Log out</button></div>
<div class="wrap">
<div id="login" class="panel hide" style="max-width:380px;margin:40px auto"><h3>Admin PIN</h3><input id="pin" type="password" inputmode="numeric" placeholder="PIN"><button class="b g" style="width:100%;margin-top:12px" onclick="doLogin()">Enter</button><div id="lerr" class="muted" style="color:#c00;margin-top:8px"></div></div>
<div id="app" class="hide">
 <div class="tabs" id="tabs"></div>

 <div id="p_qr" class="pn">
  <div class="panel"><h3>1 · Generate today's QR for a site</h3>
   <div class="row"><div><label>Site name (type exactly like the Excel tab name)</label><input id="site" list="sites" placeholder="e.g. Wafra"><datalist id="sites"></datalist></div>
   <div><label>Date</label><input id="qdate" type="date"></div>
   <div><label>Supervisor WhatsApp number (optional, remembered)</label><input id="sup" inputmode="numeric" placeholder="e.g. 5xxxxxxx"></div></div>
   <button class="b g" style="margin-top:12px" onclick="gen()">Generate QR</button> <span class="muted">QR stays alive 8 hours from generation. Use “Re-open” to give another 8 hours.</span></div>
  <div class="panel"><h3>2 · QR codes for the selected date</h3><div id="sessions"></div></div>
 </div>

 <div id="p_att" class="pn hide"><div class="panel"><h3>Attendance</h3>
  <div class="row"><div><label>Date</label><input id="adate" type="date" onchange="loadAtt()"></div><div><label>Search</label><input id="asearch" oninput="renderAtt()" placeholder="name / phone / site"></div></div>
  <div id="asum" class="muted" style="margin:10px 0"></div><div style="overflow:auto;max-height:65vh"><table class="t" id="atable"></table></div></div></div>

 <div id="p_cas" class="pn hide"><div class="panel"><h3>New workers waiting for your approval</h3><div class="muted">Supervisors register unknown phone numbers on the spot. Their attendance is NOT exported to Excel until you confirm them here.</div><div id="cas" style="margin-top:10px"></div></div></div>

 <div id="p_lab" class="pn hide">
  <div class="panel"><h3>Import workers from Excel</h3><div class="muted">In Excel open the sheet <b>QR_ROSTER</b>, select the 4 columns (PHONE, NAME, CIVIL ID, TEAM), copy, paste here, press Import. Safe to repeat – existing numbers are updated.</div>
   <textarea id="imp" rows="6" placeholder="PHONE ⇥ NAME ⇥ CIVIL ID ⇥ TEAM"></textarea><button class="b g" style="margin-top:10px" onclick="doImport()">Import</button> <span id="impmsg" class="muted"></span></div>
  <div class="panel"><h3>Workers</h3><input id="lsearch" oninput="renderLab()" placeholder="search…" style="margin-bottom:10px"><div id="lcount" class="muted"></div><div style="overflow:auto;max-height:55vh"><table class="t" id="ltable"></table></div></div>
 </div>

 <div id="p_xl" class="pn hide"><div class="panel"><h3>Bring attendance into Excel</h3>
  <p>Your private data link (never share it):</p><p><code id="xurl">…</code></p><button class="b" onclick="copyX()">Copy link</button>
  <ol><li>In Excel: <b>Data → Get Data → From Other Sources → From Web</b>, paste the link, press OK.</li>
  <li>Press <b>Load To…</b> → <b>Existing worksheet</b> → sheet <b>QR_DATA</b>, cell <b>A1</b>.</li>
  <li>Every night: <b>Data → Refresh All</b>. Blue cells appear on the site sheets by themselves.</li></ol>
  <p class="muted">The link returns the last 45 days of confirmed attendance. To get another range add <code>&from=2026-11-01&to=2026-11-30</code>.</p></div></div>
</div>
</div>
<div id="modal" onclick="if(event.target===this)this.style.display='none'"><div class="box"><div id="mt" style="font-weight:800;font-size:20px;margin-bottom:8px"></div><canvas id="mc"></canvas><div id="mu" class="muted" style="margin-top:8px;word-break:break-all"></div><button class="b s" style="margin-top:10px" onclick="document.getElementById('modal').style.display='none'">Close</button></div></div>
<script>${QR_JS}</script>
<script>
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function api(p,body){var o=body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};
  return fetch(p,o).then(function(r){if(r.status===401){showLogin();throw new Error('auth')}return r.json()})}
function showLogin(){$('app').className='hide';$('login').className='panel';$('logout').style.display='none'}
function doLogin(){fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin:$('pin').value})}).then(function(r){return r.json().then(function(j){return [r.status,j]})}).then(function(x){
  if(x[0]===200){$('login').className='panel hide';start()}else $('lerr').textContent=x[1].error||'Wrong PIN'})}
function logout(){fetch('/api/admin/logout',{method:'POST'}).then(function(){location.reload()})}
var TABS=[['qr','QR codes'],['att','Attendance'],['cas','New workers'],['lab','Workers'],['xl','Excel link']];
function tab(k){document.querySelectorAll('.pn').forEach(function(e){e.className='pn hide'});$('p_'+k).className='pn';
  document.querySelectorAll('#tabs button').forEach(function(b){b.className=b.dataset.k===k?'on':''});
  if(k==='att')loadAtt();if(k==='cas')loadCas();if(k==='lab')loadLab();if(k==='xl')loadX();if(k==='qr')loadSess()}
function today(){var d=new Date(Date.now()+3*3600e3);return d.toISOString().slice(0,10)}
function start(){$('app').className='';$('logout').style.display='';
  $('tabs').innerHTML=TABS.map(function(t){return '<button data-k="'+t[0]+'" onclick="tab(\\''+t[0]+'\\')">'+t[1]+'</button>'}).join('');
  $('qdate').value=today();$('adate').value=today();$('qdate').onchange=loadSess;
  try{var s=JSON.parse(localStorage.getItem('rc_sup')||'{}');window.supMap=s}catch(e){window.supMap={}}
  $('site').onchange=function(){$('sup').value=supMap[$('site').value.toLowerCase()]||$('sup').value};
  tab('qr')}
function gen(){var site=$('site').value.trim();if(!site){alert('Type the site name');return}
  var sp=$('sup').value.replace(/\\D/g,'');if(sp){supMap[site.toLowerCase()]=sp;localStorage.setItem('rc_sup',JSON.stringify(supMap))}
  api('/api/admin/session',{site:site,date:$('qdate').value}).then(function(r){if(r.error){alert(r.error);return}loadSess();showQR(r.token,r.site,r.date)})}
function loadSess(){api('/api/admin/sessions?date='+$('qdate').value).then(function(r){
  $('sites').innerHTML=r.sites.map(function(s){return '<option value="'+esc(s)+'">'}).join('');
  $('sessions').innerHTML=r.list.length?'<table class="t"><tr><th>Site</th><th>Date</th><th>Status</th><th>Scanned</th><th></th></tr>'+r.list.map(function(s){
   return '<tr><td><b>'+esc(s.site)+'</b></td><td>'+esc(s.date)+'</td><td>'+(s.open?'<span class="pill g">open until '+esc(s.until)+'</span>':'<span class="pill r">closed '+esc(s.until)+'</span>')+'</td><td><b>'+s.count+'</b></td><td style="white-space:nowrap">'+
   '<button class="b sm" onclick="showQR(\\''+s.token+'\\',\\''+esc(s.site).replace(/\\'/g,'')+'\\',\\''+s.date+'\\')">Show QR</button> '+
   '<button class="b g sm" onclick="wa(\\''+s.token+'\\',\\''+encodeURIComponent(s.site)+'\\',\\''+s.date+'\\',\\''+esc(s.until)+'\\')">WhatsApp</button> '+
   '<button class="b o sm" onclick="reopen(\\''+encodeURIComponent(s.site)+'\\',\\''+s.date+'\\')">Re-open 8h</button></td></tr>'}).join('')+'</table>':'<div class="muted">No QR generated for this date yet.</div>'})}
function showQR(tok,site,date){var u=location.origin+'/scan?t='+tok;$('mt').textContent=site+' · '+date.split('-').reverse().join('/');RCQRdraw($('mc'),u,520);
  $('mu').innerHTML='Supervisor page: <code>'+esc(location.origin+'/q/'+tok)+'</code>';$('modal').style.display='flex'}
function reopen(site,date){api('/api/admin/session',{site:decodeURIComponent(site),date:date,reopen:true}).then(loadSess)}
function wa(tok,site,date,until){site=decodeURIComponent(site);var n=(supMap[site.toLowerCase()]||$('sup').value||'').replace(/\\D/g,'');if(n.length===8)n='965'+n;
  var msg='RollCall ✅\\n'+site+' · '+date.split('-').reverse().join('/')+'\\nAfter TBT open this link and show the QR code to the workers (valid until '+until+'):\\n'+location.origin+'/q/'+tok;
  window.open('https://wa.me/'+n+'?text='+encodeURIComponent(msg),'_blank')}
var ATT=[];
function loadAtt(){api('/api/admin/attendance?date='+$('adate').value).then(function(r){ATT=r.list;renderAtt()})}
function renderAtt(){var q=$('asearch').value.toLowerCase();var L=ATT.filter(function(a){return !q||(a.name+a.phone+a.site).toLowerCase().indexOf(q)>-1});
  var by={};ATT.forEach(function(a){by[a.site]=(by[a.site]||0)+1});$('asum').textContent='Total '+ATT.length+'  ·  '+Object.keys(by).map(function(k){return k+': '+by[k]}).join('  ·  ');
  $('atable').innerHTML='<tr><th>Time</th><th>Site</th><th>Name</th><th>Phone</th><th>Team</th><th></th><th></th></tr>'+L.map(function(a){return '<tr><td>'+esc(a.time)+'</td><td>'+esc(a.site)+'</td><td>'+esc(a.name)+'</td><td>'+esc(a.phone)+'</td><td>'+esc(a.team)+'</td><td>'+(a.confirmed?'':'<span class="pill o">new – unconfirmed</span>')+'</td><td><button class="b r sm" onclick="delAtt('+a.id+')">Remove</button></td></tr>'}).join('')}
function delAtt(id){if(confirm('Remove this attendance entry?'))api('/api/admin/attendance/delete',{id:id}).then(loadAtt)}
function loadCas(){api('/api/admin/casuals').then(function(r){$('cas').innerHTML=r.list.length?r.list.map(function(c,i){return '<div class="panel" style="background:#fff9ec"><div class="row"><div><label>Phone</label><b>'+esc(c.phone)+'</b><div class="muted">'+esc(c.site)+' · '+esc(c.date)+'</div></div><div><label>Name</label><input id="cn'+i+'" value="'+esc(c.name)+'"></div><div><label>Civil ID</label><input id="cc'+i+'" value="'+esc(c.civil_id||'')+'"></div><div><label>Team</label><select id="ct'+i+'"><option'+(c.team==='SANJEEV'?' selected':'')+'>SANJEEV</option><option'+(c.team==='FOREMAN'?' selected':'')+'>FOREMAN</option></select></div></div><div style="margin-top:10px"><button class="b g" onclick="casOk('+i+',\\''+c.phone+'\\')">Confirm</button> <button class="b r" onclick="casNo(\\''+c.phone+'\\')">Reject</button></div></div>'}).join(''):'<div class="muted">Nothing waiting.</div>'})}
function casOk(i,p){api('/api/admin/casual/confirm',{phone:p,name:$('cn'+i).value,civil_id:$('cc'+i).value,team:$('ct'+i).value}).then(loadCas)}
function casNo(p){if(confirm('Reject and delete this worker and his attendance?'))api('/api/admin/casual/reject',{phone:p}).then(loadCas)}
var LAB=[];
function loadLab(){api('/api/admin/labourers').then(function(r){LAB=r.list;renderLab()})}
function renderLab(){var q=$('lsearch').value.toLowerCase();var L=LAB.filter(function(a){return !q||(a.name+a.phone+(a.civil_id||'')).toLowerCase().indexOf(q)>-1});$('lcount').textContent=LAB.length+' workers ('+LAB.filter(function(x){return x.is_active}).length+' active)';
  $('ltable').innerHTML='<tr><th>Phone</th><th>Name</th><th>Civil ID</th><th>Team</th><th>Type</th><th></th></tr>'+L.map(function(a){return '<tr><td>'+esc(a.phone)+'</td><td>'+esc(a.name)+'</td><td>'+esc(a.civil_id||'')+'</td><td>'+esc(a.team)+'</td><td>'+(a.is_casual?'casual':'regular')+(a.confirmed?'':' <span class="pill o">unconfirmed</span>')+'</td><td><button class="b sm '+(a.is_active?'s':'g')+'" onclick="act(\\''+a.phone+'\\','+(a.is_active?0:1)+')">'+(a.is_active?'Deactivate':'Activate')+'</button></td></tr>'}).join('')}
function act(p,v){api('/api/admin/labourer',{phone:p,is_active:v}).then(loadLab)}
function doImport(){api('/api/admin/labourers/import',{text:$('imp').value}).then(function(r){$('impmsg').textContent=r.error||('Imported '+r.imported+' workers'+(r.skipped?(', skipped '+r.skipped+' lines'):''));if(!r.error){$('imp').value='';loadLab()}})}
function loadX(){api('/api/admin/exporturl').then(function(r){$('xurl').textContent=r.url})}
function copyX(){navigator.clipboard.writeText($('xurl').textContent);alert('Copied')}
fetch('/api/admin/ping').then(function(r){if(r.status===200)start();else showLogin()});
</script></body></html>`;
}
