/**
 * わくわく算数 ポータル用 スタンドアロン SDK (GitHub Pages 対応)
 * - プラットフォーム版の LearningApp SDK と完全互換（全アプリの呼び出し形式に対応）
 * - localStorage にクリア回数・最高スコアを保存（エフェメラル環境でも try-catch で安全動作）
 * - 「🚪 おわる」ボタン（finishPlay）でポータルの該当学年へスムーズに帰還
 */
(function () {
  if (typeof window.LearningApp !== 'undefined') return;

  const STORAGE_PREFIX = 'wakuwaku_sansu_stats_v1_';

  function getAppSettings() {
    try {
      if (typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS) return APP_SETTINGS;
    } catch (_) {}
    return window.APP_SETTINGS || {};
  }

  function getAppKey() {
    try {
      const m = location.pathname.match(/([^/]+)\.html$/);
      if (m) return STORAGE_PREFIX + m[1];
    } catch (_) {}
    const s = getAppSettings();
    return STORAGE_PREFIX + (s.grade || '') + '_' + (s.title || location.pathname);
  }

  function safeGet(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function getReturnUrl() {
    const gradeMap = { '小1': 'g1', '小2': 'g2', '小3': 'g3', '小4': 'g4', '小5': 'g5', '小6': 'g6' };
    const s = getAppSettings();
    let g = gradeMap[s.grade] || '';
    if (!g) {
      const m = location.pathname.match(/\/(g[1-6])\//);
      if (m) g = m[1];
    }
    return '../../index.html' + (g ? '#' + g : '');
  }

  function normalizeClearArgs(arg1, arg2, fallbackElapsed) {
    let score = 100;
    let total = null;
    let missCount = null;
    let elapsed = fallbackElapsed;
    let isPerfect = null;

    if (typeof arg1 === 'number' && !isNaN(arg1)) {
      score = arg1;
    } else if (arg1 && typeof arg1 === 'object') {
      if (typeof arg1.score === 'number') score = arg1.score;
      if (typeof arg1.total === 'number' && arg1.total > 0) total = arg1.total;
      if (typeof arg1.missCount === 'number') missCount = arg1.missCount;
      else if (typeof arg1.mistakeCount === 'number') missCount = arg1.mistakeCount;
      else if (typeof arg1.mistakes === 'number') missCount = arg1.mistakes;
      if (typeof arg1.duration === 'number') elapsed = arg1.duration;
      else if (typeof arg1.elapsed === 'number') elapsed = arg1.elapsed;
      else if (typeof arg1.elapsedSeconds === 'number') elapsed = arg1.elapsedSeconds;
      else if (typeof arg1.time === 'number') elapsed = arg1.time;
      if (typeof arg1.isPerfect === 'boolean') isPerfect = arg1.isPerfect;
    }

    if (arg2 && typeof arg2 === 'object') {
      if (typeof arg2.total === 'number' && arg2.total > 0) total = arg2.total;
      if (typeof arg2.missCount === 'number') missCount = arg2.missCount;
      else if (typeof arg2.mistakeCount === 'number') missCount = arg2.mistakeCount;
      else if (typeof arg2.mistakes === 'number') missCount = arg2.mistakes;
      if (typeof arg2.duration === 'number') elapsed = arg2.duration;
      else if (typeof arg2.elapsed === 'number') elapsed = arg2.elapsed;
      else if (typeof arg2.elapsedSeconds === 'number') elapsed = arg2.elapsedSeconds;
      else if (typeof arg2.time === 'number') elapsed = arg2.time;
      if (typeof arg2.isPerfect === 'boolean') isPerfect = arg2.isPerfect;
    }

    if (total && total > 0 && score <= total && total <= 50) {
      score = Math.round((score / total) * 100);
    }
    score = Math.max(0, Math.min(100, Math.round(score)));
    elapsed = Math.max(1, Math.round(Number(elapsed) || fallbackElapsed || 1));
    if (isPerfect === null) {
      isPerfect = (score === 100 && (missCount === null || missCount === 0));
    }
    return { score, missCount, elapsed, isPerfect };
  }

  window.LearningApp = {
    _t0: Date.now(),

    startTimer() {
      this._t0 = Date.now();
    },

    getElapsedSeconds() {
      return Math.max(1, Math.round((Date.now() - this._t0) / 1000));
    },

    getStudentName() {
      return Promise.resolve('ゲスト');
    },

    getStudentGrade() {
      const s = getAppSettings();
      return Promise.resolve(s.grade || '');
    },

    getStats() {
      return Promise.resolve(safeGet(getAppKey()));
    },

    saveStats(partial) {
      const key = getAppKey();
      const cur = safeGet(key) || { clearCount: 0, bestScore: 0, playCount: 0 };
      const next = Object.assign({}, cur, partial || {}, { updatedAt: new Date().toISOString() });
      safeSet(key, next);
      return Promise.resolve(next);
    },

    reportScore(score) {
      const num = Number(score) || 0;
      const key = getAppKey();
      const cur = safeGet(key) || { clearCount: 0, bestScore: 0, playCount: 0 };
      cur.playCount = (cur.playCount || 0) + 1;
      if (num > (cur.bestScore || 0)) cur.bestScore = num;
      cur.lastScore = num;
      cur.updatedAt = new Date().toISOString();
      safeSet(key, cur);
      return Promise.resolve(cur);
    },

    reportClear(arg1, arg2) {
      const norm = normalizeClearArgs(arg1, arg2, this.getElapsedSeconds());
      const key = getAppKey();
      const cur = safeGet(key) || { clearCount: 0, bestScore: 0, playCount: 0 };
      cur.clearCount = (cur.clearCount || 0) + 1;
      cur.playCount = (cur.playCount || 0) + 1;
      if (norm.score > (cur.bestScore || 0)) cur.bestScore = norm.score;
      cur.lastScore = norm.score;
      if (norm.isPerfect) cur.perfectCount = (cur.perfectCount || 0) + 1;
      cur.updatedAt = new Date().toISOString();
      safeSet(key, cur);
      return Promise.resolve(cur);
    },

    finishPlay() {
      if (window.history.length > 1 && document.referrer && document.referrer.includes('wakuwaku-sansu')) {
        window.history.back();
      } else {
        window.location.href = getReturnUrl();
      }
    },

    log() {}
  };
})();
