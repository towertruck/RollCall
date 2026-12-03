import { CSS, UTIL } from './ui.js';
import { QR_JS } from './qrbundle.js';

export function adminPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall Admin</title><style>${CSS}</style></head><body>
<div class="top"><b>👑 RollCall Admin</b><button class="btn s sm" id="lo">🚪 Logout</button></div>
<div class="wrap wide">
<div id="login" class="card hide"><div class="ico">🔐</div><h2>Admin PIN</h2><input id="pin" class="big" type="password" inputmode="numeric"><button class="btn g" id="li">🔑 Enter</button><div id="lerr" class="sub"></div></div>
<div id="app" class="hide"><div class="tabs" id="tabs"></div><div id="panel"></div></div>
</div>
<div id="modal"><div class="box"><div id="mt"></div><canvas id="mc"></canvas><div id="mu" class="muted"></div><button class="btn s" id="mx">✖ Close</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TABS=[['sites','🏗️ Sites'],['qr','🎫 QR'],['att','📋 Labourers'],['drivers','🚗 Drivers'],['presence','👷‍♂️ Leads'],['app','⏳ Approvals'],['lab','👷 Workers'],['staff','👔 Staff'],['veh','🚚 Vehicles'],['xl','📊 Excel'],['lock','🔒 Lock']];
function today(){return new Date(Date.now()+10800000).toISOString().slice(0,10)}
function api(p,b){return fetch(p,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){if(r.status===401){showLogin();throw 0}return r.json()})}
function showLogin(){$('app').className='hide';$('login').className='card'}
function start(){
$('login').className='card hide';$('app').className='';
var h='';for(var i=0;i<TABS.length;i++){h+='<button data-k="'+TABS[i][0]+'">'+TABS[i][1]+'</button>'}
$('tabs').innerHTML=h;each('#tabs button',function(x){go(x.dataset.k)});go('sites')}
function go(k){var b=document.querySelectorAll('#tabs button');for(var i=0;i<b.length;i++){b[i].className=b[i].dataset.k===k?'on':''}$('panel').innerHTML='<div class="card"><div class="ico">⏳</div></div>';L[k]()}
function showQR(tok,site){$('mt').textContent='🏗️ '+site;try{RCQRdraw($('mc'),location.origin+'/scan?t='+tok,520)}catch(e){}$('mu').innerHTML='<code>'+esc(location.origin+'/q/'+tok)+'</code><br><br>📱 All supervisors: <code>'+esc(location.origin+'/q/')+'</code>';$('modal').style.display='flex'}
$('mx').onclick=function(){$('modal').style.display='none'};
$('lo').onclick=function(){api('/api/admin/logout',{}).then(function(){location.reload()})};
$('li').onclick=function(){api('/api/admin/login',{pin:$('pin').value}).then(function(r){if(r.error){$('lerr').textContent='⚠️ '+r.error}else{start()}}).catch(function(){})};
var L={};
L.sites=function(){api('/api/admin/sites').then(function(r){
var h='<div class="card"><h2>🏗️ Create site</h2><label>Site name</label><input id="sn"><label>📍 Location</label><input id="sl"><button class="btn g" id="sb">✅ Create</button></div>';
h+='<div class="card"><h2>🏗️ Sites ('+r.list.length+')</h2><table><tbody>';
for(var i=0;i<r.list.length;i++){var s=r.list[i];h+='<tr><td><b>'+esc(s.name)+'</b><div class="muted">'+esc(s.location||'')+'</div></td><td>'+(s.is_active?'<span class="pill g">on</span>':'<span class="pill r">off</span>')+'</td><td><button class="btn sm s" data-tg="'+s.id+'" data-v="'+(s.is_active?0:1)+'">'+(s.is_active?'🚫':'✅')+'</button></td></tr>'}
h+='</tbody></table></div>';$('panel').innerHTML=h;
$('sb').onclick=function(){api('/api/admin/site/upsert',{name:$('sn').value,location:$('sl').value}).then(L.sites)};
each('[data-tg]',function(x){api('/api/admin/site/toggle',{id:Number(x.dataset.tg),is_active:Number(x.dataset.v)}).then(L.sites)})})};
L.qr=function(){api('/api/admin/sites').then(function(s){
var h='<div class="card"><h2>🎫 Generate QR</h2><label>🏗️ Site</label><select id="qs">';
for(var i=0;i<s.list.length;i++){h+='<option>'+esc(s.list[i].name)+'</option>'}
h+='</select><label>📅 Date</label><input id="qd" type="date" value="'+today()+'"><button class="btn g" id="qg">🎫 Generate</button></div><div class="card" id="ql"></div>';
$('panel').innerHTML=h;
$('qg').onclick=function(){api('/api/admin/session',{site:$('qs').value,date:$('qd').value}).then(function(r){if(r.error){alert(r.error);return}showQR(r.token,r.site);L.qr()})};
api('/api/admin/sessions?date='+today()).then(function(r){
var q='<h2>📅 Today</h2><table><tbody>';
for(var j=0;j<r.list.length;j++){var x=r.list[j];q+='<tr><td><b>'+esc(x.site)+'</b></td><td>'+(x.open?'<span class="pill g">open</span>':'<span class="pill r">closed</span>')+'</td><td>👷 '+x.count+'</td><td><button class="btn sm" data-q="'+esc(x.token)+'" data-s="'+esc(x.site)+'">🎫</button></td></tr>'}
q+='</tbody></table>';$('ql').innerHTML=q;
each('[data-q]',function(y){showQR(y.dataset.q,y.dataset.s)})})})};
L.att=function(){$('panel').innerHTML='<div class="card"><label>📅 Date</label><input id="ad" type="date" value="'+today()+'"><div id="at"></div></div>';
function R(){api('/api/admin/attendance?date='+$('ad').value).then(function(r){
var h='<div class="muted">Total '+r.list.length+'</div><table><thead><tr><th>🕐</th><th>🏗️</th><th>👤</th><th>👥</th><th>⏰</th></tr></thead><tbody>';
for(var i=0;i<r.list.length;i++){var a=r.list[i];h+='<tr><td>'+esc(a.time)+'</td><td>'+esc(a.site)+'</td><td>'+esc(a.name)+'</td><td>'+esc(a.team)+'</td><td>'+(a.ot_hours?a.ot_hours+'h':'-')+'</td></tr>'}
h+='</tbody></table>';$('at').innerHTML=h})}
$('ad').onchange=R;R()};
L.drivers=function(){$('panel').innerHTML='<div class="card"><label>📅 Date</label><input id="dd" type="date" value="'+today()+'"><div id="dv"></div></div>';
function R(){api('/api/admin/drivers?date='+$('dd').value).then(function(r){
var active=0;for(var i=0;i<r.trips.length;i++){if(!r.trips[i].punch_out){active++}}
var h='<div class="muted">Drivers: '+r.drivers.length+' · Trips: '+r.trips.length+' · Active: '+active+'</div>';
h+='<h3>🚗 Trips</h3><table><thead><tr><th>👤</th><th>🏗️</th><th>🚙</th><th>🕐</th><th>⏱️</th><th>⏰</th></tr></thead><tbody>';
for(var j=0;j<r.trips.length;j++){var x=r.trips[j];
h+='<tr><td>'+esc(x.name)+'<div class="muted">'+esc(x.phone)+'</div></td><td>'+esc(x.site)+'</td><td>'+esc(x.vehicle)+'</td><td>'+esc(x.punch_in)+' → '+(x.punch_out?esc(x.punch_out):(x.paused?'⏸️ break':'🟢 running'))+'</td><td>'+(x.hours?x.hours+'h':'-')+'<div class="muted">break '+x.pause_minutes+'m</div></td><td>'+(x.ot_hours?x.ot_hours+'h':'-')+'</td></tr>'}
h+='</tbody></table><h3>👤 Driver roster</h3><table><tbody>';
for(var k=0;k<r.drivers.length;k++){var d=r.drivers[k];h+='<tr><td>'+esc(d.name)+'</td><td>'+esc(d.phone)+'</td><td>'+(d.is_active?'<span class="pill g">on</span>':'<span class="pill r">off</span>')+'</td></tr>'}
h+='</tbody></table>';$('dv').innerHTML=h})}
$('dd').onchange=R;R()};
L.presence=function(){$('panel').innerHTML='<div class="card"><label>📅 Date</label><input id="pd" type="date" value="'+today()+'"><div id="pv"></div></div>';
function R(){api('/api/admin/presence?date='+$('pd').value).then(function(r){
var h='<div class="muted">Supervisor/engineer presence is confirmed when their QR receives labourer scans.</div><table><thead><tr><th>👷‍♂️</th><th>🏗️</th><th>✅</th><th>🕐</th><th>👷</th></tr></thead><tbody>';
for(var i=0;i<r.list.length;i++){var x=r.list[i];
h+='<tr><td>'+esc(x.name)+'<div class="muted">'+esc(x.phone)+'</div></td><td>'+esc(x.site)+'</td><td>'+(x.present?'<span class="pill g">Present</span>':'<span class="pill r">Waiting</span>')+'</td><td>'+esc(x.first||'-')+'</td><td>'+x.scans+'</td></tr>'}
h+='</tbody></table>';$('pv').innerHTML=h})}
$('pd').onchange=R;R()};
L.app=function(){Promise.all([api('/api/admin/casuals'),api('/api/admin/ot?status=pending')]).then(function(x){
var cas=x[0].list,ot=x[1].list;
var h='<div class="card"><h2>🆕 New workers ('+cas.length+')</h2>';
if(!cas.length){h+='<div class="muted">Nothing pending 🎉</div>'}
for(var i=0;i<cas.length;i++){var c=cas[i];
h+='<div class="card warn"><b>'+esc(c.phone)+'</b><div class="muted">🏗️ '+esc(c.site)+'</div><label>👤 Name</label><input id="cn'+i+'" value="'+esc(c.name)+'"><label>🪪 Civil ID</label><input id="cc'+i+'"><label>👥 Team</label><select id="ct'+i+'"><option'+(c.team==='SANJEEV'?' selected':'')+'>SANJEEV</option><option'+(c.team==='FOREMAN'?' selected':'')+'>FOREMAN</option></select><button class="btn g" data-ok="'+esc(c.phone)+'" data-i="'+i+'">✅ Approve</button><button class="btn s" data-no="'+esc(c.phone)+'">🚫 Deny</button></div>'}
h+='</div><div class="card"><h2>⏰ Overtime ('+ot.length+')</h2>';
if(!ot.length){h+='<div class="muted">Nothing pending 🎉</div>'}
for(var j=0;j<ot.length;j++){var o=ot[j];
h+='<div class="card blue"><b>'+esc(o.labourer_name||'Equipment')+'</b><div class="muted">🏗️ '+esc(o.site)+' · 📅 '+esc(o.date)+' · ➕ '+o.ot_hours+'h</div><button class="btn g" data-otok="'+o.id+'">✅ Approve</button><button class="btn s" data-otno="'+o.id+'">🚫 Deny</button></div>'}
h+='</div>';$('panel').innerHTML=h;
each('[data-ok]',function(y){var i=y.dataset.i;api('/api/admin/casual/confirm',{phone:y.dataset.ok,name:$('cn'+i).value,civil_id:$('cc'+i).value,team:$('ct'+i).value}).then(L.app)});
each('[data-no]',function(y){api('/api/admin/casual/reject',{phone:y.dataset.no}).then(L.app)});
each('[data-otok]',function(y){api('/api/admin/ot/decide',{id:Number(y.dataset.otok),approve:1}).then(L.app)});
each('[data-otno]',function(y){api('/api/admin/ot/decide',{id:Number(y.dataset.otno),approve:0}).then(L.app)})})};
L.lab=function(){$('panel').innerHTML='<div class="card"><h2>📥 Import</h2><div class="muted">PHONE, NAME, CIVIL ID, TEAM, NATIONALITY</div><textarea id="imp" rows="5"></textarea><button class="btn g" id="ib">📥 Import</button><div id="im" class="muted"></div></div><div class="card"><h2>👷 Workers</h2><input id="ls" placeholder="search"><div id="lt"></div></div>';
function R(q){api('/api/admin/labourers').then(function(r){
var h='<div class="muted">'+r.list.length+' workers</div><table><tbody>';
for(var i=0;i<r.list.length;i++){var a=r.list[i];
if(q&&(a.name+a.phone).toLowerCase().indexOf(q)<0){continue}
h+='<tr><td>'+esc(a.name)+'<div class="muted">'+esc(a.phone)+' · '+esc(a.team)+'</div></td><td><button class="btn sm '+(a.is_active?'s':'g')+'" data-a="'+esc(a.phone)+'" data-v="'+(a.is_active?0:1)+'">'+(a.is_active?'🚫':'✅')+'</button></td></tr>'}
h+='</tbody></table>';$('lt').innerHTML=h;
each('[data-a]',function(y){api('/api/admin/labourer',{phone:y.dataset.a,is_active:Number(y.dataset.v)}).then(function(){R($('ls').value.toLowerCase())})})})}
$('ls').oninput=function(){R(this.value.toLowerCase())};R('');
$('ib').onclick=function(){api('/api/admin/labourers/import',{text:$('imp').value}).then(function(r){$('im').textContent=r.error||('✅ '+r.imported+' imported');R('')})}};
L.staff=function(){api('/api/admin/supervisors').then(function(r){
var h='<div class="card"><h2>👔 Add staff</h2><label>📱 Phone</label><input id="sp" inputmode="numeric"><label>👤 Name</label><input id="sn2"><label>🎭 Role</label><select id="sr"><option value="supervisor">Supervisor</option><option value="engineer">Engineer</option><option value="driver">Driver</option><option value="admin">Admin</option></select><label>✈️ Telegram chat ID</label><input id="st"><label>🌐 Language</label><select id="sg"><option value="en">English</option><option value="ar">Arabic</option><option value="hi">Hindi</option><option value="ur">Urdu</option></select><button class="btn g" id="sb2">✅ Save</button></div>';
h+='<div class="card"><h2>👔 Staff ('+r.list.length+')</h2><table><tbody>';
for(var i=0;i<r.list.length;i++){var s=r.list[i];h+='<tr><td>'+esc(s.name)+'<div class="muted">'+esc(s.phone)+'</div></td><td>'+esc(s.role)+'</td><td>'+(s.is_active?'<span class="pill g">on</span>':'<span class="pill r">off</span>')+'</td></tr>'}
h+='</tbody></table></div>';$('panel').innerHTML=h;
$('sb2').onclick=function(){api('/api/admin/supervisor/upsert',{phone:$('sp').value,name:$('sn2').value,role:$('sr').value,telegram_chat_id:$('st').value,preferred_lang:$('sg').value}).then(L.staff)}})};
L.veh=function(){api('/api/admin/vehicles').then(function(r){
var h='<div class="card"><h2>🚚 Add vehicle</h2><label>Name</label><input id="vn"><label>Plate</label><input id="vp"><label>Type</label><input id="vt"><button class="btn g" id="vb">✅ Save</button></div><div class="card"><table><tbody>';
for(var i=0;i<r.list.length;i++){var v=r.list[i];h+='<tr><td>'+esc(v.name)+'</td><td>'+esc(v.plate||'')+'</td><td>'+esc(v.type||'')+'</td></tr>'}
h+='</tbody></table></div>';$('panel').innerHTML=h;
$('vb').onclick=function(){api('/api/admin/vehicle/upsert',{name:$('vn').value,plate:$('vp').value,type:$('vt').value}).then(L.veh)}})};
L.xl=function(){Promise.all([api('/api/admin/exporturl'),api('/api/admin/driver/exporturl')]).then(function(x){
$('panel').innerHTML='<div class="card"><h2>📊 Labourers</h2><code>'+esc(x[0].url)+'</code><button class="btn" id="c1">📋 Copy</button></div><div class="card"><h2>📊 Drivers</h2><code>'+esc(x[1].url)+'</code><button class="btn" id="c2">📋 Copy</button></div><div class="card"><div class="muted">Excel: Data - Get Data - From Web - paste - Load to QR_DATA A1 - Refresh All</div></div>';
$('c1').onclick=function(){navigator.clipboard.writeText(x[0].url);alert('✅ Copied')};
$('c2').onclick=function(){navigator.clipboard.writeText(x[1].url);alert('✅ Copied')}})};
L.lock=function(){api('/api/admin/locks').then(function(r){var d=new Date();
var h='<div class="card"><h2>🔒 Lock a month</h2><label>Year</label><input id="ly" type="number" value="'+d.getFullYear()+'"><label>Month</label><input id="lm" type="number" min="1" max="12" value="'+(d.getMonth()+1)+'"><label>🏗️ Site (blank = all)</label><input id="ls2"><button class="btn" id="lb2">🔒 Lock</button></div><div class="card"><table><tbody>';
for(var i=0;i<r.list.length;i++){var l=r.list[i];h+='<tr><td>🔒 '+l.year+'-'+l.month+'</td><td>'+esc(l.site||'ALL')+'</td></tr>'}
h+='</tbody></table></div>';$('panel').innerHTML=h;
$('lb2').onclick=function(){if(!confirm('Lock this month?')){return}api('/api/admin/lock',{year:Number($('ly').value),month:Number($('lm').value),site:$('ls2').value}).then(L.lock)}})};
fetch('/api/admin/ping').then(function(r){if(r.status===200){start()}else{showLogin()}});
</script></body></html>`;
}

