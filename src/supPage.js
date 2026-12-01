import { CSS, LANGBAR, T, UTIL } from './ui.js';
import { QR_JS } from './qrbundle.js';

export function supervisorPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷‍♂️ RollCall</b>${LANGBAR}</div>
<div class="wrap"><div id="view"></div></div>
<div id="modal"><div class="box"><div id="mt"></div><input id="mh" class="big" type="number" step="0.5" min="0" max="12" value="0"><button class="btn g" id="mok">✅ OK</button><button class="btn s" id="mno">✖</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TT=${JSON.stringify(T)};
var tok=decodeURIComponent(location.pathname.split('/')[2]||'');
var me=null,site=null,rows=[],tab='qr',sess=null,otPhone=null;
function t(){return TT[lang]}
function render(){
setDir();
if(tok){qrMode();return}
var h='';
if(!me){
h='<div class="card"><div class="ico">👷‍♂️</div><h2>'+t().login+'</h2><label>📱 '+t().phone+'</label><input class="big" id="lp" type="tel" inputmode="numeric"><button class="btn" id="lb">🔑 '+t().login+'</button><div id="le" class="sub"></div></div>';
}else if(!site){
h='<div class="card"><div class="ico">🏗️</div><h2>'+t().pick+'</h2><div class="sub">👤 '+esc(me.name)+'</div></div>';
for(var i=0;i<me.sites.length;i++){h+='<button class="btn sitebtn" data-site="'+esc(me.sites[i])+'">🏗️ '+esc(me.sites[i])+'</button>'}
}else{
h='<div class="chips"><div class="chip"><small>📍 '+t().site+'</small><b>'+esc(site)+'</b></div><div class="chip"><small>👤</small><b>'+esc(me.name)+'</b></div></div>';
h+='<div class="tabs"><button data-tab="qr" class="'+(tab==='qr'?'on':'')+'">🎫 '+t().qr+'</button><button data-tab="list" class="'+(tab==='list'?'on':'')+'">📋 '+t().present+' ('+rows.length+')</button><button data-tab="ot" class="'+(tab==='ot'?'on':'')+'">⏰ '+t().ot+'</button></div>';
if(tab==='qr'){h+='<div class="card"><canvas id="qr"></canvas><div class="sub" id="vs"></div></div>'}
else if(tab==='list'){
h+='<div class="card"><table><tbody>';
if(rows.length){for(var j=0;j<rows.length;j++){h+='<tr><td>'+(j+1)+'</td><td>'+esc(rows[j].name)+'</td><td>'+esc(rows[j].time)+'</td></tr>'}}else{h+='<tr><td class="muted">'+t().none+'</td></tr>'}
h+='</tbody></table></div>';
}else{
h+='<div class="card"><div class="sub">'+t().markot+'</div></div>';
for(var k=0;k<rows.length;k++){h+='<button class="btn o" data-ot="'+esc(rows[k].phone)+'" data-nm="'+esc(rows[k].name)+'">⏰ '+esc(rows[k].name)+'</button>'}
}
h+='<button class="btn s" id="bk">⬅️ '+t().back+'</button>';
}
$('view').innerHTML=h;
if($('lb')){$('lb').onclick=function(){post('/api/supervisor/login',{phone:$('lp').value}).then(function(r){if(r.error){$('le').textContent='⚠️ '+r.error;return}me=r;render()})}}
each('[data-site]',function(x){site=x.dataset.site;post('/api/supervisor/session',{phone:me.phone,site:site}).then(function(r){sess=r;load()})});
each('[data-tab]',function(x){tab=x.dataset.tab;render()});
each('[data-ot]',function(x){otPhone=x.dataset.ot;$('mt').textContent='⏰ '+x.dataset.nm;$('mh').value='0';$('modal').style.display='flex'});
if($('bk')){$('bk').onclick=function(){site=null;sess=null;render()}}
if(tab==='qr'&&sess&&$('qr')){try{RCQRdraw($('qr'),location.origin+'/scan?t='+sess.token,520)}catch(e){}$('vs').innerHTML='✅ '+t().valid+' <b>'+esc(sess.until)+'</b>'}
}
function load(){get('/api/supervisor/dashboard?phone='+encodeURIComponent(me.phone)+'&site='+encodeURIComponent(site)).then(function(r){rows=r.attendance||[];render()})}
$('mok').onclick=function(){var h=parseFloat($('mh').value);if(!(h>0)){return}$('modal').style.display='none';post('/api/supervisor/ot',{supervisor_phone:me.phone,phone:otPhone,site:site,ot_hours:h}).then(function(){alert('✅ '+t().sent);load()})};
$('mno').onclick=function(){$('modal').style.display='none'};
function qrMode(){
get('/api/live?t='+encodeURIComponent(tok)).then(function(r){
if(r.status==='invalid'){$('view').innerHTML='<div class="card bad"><div class="ico">⛔</div><h2>'+t().invalid+'</h2></div>';return}
var h='<div class="chips"><div class="chip"><small>📍 '+t().site+'</small><b>'+esc(r.site)+'</b></div><div class="chip"><small>📅 '+t().date+'</small><b>'+fd(r.date)+'</b></div></div>';
h+='<div class="card"><canvas id="qr"></canvas><div class="sub">'+(r.open?'✅ '+t().valid+' <b>'+esc(r.until)+'</b>':'⏰ '+t().closed)+'</div></div>';
h+='<div class="card"><h2>📋 '+t().present+': '+r.list.length+'</h2><table><tbody>';
for(var i=0;i<r.list.length;i++){h+='<tr><td>'+(i+1)+'</td><td>'+esc(r.list[i].name)+'</td><td>'+esc(r.list[i].time)+'</td></tr>'}
h+='</tbody></table></div>';
$('view').innerHTML=h;
try{RCQRdraw($('qr'),location.origin+'/scan?t='+tok,520)}catch(e){}
})}
bindLangs(render);setDir();render();
if(tok){setInterval(qrMode,15000)}else{setInterval(function(){if(me&&site){load()}},15000)}
try{if(navigator.wakeLock){navigator.wakeLock.request('screen')}}catch(e){}
</script></body></html>`;
}
