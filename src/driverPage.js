import { CSS, LANGBAR, UTIL } from './ui.js';

const DT = {
  en: { login:'Login', phone:'Your phone number', start:'Start Trip', site:'Site', vehicle:'Vehicle', notes:'Notes', pause:'Break', resume:'Resume', change:'Change Vehicle', end:'End Trip', active:'Active Trip', trips:'Today Trips', none:'No trips yet', paused:'On Break', select:'Select', running:'Running' },
  ar: { login:'دخول', phone:'رقم هاتفك', start:'بدء رحلة', site:'الموقع', vehicle:'المركبة', notes:'ملاحظات', pause:'استراحة', resume:'استئناف', change:'تغيير المركبة', end:'إنهاء الرحلة', active:'رحلة نشطة', trips:'رحلات اليوم', none:'لا توجد رحلات', paused:'في استراحة', select:'اختر', running:'جارية' },
  hi: { login:'लॉगिन', phone:'आपका फोन नंबर', start:'यात्रा शुरू करें', site:'साइट', vehicle:'वाहन', notes:'नोट्स', pause:'विश्राम', resume:'फिर से शुरू', change:'वाहन बदलें', end:'यात्रा समाप्त', active:'सक्रिय यात्रा', trips:'आज की यात्राएं', none:'कोई यात्रा नहीं', paused:'विश्राम में', select:'चुनें', running:'चालू' },
  ur: { login:'لاگ ان', phone:'آپ کا فون نمبر', start:'سفر شروع کریں', site:'سائٹ', vehicle:'گاڑی', notes:'نوٹس', pause:'وقفہ', resume:'دوبارہ شروع', change:'گاڑی تبدیل کریں', end:'سفر ختم', active:'فعال سفر', trips:'آج کے سفر', none:'کوئی سفر نہیں', paused:'وقفے میں', select:'منتخب کریں', running:'جاری' }
};

export function driverPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall Driver</title><style>${CSS}</style></head><body>
<div class="top"><b>🚗 RollCall</b>${LANGBAR}</div>
<div class="wrap"><div id="view"></div></div>
<div id="modal"><div class="box"><div id="mt"></div><select id="mv"></select><button class="btn g" id="mok">✅ OK</button><button class="btn s" id="mno">✖</button></div></div>
<script>${UTIL}
var DD=${JSON.stringify(DT)};
var me=null,vehicles=[],sites=[],trips=[],open=null;
function t(){return DD[lang]}
function render(){
setDir();
var h='';
if(!me){
h='<div class="card"><div class="ico">🚗</div><h2>'+t().login+'</h2><label>📱 '+t().phone+'</label><input class="big" id="lp" type="tel" inputmode="numeric"><button class="btn" id="lb">🔑 '+t().login+'</button><div id="le" class="sub"></div></div>';
}else{
h='<div class="chips"><div class="chip"><small>👤</small><b>'+esc(me.name)+'</b></div><div class="chip"><small>🚗</small><b>'+trips.length+'</b></div></div>';
if(open){
h+='<div class="card ok"><h2>⚡ '+t().active+'</h2><div class="nm">🏗️ '+esc(open.site)+'</div><div class="sub">🚙 '+esc(open.vehicle)+' · 🕐 '+esc(open.punch_in)+'</div>';
if(open.paused){h+='<div class="sub">⏸️ '+t().paused+'</div><button class="btn g" data-act="resume">▶️ '+t().resume+'</button>'}
else{h+='<button class="btn o" data-act="pause">⏸️ '+t().pause+'</button>'}
h+='<button class="btn" data-act="change">🔄 '+t().change+'</button><button class="btn s" data-act="out">🏁 '+t().end+'</button></div>';
}else{
h+='<div class="card"><h2>▶️ '+t().start+'</h2><label>🏗️ '+t().site+'</label><select id="ns"><option value="">'+t().select+'</option>';
for(var i=0;i<sites.length;i++){h+='<option>'+esc(sites[i])+'</option>'}
h+='</select><label>🚙 '+t().vehicle+'</label><select id="nv"><option value="">'+t().select+'</option>';
for(var j=0;j<vehicles.length;j++){h+='<option value="'+vehicles[j].id+'">'+esc(vehicles[j].name)+'</option>'}
h+='</select><label>📝 '+t().notes+'</label><input id="nn"><button class="btn g" id="go">▶️ '+t().start+'</button><div id="ge" class="sub"></div></div>';
}
h+='<div class="card"><h2>📋 '+t().trips+'</h2><table><tbody>';
if(!trips.length){h+='<tr><td class="muted">'+t().none+'</td></tr>'}
for(var k=0;k<trips.length;k++){var x=trips[k];
h+='<tr><td>'+esc(x.site)+'<div class="muted">🚙 '+esc(x.vehicle)+'</div></td><td>'+esc(x.punch_in)+' → '+(x.punch_out?esc(x.punch_out):t().running)+'</td><td>'+(x.hours?x.hours+'h':'-')+(x.ot_hours?'<div class="muted">⏰ '+x.ot_hours+'h</div>':'')+'</td></tr>'}
h+='</tbody></table></div>';
}
$('view').innerHTML=h;
if($('lb')){$('lb').onclick=doLogin}
if($('go')){$('go').onclick=function(){
var s=$('ns').value,v=$('nv').value;
if(!s||!v){$('ge').textContent='⚠️ '+t().select;return}
act('in',{site:s,vehicle_id:Number(v),notes:$('nn').value})}}
each('[data-act]',function(x){
var a=x.dataset.act;
if(a==='change'){openChange();return}
if(a==='out'&&!confirm(t().end+'?')){return}
act(a,{})});
}
function doLogin(){
var p=$('lp').value;
get('/api/driver/login?phone='+encodeURIComponent(p)).then(function(r){
if(r.error){$('le').textContent='⚠️ '+r.error;return}
me=r;trips=r.trips||[];
open=null;for(var i=0;i<trips.length;i++){if(!trips[i].punch_out){open=trips[i]}}
Promise.all([get('/api/driver/sites'),get('/api/driver/vehicles')]).then(function(z){
sites=z[0].list||[];vehicles=z[1].list||[];render()})})}
function act(a,extra){
var b={phone:me.phone,action:a};
for(var k in extra){b[k]=extra[k]}
post('/api/driver/punch',b).then(function(r){
if(r.error){alert('⚠️ '+r.error);return}
refresh()})}
function refresh(){
get('/api/driver/trips?phone='+encodeURIComponent(me.phone)).then(function(r){
trips=r.list||[];open=null;
for(var i=0;i<trips.length;i++){if(!trips[i].punch_out){open=trips[i]}}
render()})}
function openChange(){
var h='';for(var i=0;i<vehicles.length;i++){h+='<option value="'+vehicles[i].id+'">'+esc(vehicles[i].name)+'</option>'}
$('mv').innerHTML=h;$('mt').textContent='🔄 '+t().change;$('modal').style.display='flex'}
$('mok').onclick=function(){
var v=$('mv').value;if(!v){return}
$('modal').style.display='none';
act('change',{vehicle_id:Number(v),site:open.site})};
$('mno').onclick=function(){$('modal').style.display='none'};
bindLangs(render);setDir();render();
setInterval(function(){if(me){refresh()}},20000);
</script></body></html>`;
}
