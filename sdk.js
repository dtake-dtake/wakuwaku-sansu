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
      hideSubmitFab();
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
      showSubmitFab({
        score: norm.score,
        missCount: norm.missCount,
        elapsed: norm.elapsed,
        isPerfect: norm.isPerfect,
        clearCount: cur.clearCount,
        clearedAt: new Date()
      });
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

  // ==========================================================
  // ロイロノート提出用「ていしゅつカード」（画像コピー・保存対応）
  // ==========================================================
  const NAME_STORAGE_KEY = 'wakuwaku_sansu_student_name_v1';
  const STYLE_ID = 'ww-loilo-submit-style';
  const FAB_ID = 'ww-loilo-submit-fab';
  const MODAL_ID = 'ww-loilo-submit-modal';
  let lastClearRecord = null;

  function getSavedStudentName() {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function saveStudentName(name) {
    try {
      localStorage.setItem(NAME_STORAGE_KEY, String(name || '').trim());
    } catch (_) {}
  }

  function formatDateTime(d) {
    const dt = d instanceof Date ? d : new Date();
    const y = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, '0');
    const da = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${y}/${mo}/${da} ${hh}:${mm}`;
  }

  function formatElapsed(sec) {
    const s = Math.max(1, Math.round(Number(sec) || 1));
    if (s < 60) return `${s}びょう`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r === 0 ? `${m}ふん` : `${m}ふん${r}びょう`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getAppMeta() {
    const s = getAppSettings();
    const title = (s && s.title) || document.title || 'さんすうアプリ';
    const grade = (s && s.grade) || '';
    const unit = (s && s.unit) || '';
    return { title, grade, unit };
  }

  function ensureSubmitStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${FAB_ID} {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483000;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 11px 18px;
        border: 2px solid #fff;
        border-radius: 999px;
        background: linear-gradient(135deg, #2563EB 0%, #4F46E5 100%);
        color: #fff;
        font-family: "BIZ UDPGothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif;
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.02em;
        cursor: pointer;
        box-shadow: 0 8px 24px rgba(37, 99, 235, 0.38);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
        animation: wwLoiloPop 0.35s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #${FAB_ID}:hover {
        transform: translateY(-2px) scale(1.03);
        box-shadow: 0 12px 28px rgba(37, 99, 235, 0.45);
      }
      #${FAB_ID}:active {
        transform: translateY(0) scale(0.98);
      }
      @keyframes wwLoiloPop {
        0% { opacity: 0; transform: translateY(16px) scale(0.88); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      #${MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 2147483001;
        background: rgba(15, 23, 42, 0.62);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        font-family: "BIZ UDPGothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif;
        box-sizing: border-box;
      }
      #${MODAL_ID} * { box-sizing: border-box; }
      .ww-loilo-dialog {
        width: 100%;
        max-width: 520px;
        background: #fff;
        border-radius: 22px;
        padding: 18px 20px 20px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.32);
        max-height: 94vh;
        overflow-y: auto;
      }
      .ww-loilo-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }
      .ww-loilo-head-title {
        font-size: 16px;
        font-weight: 800;
        color: #1E293B;
      }
      .ww-loilo-close {
        width: 34px;
        height: 34px;
        border: none;
        border-radius: 999px;
        background: #F1F5F9;
        color: #475569;
        font-size: 18px;
        font-weight: 800;
        cursor: pointer;
        display: grid;
        place-items: center;
      }
      .ww-loilo-close:hover { background: #E2E8F0; color: #0F172A; }
      .ww-loilo-card {
        border-radius: 18px;
        border: 3px solid #BFDBFE;
        background: linear-gradient(160deg, #EFF6FF 0%, #FFFFFF 48%, #FEFCE8 100%);
        padding: 16px 18px;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.9);
      }
      .ww-loilo-card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
        font-size: 12px;
        font-weight: 700;
        color: #475569;
      }
      .ww-loilo-meta-badge {
        display: inline-block;
        padding: 3px 10px;
        border-radius: 999px;
        background: #DBEAFE;
        color: #1D4ED8;
        font-weight: 800;
      }
      .ww-loilo-app-title {
        font-size: 19px;
        font-weight: 900;
        color: #0F172A;
        line-height: 1.3;
        margin: 4px 0 12px;
      }
      .ww-loilo-score-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        background: #fff;
        border: 2px solid #E2E8F0;
        border-radius: 14px;
        padding: 12px 16px;
        margin-bottom: 10px;
      }
      .ww-loilo-score-main {
        display: flex;
        align-items: baseline;
        gap: 6px;
      }
      .ww-loilo-score-num {
        font-size: 40px;
        font-weight: 900;
        line-height: 1;
        color: #2563EB;
      }
      .ww-loilo-score-unit {
        font-size: 16px;
        font-weight: 800;
        color: #334155;
      }
      .ww-loilo-badge-clear {
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 14px;
        font-weight: 900;
        background: #FEF3C7;
        color: #B45309;
        border: 2px solid #FCD34D;
        white-space: nowrap;
      }
      .ww-loilo-badge-clear.perfect {
        background: #FCE7F3;
        color: #BE185D;
        border-color: #F9A8D4;
      }
      .ww-loilo-stats {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 13px;
        font-weight: 800;
        color: #334155;
      }
      .ww-loilo-stat-pill {
        background: rgba(255,255,255,0.92);
        border: 1.5px solid #E2E8F0;
        border-radius: 10px;
        padding: 5px 10px;
      }
      .ww-loilo-name-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1.5px dashed #CBD5E1;
      }
      .ww-loilo-name-row label {
        font-size: 13px;
        font-weight: 800;
        color: #475569;
        white-space: nowrap;
      }
      .ww-loilo-name-input {
        flex: 1;
        min-width: 0;
        padding: 7px 11px;
        border: 2px solid #CBD5E1;
        border-radius: 10px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 700;
        color: #0F172A;
        background: #fff;
      }
      .ww-loilo-name-input:focus {
        outline: none;
        border-color: #2563EB;
      }
      .ww-loilo-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
        margin-top: 14px;
      }
      .ww-loilo-btn {
        appearance: none;
        border: none;
        border-radius: 14px;
        padding: 12px 14px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: transform 0.12s ease, opacity 0.12s ease;
      }
      .ww-loilo-btn:hover { opacity: 0.94; transform: translateY(-1px); }
      .ww-loilo-btn:active { transform: translateY(0); }
      .ww-loilo-btn-copy {
        background: linear-gradient(135deg, #2563EB 0%, #4F46E5 100%);
        color: #fff;
        box-shadow: 0 4px 14px rgba(37, 99, 235, 0.28);
      }
      .ww-loilo-btn-save {
        background: #F1F5F9;
        color: #1E293B;
        border: 2px solid #CBD5E1;
      }
      .ww-loilo-status {
        margin-top: 10px;
        min-height: 20px;
        text-align: center;
        font-size: 13px;
        font-weight: 800;
        color: #059669;
      }
      .ww-loilo-hint {
        margin-top: 4px;
        text-align: center;
        font-size: 12px;
        color: #64748B;
        font-weight: 600;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function hideSubmitFab() {
    const fab = document.getElementById(FAB_ID);
    if (fab && fab.parentNode) fab.parentNode.removeChild(fab);
  }

  function showSubmitFab(record) {
    lastClearRecord = record;
    if (!document.body) return;
    ensureSubmitStyles();
    hideSubmitFab();

    const btn = document.createElement('button');
    btn.id = FAB_ID;
    btn.type = 'button';
    btn.innerHTML = '<span>📸</span><span>ていしゅつカード</span>';
    btn.addEventListener('click', openSubmitModal);
    document.body.appendChild(btn);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const chars = Array.from(String(text || ''));
    const lines = [];
    let current = '';
    for (let i = 0; i < chars.length; i++) {
      const test = current + chars[i];
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = chars[i];
        if (lines.length >= maxLines - 1) {
          let rest = current + chars.slice(i + 1).join('');
          while (rest.length > 1 && ctx.measureText(rest + '…').width > maxWidth) {
            rest = rest.slice(0, -1);
          }
          if (rest !== current + chars.slice(i + 1).join('')) rest += '…';
          lines.push(rest);
          return lines;
        }
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function renderCardCanvas(record, studentName) {
    const meta = getAppMeta();
    const W = 960;
    const H = 580;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const fontFamily = '"BIZ UDPGothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif';

    // 背景グラデーション
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#EFF6FF');
    bgGrad.addColorStop(0.55, '#FFFFFF');
    bgGrad.addColorStop(1, '#FEFCE8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 外枠
    drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 28);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#93C5FD';
    ctx.stroke();

    // ヘッダー帯（学年・単元 & 日時）
    const metaLabel = [meta.grade, meta.unit].filter(Boolean).join(' ・ ') || 'わくわく さんすう';
    ctx.font = `800 24px ${fontFamily}`;
    const badgeW = Math.min(540, ctx.measureText(metaLabel).width + 40);
    drawRoundedRect(ctx, 56, 54, badgeW, 48, 24);
    ctx.fillStyle = '#DBEAFE';
    ctx.fill();

    ctx.fillStyle = '#1D4ED8';
    ctx.textBaseline = 'middle';
    const clippedMeta = wrapLines(ctx, metaLabel, badgeW - 32, 1)[0];
    ctx.fillText(clippedMeta, 76, 79);

    ctx.font = `700 24px ${fontFamily}`;
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'right';
    ctx.fillText(formatDateTime(record.clearedAt), W - 56, 79);
    ctx.textAlign = 'left';

    // アプリタイトル
    ctx.font = `900 40px ${fontFamily}`;
    ctx.fillStyle = '#0F172A';
    const titleLines = wrapLines(ctx, meta.title, W - 112, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 56, 146 + idx * 50);
    });

    // スコアボックス
    const boxY = titleLines.length > 1 ? 234 : 210;
    drawRoundedRect(ctx, 56, boxY, W - 112, 152, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    // スコア数値
    ctx.font = `900 96px ${fontFamily}`;
    ctx.fillStyle = '#2563EB';
    const scoreStr = String(record.score);
    ctx.fillText(scoreStr, 96, boxY + 80);
    const scoreW = ctx.measureText(scoreStr).width;
    ctx.font = `800 34px ${fontFamily}`;
    ctx.fillStyle = '#334155';
    ctx.fillText('点', 96 + scoreW + 10, boxY + 96);

    // パーフェクト / クリア バッジ
    const isPerfect = !!record.isPerfect;
    const badgeText = isPerfect ? '★ パーフェクト！' : '◎ クリア！';
    ctx.font = `900 32px ${fontFamily}`;
    const cbW = ctx.measureText(badgeText).width + 56;
    const cbX = W - 96 - cbW;
    const cbY = boxY + 42;
    drawRoundedRect(ctx, cbX, cbY, cbW, 68, 34);
    ctx.fillStyle = isPerfect ? '#FCE7F3' : '#FEF3C7';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isPerfect ? '#F9A8D4' : '#FCD34D';
    ctx.stroke();
    ctx.fillStyle = isPerfect ? '#BE185D' : '#B45309';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, cbX + cbW / 2, cbY + 35);
    ctx.textAlign = 'left';

    // 詳細ピル（タイム・まちがい・累計）
    const pills = [`⏱ タイム: ${formatElapsed(record.elapsed)}`];
    if (typeof record.missCount === 'number') {
      pills.push(`✏️ まちがい: ${record.missCount}かい`);
    }
    pills.push(`⭐ クリア: ${record.clearCount}かいめ`);

    const pillY = boxY + 178;
    let pillX = 56;
    ctx.font = `800 24px ${fontFamily}`;
    pills.forEach(text => {
      const pw = ctx.measureText(text).width + 36;
      drawRoundedRect(ctx, pillX, pillY, pw, 48, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillText(text, pillX + 18, pillY + 25);
      pillX += pw + 14;
    });

    // フッター（なまえ & ブランド）
    const footY = H - 66;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(56, footY - 36);
    ctx.lineTo(W - 56, footY - 36);
    ctx.stroke();
    ctx.setLineDash([]);

    const nameText = String(studentName || '').trim();
    ctx.font = `800 28px ${fontFamily}`;
    ctx.fillStyle = nameText ? '#0F172A' : '#94A3B8';
    ctx.fillText(nameText ? `なまえ：${nameText}` : 'なまえ：', 56, footY);

    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'right';
    ctx.fillText('わくわく さんすうアプリ', W - 56, footY);
    ctx.textAlign = 'left';

    return canvas;
  }

  function openSubmitModal() {
    if (!lastClearRecord || !document.body) return;
    ensureSubmitStyles();

    const old = document.getElementById(MODAL_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);

    const rec = lastClearRecord;
    const meta = getAppMeta();
    const metaLabel = [meta.grade, meta.unit].filter(Boolean).join(' ・ ') || 'わくわく さんすう';
    const savedName = getSavedStudentName();

    const overlay = document.createElement('div');
    overlay.id = MODAL_ID;
    overlay.innerHTML = `
      <div class="ww-loilo-dialog" role="dialog" aria-modal="true" aria-label="ていしゅつカード">
        <div class="ww-loilo-head">
          <div class="ww-loilo-head-title">📸 ロイロノート ていしゅつカード</div>
          <button type="button" class="ww-loilo-close" aria-label="とじる">✕</button>
        </div>
        <div class="ww-loilo-card">
          <div class="ww-loilo-card-top">
            <span class="ww-loilo-meta-badge">${escapeHtml(metaLabel)}</span>
            <span>${escapeHtml(formatDateTime(rec.clearedAt))}</span>
          </div>
          <div class="ww-loilo-app-title">${escapeHtml(meta.title)}</div>
          <div class="ww-loilo-score-row">
            <div class="ww-loilo-score-main">
              <span class="ww-loilo-score-num">${rec.score}</span>
              <span class="ww-loilo-score-unit">点</span>
            </div>
            <span class="ww-loilo-badge-clear ${rec.isPerfect ? 'perfect' : ''}">
              ${rec.isPerfect ? '★ パーフェクト！' : '◎ クリア！'}
            </span>
          </div>
          <div class="ww-loilo-stats">
            <span class="ww-loilo-stat-pill">⏱ タイム: ${escapeHtml(formatElapsed(rec.elapsed))}</span>
            ${typeof rec.missCount === 'number' ? `<span class="ww-loilo-stat-pill">✏️ まちがい: ${rec.missCount}かい</span>` : ''}
            <span class="ww-loilo-stat-pill">⭐ クリア: ${rec.clearCount}かいめ</span>
          </div>
          <div class="ww-loilo-name-row">
            <label for="ww-loilo-name-input">なまえ</label>
            <input id="ww-loilo-name-input" class="ww-loilo-name-input" type="text" maxlength="24" placeholder="れい：2-4 たけち（なくてもOK）" value="${escapeHtml(savedName)}">
          </div>
        </div>
        <div class="ww-loilo-actions">
          <button type="button" class="ww-loilo-btn ww-loilo-btn-copy" id="ww-loilo-copy-btn">📋 がぞうをコピー</button>
          <button type="button" class="ww-loilo-btn ww-loilo-btn-save" id="ww-loilo-save-btn">💾 がぞうをほぞん</button>
        </div>
        <div class="ww-loilo-status" id="ww-loilo-status"></div>
        <div class="ww-loilo-hint">💡 コピーしたら ロイロノートで Ctrl+V（はりつけ）できるよ！</div>
      </div>
    `;

    function closeModal() {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });
    overlay.querySelector('.ww-loilo-close').addEventListener('click', closeModal);

    const nameInput = overlay.querySelector('#ww-loilo-name-input');
    const statusEl = overlay.querySelector('#ww-loilo-status');
    nameInput.addEventListener('input', function () {
      saveStudentName(nameInput.value);
    });

    overlay.querySelector('#ww-loilo-copy-btn').addEventListener('click', function () {
      const nameVal = nameInput.value.trim();
      saveStudentName(nameVal);
      const canvas = renderCardCanvas(rec, nameVal);
      if (navigator.clipboard && window.ClipboardItem && canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            statusEl.style.color = '#DC2626';
            statusEl.textContent = 'がぞうの作成にしっぱいしました。「ほぞん」を使ってね。';
            return;
          }
          navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () {
            statusEl.style.color = '#059669';
            statusEl.textContent = '✅ コピーしました！ロイロノートで Ctrl+V してね';
          }).catch(function () {
            statusEl.style.color = '#D97706';
            statusEl.textContent = 'コピーできないブラウザです。「💾 がぞうをほぞん」を使ってね';
          });
        }, 'image/png');
      } else {
        statusEl.style.color = '#D97706';
        statusEl.textContent = 'この端末では「💾 がぞうをほぞん」かスクショを使ってね';
      }
    });

    overlay.querySelector('#ww-loilo-save-btn').addEventListener('click', function () {
      const nameVal = nameInput.value.trim();
      saveStudentName(nameVal);
      const canvas = renderCardCanvas(rec, nameVal);
      const link = document.createElement('a');
      const d = rec.clearedAt instanceof Date ? rec.clearedAt : new Date();
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
      link.download = `sansu_clear_${stamp}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      statusEl.style.color = '#059669';
      statusEl.textContent = '💾 がぞうをほぞんしました！ロイロノートに送ってね';
    });

    document.body.appendChild(overlay);
  }

  // ============================================
  // プリント集中テーマ（白黒プリント骨格 × 意味だけカラー）
  // 外枠・ヘッダー・カードの装飾色を抑え、問題文・式・入力欄（□）・テンキーを大きく見やすく統一する。
  // 図解（SVG）・表の中の色はそのまま維持して視覚的な理解を助ける。
  // ============================================
  (function initPrintFocusTheme() {
    var path = '';
    try { path = window.location.pathname || ''; } catch (e) {}
    if (/kanji-skill|kana-skill|hissan_editor|\/dev\.html|\/index/i.test(path)) return;

    var PF_STYLE_ID = 'agy-sdk-print-focus-style';

    function injectPrintFocusCss() {
      if (document.getElementById(PF_STYLE_ID)) return;
      var head = document.head || document.getElementsByTagName('head')[0];
      if (!head) return;
      var st = document.createElement('style');
      st.id = PF_STYLE_ID;
      st.textContent = [
        'body.print-focus-mode {',
        '  background: #F8FAFC !important;',
        '  color: #0F172A !important;',
        '}',
        '/* 外枠・メインカード：白黒プリント骨格 */',
        'body.print-focus-mode #app-shell,',
        'body.print-focus-mode .app-shell,',
        'body.print-focus-mode .main-card,',
        'body.print-focus-mode .main-board,',
        'body.print-focus-mode .app-container {',
        '  background: #FFFFFF !important;',
        '  border: 2px solid #1E293B !important;',
        '  border-radius: 10px !important;',
        '  box-shadow: none !important;',
        '}',
        '/* ヘッダー：グラデーション廃止 → 白地＋黒文字＋下罫線 */',
        'body.print-focus-mode #top-bar,',
        'body.print-focus-mode .top-bar,',
        'body.print-focus-mode .header-bar,',
        'body.print-focus-mode .app-header,',
        'body.print-focus-mode #app-shell > header,',
        'body.print-focus-mode .app-shell > header,',
        'body.print-focus-mode .app-wrap > header {',
        '  background: #FFFFFF !important;',
        '  color: #0F172A !important;',
        '  border-bottom: 2px solid #1E293B !important;',
        '  border-radius: 0 !important;',
        '  box-shadow: none !important;',
        '}',
        'body.print-focus-mode #top-bar #title-text,',
        'body.print-focus-mode .top-bar .app-title,',
        'body.print-focus-mode header .app-title,',
        'body.print-focus-mode #title-text,',
        'body.print-focus-mode .app-title {',
        '  color: #0F172A !important;',
        '  font-size: 16.5px !important;',
        '}',
        'body.print-focus-mode .grade-badge {',
        '  background: #0F172A !important;',
        '  color: #FFFFFF !important;',
        '}',
        'body.print-focus-mode .badge-page,',
        'body.print-focus-mode .unit-badge,',
        'body.print-focus-mode .page-badge,',
        'body.print-focus-mode #pageBadge {',
        '  background: #F1F5F9 !important;',
        '  color: #334155 !important;',
        '  border: 1.5px solid #94A3B8 !important;',
        '}',
        'body.print-focus-mode .top-action-btn,',
        'body.print-focus-mode #btn-reset,',
        'body.print-focus-mode .btn-reset,',
        'body.print-focus-mode #top-bar button,',
        'body.print-focus-mode .top-bar button {',
        '  background: #FFFFFF !important;',
        '  color: #1E293B !important;',
        '  border: 1.5px solid #475569 !important;',
        '}',
        'body.print-focus-mode #top-bar .dev-pat-wrap,',
        'body.print-focus-mode .top-bar .dev-pat-wrap,',
        'body.print-focus-mode #top-bar .dev-pill {',
        '  background: #F1F5F9 !important;',
        '  color: #1E293B !important;',
        '  border: 1.5px solid #94A3B8 !important;',
        '}',
        'body.print-focus-mode .p-dot,',
        'body.print-focus-mode .dot,',
        'body.print-focus-mode .progress-dot {',
        '  background: #FFFFFF !important;',
        '  color: #334155 !important;',
        '  border: 2px solid #64748B !important;',
        '}',
        'body.print-focus-mode .p-dot.active,',
        'body.print-focus-mode .dot.active,',
        'body.print-focus-mode .progress-dot.active {',
        '  background: #0F172A !important;',
        '  color: #FFFFFF !important;',
        '  border-color: #0F172A !important;',
        '}',
        'body.print-focus-mode .p-dot.done,',
        'body.print-focus-mode .dot.done,',
        'body.print-focus-mode .progress-dot.done {',
        '  background: #16A34A !important;',
        '  color: #FFFFFF !important;',
        '  border-color: #15803D !important;',
        '}',
        '/* 作業エリア・入れ子カードの背景を白に統一 */',
        'body.print-focus-mode #work-area,',
        'body.print-focus-mode #diagram-card,',
        'body.print-focus-mode #answer-card,',
        'body.print-focus-mode .step-card,',
        'body.print-focus-mode .sub-card,',
        'body.print-focus-mode .visual-card,',
        'body.print-focus-mode #keypad-panel,',
        'body.print-focus-mode #right-col,',
        'body.print-focus-mode .keypad-panel,',
        'body.print-focus-mode .keypad-area {',
        '  background: #FFFFFF !important;',
        '  box-shadow: none !important;',
        '}',
        'body.print-focus-mode #diagram-card,',
        'body.print-focus-mode #answer-card,',
        'body.print-focus-mode .step-card,',
        'body.print-focus-mode .sub-card,',
        'body.print-focus-mode .visual-card {',
        '  border: 1.5px solid #CBD5E1 !important;',
        '  border-radius: 8px !important;',
        '}',
        'body.print-focus-mode .step-card.active {',
        '  border: 2px solid #1E293B !important;',
        '}',
        '/* 問題文エリア：白地＋左黒ライン＋文字拡大 */',
        'body.print-focus-mode #question-bar,',
        'body.print-focus-mode .story-card,',
        'body.print-focus-mode .story-box,',
        'body.print-focus-mode .problem-box,',
        'body.print-focus-mode .problem-banner,',
        'body.print-focus-mode .q-header-card,',
        'body.print-focus-mode .prob-box,',
        'body.print-focus-mode .problem-card,',
        'body.print-focus-mode .question-box {',
        '  background: #FFFFFF !important;',
        '  border: 1.5px solid #CBD5E1 !important;',
        '  border-left: 5px solid #0F172A !important;',
        '  border-radius: 6px !important;',
        '  box-shadow: none !important;',
        '}',
        'body.print-focus-mode #q-num,',
        'body.print-focus-mode .q-inline-num,',
        'body.print-focus-mode .q-badge,',
        'body.print-focus-mode #qBadge,',
        'body.print-focus-mode #qTag {',
        '  background: #0F172A !important;',
        '  color: #FFFFFF !important;',
        '}',
        'body.print-focus-mode #q-text,',
        'body.print-focus-mode .story-text,',
        'body.print-focus-mode .problem-text,',
        'body.print-focus-mode #qText,',
        'body.print-focus-mode #qPrompt,',
        'body.print-focus-mode .q-prompt,',
        'body.print-focus-mode .prompt-text,',
        'body.print-focus-mode #storyText {',
        '  color: #0F172A !important;',
        '  font-size: 21.5px !important;',
        '  line-height: 1.5 !important;',
        '  letter-spacing: 0.02em;',
        '}',
        'body.print-focus-mode .story-text strong,',
        'body.print-focus-mode .problem-text strong,',
        'body.print-focus-mode .q-prompt strong,',
        'body.print-focus-mode .prompt-text strong {',
        '  color: #0F172A !important;',
        '  background: transparent !important;',
        '  border-bottom: 2.5px solid #0F172A !important;',
        '  border-radius: 0 !important;',
        '  padding: 0 2px !important;',
        '}',
        '/* 入力欄（□）：くっきり黒枠＋大きく＋入力中だけ青強調（筆算セルや小スロットは除外） */',
        'body.print-focus-mode :not(.hissan-grid) > .slot-input:not(.sm):not(.small),',
        'body.print-focus-mode :not(.hissan-grid) > .slot:not(.sm):not(.small):not(.carry-slot):not(.memo-slot),',
        'body.print-focus-mode :not(.hissan-grid) > .ans-slot:not(.sm):not(.small),',
        'body.print-focus-mode :not(.hissan-grid) > .input-box:not(.sm):not(.small),',
        'body.print-focus-mode :not(.hissan-grid) > .num-slot:not(.sm):not(.small) {',
        '  min-width: 74px !important;',
        '  min-height: 52px !important;',
        '  font-size: 29px !important;',
        '  font-weight: 900 !important;',
        '  color: #0F172A !important;',
        '  background: #FFFFFF !important;',
        '  border: 2.5px solid #334155 !important;',
        '  border-radius: 7px !important;',
        '  box-shadow: none !important;',
        '}',
        'body.print-focus-mode .slot-input.active,',
        'body.print-focus-mode .slot.active,',
        'body.print-focus-mode .ans-slot.active,',
        'body.print-focus-mode .input-box.active,',
        'body.print-focus-mode .input-box.focused,',
        'body.print-focus-mode .num-slot.active {',
        '  border: 3px solid #2563EB !important;',
        '  background: #EFF6FF !important;',
        '  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2) !important;',
        '}',
        'body.print-focus-mode .slot-input.locked,',
        'body.print-focus-mode .slot.locked,',
        'body.print-focus-mode .ans-slot.locked,',
        'body.print-focus-mode .input-box.correct,',
        'body.print-focus-mode .num-slot.locked {',
        '  border-color: #16A34A !important;',
        '  background: #F0FDF4 !important;',
        '  color: #166534 !important;',
        '}',
        '/* 式エリアの文字を大きくくっきり */',
        'body.print-focus-mode .expr-txt {',
        '  font-size: 30px !important;',
        '  font-weight: 900 !important;',
        '  color: #0F172A !important;',
        '}',
        'body.print-focus-mode .expr-sym {',
        '  font-size: 32px !important;',
        '  font-weight: 900 !important;',
        '  color: #0F172A !important;',
        '}',
        'body.print-focus-mode .step-eq,',
        'body.print-focus-mode .eq-line {',
        '  font-size: 21px !important;',
        '  color: #0F172A !important;',
        '}',
        'body.print-focus-mode .slot-cap {',
        '  font-size: 12px !important;',
        '  color: #334155 !important;',
        '}',
        '/* 図解エリア：余白を詰めて見やすく拡大 */',
        'body.print-focus-mode #diagram-card {',
        '  padding: 4px !important;',
        '}',
        'body.print-focus-mode #diagram-card svg {',
        '  max-height: 320px !important;',
        '}',
        'body.print-focus-mode .diagram-box svg,',
        'body.print-focus-mode #visual-card svg {',
        '  width: 100% !important;',
        '  height: auto !important;',
        '  max-width: 285px !important;',
        '}',
        '/* 右縦置きテンキーを大きく＋ボタン全体の白黒整理 */',
        'body.print-focus-mode #main-grid {',
        '  grid-template-columns: minmax(0, 1fr) 270px !important;',
        '}',
        'body.print-focus-mode #right-col {',
        '  border-left: 1.5px solid #CBD5E1 !important;',
        '  padding: 10px 12px !important;',
        '  gap: 10px !important;',
        '}',
        'body.print-focus-mode .keypad-title,',
        'body.print-focus-mode .keypad-hint {',
        '  color: #475569 !important;',
        '}',
        'body.print-focus-mode #keypad-grid {',
        '  gap: 8px !important;',
        '}',
        'body.print-focus-mode #app-shell .key-btn,',
        'body.print-focus-mode #tenkey-grid .tk-btn {',
        '  background: #FFFFFF !important;',
        '  color: #0F172A !important;',
        '  border: 2px solid #475569 !important;',
        '  border-bottom-width: 3px !important;',
        '  border-radius: 9px !important;',
        '  box-shadow: none !important;',
        '  font-size: 27px !important;',
        '  font-weight: 900 !important;',
        '}',
        'body.print-focus-mode #app-shell .key-btn {',
        '  height: 64px !important;',
        '}',
        'body.print-focus-mode .tk-btn,',
        'body.print-focus-mode .key-btn {',
        '  background: #FFFFFF !important;',
        '  color: #0F172A !important;',
        '  border: 2px solid #475569 !important;',
        '  border-bottom-width: 3px !important;',
        '  border-radius: 8px !important;',
        '  box-shadow: none !important;',
        '  font-weight: 900 !important;',
        '}',
        'body.print-focus-mode #app-shell .key-btn.clear,',
        'body.print-focus-mode #app-shell .key-btn.bs,',
        'body.print-focus-mode .tk-btn.sub,',
        'body.print-focus-mode .tk-btn.tk-bs,',
        'body.print-focus-mode .key-btn.clear,',
        'body.print-focus-mode .key-btn.bs,',
        'body.print-focus-mode .key-btn.sub {',
        '  background: #F1F5F9 !important;',
        '  color: #1E293B !important;',
        '  font-size: 14.5px !important;',
        '  padding: 0 2px !important;',
        '  white-space: nowrap !important;',
        '}',
        'body.print-focus-mode .main-action-btn,',
        'body.print-focus-mode .tk-btn.tk-enter,',
        'body.print-focus-mode .check-btn,',
        'body.print-focus-mode .btn-check,',
        'body.print-focus-mode #btn-grade,',
        'body.print-focus-mode #btn-check,',
        'body.print-focus-mode #btn-next {',
        '  background: #0F172A !important;',
        '  color: #FFFFFF !important;',
        '  border-color: #0F172A !important;',
        '  font-size: 18.5px !important;',
        '}',
        'body.print-focus-mode #btn-check,',
        'body.print-focus-mode #btn-next {',
        '  height: 62px !important;',
        '}',
        '/* 開発・ワークベンチ確認用の比較ミニトグル（localhostのみ） */',
        '#agy-pf-dev-toggle {',
        '  position: fixed;',
        '  left: 10px;',
        '  bottom: 10px;',
        '  z-index: 2147483000;',
        '  padding: 5px 11px;',
        '  border-radius: 999px;',
        '  border: 1.5px solid #0F172A;',
        '  background: #0F172A;',
        '  color: #FFFFFF;',
        '  font-family: sans-serif;',
        '  font-size: 11.5px;',
        '  font-weight: 800;',
        '  cursor: pointer;',
        '  opacity: 0.78;',
        '  transition: opacity 0.15s;',
        '}',
        '#agy-pf-dev-toggle:hover { opacity: 1; }',
        '#agy-pf-dev-toggle.off {',
        '  background: #FFFFFF;',
        '  color: #0F172A;',
        '}'
      ].join('\n');
      head.appendChild(st);
    }

    function activatePrintFocus() {
      if (!document.body) return;
      if (document.body.getAttribute('data-no-print-focus') === 'true') return;
      injectPrintFocusCss();
      document.body.classList.add('print-focus-mode');

      // ローカル開発時（localhost / 127.0.0.1）のみ比較切替トグルを表示
      var host = '';
      try { host = window.location.hostname || ''; } catch (e) {}
      if ((host === 'localhost' || host === '127.0.0.1') && !document.getElementById('agy-pf-dev-toggle')) {
        var btn = document.createElement('button');
        btn.id = 'agy-pf-dev-toggle';
        btn.type = 'button';
        btn.textContent = '🖨️ プリント表示: ON';
        btn.addEventListener('click', function() {
          var on = document.body.classList.toggle('print-focus-mode');
          btn.classList.toggle('off', !on);
          btn.textContent = on ? '🖨️ プリント表示: ON' : '🎨 元表示（比較中）';
          if (typeof window.__applyGigaAutoFit === 'function') window.__applyGigaAutoFit();
        });
        document.body.appendChild(btn);
      }

      if (typeof window.__applyGigaAutoFit === 'function') {
        window.__applyGigaAutoFit();
      }
    }

    if (document.body) {
      activatePrintFocus();
    } else {
      document.addEventListener('DOMContentLoaded', activatePrintFocus);
    }
  })();
})();
