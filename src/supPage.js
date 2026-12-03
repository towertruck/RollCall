import { CSS, LANGBAR, T, UTIL } from './ui.js';
import { QR_JS } from './qrbundle.js';

const ST = {
  en: {
    logout: 'Logout',
    switch: 'Switch site',
    equipment: 'Equipment',
    supply: 'Supply',
    type: 'Type',
    vendor: 'Vendor',
    count: 'Count',
    status: 'Status',
    idle: 'Idle',
    reason: 'Idle reason',
    operator: 'Operator',
    remarks: 'Remarks',
    item: 'Item',
    qty: 'Quantity',
    unit: 'Unit',
    add: 'Add',
    saved: 'Saved',
    leadPresent: 'You are marked present',
    leadWaiting: 'Waiting for first labourer scan',
    otHours: 'OT hours',
    present: 'Present'
  },
  ar: {
    logout: 'خروج',
    switch: 'تغيير الموقع',
    equipment: 'معدات',
    supply: 'توريدات',
    type: 'النوع',
    vendor: 'المورد',
    count: 'العدد',
    status: 'الحالة',
    idle: 'متوقف',
    reason: 'سبب التوقف',
    operator: 'المشغل',
    remarks: 'ملاحظات',
    item: 'الصنف',
    qty: 'الكمية',
    unit: 'الوحدة',
    add: 'إضافة',
    saved: 'تم الحفظ',
    leadPresent: 'تم تسجيل حضورك',
    leadWaiting: 'بانتظار أول مسح عامل',
    otHours: 'ساعات إضافية',
    present: 'حاضر'
  },
  hi: {
    logout: 'लॉगआउट',
    switch: 'साइट बदलें',
    equipment: 'उपकरण',
    supply: 'आपूर्ति',
    type: 'प्रकार',
    vendor: 'वेंडर',
    count: 'गिनती',
    status: 'स्थिति',
    idle: 'बंद',
    reason: 'बंद कारण',
    operator: 'ऑपरेटर',
    remarks: 'नोट्स',
    item: 'सामग्री',
    qty: 'मात्रा',
    unit: 'इकाई',
    add: 'जोड़ें',
    saved: 'सेव हो गया',
    leadPresent: 'आप उपस्थित दर्ज हैं',
    leadWaiting: 'पहले स्कैन की प्रतीक्षा',
    otHours: 'ओटी घंटे',
    present: 'उपस्थित'
  },
  ur: {
    logout: 'لاگ آؤٹ',
    switch: 'سائٹ تبدیل کریں',
    equipment: 'آلات',
    supply: 'سپلائی',
    type: 'قسم',
    vendor: 'وینڈر',
    count: 'تعداد',
    status: 'حالت',
    idle: 'بند',
    reason: 'بند وجہ',
    operator: 'آپریٹر',
    remarks: 'نوٹس',
    item: 'آئٹم',
    qty: 'مقدار',
    unit: 'یونٹ',
    add: 'شامل کریں',
    saved: 'محفوظ ہو گیا',
    leadPresent: 'آپ حاضر درج ہیں',
    leadWaiting: 'پہلے اسکین کا انتظار',
    otHours: 'او ٹی گھنٹے',
    present: 'حاضر'
  }
};

export function supervisorPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷‍♂️ RollCall</b>${LANGBAR}</div>
<div class="wrap"><div id="view"></div></div>
<div id="modal"><div class="box"><div id="mt"></div><input id="mh" class="big" type="number" step="0.5" min="0" max="12" value="0"><button class="btn g" id="mok">✅ OK</button><button class="btn s" id="mno">✖</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TT=${JSON.stringify(T)};
var SS=${JSON.stringify(ST)};
var tok=decodeURIComponent(location.pathname.split('/')[2]||'');
var me=null,site=null,rows=[],eq=[],sup=[],tab='qr',sess=null,otPhone=null,curDate='',present=false,presentSince='';
function t(){return TT[lang]}
function s(){return SS[lang]}
function today(){return new Date(Date.now()+10800000).toISOString().slice(0,10)}
function render(){
setDir();
if(tok){qrMode();return}
var h='';
if(!me){
h='<div class="card"><div class="ico">👷‍♂️</div><h2>'+t().login+'</h2><label>📱 '+t().phone+'</label><input class="big" id="lp" type="tel" inputmode="numeric"><button class="btn" id="lb">🔑 '+t().login+'</button><div id="le" class="sub"></div></div>';
}else if(!site){
h='<div class="card"><div class="ico">🏗️</div><h2>'+t().pick+'</h2><div class="sub">👤 '+esc(me.name)+'</div><button class="btn s sm" id="logout">🚪 '+s().logout+'</button></div>';
for(var i=0;i<me.sites.length;i++){h+='<button class="btn sitebtn" data-site="'+esc(me.sites[i])+'">🏗️ '+esc(me.sites[i])+'</button>'}
}else{
h+='<div class="card"><div class="chips"><div class="chip"><small>📍 '+t().site+'</small><b>'+esc(site)+'</b></div><div class="chip"><small>👤</small><b>'+esc(me.name)+'</b></div></div>';
h+='<div class="sub">'+(present?'✅ '+s().leadPresent+(presentSince?' · '+esc(presentSince):''):'⏳ '+s().leadWaiting)+'</div>';
h+='<button class="btn s sm" id="switch">🔁 '+s().switch+'</button><button class="btn s sm" id="logout">🚪 '+s().logout+'</button></div>';
h+='<div class="tabs"><button data-tab="qr" class="'+(tab==='qr'?'on':'')+'">🎫 '+t().qr+'</button><button data-tab="list" class="'+(tab==='list'?'on':'')+'">📋 '+t().present+' ('+rows.length+')</button><button data-tab="ot" class="'+(tab==='ot'?'on':'')+'">⏰ '+t().ot+'</button><button data-tab="eq" class="'+(tab==='eq'?'on':'')+'">🚜 '+s().equipment+'</button><button data-tab="sup" class="'+(tab==='sup'?'on':'')+'">📦 '+s().supply+'</button></div>';
if(tab==='qr'){h+='<div class="card"><canvas id="qr"></canvas><div class="sub" id="vs"></div></div>'}
else if(tab==='list'){
h+='<div class="card"><table><tbody>';
if(rows.length){for(var j=0;j<rows.length;j++){h+='<tr><td>'+(j+1)+'</td><td>'+esc(rows[j].name)+'</td><td>'+esc(rows[j].time)+'</td></tr>'}}else{h+='<tr><td class="muted">'+t().none+'</td></tr>'}
h+='</tbody></table></div>';
}else if(tab==='ot'){
h+='<div class="card"><div class="sub">'+t().markot+'</div></div>';
for(var k=0;k<rows.length;k++){h+='<button class="btn o" data-ot="'+esc(rows[k].phone)+'" data-nm="'+esc(rows[k].name)+'">⏰ '+esc(rows[k].name)+'</button>'}
}else if(tab==='eq'){
h+='<div class="card"><h2>🚜 '+s().add+'</h2><label>'+s().type+'</label><input id="eqType"><label>'+s().vendor+'</label><input id="eqVendor"><label>'+s().count+'</label><input id="eqCount" type="number" value="1"><label>'+s().status+'</label><select id="eqStatus"><option value="present">'+s().present+'</option><option value="idle">'+s().idle+'</option></select><label>'+s().reason+'</label><input id="eqReason"><label>'+s().operator+'</label><input id="eqOperator"><label>'+s().otHours+'</label><input id="eqOT" type="number" step="0.5" value="0"><label>'+s().remarks+'</label><input id="eqRemarks"><button class="btn g" id="eqAdd">✅ '+s().add+'</button></div>';
h+='<div class="card"><table><tbody>';
for(var a=0;a<eq.length;a++){h+='<tr><td>'+esc(eq[a].equipment_type)+'</td><td>'+esc(eq[a].vendor||'')+'</td><td>'+eq[a].count+'</td><td>'+esc(eq[a].status)+'</td></tr>'}
h+='</tbody></table></div>';
}else if(tab==='sup'){
h+='<div class="card"><h2>📦 '+s().add+'</h2><label>'+s().item+'</label><input id="suItem"><label>'+s().qty+'</label><input id="suQty" type="number" step="0.01" value="0"><label>'+s().unit+'</label><input id="suUnit"><label>'+s().remarks+'</label><input id="suRemarks"><button class="btn g" id="suAdd">✅ '+s().add+'</button></div>';
h+='<div class="card"><table><tbody>';
for(var b=0;b<sup.length;b++){h+='<tr><td>'+esc(sup[b].item)+'</td><td>'+sup[b].quantity+'</td><td>'+esc(sup[b].unit||'')+'</td></tr>'}
h+='</tbody></table></div>';
}
}
$('view').innerHTML=h;
if($('lb')){$('lb').onclick=function(){doLogin($('lp').value)}}
each('[data-site]',function(x){site=x.dataset.site;post('/api/supervisor/session',{phone:me.phone,site:site}).then(function(r){sess=r;load()})});
each('[data-tab]',function(x){tab=x.dataset.tab;render()});
each('[data-ot]',function(x){otPhone=x.dataset.ot;$('mt').textContent='⏰ '+x.dataset.nm;$('mh').value='0';$('modal').style.display='flex'});
if($('switch')){$('switch').onclick=function(){site=null;sess=null;render()}}
if($('logout')){$('logout').onclick=logout}
if($('eqAdd')){$('eqAdd').onclick=addEquipment}
if($('suAdd')){$('suAdd').onclick=addSupply}
if(tab==='qr'&&sess&&$('qr')){try{RCQRdraw($('qr'),location.origin+'/scan?t='+sess.token,520)}catch(e){}$('vs').innerHTML='✅ '+t().valid+' <b>'+esc(sess.until)+'</b>'}
}
function doLogin(phone){
post('/api/supervisor/login',{phone:phone}).then(function(r){
if(r.error){if($('le')){$('le').textContent='⚠️ '+r.error}return}
me=r;localStorage.setItem('rc_sup_phone',r.phone);render()})}
function logout(){
localStorage.removeItem('rc_sup_phone');
me=null;site=null;sess=null;rows=[];eq=[];sup=[];present=false;presentSince='';render()}
function load(){
get('/api/supervisor/dashboard?phone='+encodeURIComponent(me.phone)+'&site='+encodeURIComponent(site)).then(function(r){
rows=r.attendance||[];eq=r.equipment||[];sup=r.supply||[];curDate=r.date||today();present=!!r.present;presentSince=r.present_since||'';render()})}
function addEquipment(){
post('/api/equipment',{supervisor_phone:me.phone,site:site,date:curDate||today(),equipment_type:$('eqType').value,vendor:$('eqVendor').value,count:Number($('eqCount').value||1),status:$('eqStatus').value,idle_reason:$('eqReason').value,operator_name:$('eqOperator').value,ot_hours:Number($('eqOT').value||0),remarks:$('eqRemarks').value}).then(function(r){if(r.error){alert('⚠️ '+r.error);return}alert('✅ '+s().saved);load()})}
function addSupply(){
post('/api/supply',{supervisor_phone:me.phone,site:site,date:curDate||today(),item:$('suItem').value,quantity:Number($('suQty').value||0),unit:$('suUnit').value,remarks:$('suRemarks').value}).then(function(r){if(r.error){alert('⚠️ '+r.error);return}alert('✅ '+s().saved);load()})}
$('mok').onclick=function(){var h=parseFloat($('mh').value);if(!(h>0)){return}$('modal').style.display='none';post('/api/supervisor/ot',{supervisor_phone:me.phone,phone:otPhone,site:site,date:curDate||today(),ot_hours:h}).then(function(){alert('✅ '+t().sent);load()})};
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
bindLangs(render);setDir();
var saved=localStorage.getItem('rc_sup_phone');
if(saved&&!tok){doLogin(saved)}else{render()}
if(tok){setInterval(qrMode,15000)}else{setInterval(function(){if(me&&site){load()}},15000)}
try{if(navigator.wakeLock){navigator.wakeLock.request('screen')}}catch(e){}
</script></body></html>`;
}

