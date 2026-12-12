/**
 * Review Center Portal - backend
 * Google Apps Script web app, bound to the portal Google Sheet.
 *
 * 1. Run setupPortal() once. It builds the tabs, dropdowns and sample rows.
 * 2. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * 3. Paste the /exec URL into index.html (const API).
 */

var TABS = {
  Users: ['Email', 'Full name', 'Password', 'Role', 'Batch', 'Status', 'Access until', 'Last login', 'Photo'],
  Subjects: ['Code', 'Subject name', 'Order', 'Status'],
  Materials: ['ID', 'Subject', 'Title', 'Link', 'Status', 'Order'],
  Access: ['Who', 'What', 'From', 'Until', 'Note'],
  Sessions: ['Token', 'Email', 'Signed in', 'Expires'],
  Logs: ['Time', 'Email', 'Action', 'Detail'],
  Settings: ['Setting', 'Value']
};

/* ---------- Sheet menu ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Portal')
    .addItem('Scramble typed passwords', 'scramblePasswords')
    .addItem('Rebuild missing tabs', 'setupPortal')
    .addToUi();
}

/* ---------- One-time setup ---------- */

function setupPortal() {
  var ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone('Asia/Manila');

  Object.keys(TABS).forEach(function (name, i) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name, i);
    var h = TABS[name];
    var extra = sh.getMaxColumns() - h.length;
    if (extra > 0) sh.deleteColumns(h.length + 1, extra);
    sh.getRange(1, 1, 1, h.length).setValues([h])
      .setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#0F766E')
      .setVerticalAlignment('middle');
    sh.setFrozenRows(1);
    sh.setRowHeight(1, 34);
  });

  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0) ss.deleteSheet(blank);

  var U = ss.getSheetByName('Users');
  U.getRange('A2:A').setNumberFormat('@');
  U.getRange('C2:C').setNumberFormat('@');
  U.getRange('E2:E').setNumberFormat('@');
  U.getRange('G2:G').setNumberFormat('mmm d, yyyy');
  U.getRange('H2:H').setNumberFormat('mmm d, yyyy h:mm AM/PM');
  U.getRange('D2:D').setDataValidation(list_(['Admin', 'Student']));
  U.getRange('F2:F').setDataValidation(list_(['Active', 'Paused']));
  widths_(U, [240, 190, 210, 90, 120, 90, 130, 180]);

  var S = ss.getSheetByName('Subjects');
  S.getRange('A2:A').setNumberFormat('@');
  S.getRange('D2:D').setDataValidation(list_(['Live', 'Hidden']));
  widths_(S, [150, 300, 70, 90]);

  var M = ss.getSheetByName('Materials');
  M.getRange('A2:B').setNumberFormat('@');
  M.getRange('B2:B').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(S.getRange('A2:A'), false).setAllowInvalid(false).build());
  M.getRange('E2:E').setDataValidation(list_(['Live', 'Draft']));
  widths_(M, [70, 150, 330, 320, 80, 70]);

  var A = ss.getSheetByName('Access');
  A.getRange('A2:B').setNumberFormat('@');
  A.getRange('C2:D').setNumberFormat('mmm d, yyyy');
  widths_(A, [240, 150, 130, 130, 280]);

  var X = ss.getSheetByName('Sessions');
  X.getRange('A2:B').setNumberFormat('@');
  X.getRange('C2:D').setNumberFormat('mmm d, yyyy h:mm AM/PM');
  widths_(X, [320, 240, 180, 180]);

  var L = ss.getSheetByName('Logs');
  L.getRange('A2:A').setNumberFormat('mmm d, yyyy h:mm AM/PM');
  widths_(L, [180, 240, 150, 340]);

  var T = ss.getSheetByName('Settings');
  T.getRange('A2:B').setNumberFormat('@');
  widths_(T, [230, 280]);

  var me = Session.getEffectiveUser().getEmail();
  seed_(U, [
    [me, 'Vincent Nicer', '', 'Admin', '', 'Active', '', ''],
    ['student@test.com', 'Sample Student', 'test1234', 'Student', 'Batch 1', 'Active', '', '']
  ]);
  seed_(S, [
    ['MOD1', 'Module 1', 1, 'Live'], ['MOD2', 'Module 2', 2, 'Live'], ['MOD3', 'Module 3', 3, 'Live'],
    ['MOD4', 'Module 4', 4, 'Live'], ['MOD5', 'Module 5', 5, 'Live'], ['MOD6', 'Module 6', 6, 'Live']
  ]);
  seed_(M, [
    ['M001', 'MOD1', 'General Chemistry', '', 'Live', 1],
    ['M002', 'MOD1', 'Inorganic Chemistry', '', 'Live', 2],
    ['M003', 'MOD1', 'Organic Chemistry', '', 'Live', 3],
    ['M004', 'MOD1', 'Organic Medicinal Chemistry', '', 'Live', 4],
    ['M005', 'MOD2', 'Biochemistry', '', 'Live', 1],
    ['M006', 'MOD2', 'Pharmacognosy', '', 'Live', 2],
    ['M007', 'MOD3', 'Hospital Pharmacy', '', 'Live', 1],
    ['M008', 'MOD3', 'Dispensing', '', 'Live', 2],
    ['M009', 'MOD3', 'Clinical Pharmacy', '', 'Live', 3],
    ['M010', 'MOD3', 'Pharmaceutical Calculations', '', 'Live', 4],
    ['M011', 'MOD4', 'Biopharmaceutics', 'https://rc-biopharlecture.vercel.app', 'Live', 1],
    ['M012', 'MOD4', 'Pharmacology', 'https://rc-pcollecture.vercel.app', 'Live', 2],
    ['M013', 'MOD4', 'Toxicology', '', 'Live', 3],
    ['M014', 'MOD5', 'Dosage Forms and Drug Delivery Systems (DDS)', '', 'Live', 1],
    ['M015', 'MOD5', 'Physical Pharmacy', '', 'Live', 2],
    ['M016', 'MOD5', 'Manufacturing Pharmacy', '', 'Live', 3],
    ['M017', 'MOD5', 'Jurisprudence', '', 'Live', 4],
    ['M018', 'MOD6', 'Quality Assurance and Quality Control', '', 'Live', 1],
    ['M019', 'MOD6', 'Public Health', '', 'Live', 2],
    ['M020', 'MOD6', 'Qualitative and Quantitative Analysis', '', 'Live', 3],
    ['M021', 'MOD6', 'Microbiology and Parasitology', '', 'Live', 4]
  ]);
  seed_(A, [['Batch 1', 'ALL', '', '', 'Sample rule: Batch 1 sees everything']]);
  seed_(T, [['Site name', 'Review Center Portal'], ['Sign-in lasts (hours)', '12']]);

  X.hideSheet();
  ss.setActiveSheet(U);
  SpreadsheetApp.flush();
  Logger.log('Portal tabs are ready.');
}

function list_(values) {
  return SpreadsheetApp.newDataValidation().requireValueInList(values, false).setAllowInvalid(false).build();
}
function widths_(sh, w) {
  w.forEach(function (px, i) { sh.setColumnWidth(i + 1, px); });
}
function seed_(sh, rows) {
  if (sh.getLastRow() <= 1 && rows.length) sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function scramblePasswords() {
  var s = sh_('Users');
  var c = col_(s, 'Password');
  rows_('Users').forEach(function (u) {
    var p = str_(u.Password);
    if (p && p.indexOf('h:') !== 0) s.getRange(u._row, c).setValue(hash_(u.Email, p));
  });
}

/* ---------- Web app entry points ---------- */

function doGet() {
  return json_({ ok: true, app: 'review-center-portal', site: setting_('Site name', 'Review Center Portal') });
}

function doPost(e) {
  var req = {};
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'Bad request.' });
  }
  try {
    return json_(route_(req));
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function route_(req) {
  var a = String(req.action || '');
  if (a === 'ping') return { ok: true, site: setting_('Site name', 'Review Center Portal') };
  if (a === 'login') return withLock_(function () { return login_(req.email, req.password); });

  var me = auth_(req.token);
  if (!me) return { ok: false, expired: true, error: 'Your session ended. Please sign in again.' };

  if (a === 'home') return home_(me);
  if (a === 'open') return open_(me, req.id);
  if (a === 'logout') return withLock_(function () { return logout_(req.token); });
  if (a === 'changePassword') return withLock_(function () { return changePassword_(me, req.oldPassword, req.newPassword); });
  if (a === 'savePhoto') return withLock_(function () { return savePhoto_(me, req.photo); });

  if (!isAdmin_(me)) return { ok: false, error: 'This page is for admins only.' };
  if (a === 'adminData') return adminData_();
  if (a === 'saveUser') return withLock_(function () { return saveUser_(req.user || {}); });
  if (a === 'saveAccess') return withLock_(function () { return saveAccess_(req.access || {}); });
  if (a === 'deleteAccess') return withLock_(function () { return deleteAccess_(req.access || {}); });
  return { ok: false, error: 'Unknown action.' };
}

/* ---------- Student side ---------- */

function login_(email, password) {
  email = norm_(email);
  if (!email || !password) return { ok: false, error: 'Enter your email and password.' };
  var u = findUser_(email);
  if (!u || !pwMatches_(email, u.Password, password)) {
    log_(email, 'Failed sign-in', u ? 'Wrong password' : 'Email not on the list');
    return { ok: false, error: 'Wrong email or password.' };
  }
  var users = sh_('Users');
  if (str_(u.Password).indexOf('h:') !== 0) set_(users, u._row, 'Password', hash_(email, password));
  var why = blocked_(u);
  if (why) {
    log_(email, 'Blocked sign-in', why);
    return { ok: false, error: why };
  }
  cleanSessions_();
  var hours = Number(setting_('Sign-in lasts (hours)', '12')) || 12;
  var now = new Date();
  var token = Utilities.getUuid() + '-' + Utilities.getUuid().slice(0, 8);
  sh_('Sessions').appendRow([token, email, now, new Date(now.getTime() + hours * 3600000)]);
  set_(users, u._row, 'Last login', now);
  log_(email, 'Signed in', '');
  return { ok: true, token: token, user: pub_(u) };
}

function auth_(token) {
  token = str_(token);
  if (!token) return null;
  var sess = rows_('Sessions').filter(function (o) { return str_(o.Token) === token; })[0];
  if (!sess || !isDate_(sess.Expires) || sess.Expires < new Date()) return null;
  var u = findUser_(sess.Email);
  if (!u || blocked_(u)) return null;
  return pub_(u);
}

function allowed_(me) {
  var today = todayIso_();
  var keys = {};
  if (isAdmin_(me)) keys.all = true;
  rows_('Access').forEach(function (g) {
    var who = norm_(g.Who);
    if (!(who === 'all' || who === me.email || (me.batch && who === norm_(me.batch)))) return;
    var from = iso_(g.From), until = iso_(g.Until);
    if (from && from > today) return;
    if (until && until < today) return;
    keys[norm_(g.What)] = true;
  });
  return rows_('Materials').filter(function (m) {
    if (norm_(m.Status) !== 'live') return false;
    return !!(keys.all || keys[norm_(m.ID)] || keys[norm_(m.Subject)]);
  });
}

function home_(me) {
  var mats = allowed_(me);
  var subjects = rows_('Subjects')
    .filter(function (s) { return norm_(s.Status) !== 'hidden'; })
    .sort(byOrder_)
    .map(function (s) {
      var items = mats
        .filter(function (m) { return norm_(m.Subject) === norm_(s.Code); })
        .sort(byOrder_)
        .map(function (m) { return { id: str_(m.ID), title: str_(m.Title), ready: str_(m.Link) !== '' }; });
      return { code: str_(s.Code), name: str_(s['Subject name']), items: items };
    })
    .filter(function (s) { return s.items.length > 0; });
  return { ok: true, user: me, site: setting_('Site name', 'Review Center Portal'), subjects: subjects };
}

function open_(me, id) {
  var m = allowed_(me).filter(function (x) { return norm_(x.ID) === norm_(id); })[0];
  if (!m) {
    log_(me.email, 'Blocked', 'Tried to open ' + str_(id));
    return { ok: false, error: 'You do not have access to this material.' };
  }
  var link = str_(m.Link);
  if (!link) return { ok: false, error: 'This material is not uploaded yet.' };
  log_(me.email, 'Opened', str_(m.Title));
  return { ok: true, title: str_(m.Title), url: link };
}

function logout_(token) {
  var s = sh_('Sessions');
  var r = rows_('Sessions').filter(function (o) { return str_(o.Token) === str_(token); })[0];
  if (r) {
    try { s.deleteRow(r._row); } catch (e) { s.getRange(r._row, 1, 1, 4).clearContent(); }
  }
  return { ok: true };
}

function changePassword_(me, oldPw, newPw) {
  if (!newPw || String(newPw).length < 6) return { ok: false, error: 'Use at least 6 characters.' };
  var u = findUser_(me.email);
  if (!u || !pwMatches_(me.email, u.Password, oldPw)) return { ok: false, error: 'Your current password is wrong.' };
  set_(sh_('Users'), u._row, 'Password', hash_(me.email, newPw));
  log_(me.email, 'Changed password', '');
  return { ok: true };
}

/* Profile photo: a small square picture saved as base64 text (a data URL) in the Users tab, column Photo.
   A Google Sheets cell holds at most 50,000 characters, so the page shrinks the photo before sending it. */
function savePhoto_(me, photo) {
  photo = str_(photo);
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(photo)) return { ok: false, error: 'That photo could not be read. Please try another one.' };
  if (photo.length > 49000) return { ok: false, error: 'That photo is too large. Please try again.' };
  var users = sh_('Users');
  ensureCol_(users, 'Photo');
  var u = findUser_(me.email);
  if (!u) return { ok: false, error: 'Account not found.' };
  set_(users, u._row, 'Photo', photo);
  log_(me.email, 'Photo updated', Math.round(photo.length / 1024) + ' KB');
  return { ok: true, photo: photo };
}

/* ---------- Admin side ---------- */

function adminData_() {
  var users = rows_('Users').map(function (u) {
    return {
      row: u._row, email: norm_(u.Email), name: str_(u['Full name']), role: str_(u.Role) || 'Student',
      batch: str_(u.Batch), status: str_(u.Status), until: iso_(u['Access until']),
      last: isDate_(u['Last login']) ? prettyTime_(u['Last login']) : '', hasPassword: str_(u.Password) !== '',
      photo: str_(u.Photo)
    };
  });
  var access = rows_('Access').map(function (g) {
    return { row: g._row, who: str_(g.Who), what: str_(g.What), from: iso_(g.From), until: iso_(g.Until), note: str_(g.Note) };
  });
  var srows = rows_('Subjects').sort(byOrder_);
  var subjIdx = {};
  srows.forEach(function (s, i) { subjIdx[norm_(s.Code)] = i; });
  var subjects = srows.map(function (s) { return { code: str_(s.Code), name: str_(s['Subject name']), status: str_(s.Status) }; });
  var mrows = rows_('Materials');
  mrows.sort(function (a, b) {
    var sa = subjIdx[norm_(a.Subject)], sb = subjIdx[norm_(b.Subject)];
    sa = sa == null ? 999 : sa;
    sb = sb == null ? 999 : sb;
    return (sa - sb) || byOrder_(a, b);
  });
  var materials = mrows.map(function (m) {
    return { id: str_(m.ID), subject: str_(m.Subject), title: str_(m.Title), status: str_(m.Status), ready: str_(m.Link) !== '' };
  });
  var lv = sh_('Logs').getDataRange().getValues();
  lv.shift();
  var logs = lv.filter(function (r) { return r[0] !== ''; }).slice(-150).reverse().map(function (r) {
    return { time: prettyTime_(r[0]), email: str_(r[1]), action: str_(r[2]), detail: str_(r[3]) };
  });
  return { ok: true, users: users, access: access, subjects: subjects, materials: materials, logs: logs };
}

function saveUser_(u) {
  var s = sh_('Users');
  var email = norm_(u.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid email.' };
  var row = Number(u.row) || 0;
  var all = rows_('Users');
  var dup = all.filter(function (o) { return norm_(o.Email) === email && o._row !== row; })[0];
  if (dup) return { ok: false, error: 'That email is already on the list.' };
  if (row) {
    if (!all.filter(function (o) { return o._row === row; })[0]) {
      return { ok: false, error: 'That person was changed in the Sheet. Reload and try again.' };
    }
  } else {
    if (!u.password || String(u.password).length < 6) return { ok: false, error: 'Give a password of at least 6 characters.' };
    row = s.getLastRow() + 1;
  }
  var vals = {
    'Email': email,
    'Full name': str_(u.name),
    'Role': norm_(u.role) === 'admin' ? 'Admin' : 'Student',
    'Batch': str_(u.batch),
    'Status': norm_(u.status) === 'paused' ? 'Paused' : 'Active',
    'Access until': dateOrBlank_(u.until)
  };
  if (u.password) vals.Password = hash_(email, u.password);
  var h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(str_);
  Object.keys(vals).forEach(function (k) {
    var c = h.indexOf(k) + 1;
    if (c) s.getRange(row, c).setValue(vals[k]);
  });
  return { ok: true };
}

function saveAccess_(g) {
  var who = str_(g.who), what = str_(g.what);
  if (!who || !what) return { ok: false, error: 'Choose who and what.' };
  var from = str_(g.from), until = str_(g.until);
  if (from && until && until < from) return { ok: false, error: 'Until must be on or after From.' };
  sh_('Access').appendRow([who, what, dateOrBlank_(from), dateOrBlank_(until), str_(g.note)]);
  return { ok: true };
}

function deleteAccess_(g) {
  var s = sh_('Access');
  var row = Number(g.row) || 0;
  var r = rows_('Access').filter(function (o) { return o._row === row; })[0];
  if (!r || norm_(r.Who) !== norm_(g.who) || norm_(r.What) !== norm_(g.what)) {
    return { ok: false, error: 'That rule was changed in the Sheet. Reload and try again.' };
  }
  try { s.deleteRow(row); } catch (e) { s.getRange(row, 1, 1, 5).clearContent(); }
  return { ok: true };
}

/* ---------- Helpers ---------- */

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function withLock_(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}
function sh_(name) {
  var s = SpreadsheetApp.getActive().getSheetByName(name);
  if (!s) throw new Error('The ' + name + ' tab is missing. Run setupPortal first.');
  return s;
}
function tz_() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone(); }
function norm_(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
function str_(v) { return String(v == null ? '' : v).trim(); }
function isDate_(v) { return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()); }
function iso_(d) { return isDate_(d) ? Utilities.formatDate(d, tz_(), 'yyyy-MM-dd') : ''; }
function todayIso_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function pretty_(d) { return isDate_(d) ? Utilities.formatDate(d, tz_(), 'MMM d, yyyy') : ''; }
function prettyTime_(d) { return isDate_(d) ? Utilities.formatDate(d, tz_(), 'MMM d, yyyy h:mm a') : str_(d); }
function dateOrBlank_(s) { s = str_(s); return s ? Utilities.parseDate(s, tz_(), 'yyyy-MM-dd') : ''; }
function byOrder_(a, b) { return (Number(a.Order) || 999) - (Number(b.Order) || 999); }

function rows_(name) {
  var v = sh_(name).getDataRange().getValues();
  var h = v.shift().map(str_);
  var out = [];
  for (var i = 0; i < v.length; i++) {
    if (str_(v[i][0]) === '') continue;
    var o = { _row: i + 2 };
    for (var j = 0; j < h.length; j++) o[h[j]] = v[i][j];
    out.push(o);
  }
  return out;
}
function col_(sheet, header) {
  var h = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(str_);
  var c = h.indexOf(header) + 1;
  if (!c) throw new Error('Column "' + header + '" is missing in ' + sheet.getName() + '.');
  return c;
}
function set_(sheet, row, header, value) { sheet.getRange(row, col_(sheet, header)).setValue(value); }
function ensureCol_(sheet, header) {
  var last = sheet.getLastColumn();
  var h = sheet.getRange(1, 1, 1, last).getValues()[0].map(str_);
  if (h.indexOf(header) > -1) return;
  if (sheet.getMaxColumns() <= last) sheet.insertColumnAfter(last);
  sheet.getRange(1, last + 1).setValue(header).setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#0F766E');
  sheet.setColumnWidth(last + 1, 160);
}

function setting_(key, fallback) {
  try {
    var r = rows_('Settings').filter(function (o) { return norm_(o.Setting) === norm_(key); })[0];
    return r && str_(r.Value) !== '' ? str_(r.Value) : fallback;
  } catch (e) {
    return fallback;
  }
}
function log_(email, action, detail) {
  try { sh_('Logs').appendRow([new Date(), email || '', action, detail || '']); } catch (e) {}
}

function findUser_(email) {
  email = norm_(email);
  return rows_('Users').filter(function (o) { return norm_(o.Email) === email; })[0] || null;
}
function isAdmin_(u) { return norm_(u.role) === 'admin'; }
function pub_(u) {
  return { email: norm_(u.Email), name: str_(u['Full name']), role: str_(u.Role) || 'Student', batch: str_(u.Batch), photo: str_(u.Photo) };
}
function blocked_(u) {
  if (norm_(u.Status) !== 'active') return 'Your account is paused. Please contact the admin.';
  var until = iso_(u['Access until']);
  if (until && until < todayIso_()) return 'Your access ended on ' + pretty_(u['Access until']) + '. Please contact the admin.';
  return '';
}

function hash_(email, pw) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, norm_(email) + '|' + String(pw), Utilities.Charset.UTF_8);
  return 'h:' + Utilities.base64Encode(bytes);
}
function pwMatches_(email, stored, typed) {
  stored = str_(stored);
  if (!stored || typed == null || typed === '') return false;
  if (stored.indexOf('h:') === 0) return stored === hash_(email, typed);
  return stored === String(typed);
}

function cleanSessions_() {
  var s = sh_('Sessions');
  var v = s.getDataRange().getValues();
  var now = new Date();
  for (var i = v.length - 1; i >= 1; i--) {
    if (!isDate_(v[i][3]) || v[i][3] < now) {
      try { s.deleteRow(i + 1); } catch (e) { s.getRange(i + 1, 1, 1, 4).clearContent(); }
    }
  }
}
