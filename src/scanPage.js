import { CSS, LANGBAR, T, NATS, UTIL } from './ui.js';

const DUP = {
  en: {
    dup: 'Already marked',
    info: 'This phone already has attendance today at this site.',
    other: 'Already marked at another site',
    otherInfo: 'This phone already has attendance today at the site below. Only one attendance per day.',
    time: 'Time',
    site: 'Site',
    date: 'Date',
    sup: 'Supervisor'
  },
  ar: {
    dup: 'مسجل مسبقا',
    info: 'هذا الهاتف لديه حضور اليوم في هذا الموقع.',
    other: 'مسجل مسبقاً في موقع آخر',
    otherInfo: 'هذا الهاتف لديه حضور اليوم في الموقع الموضح أدناه. يسمح بحضور واحد فقط في اليوم.',
    time: 'الوقت',
    site: 'الموقع',
    date: 'التاريخ',
    sup: 'المشرف'
  },
  hi: {
    dup: 'पहले से दर्ज',
    info: 'इस फोन की हाजिरी आज इस साइट पर लग चुकी है.',
    other: 'दूसरी साइट पर दर्ज',
    otherInfo: 'इस फोन की हाजिरी आज नीचे दिखाई गई साइट पर लग चुकी है. दिन में केवल एक हाजिरी मान्य है.',
    time: 'समय',
    site: 'साइट',
    date: 'तारीख',
    sup: 'सुपरवाइजर'
  },
  ur: {
    dup: 'پہلے سے درج',
    info: 'اس فون کی حاضری آج اس سائٹ پر لگ چکی ہے.',
    other: 'دوسری سائٹ پر درج',
    otherInfo: 'اس فون کی حاضری آج نیچے دکھائی گئی سائٹ پر لگ چکی ہے۔ ایک دن میں صرف ایک حاضری کی اجازت ہے۔',
    time: 'وقت',
    site: 'سائٹ',
    date: 'تاریخ',
    sup: 'سپروائزر'
  }
};

export function scanPage() {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RollCall</title><style>${CSS}</style></head><body>
<div class="top"><b>👷 RollCall</b>${LANGBAR}</div>
<div class="wrap">
<div class="chips"><div class="chip"><small id="lS"></small><b id="vS">-</b></div><div class="chip"><small id="lD"></small><b id="vD">-</b></div></div>
<div id="view"></div></div>
<script>${UTIL}
var TT=${JSON.stringify(T)};
var NN=${JSON.stringify(NATS)};
var DD=${JSON.stringify(DUP)};
var tok=new URLSearchParams(location.search).get('t')||'';
var info=null,state='form',res=null,team='FOREMAN',phone='';
function t(){return TT[lang]}
function d(){return DD[lang]}
function render(){
setDir();
$('lS').textContent=t().site;$('lD').textContent=t().date;
$('vS').textContent=info&&info.site?info.site:'-';
$('vD').textContent=info&&info.date?fd(info.date):'-';
var h='';
if(state==='invalid'){h='<div class="card bad"><div class="ico">⛔</div><h2>'+t().invalid+'</h2></div>'}
else if(state==='closed'){h='<div class="card"><div class="ico">⏰</div><h2>'+t().closed+'</h2></div>'}
else if(state==='ok'){h='<div class="card ok"><div class="ico">✅</div><h2>'+t().ok+'</h2><div class="nm">'+esc(res.name)+'</div><div class="sub">'+esc(res.time)+'</div></div>'}
else if(state==='already'||state==='other_site'){
var isOther=state==='other_site';
h='<div class="card bad"><div class="ico">'+(isOther?'⛔':'⚠️')+'</div><h2>'+(isOther?d().other:d().dup)+'</h2><div class="nm">'+esc(res.name)+'</div><div class="sub">'+(isOther?d().otherInfo:d().info)+'</div>';
h+='<table><tbody>';
h+='<tr><td>🕐 '+d().time+'</td><td><b>'+esc(res.time||'-')+'</b></td></tr>';
h+='<tr><td>🏗️ '+d().site+'</td><td><b>'+esc(res.site||info&&info.site||'-')+'</b></td></tr>';
h+='<tr><td>📅 '+d().date+'</td><td><b>'+fd(res.date||info&&info.date||'')+'</b></td></tr>';
h+='<tr><td>👷‍♂️ '+d().sup+'</td><td><b>'+esc(res.supervisor||'-')+'</b></td></tr>';
h+='</tbody></table></div>';
}
else if(state==='unknown'){
h='<div class="card"><div class="ico">🆕</div><h2>'+t().neww+'</h2><div class="nm">'+esc(phone)+'</div>';
h+='<label>👤 '+t().nm+'</label><input id="wn">';
h+='<label>🌍 '+t().nat+'</label><select id="nt"><option value="">-</option>';
for(var i=0;i<NN.length;i++){h+='<option value="'+NN[i][0]+'">'+NN[i][1]+'</option>'}
h+='</select><label>👥 '+t().team+'</label><div class="teams">';
h+='<button data-t="SANJEEV" class="'+(team==='SANJEEV'?'on':'')+'">'+t().t1+'</button>';
h+='<button data-t="FOREMAN" class="'+(team==='FOREMAN'?'on':'')+'">'+t().t2+'</button></div>';
h+='<button class="btn g" id="sv">✅ '+t().save+'</button></div>';
}else{
h='<div class="card"><div class="ico">📱</div><h2>'+t().title+'</h2><input class="big" id="ph" type="tel" inputmode="numeric" value="'+esc(phone)+'">';
if(state==='bad'){h+='<div class="sub">⚠️ '+t().bad+'</div>'}
if(state==='net'){h+='<div class="sub">📡 '+t().net+'</div>'}
h+='<button class="btn" id="go">✅ '+t().btn+'</button></div>';
}
$('view').innerHTML=h;
if($('go')){$('go').onclick=send;$('ph').focus()}
if($('sv')){$('sv').onclick=reg;each('.teams button',function(x){var n=$('wn').value,v=$('nt').value;team=x.dataset.t;render();$('wn').value=n;$('nt').value=v})}
}
function handle(r){res=r;phone=r.phone||phone;state=r.status;render()}
function send(){phone=$('ph').value;post('/api/scan',{t:tok,phone:phone}).then(handle).catch(function(){state='net';render()})}
function reg(){var n=$('wn').value.trim();if(n.length<2){return}post('/api/register',{t:tok,phone:phone,name:n,team:team,nationality:$('nt').value}).then(handle).catch(function(){state='net';render()})}
bindLangs(render);render();
get('/api/info?t='+encodeURIComponent(tok)).then(function(r){info=r;if(r.status==='invalid'||r.status==='closed'){state=r.status}render()}).catch(render);
</script></body></html>`;
}
