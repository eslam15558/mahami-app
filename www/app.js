(function () {
'use strict';
var KEY = 'mahami.v1';
var PRI = { high: 'عالية', med: 'متوسطة', low: 'منخفضة' };
var STA = { todo: 'جديدة', doing: 'جارية', done: 'منجزة' };
var state = load();

function nat() { return window.AndroidApp && window.AndroidApp.loadState && window.AndroidApp.saveState ? window.AndroidApp : null; }
function load() {
  var n = nat();
  if (n) { try { var raw = n.loadState(); if (raw) { var ns = JSON.parse(raw); if (ns && Array.isArray(ns.tasks)) return ns; } } catch (e) { } }
  try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.tasks)) return s; } catch (e) { }
  return { tasks: [] };
}
function save() {
  var txt = JSON.stringify(state), ok = false, n = nat();
  if (n) { try { ok = !!n.saveState(txt); } catch (e) { } }
  try { localStorage.setItem(KEY, txt); ok = true; } catch (e) { }
  if (!ok) toast('تعذر الحفظ — المساحة ممتلئة');
}
function uid() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pad(n) { return (n < 10 ? '0' : '') + n; }
function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function today() { return ymd(new Date()); }
function addDays(s, n) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
function fmtD(s) { if (!s) return ''; return new Date(s + 'T00:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
function fmtShort(s) { return new Date(s + 'T00:00:00').toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }); }
function fmtDT(s) { if (!s) return ''; var d = new Date(s); var h = d.getHours(), m = d.getMinutes(); var h12 = h % 12 === 0 ? 12 : h % 12; return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' الساعة \u2066' + num(h12) + ':' + num(Math.floor(m / 10)) + num(m % 10) + '\u2069 ' + (h < 12 ? 'ص' : 'م'); }
function num(n) { return Number(n).toLocaleString('ar-EG'); }
function toast(m) { var t = document.getElementById('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 2400); }
function byId(id) { return state.tasks.filter(function (t) { return t.id === id; })[0]; }
function isOverdue(t) { return !t.archived && t.status !== 'done' && t.due && t.due < today(); }
function active() { return state.tasks.filter(function (t) { return !t.archived; }); }
var PW = { high: 0, med: 1, low: 2 };
function cmp(a, b) {
  if ((a.status === 'done') !== (b.status === 'done')) return a.status === 'done' ? 1 : -1;
  if ((a.due || '9999') !== (b.due || '9999')) return (a.due || '9999') < (b.due || '9999') ? -1 : 1;
  return PW[a.priority] - PW[b.priority];
}

function taskHtml(t) {
  var pills = '';
  if (t.due) pills += '<span class="pill ' + (isOverdue(t) ? 'red' : 'gold') + '">' + esc(fmtD(t.due)) + '</span>';
  pills += '<span class="pill">' + PRI[t.priority] + '</span>';
  if (t.status === 'doing') pills += '<span class="pill green">جارية</span>';
  if (t.remind) pills += '<span class="pill gray">تذكير ' + esc(fmtDT(t.remind)) + '</span>';
  (t.tags || []).forEach(function (g) { pills += '<span class="pill gray">#' + esc(g) + '</span>'; });
  if (t.client) pills += '<span class="pill gray">' + esc(t.client) + '</span>';
  if (t.caseNo) pills += '<span class="pill gray">قضية ' + esc(t.caseNo) + '</span>';
  var subs = t.subs && t.subs.length ? '<span class="pill">' + num(t.subs.filter(function (x) { return x.done; }).length) + '/' + num(t.subs.length) + ' فرعية</span>' : '';
  return '<div class="task p-' + t.priority + (t.status === 'done' ? ' done' : '') + '">' +
    '<button type="button" class="chk' + (t.status === 'done' ? ' on' : '') + '" data-toggle="' + t.id + '" aria-label="تم"><b>' + (t.status === 'done' ? '✓' : '') + '</b></button>' +
    '<a class="tb" href="#/task/' + t.id + '"><div class="tt">' + esc(t.title) + '</div><div class="meta">' + pills + subs + '</div></a></div>';
}
function listHtml(arr, emptyMsg) {
  if (!arr.length) return '<div class="empty"><div class="big">✓</div>' + esc(emptyMsg) + '</div>';
  return arr.map(taskHtml).join('');
}
function counters(arr) {
  var open = arr.filter(function (t) { return t.status !== 'done'; });
  var od = open.filter(isOverdue).length;
  var td = open.filter(function (t) { return t.due === today(); }).length;
  return '<div class="sumrow"><div class="sum"><div class="n">' + num(open.length) + '</div><div class="t">مفتوحة</div></div>' +
    '<div class="sum"><div class="n">' + num(td) + '</div><div class="t">النهاردة</div></div>' +
    '<div class="sum' + (od ? ' bad' : '') + '"><div class="n">' + num(od) + '</div><div class="t">متأخرة</div></div></div>';
}

var V = {};
V.today = function () {
  var a = active(), t0 = today();
  var od = a.filter(isOverdue).sort(cmp);
  var td = a.filter(function (t) { return t.due === t0 && t.status !== 'done'; }).sort(cmp);
  var dn = a.filter(function (t) { return t.status === 'done' && t.due === t0; });
  var nod = a.filter(function (t) { return !t.due && t.status !== 'done'; }).sort(cmp).slice(0, 5);
  var h = '<h1>النهاردة</h1><div class="muted" style="margin:-6px 0 12px">' + esc(fmtShort(t0)) + '</div>' + counters(a);
  if (od.length) h += '<div class="sec"><h2>متأخرة</h2></div>' + listHtml(od, '');
  h += '<div class="sec"><h2>مهام اليوم</h2></div>' + listHtml(td, od.length ? 'مفيش مهام لليوم' : 'مفيش مهام النهاردة. اضغط + لإضافة مهمة.');
  if (nod.length) h += '<div class="sec"><h2>بدون موعد</h2></div>' + listHtml(nod, '');
  if (dn.length) h += '<div class="sec"><h2>أُنجزت اليوم</h2></div>' + listHtml(dn, '');
  return h;
};
V.upcoming = function () {
  var a = active().filter(function (t) { return t.status !== 'done' && t.due && t.due > today(); }).sort(cmp);
  var groups = {};
  a.forEach(function (t) { (groups[t.due] = groups[t.due] || []).push(t); });
  var h = '<h1>القادم</h1>';
  var keys = Object.keys(groups).sort();
  if (!keys.length) return h + '<div class="empty"><div class="big">☼</div>مفيش مهام قادمة.</div>';
  keys.forEach(function (k) { h += '<div class="sec"><h2>' + esc(fmtShort(k)) + '</h2></div>' + groups[k].map(taskHtml).join(''); });
  return h;
};
var F = { q: '', status: '', pri: '', tag: '', sort: 'due' };
V.all = function () {
  var a = active();
  var tags = {};
  a.forEach(function (t) { (t.tags || []).forEach(function (g) { tags[g] = 1; }); });
  var q = F.q.trim();
  var r = a.filter(function (t) {
    if (F.status && t.status !== F.status) return false;
    if (F.pri && t.priority !== F.pri) return false;
    if (F.tag && (t.tags || []).indexOf(F.tag) < 0) return false;
    if (q) { var hay = [t.title, t.details, t.client, t.caseNo, (t.tags || []).join(' ')].join(' '); if (hay.indexOf(q) < 0) return false; }
    return true;
  });
  if (F.sort === 'pri') r.sort(function (x, y) { return PW[x.priority] - PW[y.priority] || cmp(x, y); });
  else if (F.sort === 'new') r.sort(function (x, y) { return y.created - x.created; });
  else r.sort(cmp);
  function chip(k, v, label) { return '<button type="button" class="chip' + (F[k] === v ? ' on' : '') + '" data-f="' + k + '" data-v="' + esc(v) + '">' + esc(label) + '</button>'; }
  var h = '<h1>كل المهام</h1><input id="q" type="search" placeholder="ابحث في العنوان أو التفاصيل أو الوسم" value="' + esc(F.q) + '">' +
    '<div class="chips" style="margin-top:8px">' + chip('status', '', 'كل الحالات') + chip('status', 'todo', 'جديدة') + chip('status', 'doing', 'جارية') + chip('status', 'done', 'منجزة') + '</div>' +
    '<div class="chips">' + chip('pri', '', 'كل الأولويات') + chip('pri', 'high', 'عالية') + chip('pri', 'med', 'متوسطة') + chip('pri', 'low', 'منخفضة') + '</div>';
  var tk = Object.keys(tags);
  if (tk.length) h += '<div class="chips">' + chip('tag', '', 'كل الوسوم') + tk.map(function (g) { return chip('tag', g, '#' + g); }).join('') + '</div>';
  h += '<div class="chips">' + chip('sort', 'due', 'الأقرب موعدًا') + chip('sort', 'pri', 'الأهم أولًا') + chip('sort', 'new', 'الأحدث') + '</div>';
  h += '<div class="muted" style="margin:4px 2px 8px">' + num(r.length) + ' مهمة</div>' + listHtml(r, 'مفيش مهام مطابقة.');
  return h;
};
V.archive = function () {
  var r = state.tasks.filter(function (t) { return t.archived; }).sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
  return '<h1>الأرشيف</h1>' + (r.length ? r.map(function (t) {
    return '<div class="task p-' + t.priority + '"><a class="tb" href="#/task/' + t.id + '"><div class="tt">' + esc(t.title) + '</div><div class="meta"><span class="pill gray">مؤرشفة</span></div></a><button type="button" data-unarch="' + t.id + '">استرجاع</button></div>';
  }).join('') : '<div class="empty"><div class="big">▭</div>الأرشيف فاضي.</div>');
};
V.stats = function () {
  var a = active(), all = state.tasks;
  var done = a.filter(function (t) { return t.status === 'done'; }).length;
  var open = a.length - done;
  var pct = a.length ? Math.round(done * 100 / a.length) : 0;
  var od = a.filter(isOverdue).length;
  function row(label, n, tot) { return '<div class="barrow"><span>' + esc(label) + '</span><span>' + num(n) + '</span></div><div class="bar"><div style="width:' + (tot ? Math.round(n * 100 / tot) : 0) + '%"></div></div>'; }
  var open2 = a.filter(function (t) { return t.status !== 'done'; });
  var h = '<h1>إحصائيات</h1><div class="sumrow"><div class="sum"><div class="n">' + num(a.length) + '</div><div class="t">إجمالي</div></div><div class="sum"><div class="n">' + num(done) + '</div><div class="t">منجزة</div></div><div class="sum' + (od ? ' bad' : '') + '"><div class="n">' + num(od) + '</div><div class="t">متأخرة</div></div></div>';
  h += '<div class="card"><h3>نسبة الإنجاز: ' + num(pct) + '٪</h3><div class="bar"><div style="width:' + pct + '%"></div></div></div>';
  h += '<div class="card"><h3>المفتوحة حسب الأولوية</h3>' + row('عالية', open2.filter(function (t) { return t.priority === 'high'; }).length, open) + row('متوسطة', open2.filter(function (t) { return t.priority === 'med'; }).length, open) + row('منخفضة', open2.filter(function (t) { return t.priority === 'low'; }).length, open) + '</div>';
  h += '<div class="card"><h3>حسب الحالة</h3>' + row('جديدة', a.filter(function (t) { return t.status === 'todo'; }).length, a.length) + row('جارية', a.filter(function (t) { return t.status === 'doing'; }).length, a.length) + row('منجزة', done, a.length) + '</div>';
  h += '<p class="muted">مؤرشفة: ' + num(all.length - a.length) + '</p>';
  return h;
};
V.more = function () {
  return '<h1>المزيد</h1><div class="card list"><a class="li" href="#/archive"><span>الأرشيف</span><span>‹</span></a><a class="li" href="#/settings"><span>الإعدادات والنسخ الاحتياطي</span><span>‹</span></a></div>';
};
V.settings = function () {
  return '<h1>الإعدادات</h1><div class="card"><h3>نسخة احتياطية</h3><p class="muted">كل البيانات على الجهاز بس. صدّر نسخة بصيغة JSON واحتفظ بها، أو استورد نسخة سابقة (الاستيراد يضيف المهام ولا يمسح الموجود).</p>' +
    '<div class="actions"><button type="button" class="primary" id="exp">تصدير نسخة</button><label class="btn" for="imp" style="margin:0">استيراد نسخة</label><input id="imp" type="file" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></div></div>' +
    '<div class="card"><h3>مسح كل البيانات</h3><p class="muted">بيمسح كل المهام من الجهاز نهائيًا. صدّر نسخة قبلها.</p><button type="button" class="danger" id="wipe">مسح الكل</button></div>' +
    '<p class="muted">مهامي — تعمل بالكامل على جهازك بدون إنترنت ولا سيرفر.</p>';
};
function subRow(s) {
  return '<div class="sub"><input type="text" class="stxt" value="' + esc(s.t) + '" placeholder="مهمة فرعية"><button type="button" class="x" data-rmsub aria-label="حذف">×</button></div>';
}
V.form = function (id) {
  var t = id ? byId(id) : null;
  if (id && !t) return '<div class="empty">المهمة مش موجودة.</div>';
  t = t || { title: '', details: '', priority: 'med', status: 'todo', due: today(), remind: '', tags: [], client: '', caseNo: '', subs: [] };
  function opt(o, cur) { return Object.keys(o).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + o[k] + '</option>'; }).join(''); }
  return '<h1>' + (id ? 'تعديل مهمة' : 'مهمة جديدة') + '</h1><form id="f" class="card" novalidate>' +
    '<label>العنوان *</label><input name="title" required maxlength="200" value="' + esc(t.title) + '" placeholder="مثال: تجهيز مذكرة دفاع">' +
    '<label>التفاصيل</label><textarea name="details">' + esc(t.details) + '</textarea>' +
    '<div class="row2"><div><label>الأولوية</label><select name="priority">' + opt(PRI, t.priority) + '</select></div><div><label>الحالة</label><select name="status">' + opt(STA, t.status) + '</select></div></div>' +
    '<label>تاريخ الاستحقاق</label><input name="due" type="date" value="' + esc(t.due || '') + '">' +
    '<label>تذكير</label><input name="remind" type="datetime-local" value="' + esc(t.remind || '') + '">' +
    '<label>وسوم (افصل بينها بفاصلة)</label><input name="tags" value="' + esc((t.tags || []).join('، ')) + '" placeholder="جلسات، عاجل">' +
    '<div class="row2"><div><label>الموكل (اختياري)</label><input name="client" value="' + esc(t.client || '') + '"></div><div><label>رقم القضية (اختياري)</label><input name="caseNo" value="' + esc(t.caseNo || '') + '"></div></div>' +
    '<label>مهام فرعية</label><div id="subs">' + (t.subs || []).map(subRow).join('') + '</div><button type="button" id="addsub" style="margin-top:6px">+ مهمة فرعية</button>' +
    '<div class="actions"><button class="primary" type="submit">حفظ</button><a class="btn" href="' + (id ? '#/task/' + id : '#/today') + '">إلغاء</a></div></form>';
};
V.task = function (id) {
  var t = byId(id);
  if (!t) return '<div class="empty">المهمة مش موجودة.</div>';
  var h = '<h1 style="overflow-wrap:anywhere">' + esc(t.title) + '</h1><div class="meta" style="margin-bottom:10px">';
  h += '<span class="pill ' + (t.status === 'done' ? 'green' : '') + '">' + STA[t.status] + '</span><span class="pill">' + PRI[t.priority] + '</span>';
  if (t.due) h += '<span class="pill ' + (isOverdue(t) ? 'red' : 'gold') + '">' + esc(fmtD(t.due)) + '</span>';
  if (t.archived) h += '<span class="pill gray">مؤرشفة</span>';
  h += '</div>';
  if (t.details) h += '<div class="card" style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(t.details) + '</div>';
  var info = [];
  if (t.remind) info.push('<div>تذكير: ' + esc(fmtDT(t.remind)) + '</div>');
  if (t.client) info.push('<div>الموكل: ' + esc(t.client) + '</div>');
  if (t.caseNo) info.push('<div>القضية: ' + esc(t.caseNo) + '</div>');
  if ((t.tags || []).length) info.push('<div>' + t.tags.map(function (g) { return '<span class="pill gray">#' + esc(g) + '</span>'; }).join(' ') + '</div>');
  if (info.length) h += '<div class="card">' + info.join('') + '</div>';
  if (t.subs && t.subs.length) {
    h += '<div class="card"><h3>المهام الفرعية</h3>' + t.subs.map(function (s, i) {
      return '<div class="sub"><button type="button" class="chk' + (s.done ? ' on' : '') + '" data-sub="' + i + '"><b>' + (s.done ? '✓' : '') + '</b></button><span' + (s.done ? ' style="text-decoration:line-through;color:#6b7688"' : '') + '>' + esc(s.t) + '</span></div>';
    }).join('') + '</div>';
  }
  h += '<div class="actions"><button type="button" class="primary" data-toggle="' + t.id + '">' + (t.status === 'done' ? 'إعادة فتح' : 'تم') + '</button><a class="btn" href="#/edit/' + t.id + '">تعديل</a>' +
    (t.archived ? '<button type="button" data-unarch="' + t.id + '">استرجاع</button>' : '<button type="button" data-arch="' + t.id + '">أرشفة</button>') +
    '<button type="button" class="danger" data-del="' + t.id + '">حذف</button></div>';
  return h;
};

function route() {
  var hash = location.hash.replace(/^#\/?/, '') || 'today';
  var p = hash.split('/'), name = p[0], arg = p[1];
  var main = document.getElementById('main');
  var html;
  if (name === 'new') html = V.form(); else if (name === 'edit') html = V.form(arg); else if (name === 'task') html = V.task(arg);
  else if (V[name]) html = V[name](); else { name = 'today'; html = V.today(); }
  main.innerHTML = html;
  var tab = { today: 1, upcoming: 1, all: 1, stats: 1 }[name] ? name : 'more';
  var links = document.querySelectorAll('#tabs a');
  for (var i = 0; i < links.length; i++) links[i].className = links[i].getAttribute('data-t') === tab ? 'on' : '';
  document.getElementById('fab').className = 'fab' + ((name === 'new' || name === 'edit') ? ' hide' : '');
  window.scrollTo(0, 0);
  wire(name, arg);
  decorate();
}
function decorate() {
  var ins = document.querySelectorAll('main input[type=date], main input[type=datetime-local]');
  Array.prototype.forEach.call(ins, function (inp) {
    var w = document.createElement('span'); w.className = 'datewrap';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    var e = document.createElement('span'); e.className = 'dateecho'; w.appendChild(e);
    function paint() {
      var v = inp.value;
      if (!v) { e.textContent = inp.type === 'date' ? 'اختر التاريخ' : 'بدون تذكير'; e.className = 'dateecho ph'; return; }
      e.className = 'dateecho';
      e.textContent = inp.type === 'date' ? fmtD(v) : fmtDT(v);
    }
    paint(); inp.addEventListener('change', paint); inp.addEventListener('input', paint);
  });
  var fs = document.querySelectorAll('main input:not([type=file]), main textarea');
  Array.prototype.forEach.call(fs, function (el) {
    el.addEventListener('focus', function () { setTimeout(function () { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { } }, 250); });
  });
}
function touch(t) { t.updated = Date.now(); }
function wire(name, arg) {
  var main = document.getElementById('main');
  main.onclick = function (ev) {
    var el = ev.target;
    while (el && el !== main && !(el.getAttribute && (el.hasAttribute('data-toggle') || el.hasAttribute('data-f') || el.hasAttribute('data-arch') || el.hasAttribute('data-unarch') || el.hasAttribute('data-del') || el.hasAttribute('data-sub') || el.hasAttribute('data-rmsub') || el.id === 'addsub' || el.id === 'exp' || el.id === 'wipe'))) el = el.parentNode;
    if (!el || el === main) return;
    var t;
    if (el.hasAttribute('data-toggle')) {
      t = byId(el.getAttribute('data-toggle')); if (!t) return;
      t.status = t.status === 'done' ? 'todo' : 'done'; touch(t); save(); route();
    } else if (el.hasAttribute('data-f')) {
      F[el.getAttribute('data-f')] = el.getAttribute('data-v'); route();
    } else if (el.hasAttribute('data-arch')) {
      t = byId(el.getAttribute('data-arch')); t.archived = true; touch(t); save(); toast('اتأرشفت'); location.hash = '#/today';
    } else if (el.hasAttribute('data-unarch')) {
      t = byId(el.getAttribute('data-unarch')); t.archived = false; touch(t); save(); toast('اتسترجعت'); route();
    } else if (el.hasAttribute('data-del')) {
      if (confirm('حذف المهمة نهائيًا؟')) { var id = el.getAttribute('data-del'); state.tasks = state.tasks.filter(function (x) { return x.id !== id; }); save(); toast('اتحذفت'); location.hash = '#/today'; }
    } else if (el.hasAttribute('data-sub')) {
      t = byId(arg); var s = t.subs[Number(el.getAttribute('data-sub'))]; s.done = !s.done; touch(t); save(); route();
    } else if (el.hasAttribute('data-rmsub')) {
      el.parentNode.parentNode.removeChild(el.parentNode);
    } else if (el.id === 'addsub') {
      var d = document.createElement('div'); d.innerHTML = subRow({ t: '' });
      document.getElementById('subs').appendChild(d.firstChild);
      var ins = document.querySelectorAll('.stxt'); ins[ins.length - 1].focus();
    } else if (el.id === 'exp') {
      var txt = JSON.stringify(state, null, 1), fname = 'mahami-backup-' + today() + '.json';
      if (window.AndroidApp && window.AndroidApp.saveBackup) { window.AndroidApp.saveBackup(fname, txt); return; }
      var blob = new Blob([txt], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mahami-backup-' + today() + '.json';
      document.body.appendChild(a); a.click(); a.remove(); toast('اتصدّرت النسخة');
    } else if (el.id === 'wipe') {
      if (confirm('مسح كل المهام نهائيًا؟') && confirm('تأكيد أخير: مفيش رجوع.')) { state = { tasks: [] }; save(); toast('اتمسحت البيانات'); route(); }
    }
  };
  var q = document.getElementById('q');
  if (q) q.oninput = function () { F.q = q.value; var pos = q.selectionStart; route(); var q2 = document.getElementById('q'); q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) { } };
  var f = document.getElementById('f');
  if (f) f.onsubmit = function (ev) {
    ev.preventDefault();
    var fd = new FormData(f), title = String(fd.get('title') || '').trim();
    if (!title) { toast('اكتب عنوان المهمة'); f.title.focus(); return; }
    var subs = [], old = arg ? (byId(arg).subs || []) : [];
    Array.prototype.forEach.call(document.querySelectorAll('.stxt'), function (i, idx) { var v = i.value.trim(); if (v) subs.push({ t: v, done: !!(old[idx] && old[idx].t === v && old[idx].done) }); });
    var tags = String(fd.get('tags') || '').split(/[,،]/).map(function (x) { return x.trim().replace(/^#/, ''); }).filter(Boolean);
    var rec = { title: title, details: String(fd.get('details') || '').trim(), priority: fd.get('priority'), status: fd.get('status'), due: fd.get('due') || '', remind: fd.get('remind') || '', tags: tags, client: String(fd.get('client') || '').trim(), caseNo: String(fd.get('caseNo') || '').trim(), subs: subs };
    if (arg) { var t = byId(arg); for (var k in rec) t[k] = rec[k]; touch(t); }
    else { rec.id = uid(); rec.created = Date.now(); rec.updated = rec.created; rec.archived = false; state.tasks.push(rec); }
    save(); toast('اتحفظت المهمة'); location.hash = arg ? '#/task/' + arg : '#/today';
  };
  var imp = document.getElementById('imp');
  if (imp) imp.onchange = function () {
    var file = imp.files && imp.files[0]; if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result), n = 0;
        if (!d || !Array.isArray(d.tasks)) throw new Error('bad');
        var have = {}; state.tasks.forEach(function (t) { have[t.id] = 1; });
        d.tasks.forEach(function (t) { if (t && t.id && t.title && !have[t.id]) { state.tasks.push(t); n++; } });
        save(); toast('اتضافت ' + num(n) + ' مهمة'); route();
      } catch (e) { toast('الملف مش نسخة صحيحة'); }
    };
    r.readAsText(file);
  };
}

// تذكيرات داخل التطبيق (مفيش إشعارات نظام: التطبيق محلي بالكامل)
var shown = {};
function checkReminders() {
  var now = Date.now(), due = [];
  state.tasks.forEach(function (t) {
    if (t.remind && !t.archived && t.status !== 'done' && new Date(t.remind).getTime() <= now && !shown[t.id + t.remind]) due.push(t);
  });
  var bell = document.getElementById('remind-bell');
  if (!due.length) { bell.hidden = true; return; }
  bell.hidden = false;
  bell.innerHTML = '<a href="#/task/' + due[0].id + '" style="color:inherit;text-decoration:none">تذكير: ' + esc(due[0].title.slice(0, 24)) + (due.length > 1 ? ' +' + num(due.length - 1) : '') + '</a>';
  bell.onclick = function () { due.forEach(function (t) { shown[t.id + t.remind] = 1; }); setTimeout(function () { bell.hidden = true; }, 50); };
}
function keyboard() {
  var base = window.innerHeight;
  window.addEventListener('resize', function () { document.body.className = window.innerHeight < base * 0.75 || window.innerHeight < 520 ? 'kb' : ''; });
}
window.addEventListener('hashchange', route);
window.__mahami = { get: function () { return state; }, set: function (s) { state = s; save(); route(); } };
route(); keyboard(); checkReminders(); setInterval(checkReminders, 30000);
})();
