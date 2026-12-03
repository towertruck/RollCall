export const CSS = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;font-family:system-ui,"Noto Sans","Noto Sans Arabic","Noto Sans Devanagari","Noto Nastaliq Urdu",Arial,sans-serif;background:#eef0f4;color:#16181d}
.top{background:linear-gradient(180deg,#e8202f,#a80f1c);color:#fff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:5}
.top b{font-size:19px}
.langs{display:flex;gap:5px}
.langs button{border:0;border-radius:9px;padding:7px 9px;font-size:13px;font-weight:800;background:#ffffff33;color:#fff}
.langs button.on{background:#fff;color:#a80f1c}
.wrap{max-width:600px;margin:0 auto;padding:14px}
.wrap.wide{max-width:1100px}
.card{background:#fff;border-radius:18px;padding:18px 16px;box-shadow:0 2px 10px #00000014;margin-bottom:14px}
.card h2{margin:4px 0 12px;font-size:20px;text-align:center}
.btn{width:100%;border:0;border-radius:16px;padding:17px;font-size:20px;font-weight:800;color:#fff;background:linear-gradient(180deg,#f0323f,#b3121f);box-shadow:0 4px 0 #7d0b15;cursor:pointer;margin-top:10px}
.btn:active{transform:translateY(2px);box-shadow:0 2px 0 #7d0b15}
.btn.g{background:linear-gradient(180deg,#25c268,#12833f);box-shadow:0 4px 0 #0b5c2c}
.btn.s{background:linear-gradient(180deg,#8b95a6,#5b6474);box-shadow:0 4px 0 #3f4653}
.btn.o{background:linear-gradient(180deg,#ffa726,#e07a1f);box-shadow:0 4px 0 #a85a00}
.btn.sm{padding:9px 12px;font-size:14px;border-radius:11px;width:auto;margin:3px}
.sitebtn{font-size:24px;padding:28px 16px}
input,select,textarea{width:100%;font-size:18px;padding:13px;border:2px solid #ccd3de;border-radius:12px;font-family:inherit;background:#fff}
input.big{font-size:30px;text-align:center;letter-spacing:2px;direction:ltr;border:3px solid #b3121f}
label{display:block;font-size:13px;font-weight:700;color:#5b6474;margin:10px 0 4px}
.ico{font-size:70px;line-height:1;text-align:center}
.nm{font-size:24px;font-weight:800;text-align:center;margin:8px 0}
.sub{color:#5b6474;font-size:15px;text-align:center;margin-top:6px}
.teams{display:flex;gap:10px}
.teams button{flex:1;padding:18px 8px;border-radius:14px;border:3px solid #ccd3de;background:#fff;font-size:17px;font-weight:800}
.teams button.on{border-color:#b3121f;background:#ffe9eb;color:#a80f1c}
.ok{background:#e7f8ee}.warn{background:#fff5e3}.bad{background:#fdeaea}.blue{background:#eaf1fb}
.hide{display:none}
.chips{display:flex;gap:8px;margin-bottom:12px}
.chip{flex:1;background:#fff;border-radius:13px;padding:10px;text-align:center}
.chip small{display:block;color:#5b6474;font-size:12px}
.chip b{font-size:17px}
table{width:100%;border-collapse:collapse;font-size:15px}
td,th{padding:8px 6px;border-bottom:1px solid #e6eaf1;text-align:start}
th{background:#16181d;color:#fff}
.pill{display:inline-block;border-radius:20px;padding:3px 10px;font-size:12px;font-weight:800}
.pill.g{background:#d8f5e4;color:#12833f}.pill.r{background:#fde0e0;color:#b3121f}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.tabs button{border:0;border-radius:11px;padding:11px 14px;font-size:15px;font-weight:800;background:#dde3ec;color:#16181d}
.tabs button.on{background:linear-gradient(180deg,#f0323f,#b3121f);color:#fff}
#qr,#mc{display:block;margin:8px auto;width:min(80vw,400px);height:auto;image-rendering:pixelated;background:#fff}
#modal{position:fixed;inset:0;background:#000a;display:none;align-items:center;justify-content:center;z-index:20}
#modal .box{background:#fff;border-radius:18px;padding:18px;text-align:center;max-width:94vw}
#mt{font-weight:800;font-size:19px;margin-bottom:8px}
code{background:#eef0f4;padding:3px 7px;border-radius:6px;word-break:break-all;font-size:12px}
.muted{color:#5b6474;font-size:13px}
`;

export const LANGBAR = '<div class="langs"><button data-l="en">EN</button><button data-l="ar">ع</button><button data-l="hi">हि</button><button data-l="ur">اردو</button></div>';

export const T = {
  en: { site:'SITE', date:'DATE', title:'Type your phone number', btn:'SUBMIT', ok:'Attendance marked', already:'Already marked today', closed:'Attendance closed', invalid:'Wrong or old QR', bad:'Check the number', net:'No internet. Try again.', neww:'NEW WORKER', nm:'Your name', nat:'Nationality', team:'Team', t1:'Sanjeev', t2:'Foreman', save:'SUBMIT', login:'Login', phone:'Your phone number', pick:'SELECT YOUR SITE', qr:'Show QR', present:'Present', ot:'Mark OT', sent:'Sent for approval', valid:'Valid until', back:'Back', none:'Nobody yet', markot:'Tap a worker to add OT' },
  ar: { site:'الموقع', date:'التاريخ', title:'اكتب رقم هاتفك', btn:'إرسال', ok:'تم تسجيل الحضور', already:'مسجل مسبقا اليوم', closed:'التسجيل مغلق', invalid:'رمز خاطئ أو قديم', bad:'تحقق من الرقم', net:'لا يوجد إنترنت', neww:'عامل جديد', nm:'اسمك', nat:'الجنسية', team:'الفريق', t1:'سانجيف', t2:'فورمان', save:'إرسال', login:'دخول', phone:'رقم هاتفك', pick:'اختر موقعك', qr:'عرض الرمز', present:'الحاضرون', ot:'تسجيل إضافي', sent:'أرسل للموافقة', valid:'صالح حتى', back:'رجوع', none:'لا يوجد أحد', markot:'اضغط على العامل' },
  hi: { site:'साइट', date:'तारीख', title:'अपना फोन नंबर लिखें', btn:'जमा करें', ok:'हाजिरी लग गई', already:'आज पहले से लगी है', closed:'हाजिरी बंद है', invalid:'गलत या पुराना कोड', bad:'नंबर जांचें', net:'इंटरनेट नहीं है', neww:'नया कर्मचारी', nm:'आपका नाम', nat:'राष्ट्रीयता', team:'टीम', t1:'संजीव', t2:'फोरमैन', save:'जमा करें', login:'लोगिन', phone:'आपका फोन नंबर', pick:'अपनी साइट चुनें', qr:'कोड दिखाएं', present:'उपस्थित', ot:'ओटी दर्ज करें', sent:'मंजूरी के लिए भेजा', valid:'मान्य तक', back:'वापस', none:'अभी कोई नहीं', markot:'नाम दबाएं' },
  ur: { site:'سائٹ', date:'تاریخ', title:'اپنا فون نمبر لکھیں', btn:'جمع کرائیں', ok:'حاضری لگ گئی', already:'آج پہلے سے لگی ہے', closed:'حاضری بند ہے', invalid:'غلط یا پرانا کوڈ', bad:'نمبر چیک کریں', net:'انٹرنیٹ نہیں', neww:'نیا ورکر', nm:'آپ کا نام', nat:'قومیت', team:'ٹیم', t1:'سنجیو', t2:'فورمین', save:'جمع کرائیں', login:'لاگ ان', phone:'آپ کا فون نمبر', pick:'اپنی سائٹ منتخب کریں', qr:'کوڈ دکھائیں', present:'حاضر', ot:'او ٹی درج کریں', sent:'منظوری کے لیے بھیجا', valid:'درست تک', back:'واپس', none:'ابھی کوئی نہیں', markot:'نام دبائیں' }
};

export const NATS = [['India','India'],['Pakistan','Pakistan'],['Bangladesh','Bangladesh'],['Nepal','Nepal'],['Sri Lanka','Sri Lanka'],['Egypt','Egypt'],['Saudi','Saudi'],['Kuwait','Kuwait'],['Philippines','Philippines'],['Other','Other']];

export const UTIL = `
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function fd(d){return d?d.split('-').reverse().join('/'):''}
var lang=localStorage.getItem('rc_lang')||'en';
function setDir(){document.documentElement.lang=lang;document.documentElement.dir=(lang==='ar'||lang==='ur')?'rtl':'ltr';var b=document.querySelectorAll('.langs button');for(var i=0;i<b.length;i++){b[i].className=b[i].dataset.l===lang?'on':''}}
function bindLangs(cb){var b=document.querySelectorAll('.langs button');for(var i=0;i<b.length;i++){(function(x){x.onclick=function(){lang=x.dataset.l;localStorage.setItem('rc_lang',lang);setDir();cb()}})(b[i])}}
function post(u,b){return fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json()})}
function get(u){return fetch(u).then(function(r){return r.json()})}
function each(sel,fn){var b=document.querySelectorAll(sel);for(var i=0;i<b.length;i++){(function(x){x.onclick=function(){fn(x)}})(b[i])}}
`;

