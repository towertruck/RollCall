import { CSS, LANGBAR, T, UTIL } from './ui.js';
import { QR_JS } from './qrbundle.js';

const X = {
  en: { logout:'Logout', change:'Change site', eq:'Equipment', supply:'Supply', present:'Marked present', waiting:'Waiting for first scan', since:'since', scans:'scans', type:'Type', vendor:'Vendor', count:'Count', status:'Status', idle:'Idle reason', operator:'Operator', remarks:'Remarks', item:'Item', qty:'Quantity', unit:'Unit', add:'Add', none:'None yet', oth:'OT hours', presentStatus:'Present', idleStatus:'Idle' },
  ar: { logout:'خروج', change:'تغيير الموقع', eq:'معدات', supply:'مواد', present:'تم تسجيل حضورك', waiting:'بانتظار أول مسح', since:'منذ', scans:'مسح', type:'نوع', vendor:'مورد', count:'عدد', status:'حالة', idle:'سبب التوقف', operator:'مشغل', remarks:'ملاحظات', item:'صنف', qty:'كمية', unit:'وحدة', add:'إضافة', none:'لا يوجد', oth:'ساعات إضافية', presentStatus:'موجود', idleStatus:'متوقف' },
  hi: { logout:'लॉगआउट', change:'साइट बदलें', eq:'उपकरण', supply:'सामग्री', present:'उपस्थित दर्ज', waiting:'पहले स्कैन की प्रतीक्षा', since:'से', scans:'स्कैन', type:'प्रकार', vendor:'विक्रेता', count:'संख्या', status:'स्थिति', idle:'रुकावट कारण', operator:'ऑपरेटर', remarks:'टिप्पणी', item:'वस्तु', qty:'मात्रा', unit:'इकाई', add:'जोड़ें', none:'कुछ नहीं', oth:'ओटी घंटे', presentStatus:'उपस्थित', idleStatus:'रुका' },
  ur: { logout:'لاگ آؤٹ', change:'سائٹ تبدیل کریں', eq:'آلات', supply:'سامان', present:'حاضر درج', waiting:'پہلے اسکین کا انتظار', since:'سے', scans:'اسکین', type:'قسم', vendor:'وینڈر', count:'تعداد', status:'حالت', idle:'رکاوٹ وجہ', operator:'آپریٹر', remarks:'نوٹس', item:'چیز', qty:'مقدار', unit:'یونٹ', add:'شامل کریں', none:'کچھ نہیں', oth:'او ٹی گھنٹے', presentStatus:'حاضر', idleStatus:'رکا' }
};

export function supervisorPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷‍♂️ RollCall</b>${LANGBAR}</div>
<div class="wrap"><div id="view"></div></div>
<div id="modal"><div class="box"><div id="mt"></div><input id="mh" class="big" type="number" step="0.5" min="0" max="12" value="0"><button class="btn g" id="mok">✅ OK</button><button class="btn s" id="mno">✖</button></div></div>
<script>${QR_JS}</script>
<script>${UTIL}
var TT=${JSON.stringify(T)};
var XX=${JSON.stringify(X)};
var tok=decodeURIComponent(location.pathname.split('/')[2]||'');
var me=null,site=null,rows=[],eq=[],spl=[],pres=null,tab='qr',sess=null,otPhone=null;
function t(){return TT[lang]}
function x(){return XX[lang]}
function render(){
setDir();
if(tok){qrMode();return}
var h='';
if(!me){
h='<div class="card"><div class="ico">👷‍♂️</div><h2>'+t().login+'</h2><label>📱 '+t().phone+'</label><input class="big" id="lp" type="tel" inputmode="numeric"><button class="btn" id="lb">🔑 '+t().login+'</button><div id="le" class="sub"></div></div>';
}else if(!site){
h='<div class="card"><div class="ico">🏗️</div><h2>'+t().pick+'</h2><div class="sub">👤 '+esc(me.name)+'</div></div>';
for(var i=0;i<me.sites.length;i++){h+='<button class="btn sitebtn" data-site="'+esc(me.sites[i])+'">🏗️ '+esc(me.sites[i])+'</button>'}
h+='<button class="btn s" id="lo">🚪 '+x().logout+'</button>';
}else{
h='<div class="chips"><div class="chip"><small>📍 '+t().site+'</small><b>'+esc(site)+'</b></div><div class="chip"><small>👤</small><b>'+esc(me.name)+'</b></div></div>';
h+='<div class="card '+(pres?'ok':'warn')+'"><div class="sub">'+(pres?'✅ '+x().present+' '+x().since+' '+esc(pres.time)+' · '+pres.count+' '+x().scans:'⏳ '+x().waiting)+'</div></div>';
h+='<div class="tabs"><button data-tab="qr" class="'+(tab==='qr'?'on':'')+'">🎫 '+t().qr+'</button><button data-tab="list" class="'+(tab==='list'?'on':'')+'">📋 '+t().present+' ('+rows.length+')</button><button data-tab="ot" class="'+(tab==='ot'?'on':'')+'">⏰ '+t().ot+'</button><button data-tab="eq" class="'+(tab==='eq'?'on':'')+'">🚜 '+x().eq+'</button><button data-tab="supply" class="'+(tab==='supply'?'on':'')+'">📦 '+x().supply+'</button></div>';
if(tab==='qr'){h+='<div class="card"><canvas id="qr"></canvas><div class="sub" id="vs"></div></div>'}
else if(tab==='list'){
h+='<div class="card"><table><tbody>';
if(rows.length){for(var j=0;j<rows.length;j++){h+='<tr><td>'+(j+1)+'</td><td>'+esc(rows[j].name)+'</td><td>'+esc(rows[j].time)+'</td></tr>'}}else{h+='<tr><td class="muted">'+t().none+'</td></tr>'}
h+='</tbody></table></div>';
}else if(tab==='ot'){
h+='<div class="card"><div class="sub">'+t().markot+'</div></div>';
for(var k=0;k<rows.length;k++){h+='<button class="btn o" data-ot="'+esc(rows[k].phone)+'" data-nm="'+esc(rows[k].name)+'">⏰ '+esc(rows[k].name)+'</button>'}
}else if(tab==='eq'){
h+='<div class="card"><h2>🚜 '+x().add+'</h2><label>'+x().type+'</label><input id="et"><label>'+x().vendor+'</label><input id="ev"><label>'+x().count+'</label><input id="ec" type="number" value="1"><label>'+x().status+'</label><select id="es"><option value="present">'+x().presentStatus+'</option><option value="idle">'+x().idleStatus+'</option></select><label>'+x().idle+'</label><input id="ei"><label>'+x().operator+'</label><input id="eo"><label>'+x().oth+'</label><input id="eot" type="number" step="0.5" value="0"><label>'+x().remarks+'</label><input id="er"><button class="btn g" id="eqAdd">✅ '+x().add+'</button></div>';
h+='<div class="card"><table><tbody>';
if(eq.length){for(var a=0;a<eq.length;a++){h+='<tr><td>'+esc(eq[a].equipment_type)+'</td><td>'+esc(eq[a].vendor||'')+'</td><td>'+eq[a].count+'</td><td>'+esc(eq[a].status)+'</td></tr>'}}else{h+='<tr><td class="muted">'+x().none+'</td></tr>'}
h+='</tbody></table></div>';
}else{
h+='<div class="card"><h2>📦 '+x().add+'</h2><label>'+x().item+'</label><input id="si"><label>'+x().qty+'</label><input id="sq" type="number" step="0.5" value="0"><label>'+x().unit+'</label><input id="su"><label>'+x().remarks+'</label><input id="sr"><button class="btn g" id="supAdd">✅ '+x().add+'</button></div>';
h+='<div class="card"><table><tbody>';
if(spl.length){for(var b=0;b<spl.length;b++){h+='<tr><td>'+esc(spl[b].item)+'</td><td>'+spl[b].quantity+'</td><td>'+esc(spl[b].unit||'')+'</td></tr>'}}else{h+='<tr><td class="muted">'+x().none+'</td></tr>'}
h+='</tbody></table></div>';
}
h+='<button class="btn s" id="cs">🔄 '+x().change+'</button><button class="btn s" id="lo">🚪 '+x().logout+'</button>';
}
$('view').innerHTML=h;
if($('lb')){$('lb').onclick=function(){post('/api/supervisor/login',{phone:$('lp').value}).then(function(r){if(r.error){$('le').textContent='⚠️ '+r.error;return}me=r;localStorage.setItem('rc_sup_phone',me.phone);render()})}}
each('[data-site]',function(y){site=y.dataset.site;post('/api/supervisor/session',{phone:me.phone,site:site}).then(function(r){sess=r;load()})});
each('[data-tab]',function(y){tab=y.dataset.tab;render()});
each('[data-ot]',function(y){otPhone=y.dataset.ot;$('mt').textContent='⏰ '+y.dataset.nm;$('mh').value='0';$('modal').style.display='flex'});
if($('cs')){$('cs').onclick=function(){site=null;sess=null;pres=null;render()}}
if($('lo')){$('lo').onclick=function(){me=null;site=null;sess=null;pres=null;localStorage.removeItem('rc_sup_phone');render()}}
if($('eqAdd')){$('eqAdd').onclick=function(){post('/api/equipment',{supervisor_phone:me.phone,site:site,equipment_type:$('et').value,vendor:$('ev').value,count:Number($('ec').value),status:$('es').value,idle_reason:$('ei').value,operator_name:$('eo').value,ot_hours:Number($('eot').value),remarks:$('er').value}).then(load)}}
if($('supAdd')){$('supAdd').onclick=function(){post('/api/supply',{supervisor_phone:me.phone,site:site,item:$('si').value,quantity:Number($('sq').value),unit:$('su').value,remarks
