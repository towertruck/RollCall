/* RollCall V2.2 — server-side language + notification engine
 * 4 languages: en, ar, hi, ur.  Emoji-first.  Primary block + English block.
 */
export const LANGS = ['en', 'ar', 'hi', 'ur'];

/* Nationality → primary language */
export function langFromNationality(nat) {
  const n = String(nat || '').toLowerCase();
  if (/pakistan/.test(n)) return 'ur';
  if (/india|bangla|nepal|sri ?lanka/.test(n)) return 'hi';
  if (/egypt|saudi|kuwait|emirat|uae|qatar|bahrain|oman|jordan|leban|syria|iraq|sudan|yemen|morocco|tunis|alger|libya|palestin/.test(n)) return 'ar';
  return 'en';
}

/* Respect manual override, then nationality prediction */
export function pickLang(p) {
  if (p && LANGS.includes(p.lang)) return p.lang;
  if (p && LANGS.includes(p.preferred_lang)) return p.preferred_lang;
  return langFromNationality(p && p.nationality);
}

/* Notification templates. {site} {time} {date} {name} {sup} {hours} */
const MSG = {
  present: {
    en: ['✅👷 Attendance Marked', '📍🏗️ Site: {site}', '⏰🕖 Time: {time}', '👷‍♂️🎫 Supervisor: {sup}'],
    hi: ['✅👷 उपस्थिति अंकित', '📍🏗️ साइट: {site}', '⏰🕖 समय: {time}', '👷‍♂️🎫 सुपरवाइज़र: {sup}'],
    ur: ['✅👷 حاضری لگ گئی', '📍🏗️ سائٹ: {site}', '⏰🕖 وقت: {time}', '👷‍♂️🎫 سپروائزر: {sup}'],
    ar: ['✅👷 تم تسجيل الحضور', '📍🏗️ الموقع: {site}', '⏰🕖 الوقت: {time}', '👷‍♂️🎫 المشرف: {sup}'],
  },
  absent: {
    en: ['❌🚫 Absent Today', '📍🏗️ Site: {site}', '📅 Date: {date}', 'ℹ️ No scan recorded by 10:00 AM'],
    hi: ['❌🚫 आज अनुपस्थित', '📍🏗️ साइट: {site}', '📅 तारीख: {date}', 'ℹ️ 10:00 बजे तक स्कैन नहीं'],
    ur: ['❌🚫 آج غیر حاضر', '📍🏗️ سائٹ: {site}', '📅 تاریخ: {date}', 'ℹ️ 10:00 بجے تک اسکین نہیں'],
    ar: ['❌🚫 غائب اليوم', '📍🏗️ الموقع: {site}', '📅 التاريخ: {date}', 'ℹ️ لا يوجد مسح حتى 10:00 ص'],
  },
  other_site: {
    en: ['⛔🔁 Already marked at another site', '📍🏗️ Marked at: {site}', '⏰🕖 Time: {time}', 'ℹ️ Only one attendance per day'],
    hi: ['⛔🔁 दूसरी साइट पर पहले से दर्ज', '📍🏗️ दर्ज साइट: {site}', '⏰🕖 समय: {time}', 'ℹ️ दिन में केवल एक हाजिरी'],
    ur: ['⛔🔁 دوسری سائٹ پر پہلے سے درج', '📍🏗️ درج سائٹ: {site}', '⏰🕖 وقت: {time}', 'ℹ️ ایک دن میں صرف ایک حاضری'],
    ar: ['⛔🔁 مسجل مسبقاً في موقع آخر', '📍🏗️ موقع التسجيل: {site}', '⏰🕖 الوقت: {time}', 'ℹ️ حضور واحد فقط في اليوم'],
  },
    link_prompt: {
    en: ['👷 RollCall Attendance', '🔗 Link your phone to get daily updates', '👇 Tap the button below'],
    hi: ['👷 RollCall हाजिरी', '🔗 रोज़ाना अपडेट के लिए अपना नंबर जोड़ें', '👇 नीचे बटन दबाएं'],
    ur: ['👷 RollCall حاضری', '🔗 روزانہ اپڈیٹ کے لیے اپنا نمبر لنک کریں', '👇 نیچے بٹن دبائیں'],
    ar: ['👷 RollCall للحضور', '🔗 اربط رقمك لتصلك التحديثات اليومية', '👇 اضغط الزر أدناه'],
  },
  linked: {
    en: ['✅🔗 Telegram linked!', '👤 Name: {name}', 'ℹ️ You will get daily attendance messages'],
    hi: ['✅🔗 टेलीग्राम जुड़ गया!', '👤 नाम: {name}', 'ℹ️ अब रोज़ हाजिरी के मैसेज मिलेंगे'],
    ur: ['✅🔗 ٹیلیگرام لنک ہو گیا!', '👤 نام: {name}', 'ℹ️ اب روزانہ حاضری کے میسج ملیں گے'],
    ar: ['✅🔗 تم ربط تيليجرام!', '👤 الاسم: {name}', 'ℹ️ ستصلك رسائل الحضور اليومية'],
  },
  sup_linked: {
    en: ['✅🔗 Site alerts linked', '👤 Name: {name}', 'ℹ️ You will receive attendance & OT alerts'],
    hi: ['✅🔗 साइट अलर्ट जुड़ गए', '👤 नाम: {name}', 'ℹ️ आपको हाजिरी और OT अलर्ट मिलेंगे'],
    ur: ['✅🔗 سائٹ الرٹ لنک ہو گئے', '👤 نام: {name}', 'ℹ️ آپ کو حاضری اور OT الرٹ ملیں گے'],
    ar: ['✅🔗 تم ربط تنبيهات الموقع', '👤 الاسم: {name}', 'ℹ️ ستصلك تنبيهات الحضور والإضافي'],
  },
  not_registered: {
    en: ['❓ Number not registered', 'ℹ️ Ask your supervisor or admin to add you first'],
    hi: ['❓ नंबर पंजीकृत नहीं है', 'ℹ️ पहले सुपरवाइजर/एडमिन से खुद को जोड़वाएं'],
    ur: ['❓ نمبر رجسٹرڈ نہیں ہے', 'ℹ️ پہلے سپروائزر/ایڈمن سے اپنا اندراج کروائیں'],
    ar: ['❓ الرقم غير مسجل', 'ℹ️ اطلب من المشرف أو المسؤول تسجيلك أولاً'],
  },
  welcome: {
    en: ['✅🎉 You are registered!', '👤 Name: {name}', '📍🏗️ Site: {site}', 'ℹ️ Scan the QR daily to mark attendance'],
    hi: ['✅🎉 आप पंजीकृत हो गए!', '👤 नाम: {name}', '📍🏗️ साइट: {site}', 'ℹ️ रोज़ QR स्कैन करें'],
    ur: ['✅🎉 آپ رجسٹر ہو گئے!', '👤 نام: {name}', '📍🏗️ سائٹ: {site}', 'ℹ️ روزانہ QR اسکین کریں'],
    ar: ['✅🎉 تم تسجيلك!', '👤 الاسم: {name}', '📍🏗️ الموقع: {site}', 'ℹ️ امسح QR يومياً'],
  },
  ot_approved: {
    en: ['⏰💰 Overtime Approved', '📍🏗️ Site: {site}', '📅 Date: {date}', '➕ OT: {hours} h'],
    hi: ['⏰💰 ओवरटाइम स्वीकृत', '📍🏗️ साइट: {site}', '📅 तारीख: {date}', '➕ ओटी: {hours} घंटे'],
    ur: ['⏰💰 اوور ٹائم منظور', '📍🏗️ سائٹ: {site}', '📅 تاریخ: {date}', '➕ او ٹی: {hours} گھنٹے'],
    ar: ['⏰💰 تمت الموافقة على الإضافي', '📍🏗️ الموقع: {site}', '📅 التاريخ: {date}', '➕ إضافي: {hours} س'],
  },
};

function fill(lines, v) {
  return lines.map((l) => l.replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? v[k] : ''))).join('\n');
}

/* Build dual-block message: primary language first, English second */
export function buildNotice(type, lang, vars) {
  const t = MSG[type];
  if (!t) return '';
  const primary = fill(t[lang] || t.en, vars);
  if (lang === 'en') return primary;
  return primary + '\n\n———\n\n' + fill(t.en, vars);
}

