/*ملاحظة من المطور: هذا الملف مؤقت ولن يكون في النسخة النهائية.*/

/*
 * api-shim.js
 * -----------------------------------------------------------------------
 * داخل تطبيق أندرويد (Capacitor) لا يوجد خادم Node/Express يعمل، لذلك كانت
 * كل طلبات fetch('/api/...') تفشل وتتوقف الجافا سكريبت عن العمل.
 * هذا الملف يعترض هذه الطلبات ويجيب عنها محلياً بنفس منطق seting.js،
 * ويحفظ تقدّم اللاعب في localStorage بدل الكتابة في ملفات JSON.
 *
 * يجب تحميله قبل أي سكريبت آخر في كل صفحة تستخدم /api/.
 * -----------------------------------------------------------------------
 */
(function () {
  'use strict';

  /* التفعيل داخل تطبيق Capacitor (أندرويد) أو عند فتح الملفات مباشرة فقط.
     عند التشغيل مع خادم Express (مثل http://localhost:3000) لا يفعل هذا الملف
     شيئاً، فتصل الطلبات إلى seting.js كما هي. */
  var isNative = !!(window.Capacitor &&
    typeof window.Capacitor.isNativePlatform === 'function' &&
    window.Capacitor.isNativePlatform());
  var isAppOrigin = location.protocol === 'file:' ||
    location.protocol === 'capacitor:' ||
    (location.protocol === 'https:' && location.hostname === 'localhost' && !location.port);
  if (!isNative && !isAppOrigin && !window.CODENEST_FORCE_SHIM) return;

  var origFetch = window.fetch.bind(window);
  var BASE = new URL('.', document.currentScript.src).href;
  var SECTION = 'section0';
  var PREFIX = 'cn_v1_';

  /* ---------- تخزين آمن (localStorage مع بديل في الذاكرة) ---------- */
  var mem = {};
  function store(key, value) {
    var s = JSON.stringify(value);
    mem[key] = s;
    try { localStorage.setItem(PREFIX + key, s); } catch (e) { /* ignore */ }
  }
  function load(key) {
    var s = null;
    try { s = localStorage.getItem(PREFIX + key); } catch (e) { /* ignore */ }
    if (s === null && mem[key] !== undefined) s = mem[key];
    return s === null ? null : JSON.parse(s);
  }

  async function loadStatic(path) {
    var r = await origFetch(BASE + path);
    if (!r.ok) throw new Error('File not found: ' + path);
    return r.json();
  }

  /* ---------- الحالة ---------- */
  async function getUser() {
    var u = load('user');
    if (!u) { u = await loadStatic('dataUser.json'); store('user', u); }
    return u;
  }
  async function getData() {
    var d = load('data');
    if (!d) {
      d = await loadStatic('data.json');
      var user = await getUser();
      var last = user[0].lastLevel.lastLevelIdx;
      for (var i = 0; i <= last; i++) {
        var lv = d[0][SECTION][i];
        if (lv) lv['level' + i].status = 'open';
      }
      store('data', d);
    }
    return d;
  }
  async function getLevel(n) {
    var l = load('level_' + n);
    if (!l) { l = await loadStatic('levels/level' + n + '.json'); store('level_' + n, l); }
    return l;
  }
  async function lastIdx() {
    return (await getUser())[0].lastLevel.lastLevelIdx;
  }
  async function currentLevel() {
    var n = await lastIdx();
    return { n: n, stages: await getLevel(n) };
  }
  function firstIncomplete(stages) {
    for (var i = 0; i < stages.length; i++) if (!stages[i].completionStage) return i;
    return 0;
  }

  /* ---------- أدوات الرد ---------- */
  function json(obj, status) {
    return new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  function ok() { return new Response('OK', { status: 200 }); }
  function fail(err) { return json({ error: err && err.message ? err.message : String(err) }, 500); }
  var ALL_DONE_AR = { message: 'كل المراحل مكتملة!' };

  /* ---------- المسارات ---------- */
  var routes = {};

  routes['GET /api/levels'] = async function () {
    var d = await getData(), out = [];
    d[0][SECTION].forEach(function (o, m) { out.push(o['level' + m].status); });
    return json(out);
  };
  routes['GET /api/progress'] = async function () {
    var d = await getData(), out = [];
    d[0][SECTION].forEach(function (o, m) { out.push(o['level' + m].progress); });
    return json(out);
  };
  routes['GET /api/completion/opened'] = async function () {
    var d = await getData();
    return json(d.map(function (s) { return s.completion; }));
  };

  routes['GET /api/last/level'] = async function () {
    var u = await getUser();
    var c = await currentLevel();
    var q = null;
    try { q = await loadStatic('question/question_' + u[0].lang + '.json'); } catch (e) { q = null; }
    var lvl = q && q[0] && q[0]['level' + c.n];
    if (!lvl) {
      /* احتياط: إن لم يوجد ملف الأسئلة نستخدم حقل question القديم داخل ملف المستوى */
      return json(c.stages.map(function (s) { return s.question; }));
    }
    var out = [];
    for (var i = 0; i < Object.keys(lvl).length; i++) out.push(lvl['question' + i]);
    return json(out);
  };
  routes['GET /api/last/level/id'] = async function () {
    return json([await lastIdx()]);
  };
  routes['GET /api/comletionStage'] = async function () {
    var c = await currentLevel();
    return json(c.stages.map(function (s) { return s.completionStage; }));
  };

  routes['POST /api/user/answer'] = async function (body) {
    var c = await currentLevel();
    var i = firstIncomplete(c.stages);
    if (c.stages[i].completionStage) return json(ALL_DONE_AR);
    c.stages[i].userAnswerDetect = body;
    store('level_' + c.n, c.stages);
    return ok();
  };

  routes['POST /api/answer/correction'] = async function (body) {
    var user = await getUser();
    var data = await getData();
    var c = await currentLevel();
    var stages = c.stages;
    var i = firstIncomplete(stages);
    if (stages[i].completionStage) return json(ALL_DONE_AR);
    stages[i].correction = body.correctIdx;
    if (stages[i].correction === 'correct') {
      stages[i].completionStage = true;
      if (i === stages.length - 1) {
        data[0][SECTION][c.n]['level' + c.n].progress = true;
        user[0].lastLevel.lastLevelIdx = c.n + 1;
        var nl = c.n + 1;
        if (data[0][SECTION][nl]) data[0][SECTION][nl]['level' + nl].status = 'open';
        store('data', data);
        store('user', user);
      }
    }
    store('level_' + c.n, stages);
    return ok();
  };

  routes['POST /api/answer/uncorrection'] = async function (body) {
    var c = await currentLevel();
    var i = firstIncomplete(c.stages);
    if (!c.stages[i]) throw new Error('Stage data missing');
    if (c.stages[i].completionStage) return json(ALL_DONE_AR);
    c.stages[i].correction = body.correctIdx;
    if (c.stages[i].correction === 'uncorrect') c.stages[i].completionStage = false;
    store('level_' + c.n, c.stages);
    return ok();
  };

  routes['POST /api/Status/update'] = async function (b) {
    var d = await getData();
    var sec = d[b.sectionIndex] && d[b.sectionIndex]['section' + b.sectionIndex];
    var lvl = sec && sec[b.levelIndex] && sec[b.levelIndex]['level' + b.levelIndex];
    if (!lvl) return json({ error: 'Invalid section or level index' }, 400);
    lvl.status = b.status;
    store('data', d);
    return ok();
  };
  routes['POST /api/situation/update'] = async function (b) {
    var d = await getData();
    d[b.sectionIndexSituation].situation = b.situation;
    store('data', d);
    return ok();
  };
  routes['POST /api/comletion/update'] = async function (b) {
    var d = await getData();
    d[b.sectionIndexSituation].completion = b.completion;
    store('data', d);
    return ok();
  };
  routes['POST /api/open/one/level/in/sectionSelected'] = async function (b) {
    var d = await getData();
    var lvl = d[b.sectionIndex]['section' + b.sectionIndex][b.levelIndex]['level' + b.levelIndex];
    lvl.status = b.status;
    lvl.progress = b.progress;
    store('data', d);
    return ok();
  };

  routes['GET /api/test/info'] = async function () {
    var user = await getUser();
    var c = await currentLevel();
    return json([user, c.n, 'levels/level' + c.n + '.json', c.stages]);
  };
  routes['GET /api/answer/editor'] = async function () {
    var c = await currentLevel();
    var i = firstIncomplete(c.stages);
    if (c.stages[i].completionStage) return json(ALL_DONE_AR);
    if (typeof c.stages[i].correctAnswerEditor === 'undefined')
      throw new Error('correctAnswerEditor is missing in stage data');
    return json([c.stages[i].correctAnswerEditor]);
  };
  routes['GET /api/comparaition/correct/answer'] = async function () {
    var c = await currentLevel();
    var i = firstIncomplete(c.stages);
    if (c.stages[i].completionStage) return json({ message: 'ALL LEVELS IS COMPLETED!' });
    if (typeof c.stages[i].correctAnswerConsole === 'undefined')
      throw new Error('correctAnswerConsole is missing in stage data');
    return json([c.stages[i].correctAnswerConsole]);
  };
  routes['GET /api/comparaition/user'] = async function () {
    var c = await currentLevel();
    var i = firstIncomplete(c.stages);
    if (c.stages[i].completionStage) return json(ALL_DONE_AR);
    var a = c.stages[i].userAnswerDetect;
    return json([!a || a.userAnswer === undefined ? null : a.userAnswer]);
  };
  routes['GET /api/next/level/completionStage'] = async function () {
    var c = await currentLevel();
    return json([c.stages[c.stages.length - 1].completionStage]);
  };

  routes['POST /api/user/lang'] = async function (b) {
    var u = await getUser();
    u[0].lang = b.lang;
    store('user', u);
    return ok();
  };
  routes['GET /api/content/lang'] = async function () {
    var u = await getUser();
    return json(await loadStatic('dialogs/dialog_' + u[0].lang + '/content.json'));
  };
  routes['GET /api/character/dialog'] = async function () {
    var u = await getUser();
    var c = await currentLevel();
    var dlg = await loadStatic('dialogs/dialog_' + u[0].lang + '/dialog' + c.n + '.json');
    return json(c.stages.map(function (_, i) { return dlg['intro' + i]; }));
  };
  routes['GET /api/character/img'] = async function () {
    var u = await getUser();
    var c = await currentLevel();
    var dlg = await loadStatic('dialogs/dialog_' + u[0].lang + '/dialog' + c.n + '.json');
    var out = [];
    c.stages.forEach(function (_, i) {
      var arr = dlg['intro' + i];
      if (Array.isArray(arr)) arr.forEach(function (it) { out.push(it.emotion); });
    });
    return json(out);
  };
  routes['GET /api/character/cutSeen'] = async function () {
    var c = await currentLevel();
    return json(c.stages.map(function (s) { return s.cutSeen; }));
  };

  async function perLevelValues(field) {
    var d = await getData();
    var last = await lastIdx();
    var out = [];
    for (var i = 0; i <= last; i++) {
      var lv = d[0][SECTION][i];
      if (lv) out.push(lv['level' + i][field]);
    }
    return out;
  }
  routes['GET /api/robyCode'] = async function () { return json(await perLevelValues('robyCode')); };
  routes['GET /api/XP'] = async function () { return json(await perLevelValues('xpAcquired')); };
  routes['GET /api/RP'] = async function () { return json(await perLevelValues('RP')); };

  routes['POST /api/store/roby'] = async function (b) {
    var u = await getUser(); u[0].roby = b.robyReward; store('user', u); return ok();
  };
  routes['GET /api/roby/show'] = async function () {
    return json([(await getUser())[0].roby]);
  };
  routes['POST /api/store/XP'] = async function (b) {
    var u = await getUser(); u[0].xp += b.XPReward; store('user', u); return ok();
  };
  routes['POST /api/stor/RP'] = async function (b) {
    var u = await getUser(); u[0].RP += b.RPReward; store('user', u); return ok();
  };
  routes['GET /api/level/id'] = async function () {
    var c = await currentLevel();
    return json(c.stages.map(function (s) { return s.stageId; }));
  };
  routes['GET /api/convert/xp/to/LV'] = async function () {
    return json((await getUser())[0].xp);
  };
  routes['POST /api/user/lv'] = async function (b) {
    var u = await getUser(); u[0].LV = b.userLV; store('user', u); return ok();
  };
  routes['GET /api/user/LV/show'] = async function () {
    return json((await getUser())[0].LV);
  };
  routes['GET /api/convert/RP/to/rank'] = async function () {
    return json((await getUser())[0].RP);
  };
  routes['POST /api/user/rank'] = async function (b) {
    var u = await getUser(); u[0].rank = b.rank; store('user', u); return ok();
  };

  /* ---------- اعتراض fetch ---------- */
  function apiPath(input) {
    var s = typeof input === 'string' ? input : (input && input.url) || '';
    if (s.charAt(0) === '/' && s.indexOf('/api/') === 0) return s.split('?')[0];
    try {
      var u = new URL(s, location.href);
      if (u.origin === location.origin && u.pathname.indexOf('/api/') === 0) return u.pathname;
    } catch (e) { /* ignore */ }
    return null;
  }

  window.fetch = async function (input, init) {
    var path = apiPath(input);
    if (path === null) return origFetch(input, init);

    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    var handler = routes[method + ' ' + path];
    if (!handler) return json({ error: 'Not found: ' + method + ' ' + path }, 404);

    var body = {};
    if (init && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch (e) { body = {}; }
    }
    try {
      return await handler(body);
    } catch (err) {
      return fail(err);
    }
  };

  /* أداة مساعدة لإعادة ضبط التقدم أثناء الاختبار: resetCodeNestProgress() */
  window.resetCodeNestProgress = function () {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k);
      });
    } catch (e) { /* ignore */ }
    mem = {};
    location.reload();
  };
})();
