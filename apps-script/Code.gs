/**
 * DPS LEAVE: saves each leave request in this Google Sheet, keeps the performa PDF in
 * Google Drive and emails it to the school.
 * 1. Run "setup" once.  2. Fill in the Settings and Teachers tabs.  3. Deploy as a web app.
 * Keep names and codes only in the Sheet, never in this file.
 * @OnlyCurrentDoc
 */
var APP = 'https://leave.stockmarketguruji.co.in/';
var HEAD = ['Received', 'Name', 'Designation', 'Block', 'Subject', 'From', 'To', 'Days', 'Leaves in month', 'Reason', 'Periods', 'Email', 'ID', 'PDF'];
var COL = { email: 12, id: 13, pdf: 14 }; // new columns go at the end, so old rows stay right
var FOLDER = 'DPS Leave Performas';
var STAFF = ['Name', 'Code', 'Title', 'Designation', 'Block', 'Active']; // the Teachers tab
var BLOCKS = ['KG BLOCK', '1\u20132 BLOCK', '3\u20134 BLOCK', '5\u20136 BLOCK', '7\u20138 BLOCK', '9\u201310 BLOCK', 'XI\u2013XII BLOCK', 'NON-TEACHING'];

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var leaves = ss.getSheetByName('Leaves') || ss.insertSheet('Leaves');
  leaves.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#143b70').setFontColor('#ffffff');
  leaves.setFrozenRows(1);
  var set = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
  if (set.getLastRow() === 0) {
    set.getRange('B1:B2').setNumberFormat('@');
    set.getRange('A1:C2').setValues([
      ['School code', '', 'For staff who are not in the Teachers tab yet. At least 6 letters or numbers.'],
      ['Send email to', '', 'School email. For more than one, put a comma between them.']
    ]);
    set.getRange('A1:A2').setFontWeight('bold');
    set.setColumnWidth(1, 130); set.setColumnWidth(2, 260); set.setColumnWidth(3, 380);
  }
  var staff = ss.getSheetByName('Teachers') || ss.insertSheet('Teachers');
  staff.getRange(1, 1, 1, STAFF.length).setValues([STAFF]).setFontWeight('bold').setBackground('#143b70').setFontColor('#ffffff');
  staff.setFrozenRows(1);
  var rows = staff.getMaxRows() - 1;
  staff.getRange(2, 2, rows, 1).setNumberFormat('@');
  [[3, ['Ms', 'Mr']], [5, BLOCKS], [6, ['YES', 'NO']]].forEach(function (c) {
    staff.getRange(2, c[0], rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(c[1], true).build());
  });
  staff.setColumnWidth(1, 220); staff.setColumnWidth(4, 170); staff.setColumnWidth(5, 130);
  makeCodes();
  // Asks for every permission now, so staff never meet a permission error later.
  MailApp.getRemainingDailyQuota();
  logo_('crest.png');
  folder_();
}

function onOpen() { SpreadsheetApp.getUi().createMenu('DPS Leave').addItem('Make missing codes', 'makeCodes').addToUi(); }

// Gives a new code to every name in the Teachers tab that has none. Old codes never change.
function makeCodes() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Teachers');
  if (!sheet || sheet.getLastRow() < 2) return;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues(), used = {};
  rows.forEach(function (r) { used[norm_(r[1])] = true; });
  rows.forEach(function (r, i) {
    if (!norm_(r[0]) || norm_(r[1])) return;
    var code;
    do { code = newCode_(); } while (used[code]);
    used[code] = true;
    sheet.getRange(i + 2, 2).setNumberFormat('@').setValue(code);
  });
}

// 6 letters and numbers, without the ones that look alike (0 O, 1 I L).
function newCode_() {
  var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', hex = Utilities.getUuid().replace(/-/g, ''), out = '';
  // The last 12 digits of a UUID are all random; two are used for each letter.
  for (var i = 0; i < 6; i++) out += abc.charAt(parseInt(hex.substr(20 + i * 2, 2), 16) % abc.length);
  return out;
}

function norm_(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase(); }

// A code of 5 digits must stay right when the Sheet drops its first zero (09123 becomes 9123).
function code_(v) { v = norm_(v); return /^\d{1,4}$/.test(v) ? ('0000' + v).slice(-5) : v; }

// Everyone in the Teachers tab. Active empty means YES.
function staff_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Teachers');
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, STAFF.length).getDisplayValues().map(function (r) {
    return { name: norm_(r[0]), code: norm_(r[1]) ? code_(r[1]) : '', title: norm_(r[2]) === 'MR' ? 'Mr' : norm_(r[2]) ? 'Ms' : '', designation: norm_(r[3]), block: norm_(r[4]), active: norm_(r[5]) !== 'NO' };
  }).filter(function (p) { return p.name; });
}

// The app asks for names while a teacher types. This address is public, so it needs 3 letters,
// gives only a few names and never gives a code.
function doGet(e) {
  var q = e && e.parameter && e.parameter.q;
  if (q === undefined) return ContentService.createTextOutput('DPS LEAVE is working.');
  try {
    q = norm_(q);
    if (q.length < 3 || q.length > 60) return reply_({ ok: true, names: [] });
    // Names of the chosen block, in the order of the Sheet. Other blocks only when it has no match.
    var all = staff_().filter(function (p) { return p.active && (' ' + p.name).indexOf(' ' + q) >= 0; });
    var block = norm_(e.parameter.block), own = all.filter(function (p) { return p.block === block; });
    return reply_({ ok: true, names: (own.length ? own : all).slice(0, 6).map(function (p) { return { name: p.name, title: p.title, designation: p.designation, block: p.block }; }) });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'server' });
  }
}

function doPost(e) {
  try {
    return reply_(receive_(e));
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'server' });
  }
}

function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function receive_(e) {
  var raw = e && e.postData && e.postData.contents || '';
  if (!raw || raw.length > 600000) return { ok: false, error: 'bad' };
  var d;
  try { d = JSON.parse(raw); } catch (x) { return { ok: false, error: 'bad' }; }
  if (!d || typeof d !== 'object') return { ok: false, error: 'bad' };

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var set = ss.getSheetByName('Settings');
  var code = String(set.getRange('B1').getDisplayValue()).trim();
  var to = String(set.getRange('B2').getDisplayValue()).trim();
  // A name in the Teachers tab needs its own code, also when Active is NO (then none works).
  // Staff whose names are not there yet use the school code. Empty that code to stop this.
  var name = norm_(d.name), same = staff_().filter(function (p) { return p.name === name; });
  if (!same.length && code.length < 6) return { ok: false, error: 'setup' };

  // Too many wrong codes in 10 minutes: stop, so nobody can keep guessing.
  var cache = CacheService.getScriptCache(), wrong = Number(cache.get('wrong') || 0);
  if (wrong >= 30) return { ok: false, error: 'wait' };
  // Codes can be short, so one name also gets only 10 wrong tries in an hour.
  var tries = 'wrong ' + name.slice(0, 60), wrongName = Number(cache.get(tries) || 0);
  if (same.length && wrongName >= 10) return { ok: false, error: 'wait' };
  var typed = norm_(d.code), okCode;
  if (same.length) {
    okCode = same.some(function (p) { return p.active && p.code.length >= 5 && p.code === code_(typed); });
  } else okCode = typed === norm_(code);
  if (!okCode) {
    cache.put('wrong', String(wrong + 1), 600);
    if (same.length) cache.put(tries, String(wrongName + 1), 3600);
    return { ok: false, error: 'code' };
  }

  var r = clean_(d);
  if (!r) return { ok: false, error: 'bad' };

  var sheet = ss.getSheetByName('Leaves'), tz = ss.getSpreadsheetTimeZone(), row;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // The same request sent twice (weak network) is saved and emailed once.
    var last = sheet.getLastRow(), from = Math.max(2, last - 199);
    if (last >= 2) {
      var ids = sheet.getRange(from, COL.email, last - from + 1, 2).getValues();
      for (var i = 0; i < ids.length; i++) if (ids[i][1] === r.id) return { ok: true, again: true, email: ids[i][0] !== 'NOT SENT' };
    }
    row = last + 1;
    sheet.getRange(row, 1, 1, HEAD.length).setValues([[
      new Date(), cell_(r.title + ' ' + r.name), cell_(r.designation), cell_(r.block), cell_(r.subject),
      Utilities.parseDate(r.from, tz, 'yyyy-MM-dd'), Utilities.parseDate(r.to, tz, 'yyyy-MM-dd'),
      Number(r.days), r.monthLeaves === '' ? '' : Number(r.monthLeaves), cell_(r.reason),
      cell_(r.periods.map(function (p) { return p.per + ': ' + [p.cls, p.sub].filter(String).join(' '); }).join(', ')), 'SENDING', r.id, ''
    ]]);
    sheet.getRange(row, 1).setNumberFormat('dd/mm/yyyy hh:mm');
    sheet.getRange(row, 6, 1, 2).setNumberFormat('dd/mm/yyyy');
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }

  // The row is safe now. A problem with the PDF, Drive or the email must not lose the request.
  var pdf = null, sent = false;
  try { pdf = pdf_(r); } catch (err) { console.error(err); }
  if (pdf) try {
    var url = folder_().createFile(pdf).getUrl();
    sheet.getRange(row, COL.pdf).setRichTextValue(SpreadsheetApp.newRichTextValue().setText('Open PDF').setLinkUrl(url).build());
  } catch (err) { console.error(err); }
  try { sendMail_(r, to, pdf); sent = true; } catch (err) { console.error(err); }
  sheet.getRange(row, COL.email).setValue(sent ? 'SENT' : 'NOT SENT');
  return { ok: true, email: sent };
}

// The Drive folder for the PDFs. It is private to this Google account unless the school shares it.
function folder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('folder');
  if (id) try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) { /* deleted: make a new one */ }
  var made = DriveApp.createFolder(FOLDER);
  props.setProperty('folder', made.getId());
  return made;
}

// Takes only the fields we know, in the sizes we expect.
function clean_(d) {
  function t(v, n) { return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n).toUpperCase(); }
  var r = {
    id: String(d.id || ''), title: d.title === 'Mr' ? 'Mr' : 'Ms', name: t(d.name, 60), designation: t(d.designation, 40),
    block: t(d.block, 20), subject: t(d.subject, 30), from: String(d.from || ''), to: String(d.to || ''),
    days: t(d.days, 5), monthLeaves: t(d.monthLeaves, 5), reason: t(d.reason, 90), date: String(d.date || ''), periods: [], sign: ''
  };
  var day = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, num = /^\d{1,3}(\.5)?$/;
  if (!/^[a-z0-9-]{10,40}$/i.test(r.id) || !r.name || !r.designation || !r.block || !r.reason) return null;
  if (!day.test(r.from) || !day.test(r.to) || !day.test(r.date) || r.to < r.from || !num.test(r.days)) return null;
  if (r.monthLeaves !== '' && !num.test(r.monthLeaves)) return null;
  r.teaching = r.block !== 'NON-TEACHING';
  if (r.teaching && Array.isArray(d.periods)) r.periods = d.periods.slice(0, 20).map(function (p) {
    p = p || {};
    return { cls: t(p.cls, 16), per: t(p.per, 5), sub: t(p.sub, 25), topic: t(p.topic, 80), hw: t(p.hw, 80) };
  });
  if (typeof d.sign === 'string' && d.sign.length < 400000 && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(d.sign)) r.sign = d.sign;
  return r;
}

// Text that starts like a formula must stay text in the Sheet.
function cell_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }
function esc_(v) { return String(v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function dmy_(v) { return v.split('-').reverse().join('/'); }
function logo_(file) {
  try { return 'data:image/png;base64,' + Utilities.base64Encode(UrlFetchApp.fetch(APP + file).getContent()); } catch (x) { return ''; }
}

function pdf_(r) {
  return Utilities.newBlob(performa_(r), 'text/html', 'performa.html').getAs('application/pdf')
    .setName('Leave-Performa-' + r.name.replace(/[^A-Z0-9]+/g, '-') + '-' + r.from + '.pdf');
}

function sendMail_(r, to, pdf) {
  if (!to) throw new Error('No email in the Settings tab');
  var who = r.title + ' ' + r.name, when = dmy_(r.from) + (r.to === r.from ? '' : ' to ' + dmy_(r.to));
  MailApp.sendEmail({
    to: to, name: 'DPS LEAVE', subject: 'Leave request: ' + who + ', ' + r.block + ', ' + when,
    body: lines_(r).map(function (l) { return l[0] + ': ' + l[1]; }).join('\n'), htmlBody: mailHtml_(r, !!pdf), attachments: pdf ? [pdf] : []
  });
}

function lines_(r) {
  var a = [['Name', r.title + ' ' + r.name], ['Designation', r.designation], ['Block', r.block]];
  if (r.teaching) a.push(['Subject', r.subject]);
  a.push(['Leave', dmy_(r.from) + ' to ' + dmy_(r.to)], ['Days', r.days], ['Reason', r.reason]);
  if (r.monthLeaves !== '') a.push(['Leaves in month', r.monthLeaves]);
  return a;
}

function grid_(r, css) {
  function td(tag, v) { return '<' + tag + ' style="border:1px solid #111;padding:5px 6px;' + css + '">' + (esc_(v) || '&nbsp;') + '</' + tag + '>'; }
  return '<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse"><tr>' +
    ['Class/ Sec', 'Period', 'Subject', 'Topic to be taught', 'H.W. to be given'].map(function (h) { return td('th', h); }).join('') + '</tr>' +
    (r.periods.length ? r.periods : [{ cls: '', per: '', sub: '', topic: '', hw: '' }]).map(function (p) {
      return '<tr>' + [p.cls, p.per, p.sub, p.topic, p.hw].map(function (v) { return td('td', v); }).join('') + '</tr>';
    }).join('') + '</table>';
}

function mailHtml_(r, hasPdf) {
  return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#17253a"><table cellpadding="4">' + lines_(r).map(function (l) {
    return '<tr><td style="color:#5d6b7d">' + l[0] + '</td><td><b>' + esc_(l[1]) + '</b></td></tr>';
  }).join('') + '</table>' + (r.periods.length ? '<p><b>Periods to cover</b></p>' + grid_(r, 'font-size:13px;text-align:left') : '') +
    '<p style="color:#5d6b7d">' + (hasPdf ? 'The performa is attached as a PDF.' : 'The PDF could not be made this time.') + '</p></div>';
}

// The printed performa. Tables only: Google's PDF maker ignores modern layout.
function performa_(r) {
  function line(parts) {
    return '<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px"><tr>' + parts.map(function (p) {
      return p[1] === undefined ? '<td' + (p[2] ? ' width="' + p[2] + '%"' : '') + ' style="white-space:nowrap">' + p[0] + '</td>'
        : '<td style="white-space:nowrap;padding-right:6px">' + p[0] + '</td><td width="' + p[2] + '%" style="border-bottom:1px solid #111;text-align:center;color:#0a1d55;font-weight:bold">' + (esc_(p[1]) || '&nbsp;') + '</td><td>&nbsp;</td>';
    }).join('') + '</tr></table>';
  }
  var sign = r.sign ? '<img src="' + r.sign + '" height="44">' : '&nbsp;';
  function signs(cols) {
    return '<table width="100%" style="margin-top:26px;text-align:center;font-style:italic;font-weight:bold"><tr>' + cols.map(function (c) {
      return '<td valign="bottom" style="height:50px;color:#0a1d55;font-style:normal">' + (c[1] || '&nbsp;') + '</td>';
    }).join('') + '</tr><tr>' + cols.map(function (c) { return '<td>(' + c[0] + ')</td>'; }).join('') + '</tr></table>';
  }
  var logo = logo_(r.teaching ? 'crest.png' : 'crest-group.png'), block = r.block, me = 'I ' + r.title;
  var body = r.teaching ?
    line([['<b><i>Block</i></b>', block, 88]]) + line([["Sir/Ma'am"]]) +
    line([[me, r.name, 48], ['Designation', r.designation, 28]]) +
    line([['Subject', r.subject, 46], ['Needs', r.days, 14], ['day/days leave']]) +
    line([['on', dmy_(r.from), 24], ['to', dmy_(r.to), 24], ['No. of leaves (in month)', r.monthLeaves, 12]]) +
    line([['Reason', r.reason, 86]]) +
    '<p style="margin-top:18px"><b><i>The amount of work to be done in my absence is given period wise below:</i></b></p>' +
    grid_(r, 'font-size:15px;text-align:center') +
    signs([['Date', dmy_(r.date)], ['Sig. of the teacher', sign], ['Co-ordinator'], ['Principal']]) +
    '<p style="text-align:center;margin-top:16px"><b>Note: As per C.B.S.E. Rules</b></p><ol style="font-size:14px"><li>Leave cannot be claimed as a matter of right.</li><li>Grant of any leave shall depend on exigencies of the institution and shall be at the discretion of the Principal.</li></ol>' :
    line([['<b><i>Block</i></b>', block, 88]]) + line([["Sir/Ma'am"]]) + line([[me, r.name, 90]]) + line([['Designation', r.designation, 82]]) +
    line([['Needs', r.days, 26], ['day/days leave on', dmy_(r.from), 36]]) + line([['to', dmy_(r.to), 40], ['&nbsp;', undefined, 54]]) + line([['Reason', r.reason, 86]]) +
    '<table width="100%" style="margin-top:18px"><tr><td valign="bottom" style="white-space:nowrap">Sig. of the teacher</td><td width="78%" style="border-bottom:1px solid #111;text-align:center">' + sign + '</td></tr></table>' +
    signs([['Date', dmy_(r.date)], ['Co-ordinator'], ['Principal']]);
  return '<html><head><meta charset="utf-8"><style>@page{size:A4;margin:12mm}body{font-family:Arial,Helvetica,sans-serif;font-size:17px;color:#000}</style></head><body>' +
    '<div style="border:1px solid #111;padding:18px 22px"><table width="100%"><tr><td width="90">' + (logo ? '<img src="' + logo + '" width="80">' : '') +
    '</td><td style="text-align:center;font-family:Georgia,serif;font-size:29px;font-weight:bold">' +
    (r.teaching ? 'DASMESH PUBLIC SCHOOL<br>FARIDKOT' : 'DASMESH GROUP OF SCHOOLS<br>FDK/KKP/BRG') +
    '</td></tr></table><table align="center" style="margin:10px auto"><tr><td style="border:2px solid #111;padding:4px 12px;font-size:21px;font-weight:bold">Leave Performa</td></tr></table>' +
    body + '</div></body></html>';
}
