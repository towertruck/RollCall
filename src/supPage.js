import { CSS, LANGBAR, T, UTIL } from './ui.js';
import { QR_JS } from './qrbundle.js';

export function supervisorPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷‍♂️ RollCall</b>${LANGBAR}</div>
<div class="wrap"><div id="view"></div></div>
<div id="modal"><div class="box"><div id="mt"></div><div class="teams" id="qh"></div><input id="mh" class="big" type="number" step="0.5" min="0" max="12" value="2"><button class="btn g" id="mok">✅ OK</button><button class="btn s" id="mno">✖</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TT=${JSON.stringify(T)};
var tok=decodeURIComponent(location.pathname.split('/')[2]||'');
if(location.pathname==='/engineer'){tok=''}
var me=null,site=null,rows=[],tab='qr',sess=null,otPhone=null;
function t(){return TT[lang]}
function draw(){try{RCQRdraw($('qr'),location.origin+'/scan?t='+(sess?sess.token:tok),520)}catch(e){}}
function live(){get('/api/live?t='+encodeURIComponent(tok)).then(function(r){if(!$('lb')){return}if(r.status==='invalid'){$('view').innerHTML='<div class="card bad"><div class="ico">⛔</div><h2>'+t().invalid+'</h2></div>';return}$('vs').innerHTML=r.open?'✅ '+t().valid+' <b>'+esc(r.until)+'</b>':'⏰ '+t().closed;$('ct').textContent='📋 '+t().present+': '+r.list.length;var h='';for(var i=0;i<r.list.length;i++){h+='<tr><td>'+(i+1)+'</td><td>'+esc(r.list[i].name)+'</td><td>'+esc(r.list[i].time)+'</td></tr>'}$('lb').innerHTML=h})}
function load(){get('/api/supervisor/dashboard?phone='+encodeURIComponent(me.phone)+'&site='+encodeURIComponent(site)).then(function(r){rows=r.attendance||[];render()})}
function render(){
setDir();var h='';
if(tok){$('view').innerHTML='<div class="card"><canvas id="qr"></canvas><div class="sub" id="vs"></div></div><div class="card"><h2 id="ct"></h2><table><tbody id="lb"></tbody></table></div>';draw();live();return}
if(!me){h='<div class="card"><div class="ico">👷‍♂️</div><h2>'+t().login+'</h2><label>📱 '+t().phone+'</label><input class="big" id="lp" type="tel" inputmode="numeric"><button class="btn" id="lg">🔑 '+t().login+'</button><div id="le" class="sub"></div></div>'}
else if(!site){h='<div class="card"><div class="ico">🏗️</div><h2>'+t().pick+'</h2><div class="sub">👤 '+esc(me.name)+' · '+esc(me.role)+'</div></div>';for(var i=0;i<me.sites.length;i++){h+='<button class="btn sitebtn" data-site="'+esc(me.sites[i])+'">🏗️ '+esc(me.sites[i])+'</button>'}}
else{
h='<div class="chips"><div class="chip"><small>📍</small><b>'+esc(site)+'</b></div><div class="chip"><small>👤</small><b>'+esc(me.name)+'</b></div></div>';
h+='<div class="tabs"><button data-tab="qr" class="'+(tab==='qr'?'on':'')+'">🎫 '+t().qr+'</button><button data-tab="list" class="'+(tab==='list'?'on':'')+'">📋 '+rows.length+'</button><button data-tab="ot" class="'+(tab==='ot'?'on':'')+'">⏰ '+t().ot+'</button></div>';
if(tab==='qr'){h+='<div class="card"><canvas id="qr"></canvas><div class="sub">'+(sess?'✅ '+t().valid+' <b>'+esc(sess.until)+'</b>':'')+'</div></div>'}
else if(tab==='list'){h+='<div class="card"><table><tbody>';for(var j=0;j<rows.length;j++){h+='<tr><td>'+(j+1)+'</td><td>'+esc(rows[j].name)+'</td><td>'+esc(rows[j].time)+'</td><td>'+(rows[j].ot_hours?rows[j].ot_hours+'h':'')+'</td></tr>'}if(!rows.length){h+='<tr><td class="muted">'+t().none+'</td></tr>'}h+='</tbody></table></div>'}
else{h+='<div class="card"><div class="sub">'+t().markot+'</div></div>';for(var k=0;k<rows.length;k++){h+='<button class="btn o" data-ot="'+esc(rows[k].phone)+'" data-nm="'+esc(rows[k].name)+'">⏰ '+esc(rows[k].name)+(rows[k].ot_hours?' ('+rows[k].ot_hours+'h)':'')+'</button>'}}
h+='<button class="btn s" id="bk">⬅️ '+t().back+'</button>'}
$('view').innerHTML=h;
if($('lg')){$('lg').onclick=function(){post('/api/supervisor/login',{phone:$('lp').value}).then(function(r){if(r.error){$('le').textContent='⚠️ '+r.error;return}me=r;render()})}}
each('[data-site]',function(x){site=x.dataset.site;post('/api/supervisor/session',{phone:me.phone,site:site}).then(function(r){sess=r;load()})});
each('[data-tab]',function(x){tab=x.dataset.tab;render()});
each('[data-ot]',function(x){otPhone=x.dataset.ot;$('mt').textContent='⏰ '+x.dataset.nm;$('mh').value='2';$('modal').style.display='flex'});
if($('bk')){$('bk').onclick=function(){site=null;sess=null;render()}}
if(tab==='qr'&&sess){draw()}}
$('qh').innerHTML='<button data-h="1">1h</button><button data-h="2">2h</button><button data-h="3">3h</button><button data-h="4">4h</button>';
each('#qh button',function(x){$('mh').value=x.dataset.h});
$('mok').onclick=function(){var n=parseFloat($('mh').value);if(!(n>0)){return}$('modal').style.display='none';post('/api/supervisor/ot',{supervisor_phone:me.phone,phone:otPhone,site:site,ot_hours:n}).then(function(r){alert(r.error?'⚠️ '+r.error:'✅ '+t().sent);load()})};
$('mno').onclick=function(){$('modal').style.display='none'};
bindLangs(render);setDir();render();
setInterval(function(){if(tok){live()}else if(me&&site){load()}},15000);
try{if(navigator.wakeLock){navigator.wakeLock.request('screen')}}catch(e){}
</script></body></html>`;
}
