import { QR_JS } from './qrbundle.js';

const CSS = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Arabic","Noto Sans Devanagari","Noto Nastaliq Urdu",Arial,sans-serif;background:#eef0f4;color:#16181d}
.top{background:linear-gradient(180deg,#e8202f,#a80f1c);color:#fff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 2px 10px #0003;position:sticky;top:0;z-index:5}
.top b{font-size:19px;letter-spacing:.4px}
.langs{display:flex;gap:5px}
.langs button{border:0;border-radius:9px;padding:7px 9px;font-size:13px;font-weight:800;background:#ffffff33;color:#fff}
.langs button.on{background:#fff;color:#a80f1c}
.wrap{max-width:600px;margin:0 auto;padding:14px}
.card{background:#fff;border-radius:18px;padding:18px 16px;box-shadow:0 2px 10px #00000014;margin-bottom:14px}
.card h2{margin:4px 0 12px;font-size:21px}
.btn{width:100%;border:0;border-radius:16px;padding:17px;font-size:20px;font-weight:800;color:#fff;background:linear-gradient(180deg,#f0323f,#b3121f);box-shadow:0 4px 0 #7d0b15,0 6px 14px #b3121f44;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;margin-top:10px}
.btn:active{transform:translateY(2px);box-shadow:0 2px 0 #7d0b15}
.btn.g{background:linear-gradient(180deg,#25c268,#12833f);box-shadow:0 4px 0 #0b5c2c}
.btn.s{background:linear-gradient(180deg,#8b95a6,#5b6474);box-shadow:0 4px 0 #3f4653}
.btn.o{background:linear-gradient(180deg,#ffa726,#e07a1f);box-shadow:0 4px 0 #a85a00}
.btn.sm{padding:10px;font-size:15px;border-radius:11px;width:auto;display:inline-flex;margin:3px}
.sitebtn{font-size:25px;padding:28px 16px;margin-bottom:12px}
input,select,textarea{width:100%;font-size:18px;padding:13px;border:2px solid #ccd3de;border-radius:12px;font-family:inherit;background:#fff}
input.big{font-size:32px;text-align:center;letter-spacing:3px;direction:ltr;border:3px solid #b3121f}
label{display:block;font-size:13px;font-weight:700;color:#5b6474;margin:10px 0 4px}
.ico{font-size:76px;line-height:1;text-align:center}
.nm{font-size:25px;font-weight:800;text-align:center;margin:8px 0}
.sub{color:#5b6474;font-size:15px;text-align:center}
.teams{display:flex;gap:10px;margin-top:6px}
.teams button{flex:1;padding:18px 8px;border-radius:14px;border:3px solid #ccd3de;background:#fff;font-size:17px;font-weight:800}
.teams button.on{border-color:#b3121f;background:#ffe9eb;color:#a80f1c}
.ok{background:#e7f8ee}.warn{background:#fff5e3}.bad{background:#fdeaea}.blue{background:#eaf1fb}
.hide{display:none}
.chips{display:flex;gap:8px;margin-bottom:12px}
.chip{flex:1;background:#fff;border-radius:13px;padding:10px;text-align:center;box-shadow:0 1px 4px #0001}
.chip small{display:block;color:#5b6474;font-size:12px}
.chip b{font-size:18px}
table{width:100%;border-collapse:collapse;font-size:15px}
td,th{padding:8px 6px;border-bottom:1px solid #e6eaf1;text-align:start}
th{background:#16181d;color:#fff;position:sticky;top:0}
.pill{display:inline-block;border-radius:20px;padding:3px 10px;font-size:12px;font-weight:800}
.pill.g{background:#d8f5e4;color:#12833f}.pill.r{background:#fde0e0;color:#b3121f}.pill.o{background:#ffe8cc;color:#a85a00}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.tabs button{border:0;border-radius:11px;padding:11px 14px;font-size:15px;font-weight:800;background:#dde3ec;color:#16181d}
.tabs button.on{background:linear-gradient(180deg,#f0323f,#b3121f);color:#fff}
#qr{display:block;margin:8px auto;width:min(84vw,420px);height:auto;image-rendering:pixelated;background:#fff;border-radius:10px}
#modal{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center;z-index:20}
#modal .box{background:#fff;border-radius:18px;padding:18px;text-align:center;max-width:94vw}
#modal canvas{width:min(80vw,400px);height:auto;image-rendering:pixelated}
code{background:#eef0f4;padding:3px 7px;border-radius:6px;word-break:break-all;font-size:13px}
.muted{color:#5b6474;font-size:13px}
`;

const T = {
  en: { site: 'SITE', date: 'DATE', title: 'Type your phone number', ph: 'Phone number', btn: 'SUBMIT', ok: 'Attendance marked', already: 'Already marked today', closed: 'Attendance closed', invalid: 'Wrong or old QR', bad: 'Check the number', net: 'No internet. Try again.', neww: 'NEW WORKER', nm: 'Your name', nat: 'Nationality', team: 'Team', t1: 'Sanjeev', t2: 'Foreman', save: 'SUBMIT', pend: 'Waiting for office approval', login: 'Login', phone: 'Your phone number', pick: 'SELECT YOUR SITE', qr: 'Show QR', present: 'Present', ot: 'Mark OT', hours: 'OT hours', sent: 'Sent for approval', valid: 'Valid until', closedat: 'Closed', back: 'Back', none: 'Nobody yet', markot: 'Tap a worker to add OT' },
  ar: { site: 'الموقع', date: 'التاريخ', title: 'اكتب رقم هاتفك', ph: 'رقم الهاتف', btn: 'إرسال', ok: 'تم تسجيل الحضور', already: 'مسجل مسبقاً اليوم', closed: 'التسجيل مغلق', invalid: 'رمز QR خاطئ أو قديم', bad: 'تحقق من الرقم', net: 'لا يوجد إنترنت', neww: 'عامل جديد', nm: 'اسمك', nat: 'الجنسية', team: 'الفريق', t1: 'سانجيف', t2: 'فورمان', save: 'إرسال', pend: 'بانتظار موافقة المكتب', login: 'دخول', phone: 'رقم هاتفك', pick: 'اختر موقعك', qr: 'عرض QR', present: 'الحاضرون', ot: 'تسجيل إضافي', hours: 'ساعات إضافية', sent: 'أُرسل للموافقة', valid: 'صالح حتى', closedat: 'مغلق', back: 'رجوع', none: 'لا يوجد أحد', markot: 'اضغط على العامل لإضافة إضافي' },
  hi: { site: 'साइट', date: 'तारीख', title: 'अपना फ़ोन नंबर लिखें', ph: 'फ़ोन नंबर', btn: 'जमा करें', ok: 'हाज़िरी लग गई', already: 'आज पहले से लगी है', closed: 'हाज़िरी बंद है', invalid: 'गलत या पुराना QR', bad: 'नंबर जाँचें', net: 'इंटरनेट नहीं है', neww: 'नया कर्मचारी', nm: 'आपका नाम', nat: 'राष्ट्रीयता', team: 'टीम', t1: 'संजीव', t2: 'फ़ोरमैन', save: 'जमा करें', pend: 'ऑफ़िस की मंज़ूरी बाकी', login: 'लॉगिन', phone: 'आपका फ़ोन नंबर', pick: 'अपनी साइट चुनें', qr: 'QR दिखाएँ', present: 'उपस्थित', ot: 'ओटी दर्ज करें', hours: 'ओटी घंटे', sent: 'मंज़ूरी के लिए भेजा', valid: 'मान्य तक', closedat: 'बंद', back: 'वापस', none: 'अभी कोई नहीं', markot: 'ओटी जोड़ने के लिए नाम दबाएँ' },
  ur: { site: 'سائٹ', date: 'تاریخ', title: 'اپنا فون نمبر لکھیں', ph: 'فون نمبر', btn: 'جمع کرائیں', ok: 'حاضری لگ گئی', already: 'آج پہلے سے لگی ہے', closed: 'حاضری بند ہے', invalid: 'غلط یا پرانا QR', bad: 'نمبر چیک کریں', net: 'انٹرنیٹ نہیں', neww: 'نیا ورکر', nm: 'آپ کا نام', nat: 'قومیت', team: 'ٹیم', t1: 'سنجیو', t2: 'فورمین', save: 'جمع کرائیں', pend: 'دفتر کی منظوری باقی', login: 'لاگ ان', phone: 'آپ کا فون نمبر', pick: 'اپنی سائٹ منتخب کریں', qr: 'QR دکھائیں', present: 'حاضر', ot: 'او ٹی درج کریں', hours: 'او ٹی گھنٹے', sent: 'منظوری کے لیے بھیجا', valid: 'درست تک', closedat: 'بند', back: 'واپس', none: 'ابھی کوئی نہیں', markot: 'او ٹی کے لیے نام دبائیں' }
};

const NATS = [['India', '🇮🇳 India'], ['Pakistan', '🇵🇰 Pakistan'], ['Bangladesh', '🇧🇩 Bangladesh'], ['Nepal', '🇳🇵 Nepal'], ['Sri Lanka', '🇱🇰 Sri Lanka'], ['Egypt', '🇪🇬 Egypt'], ['Saudi', '🇸🇦 Saudi'], ['Kuwait', '🇰🇼 Kuwait'], ['Philippines', '🇵🇭 Philippines'], ['Other', '🌍 Other']];

const LANGBAR = `<div class="langs"><button data-l="en">EN</button><button data-l="ar">ع</button><button data-l="hi">हि</button><button data-l="ur">اردو</button></div>`;

const UTIL = `
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fd(d){return d?d.split('-').reverse().join('/'):''}
var lang=localStorage.getItem('rc_lang')||(/^ar/.test(navigator.language)?'ar':/^hi/.test(navigator.language)?'hi':/^ur/.test(navigator.language)?'ur':'en');
function setDir(){document.documentElement.lang=lang;document.documentElement.dir=(lang==='ar'||lang==='ur')?'rtl':'ltr';
 var b=document.querySelectorAll('.langs button');for(var i=0;i<b.length;i++)b[i].className=b[i].dataset.l===lang?'on':'';}
function bindLangs(cb){var b=document.querySelectorAll('.langs button');for(var i=0;i<b.length;i++)(function(x){x.onclick=function(){lang=x.dataset.l;localStorage.setItem('rc_lang',lang);setDir();cb()}})(b[i]);}
function post(u,b){return fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json()})}
function get(u){return fetch(u).then(function(r){return r.json()})}
`;

export function scanPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷 RollCall</b>${LANGBAR}</div>
<div class="wrap">
<div class="chips"><div class="chip"><small id="lS"></small><b id="vS">…</b></div><div class="chip"><small id="lD"></small><b id="vD">…</b></div></div>
<div id="view"></div></div>
<script>${UTIL}
var TT=${JSON.stringify(T)},NATS=${JSON.stringify(NATS)};
var tok=new URLSearchParams(location.search).get('t')||'',info=null,state='form',res=null,team='FOREMAN',phone='',nat='';
function render(){var t=TT[lang];setDir();$('lS').textContent='📍 '+t.site;$('lD').textContent='📅 '+t.date;
$('vS').textContent=info&&info.site?info.site:'…';$('vD').textContent=info&&info.date?fd(info.date):'…';
var h='';
if(state==='invalid')h='<div class="card bad"><div class="ico">⛔</div><h2 style="text-align:center">'+t.invalid+'</h2></div>';
else if(state==='closed')h='<div class="card"><div class="ico">⏰</div><h2 style="text-align:center">'+t.closed+'</h2></div>';
else if(state==='ok')h='<div class="card ok"><div class="ico">✅</div><h2 style="text-align:center">'+t.ok+'</h2><div class="nm">'+esc(res.name)+'</div><div class="sub">🕐 '+esc(res.time)+'</div>'+(res.pending?'<div class="sub">⏳ '+t.pend+'</div>':'')+'</div>';
else if(state==='already')h='<div class="card blue"><div class="ico">☑️</div><h2 style="text-align:center">'+t.already+'</h2><div class="nm">'+esc(res.name)+'</div><div class="sub">🕐 '+esc(res.time)+'</div></div>';
else if(state==='unknown'){
 h='<div class="card"><div class="ico">🆕👤</div><h2 style="text-align:center">'+t.neww+'</h2><div class="nm" dir="ltr">'+esc(phone)+'</div>'+
 '<label>👤 '+t.nm+'</label><input id="wn" maxlength="60">'+
 '<label>🌍 '+t.nat+'</label><select id="nt"><option value="">—</option>'+NATS.map(function(n){return '<option value="'+n[0]+'">'+n[1]+'</option>'}).join('')+'</select>'+
 '<label>👥 '+t.team+'</label><div class="teams"><button data-t="SANJEEV" class="'+(team==='SANJEEV'?'on':'')+'">🧱 '+t.t1+'</button><button data-t="FOREMAN" class="'+(team==='FOREMAN'?'on':'')+'">👷 '+t.t2+'</button></div>'+
 '<button class="btn g" id="sv">✅ '+t.save+'</button></div>';
}else{
 h='<div class="card"><div class="ico">📱</div><h2 style="text-align:center">'+t.title+'</h2><input class="big" id="ph" type="tel" inputmode="numeric" placeholder="'+t.ph+'" value="'+esc(phone)+'">'+
 (state==='bad'?'<div class="sub" style="color:#b3121f;margin-top:8px">⚠️ '+t.bad+'</div>':'')+(state==='net'?'<div class="sub" style="color:#b3121f;margin-top:8px">📡 '+t.net+'</div>':'')+
 '<button class="btn" id="go">✅ '+t.btn+'</button></div>';
}
$('view').innerHTML=h;
if($('ph')){$('ph').focus();$('ph').onkeydown=function(e){if(e.key==='Enter')send()};$('go').onclick=send}
if($('sv')){$('sv').onclick=reg;var tb=document.querySelectorAll('.teams button');for(var i=0;i<tb.length;i++)(function(x){x.onclick=function(){team=x.dataset.t;var n=$('wn').value,v=$('nt').value;render();$('wn').value=n;$('nt').value=v}})(tb[i]);}
}
function handle(r){res=r;phone=r.phone||phone;state=r.status==='ok'?'ok':r.status==='already'?'already':r.status==='unknown'?'unknown':r.status==='closed'?'closed':r.status==='invalid'?'invalid':'bad';if(state==='ok'&&navigator.vibrate)navigator.vibrate(250);render()}
function send(){phone=$('ph').value;$('go').disabled=true;post('/api/scan',{t:tok,phone:phone}).then(handle).catch(function(){state='net';render()})}
function reg(){var n=$('wn').value.trim();if(n.length<2){$('wn').focus();return}post('/api/register',{t:tok,phone:phone,name:n,team:team,nationality:$('nt').value}).then(handle).catch(function(){state='net';render()})}
bindLangs(render);setDir();render();
get('/api/info?t='+encodeURIComponent(tok)).then(function(r){info=r;if(r.status==='invalid')state='invalid';else if(r.status==='closed')state='closed';render()}).catch(render);
</script></body></html>`;
}

export function supervisorPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷‍♂️ RollCall</b>${LANGBAR}</div>
<div class="wrap"><div id="view"></div></div>
<div id="modal"><div class="box"><div id="mt" style="font-weight:800;font-size:19px;margin-bottom:8px"></div><input id="mh" type="number" step="0.5" min="0" max="12" class="big" placeholder="0"><button class="btn g" id="mok">✅ OK</button><button class="btn s" id="mno">✖</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TT=${JSON.stringify(T)};
var tok=decodeURIComponent(location.pathname.split('/')[2]||'');
var me=null,site=null,rows=[],tab='qr',sess=null;
function t(){return TT[lang]}
function render(){setDir();var h='';
if(tok){qrMode();return}
if(!me){h='<div class="card"><div class="ico">👷‍♂️</div><h2 style="text-align:center">'+t().login+'</h2><label>📱 '+t().phone+'</label><input class="big" id="lp" type="tel" inputmode="numeric"><button class="btn" id="lb">🔑 '+t().login+'</button><div id="le" class="sub" style="color:#b3121f"></div></div>'}
else if(!site){h='<div class="card"><div class="ico">🏗️📍</div><h2 style="text-align:center">'+t().pick+'</h2><div class="sub">👤 '+esc(me.name)+'</div></div>'+me.sites.map(function(s){return '<button class="btn sitebtn" data-site="'+esc(s)+'">🏗️ '+esc(s)+'</button>'}).join('')}
else{
 h='<div class="chips"><div class="chip"><small>📍 '+t().site+'</small><b>'+esc(site)+'</b></div><div class="chip"><small>👤</small><b style="font-size:14px">'+esc(me.name)+'</b></div></div>'+
 '<div class="tabs"><button data-tab="qr" class="'+(tab==='qr'?'on':'')+'">🎫 '+t().qr+'</button><button data-tab="list" class="'+(tab==='list'?'on':'')+'">📋 '+t().present+' ('+rows.length+')</button><button data-tab="ot" class="'+(tab==='ot'?'on':'')+'">⏰💰 '+t().ot+'</button></div>';
 if(tab==='qr')h+='<div class="card" id="qc"><div class="ico">🎫</div><canvas id="qr"></canvas><div class="sub" id="vs"></div></div>';
 else if(tab==='list')h+='<div class="card"><table><tbody>'+(rows.length?rows.map(function(r,i){return '<tr><td>'+(i+1)+'</td><td>'+esc(r.name)+(r.confirmed?'':' ⏳')+'</td><td>'+esc(r.time)+'</td></tr>'}).join(''):'<tr><td class="sub">'+t().none+'</td></tr>')+'</tbody></table></div>';
 else h+='<div class="card"><div class="sub">'+t().markot+'</div></div>'+rows.map(function(r){return '<button class="btn o" data-ot="'+esc(r.phone)+'" data-nm="'+esc(r.name)+'">⏰ '+esc(r.name)+(r.ot_hours?' ('+r.ot_hours+'h)':'')+'</button>'}).join('');
 h+='<button class="btn s" id="bk">⬅️ '+t().back+'</button>';
}
$('view').innerHTML=h;bind();
}
function bind(){
if($('lb'))$('lb').onclick=function(){post('/api/supervisor/login',{phone:$('lp').value}).then(function(r){if(r.error){$('le').textContent='⚠️ '+r.error;return}me=r;render()})};
var sb=document.querySelectorAll('[data-site]');for(var i=0;i<sb.length;i++)(function(x){x.onclick=function(){site=x.dataset.site;post('/api/supervisor/session',{phone:me.phone,site:site}).then(function(r){sess=r;load()})}})(sb[i]);
var tb=document.querySelectorAll('[data-tab]');for(var j=0;j<tb.length;j++)(function(x){x.onclick=function(){tab=x.dataset.tab;render()}})(tb[j]);
var ob=document.querySelectorAll('[data-ot]');for(var k=0;k<ob.length;k++)(function(x){x.onclick=function(){openOT(x.dataset.ot,x.dataset.nm)}})(ob[k]);
if($('bk'))$('bk').onclick=function(){site=null;sess=null;render()};
if(tab==='qr'&&sess&&$('qr')){try{RCQRdraw($('qr'),location.origin+'/scan?t='+sess.token,520)}catch(e){} $('vs').innerHTML=sess.until?'✅ '+t().valid+' <b>'+esc(sess.until)+'</b>':''}
}
function load(){get('/api/supervisor/dashboard?phone='+encodeURIComponent(me.phone)+'&site='+encodeURIComponent(site)).then(function(r){rows=r.attendance||[];render()})}
var otPhone=null;
function openOT(p,n){otPhone=p;$('mt').textContent='⏰ '+n;$('mh').value='';$('modal').style.display='flex'}
$('mok').onclick=function(){var h=parseFloat($('mh').value);if(!(h>0))return;$('modal').style.display='none';
post('/api/supervisor/ot',{supervisor_phone:me.phone,phone:otPhone,site:site,ot_hours:h}).then(function(){alert('✅ '+t().sent);load()})};
$('mno').onclick=function(){$('modal').style.display='none'};
function qrMode(){get('/api/live?t='+encodeURIComponent(tok)).then(function(r){
if(r.status==='invalid'){$('view').innerHTML='<div class="card bad"><div class="ico">⛔</div><h2 style="text-align:center">'+t().invalid+'</h2></div>';return}
$('view').innerHTML='<div class="chips"><div class="chip"><small>📍 '+t().site+'</small><b>'+esc(r.site)+'</b></div><div class="chip"><small>📅 '+t().date+'</small><b>'+fd(r.date)+'</b></div></div>'+
'<div class="card"><canvas id="qr"></canvas><div class="sub">'+(r.open?'✅ '+t().valid+' <b>'+esc(r.until)+'</b>':'⏰ '+t().closedat)+'</div></div>'+
'<div class="card"><h2>📋 '+t().present+': '+r.list.length+'</h2><table><tbody>'+r.list.map(function(x,i){return '<tr><td>'+(r.list.length-i)+'</td><td>'+esc(x.name)+(x.pending?' ⏳':'')+'</td><td>'+esc(x.time)+'</td></tr>'}).join('')+'</tbody></table></div>';
try{RCQRdraw($('qr'),location.origin+'/scan?t='+tok,520)}catch(e){}})}
bindLangs(function(){render()});setDir();render();
if(tok)setInterval(qrMode,15000);else setInterval(function(){if(me&&site)load()},15000);
try{if(navigator.wakeLock)navigator.wakeLock.request('screen')}catch(e){}
</script></body></html>`;
}

export function adminPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall Admin</title><style>${CSS}.wrap{max-width:1100px}</style></head><body>
<div class="top"><b>👑 RollCall Admin</b><button class="btn s sm hide" id="lo">🚪 Logout</button></div>
<div class="wrap">
<div id="login" class="card hide" style="max-width:360px;margin:40px auto"><div class="ico">🔐</div><h2 style="text-align:center">Admin PIN</h2><input id="pin" class="big" type="password" inputmode="numeric"><button class="btn g" id="li">🔑 Enter</button><div id="lerr" class="sub" style="color:#b3121f"></div></div>
<div id="app" class="hide"><div class="tabs" id="tabs"></div><div id="panel"></div></div>
</div>
<div id="modal"><div class="box"><div id="mt" style="font-weight:800;font-size:19px;margin-bottom:8px"></div><canvas id="mc"></canvas><div id="mu" class="muted" style="margin-top:8px"></div><button class="btn s" id="mx">✖ Close</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TABS=[['sites','🏗️ Sites'],['qr','🎫 QR'],['att','📋 Attendance'],['app','⏳ Approvals'],['lab','👷 Workers'],['staff','👔 Staff'],['veh','🚚 Vehicles'],['xl','📊 Excel'],['lock','🔒 Lock']];
var cur='sites',DATA={};
function today(){return new Date(Date.now()+3*3600e3).toISOString().slice(0,10)}
function api(p,b){return fetch(p,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){if(r.status===401){showLogin();throw 0}return r.json()})}
function showLogin(){$('app').className='hide';$('login').className='card';$('lo').className='btn s sm hide'}
function start(){$('login').className='card hide';$('app').className='';$('lo').className='btn s sm';
$('tabs').innerHTML=TABS.map(function(t){return '<button data-k="'+t[0]+'">'+t[1]+'</button>'}).join('');
var b=$('tabs').querySelectorAll('button');for(var i=0;i<b.length;i++)(function(x){x.onclick=function(){go(x.dataset.k)}})(b[i]);go('sites')}
function go(k){cur=k;var b=$('tabs').querySelectorAll('button');for(var i=0;i<b.length;i++)b[i].className=b[i].dataset.k===k?'on':'';$('panel').innerHTML='<div class="card"><div class="ico">⏳</div></div>';LOAD[k]()}
$('mx').onclick=function(){$('modal').style.display='none'};
$('lo').onclick=function(){api('/api/admin/logout',{}).then(function(){location.reload()})};
$('li').onclick=function(){api('/api/admin/login',{pin:$('pin').value}).then(function(r){if(r.error)$('lerr').textContent='⚠️ '+r.error;else start()}).catch(function(){})};
function showQR(tok,site){$('mt').textContent='🏗️ '+site;RCQRdraw($('mc'),location.origin+'/scan?t='+tok,520);
$('mu').innerHTML='👷‍♂️ Supervisor link:<br><code>'+esc(location.origin+'/q/'+tok)+'</code><br><br>📱 All supervisors: <code>'+esc(location.origin+'/q/')+'</code>';$('modal').style.display='flex'}
var LOAD={};
LOAD.sites=function(){api('/api/admin/sites').then(function(r){DATA.sites=r.list;
$('panel').innerHTML='<div class="card"><h2>🏗️➕ Create site</h2><label>Site name (= Excel tab)</label><input id="sn"><label>📍 Location</label><input id="sl"><button class="btn g" id="sb">✅ Create</button></div>'+
'<div class="card"><h2>🏗️ Sites ('+r.list.length+')</h2><table><tbody>'+r.list.map(function(s){return '<tr><td><b>'+esc(s.name)+'</b><div class="muted">'+esc(s.location||'')+'</div></td><td>'+(s.is_active?'<span class="pill g">active</span>':'<span class="pill r">off</span>')+'</td><td><button class="btn sm s" data-tg="'+s.id+'" data-v="'+(s.is_active?0:1)+'">'+(s.is_active?'🚫 Off':'✅ On')+'</button></td></tr>'}).join('')+'</tbody></table></div>';
$('sb').onclick=function(){api('/api/admin/site/upsert',{name:$('sn').value,location:$('sl').value}).then(LOAD.sites)};
var b=$('panel').querySelectorAll('[data-tg]');for(var i=0;i<b.length;i++)(function(x){x.onclick=function(){api('/api/admin/site/toggle',{id:Number(x.dataset.tg),is_active:Number(x.dataset.v)}).then(LOAD.sites)}})(b[i]);
})};
LOAD.qr=function(){api('/api/admin/sites').then(function(s){
$('panel').innerHTML='<div class="card"><h2>🎫 Generate QR</h2><label>🏗️ Site</label><select id="qs">'+s.list.map(function(x){return '<option>'+esc(x.name)+'</option>'}).join('')+'</select><label>📅 Date</label><input id="qd" type="date" value="'+today()+'"><button class="btn g" id="qg">🎫 Generate</button></div><div class="card" id="ql"></div>';
$('qg').onclick=function(){api('/api/admin/session',{site:$('qs').value,date:$('qd').value}).then(function(r){if(r.error)return alert(r.error);showQR(r.token,r.site);LOAD.qr()})};
api('/api/admin/sessions?date='+today()).then(function(r){$('ql').innerHTML='<h2>📅 Today</h2><table><tbody>'+(r.list.length?r.list.map(function(x){return '<tr><td><b>'+esc(x.site)+'</b></td><td>'+(x.open?'<span class="pill g">open</span>':'<span class="pill r">closed</span>')+'</td><td>👷 '+x.count+'</td><td><button class="btn sm" data-q="'+esc(x.token)+'" data-s="'+esc(x.site)+'">🎫</button></td></tr>'}).join(''):'<tr><td class="muted">None yet</td></tr>')+'</tbody></table>';
var b=$('ql').querySelectorAll('[data-q]');for(var i=0;i<b.length;i++)(function(x){x.onclick=function(){showQR(x.dataset.q,x.dataset.s)}})(b[i]);});
})};
LOAD.att=function(){$('panel').innerHTML='<div class="card"><label>📅 Date</label><input id="ad" type="date" value="'+today()+'"><div id="at"></div></div>';
function L(){api('/api/admin/attendance?date='+$('ad').value).then(function(r){
$('at').innerHTML='<div class="muted">Total '+r.list.length+'</div><table><thead><tr><th>🕐</th><th>🏗️</th><th>👤</th><th>👥</th><th>⏰</th></tr></thead><tbody>'+r.list.map(function(a){return '<tr><td>'+esc(a.time)+'</td><td>'+esc(a.site)+'</td><td>'+esc(a.name)+(a.confirmed?'':' ⏳')+'</td><td>'+esc(a.team)+'</td><td>'+(a.ot_hours?a.ot_hours+'h':'—')+'</td></tr>'}).join('')+'</tbody></table>'})}
$('ad').onchange=L;L()};
LOAD.app=function(){Promise.all([api('/api/admin/casuals'),api('/api/admin/ot?status=pending')]).then(function(x){
var cas=x[0].list,ot=x[1].list;
$('panel').innerHTML='<div class="card"><h2>🆕👤 New workers ('+cas.length+')</h2>'+(cas.length?cas.map(function(c,i){return '<div class="card warn"><b dir="ltr">'+esc(c.phone)+'</b><div class="muted">🏗️ '+esc(c.site)+' · '+esc(c.date||'')+'</div><label>👤 Name</label><input id="cn'+i+'" value="'+esc(c.name)+'"><label>🪪 Civil ID</label><input id="cc'+i+'"><label>👥 Team</label><select id="ct'+i+'"><option'+(c.team==='SANJEEV'?' selected':'')+'>SANJEEV</option><option'+(c.team==='FOREMAN'?' selected':'')+'>FOREMAN</option></select><button class="btn g" data-ok="'+esc(c.phone)+'" data-i="'+i+'">✅ Approve</button><button class="btn s" data-no="'+esc(c.phone)+'">🚫 Deny</button></div>'}).join(''):'<div class="muted">Nothing pending 🎉</div>')+'</div>'+
'<div class="card"><h2>⏰💰 Overtime ('+ot.length+')</h2>'+(ot.length?ot.map(function(o){return '<div class="card blue"><b>'+(esc(o.labourer_name)||'🚜 Equipment')+'</b><div class="muted">🏗️ '+esc(o.site)+' · 📅 '+esc(o.date)+' · ➕ '+o.ot_hours+'h</div><div class="muted">👷‍♂️ by '+esc(o.marked_by)+'</div><button class="btn g" data-otok="'+o.id+'">✅ Approve</button><button class="btn s" data-otno="'+o.id+'">🚫 Deny</button></div>'}).join(''):'<div class="muted">Nothing pending 🎉</div>')+'</div>';
var q=function(sel,fn){var b=$('panel').querySelectorAll(sel);for(var i=0;i<b.length;i++)(function(x){x.onclick=function(){fn(x)}})(b[i])};
q('[data-ok]',function(x){var i=x.dataset.i;api('/api/admin/casual/confirm',{phone:x.dataset.ok,name:$('cn'+i).value,civil_id:$('cc'+i).value,team:$('ct'+i).value}).then(LOAD.app)});
q('[data-no]',function(x){api('/api/admin/casual/reject',{phone:x.dataset.no}).then(LOAD.app)});
q('[data-otok]',function(x){api('/api/admin/ot/decide',{id:Number(x.dataset.otok),approve:1}).then(LOAD.app)});
q('[data-otno]',function(x){api('/api/admin/ot/decide',{id:Number(x.dataset.otno),approve:0}).then(LOAD.app)});
})};
LOAD.lab=function(){$('panel').innerHTML='<div class="card"><h2>📥 Import from Excel</h2><div class="muted">PHONE ⇥ NAME ⇥ CIVIL ID ⇥ TEAM ⇥ NATIONALITY</div><textarea id="imp" rows="5"></textarea><button class="btn g" id="ib">📥 Import</button><div id="im" class="muted"></div></div><div class="card"><h2>👷 Workers</h2><input id="ls" placeholder="🔍 search"><div id="lt"></div></div>';
function R(q){api('/api/admin/labourers').then(function(r){var L=r.list.filter(function(a){return !q||(a.name+a.phone).toLowerCase().indexOf(q)>-1});
$('lt').innerHTML='<div class="muted">'+r.list.length+' workers</div><table><tbody>'+L.map(function(a){return '<tr><td>'+esc(a.name)+'<div class="muted" dir="ltr">'+esc(a.phone)+' · '+esc(a.team)+'</div></td><td><button class="btn sm '+(a.is_active?'s':'g')+'" data-a="'+esc(a.phone)+'" data-v="'+(a.is_active?0:1)+'">'+(a.is_active?'🚫':'✅')+'</button></td></tr>'}).join('')+'</tbody></table>';
var b=$('lt').querySelectorAll('[data-a]');for(var i=0;i<b.length;i++)(function(x){x.onclick=function(){api('/api/admin/labourer',{phone:x.dataset.a,is_active:Number(x.dataset.v)}).then(function(){R($('ls').value.toLowerCase())})}})(b[i]);})}
$('ls').oninput=function(){R(this.value.toLowerCase())};R('');
$('ib').onclick=function(){api('/api/admin/labourers/import',{text:$('imp').value}).then(function(r){$('im').textContent=r.error||('✅ '+r.imported+' imported');R('')})}};
LOAD.staff=function(){api('/api/admin/supervisors').then(function(r){
$('panel').innerHTML='<div class="card"><h2>👔➕ Add staff</h2><label>📱 Phone</label><input id="sp" inputmode="numeric"><label>👤 Name</label><input id="sn2"><label>🎭 Role</label><select id="sr"><option value="supervisor">👷‍♂️ Supervisor</option><option value="engineer">👨‍💼 Engineer</option><option value="driver">🚗 Driver</option><option value="admin">👑 Admin</option></select><label>✈️ Telegram chat ID</label><input id="st"><label>🌐 Language</label><select id="sg"><option value="en">English</option><option value="ar">العربية</option><option value="hi">हिन्दी</option><option value="ur">اردو</option></select><button class="btn g" id="sb2">✅ Save</button></div>'+
'<div class="card"><h2>👔 Staff ('+r.list.length+')</h2><table><tbody>'+r.list.map(function(s){return '<tr><td>'+esc(s.name)+'<div class="muted" dir="ltr">'+esc(s.phone)+'</div></td><td>'+esc(s.role)+'</td><td>'+(s.is_active?'<span class="pill g">on</span>':'<span class="pill r">off</span>')+'</td></tr>'}).join('')+'</tbody></table></div>';
$('sb2').onclick=function(){api('/api/admin/supervisor/upsert',{phone:$('sp').value,name:$('sn2').value,role:$('sr').value,telegram_chat_id:$('st').value,preferred_lang:$('sg').value}).then(LOAD.staff)}})};
LOAD.veh=function(){api('/api/admin/vehicles').then(function(r){
$('panel').innerHTML='<div class="card"><h2>🚚➕ Add vehicle</h2><label>🚚 Name</label><input id="vn"><label>🔢 Plate</label><input id="vp"><label>🏷️ Type</label><input id="vt"><button class="btn g" id="vb">✅ Save</button></div><div class="card"><table><tbody>'+r.list.map(function(v){return '<tr><td>'+esc(v.name)+'</td><td>'+esc(v.plate||'')+'</td><td>'+esc(v.type||'')+'</td></tr>'}).join('')+'</tbody></table></div>';
$('vb').onclick=function(){api('/api/admin/vehicle/upsert',{name:$('vn').value,plate:$('vp').value,type:$('vt').value}).then(LOAD.veh)}})};
LOAD.xl=function(){Promise.all([api('/api/admin/exporturl'),api('/api/admin/driver/exporturl')]).then(function(x){
$('panel').innerHTML='<div class="card"><h2>📊👷 Attendance → Excel</h2><code>'+esc(x[0].url)+'</code><button class="btn" id="c1">📋 Copy</button></div><div class="card"><h2>📊🚗 Drivers → Excel</h2><code>'+esc(x[1].url)+'</code><button class="btn" id="c2">📋 Copy</button></div><div class="card"><div class="muted">Excel → Data → Get Data → From Web → paste → Load to QR_DATA!A1 → Refresh All</div></div>';
$('c1').onclick=function(){navigator.clipboard.writeText(x[0].url);alert('✅ Copied')};$('c2').onclick=function(){navigator.clipboard.writeText(x[1].
