/**
 * わくわく算数 ポータル用 スタンドアロン SDK (GitHub Pages 対応)
 * - プラットフォーム版の LearningApp SDK と完全互換
 * - localStorage にクリア回数・最高スコアを保存（エフェメラル環境でも try-catch で安全動作）
 * - 「🚪 おわる」ボタン（finishPlay）でポータルの該当学年へスムーズに帰還
 */
(function () {
  if (typeof window.LearningApp !== 'undefined') return;

  const STORAGE_PREFIX = 'wakuwaku_sansu_stats_v1_';

  function getAppKey() {
    try {
      const m = location.pathname.match(/([^/]+)\.html$/);
      if (m) return STORAGE_PREFIX + m[1];
    } catch (_) {}
    const s = window.APP_SETTINGS || {};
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
    let g = '';
    try {
      const s = window.APP_SETTINGS || {};
      g = gradeMap[s.grade] || '';
    } catch (_) {}
    if (!g) {
      const m = location.pathname.match(/\/(g[1-6])\//);
      if (m) g = m[1];
    }
    return '../../index.html' + (g ? '#' + g : '');
  }

  window.LearningApp = {
    _t0: Date.now(),

    startTimer() {
      this._t0 = Date.now();
    },

    getElapsedSeconds() {
      return Math.max(0, Math.round((Date.now() - this._t0) / 1000));
    },

    getStudentName() {
      return Promise.resolve('ゲスト');
    },

    getStudentGrade() {
      const s = window.APP_SETTINGS || {};
      return Promise.resolve(s.grade || '');
    },

    getStats() {
      const data = safeGet(getAppKey());
      return Promise.resolve(data);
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

    reportClear(score, meta) {
      const num = Number(score) || 0;
      const key = getAppKey();
      const cur = safeGet(key) || { clearCount: 0, bestScore: 0, playCount: 0 };
      cur.clearCount = (cur.clearCount || 0) + 1;
      cur.playCount = (cur.playCount || 0) + 1;
      if (num > (cur.bestScore || 0)) cur.bestScore = num;
      cur.lastScore = num;
      if (meta && meta.isPerfect) cur.perfectCount = (cur.perfectCount || 0) + 1;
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
    }
  };
})();
