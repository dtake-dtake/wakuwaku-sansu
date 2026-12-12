/**
 * わくわく算数 ポータル用 スタンドアロン SDK (GitHub Pages / ロイロノート提出対応版)
 * - プラットフォーム版の LearningApp SDK と完全互換（全399アプリの呼び出し形式に対応）
 * - localStorage にクリア回数・当日クリア回数・最高スコアを保存
 * - クリア時に「📸 ていしゅつカード（ロイロ提出箱の一覧で見やすい16:9カード＋ワンタップPNG保存）」を表示
 * - 「🚪 おわる」ボタン（finishPlay）でポータルの該当学年へスムーズに帰還
 */
(function () {
  if (typeof window.LearningApp !== 'undefined') return;

  const STORAGE_PREFIX = 'wakuwaku_sansu_stats_v1_';
  const STUDENT_NO_KEY = 'wakuwaku_sansu_student_no_v1';

  function getAppSettings() {
    try {
      if (typeof APP_SETTINGS !== 'undefined' && APP_SETTINGS) return APP_SETTINGS;
    } catch (_) {}
    return window.APP_SETTINGS || {};
  }

  function getGradeNum() {
    const s = getAppSettings();
    const m = String(s.grade || '').match(/([1-6])/);
    if (m) return parseInt(m[1], 10);
    const pm = location.pathname.match(/\/g([1-6])\//);
    return pm ? parseInt(pm[1], 10) : 3;
  }

  // 学年に応じた表記切り替え（小1〜小2でも未習漢字ゼロ）
  function t(low, mid, high) {
    const g = getGradeNum();
    if (g <= 2) return low;
    if (g <= 4) return mid !== undefined ? mid : low;
    return high !== undefined ? high : (mid !== undefined ? mid : low);
  }

  function getTodayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function formatNowLabel() {
    const d = new Date();
    const mo = d.getMonth() + 1;
    const da = d.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${mo}/${da} ${hh}:${mm}`;
  }

  function formatRefs(refs) {
    return String(refs || '')
      .replace(/啓林/g, '')
      .replace(/p\.?\s*/i, ' p.')
      .replace(/-/g, '〜')
      .trim();
  }

  function formatDuration(sec) {
    const s = Math.max(1, Math.round(Number(sec) || 1));
    const unitSec = t('びょう', '秒', '秒');
    const unitMin = t('ふん', '分', '分');
    if (s < 60) return `${s}${unitSec}`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r === 0 ? `${m}${unitMin}` : `${m}${unitMin} ${r}${unitSec}`;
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

  function getStudentLabel() {
    try {
      return localStorage.getItem(STUDENT_NO_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function setStudentLabel(val) {
    try {
      localStorage.setItem(STUDENT_NO_KEY, String(val || '').trim().slice(0, 16));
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

    // 正解数 / 問題数（例: 5 / 5）で渡された場合は100点満点に換算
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

  // ========== ロイロ提出用 16:9 きろくカード描画 (Canvas 1280x720) ==========
  let lastResultPayload = null;
  let uiInjected = false;

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const chars = Array.from(String(text || ''));
    const lines = [];
    let cur = '';
    for (const ch of chars) {
      const test = cur + ch;
      if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (lines.length < maxLines && cur) {
      lines.push(cur);
    } else if (lines.length === maxLines && cur && chars.length > lines.join('').length) {
      const last = lines[maxLines - 1];
      lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
    }
    return lines;
  }

  function renderCardToCanvas(canvas, payload) {
    const W = 1280;
    const H = 720;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const fontStack = '"BIZ UDPGothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", "Meiryo", sans-serif';

    // スコアに応じたテーマ色（ロイロ提出箱の縮小サムネイルでも一目で判別可能）
    let palette;
    if (payload.isPerfect && payload.score === 100) {
      palette = {
        outer: '#059669',      // エメラルドグリーン
        outerDark: '#047857',
        bg: '#ECFDF5',
        accent: '#D97706',     // ゴールドアクセント
        badgeBg: '#FEF3C7',
        badgeFg: '#B45309',
        stamp: '🌟 パーフェクト！'
      };
    } else if (payload.score >= 80) {
      palette = {
        outer: '#0284C7',      // スカイブルー
        outerDark: '#0369A1',
        bg: '#F0F9FF',
        accent: '#0284C7',
        badgeBg: '#E0F2FE',
        badgeFg: '#0369A1',
        stamp: '🎉 クリア！'
      };
    } else {
      palette = {
        outer: '#EA580C',      // オレンジ
        outerDark: '#C2410C',
        bg: '#FFF7ED',
        accent: '#EA580C',
        badgeBg: '#FFEDD5',
        badgeFg: '#C2410C',
        stamp: '💪 よくがんばった！'
      };
    }

    // 外枠グラデーション背景（太枠として機能）
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, palette.outer);
    grad.addColorStop(1, palette.outerDark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 内側ホワイトカード
    roundRect(ctx, 28, 28, W - 56, H - 56, 32);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // 上部カラーヘッダー帯
    ctx.save();
    roundRect(ctx, 28, 28, W - 56, 106, 32);
    ctx.clip();
    ctx.fillStyle = palette.bg;
    ctx.fillRect(28, 28, W - 56, 106);
    ctx.restore();
    ctx.fillStyle = palette.bg;
    ctx.fillRect(28, 96, W - 56, 38);

    // 学年ピル
    const gNum = getGradeNum();
    const gradeLabel = gNum <= 2 ? `${gNum}ねん` : `${gNum}年`;
    roundRect(ctx, 56, 52, 120, 56, 28);
    ctx.fillStyle = palette.outer;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold 30px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gradeLabel, 116, 81);

    // 単元名＋ページ
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1E293B';
    ctx.font = `bold 30px ${fontStack}`;
    const unitStr = [payload.unit.replace(/^●/, ''), payload.refs].filter(Boolean).join('  ');
    const unitTrimmed = wrapLines(ctx, unitStr, 620, 1)[0] || '';
    ctx.fillText(unitTrimmed, 196, 81);

    // 右上：日時 ＋ 出席番号（任意）
    const studentNo = getStudentLabel();
    const rightTopText = studentNo ? `${studentNo}  ｜  ${payload.dateLabel}` : payload.dateLabel;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#334155';
    ctx.font = `bold 28px ${fontStack}`;
    ctx.fillText(rightTopText, W - 58, 81);

    // アプリタイトル
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = `bold 44px ${fontStack}`;
    const titleLines = wrapLines(ctx, payload.title, W - 160, 2);
    if (titleLines.length === 1) {
      ctx.fillText(titleLines[0], W / 2, 195);
    } else {
      ctx.font = `bold 38px ${fontStack}`;
      ctx.fillText(titleLines[0], W / 2, 176);
      ctx.fillText(titleLines[1], W / 2, 224);
    }

    // スタンプピル（パーフェクト！ / クリア！）
    ctx.font = `bold 34px ${fontStack}`;
    const stampW = Math.max(300, ctx.measureText(palette.stamp).width + 64);
    roundRect(ctx, (W - stampW) / 2, 252, stampW, 60, 30);
    ctx.fillStyle = palette.badgeBg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.accent;
    ctx.stroke();
    ctx.fillStyle = palette.badgeFg;
    ctx.fillText(palette.stamp, W / 2, 283);

    // 特大スコア（縮小サムネイルでも読めるサイズ）
    const unitTen = t('てん', '点', '点');
    ctx.fillStyle = palette.outerDark;
    ctx.font = `900 156px ${fontStack}`;
    const scoreStr = String(payload.score);
    const scoreW = ctx.measureText(scoreStr).width;
    ctx.font = `bold 58px ${fontStack}`;
    const tenW = ctx.measureText(unitTen).width;
    const totalScoreW = scoreW + 14 + tenW;
    const startX = (W - totalScoreW) / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.outerDark;
    ctx.font = `900 156px ${fontStack}`;
    ctx.fillText(scoreStr, startX, 468);
    ctx.font = `bold 58px ${fontStack}`;
    ctx.fillText(unitTen, startX + scoreW + 14, 462);

    // 下部3つの情報ボックス（タイム / ミスまたは最高点 / クリア回数）
    const boxY = 516;
    const boxH = 142;
    const gap = 24;
    const boxW = (W - 116 - gap * 2) / 3;
    const unitKai = t('かい', '回', '回');

    const boxes = [
      {
        label: '⏱ ' + t('かかった じかん', 'タイム', 'タイム'),
        value: formatDuration(payload.elapsed)
      },
      payload.missCount !== null
        ? {
            label: '✨ ' + t('まちがえた かず', 'ミス回数', 'ミス回数'),
            value: `${payload.missCount}${unitKai}`
          }
        : {
            label: '🏆 ' + t('さいこう スコア', '最高スコア', '最高スコア'),
            value: `${payload.bestScore}${unitTen}`
          },
      {
        label: '🏅 ' + t('クリア かいすう', 'クリア回数', 'クリア回数'),
        value: t(`きょう ${payload.todayClears}かいめ`, `今日 ${payload.todayClears}回目`, `今日 ${payload.todayClears}回目`),
        sub: t(`（ごうけい ${payload.clearCount}かい）`, `（合計 ${payload.clearCount}回）`, `（合計 ${payload.clearCount}回）`)
      }
    ];

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    boxes.forEach((b, idx) => {
      const bx = 58 + idx * (boxW + gap);
      roundRect(ctx, bx, boxY, boxW, boxH, 22);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = `bold 23px ${fontStack}`;
      ctx.fillText(b.label, bx + boxW / 2, boxY + 34);

      ctx.fillStyle = '#0F172A';
      ctx.font = `bold 40px ${fontStack}`;
      ctx.fillText(b.value, bx + boxW / 2, boxY + (b.sub ? 80 : 90));

      if (b.sub) {
        ctx.fillStyle = '#64748B';
        ctx.font = `bold 20px ${fontStack}`;
        ctx.fillText(b.sub, bx + boxW / 2, boxY + 118);
      }
    });
  }

  function downloadCardPng() {
    if (!lastResultPayload) return;
    const canvas = document.getElementById('wks-sdk-canvas') || document.createElement('canvas');
    renderCardToCanvas(canvas, lastResultPayload);

    const d = new Date();
    const stamp = `${d.getMonth() + 1}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    const safeTitle = (lastResultPayload.title || 'sansu').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 24);
    const fileName = `きろく_${safeTitle}_${lastResultPayload.score}てん_${stamp}.png`;

    const triggerDownload = (url) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    if (canvas.toBlob) {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        triggerDownload(url);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }, 'image/png');
    } else {
      triggerDownload(canvas.toDataURL('image/png'));
    }

    showSdkToast(t('がぞうを ほぞんしました！ロイロノートに だせるよ', '画像を保存しました！ロイロノートに提出できます'));
  }

  function ensureSubmissionUi() {
    if (uiInjected || !document.body) return;
    uiInjected = true;

    const style = document.createElement('style');
    style.textContent = `
      .wks-fab-bar {
        position: fixed;
        right: 14px;
        bottom: 14px;
        z-index: 2147483600;
        display: none;
        align-items: center;
        gap: 8px;
        background: #0F172A;
        color: #fff;
        padding: 8px 10px;
        border-radius: 999px;
        box-shadow: 0 10px 26px rgba(15, 23, 42, 0.28);
        font-family: "BIZ UDPGothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif;
      }
      .wks-fab-bar.show { display: inline-flex; }
      .wks-fab-btn {
        appearance: none;
        border: 0;
        border-radius: 999px;
        padding: 9px 15px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: transform 0.12s ease, opacity 0.12s ease;
      }
      .wks-fab-btn:hover { transform: translateY(-1px); }
      .wks-fab-btn.primary { background: #10B981; color: #fff; }
      .wks-fab-btn.sub { background: #38BDF8; color: #0F172A; }
      .wks-fab-close {
        appearance: none;
        border: 0;
        background: transparent;
        color: #94A3B8;
        font-size: 16px;
        font-weight: 800;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        cursor: pointer;
      }
      .wks-fab-close:hover { color: #fff; background: rgba(255,255,255,0.12); }

      .wks-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483620;
        background: rgba(15, 23, 42, 0.72);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        font-family: "BIZ UDPGothic", "Hiragino Maru Gothic ProN", "Yu Gothic UI", sans-serif;
      }
      .wks-modal-backdrop.open { display: flex; }
      .wks-modal-panel {
        background: #FFFFFF;
        border-radius: 22px;
        padding: 14px 16px 16px;
        max-width: 780px;
        width: 100%;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .wks-canvas-wrap {
        width: 100%;
        border-radius: 14px;
        overflow: hidden;
        background: #F1F5F9;
        line-height: 0;
      }
      .wks-canvas-wrap canvas {
        width: 100%;
        height: auto;
        display: block;
      }
      .wks-modal-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .wks-no-group {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        font-weight: 700;
        color: #475569;
      }
      .wks-no-input {
        width: 130px;
        padding: 7px 10px;
        border: 2px solid #CBD5E1;
        border-radius: 10px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 700;
        color: #0F172A;
      }
      .wks-no-input:focus {
        outline: none;
        border-color: #0284C7;
      }
      .wks-btn-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-left: auto;
      }
      .wks-m-btn {
        appearance: none;
        border: 0;
        border-radius: 12px;
        padding: 10px 16px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
      }
      .wks-m-btn.save { background: #059669; color: #fff; }
      .wks-m-btn.save:hover { background: #047857; }
      .wks-m-btn.close { background: #E2E8F0; color: #1E293B; }
      .wks-m-btn.close:hover { background: #CBD5E1; }

      .wks-toast {
        position: fixed;
        left: 50%;
        bottom: 72px;
        transform: translateX(-50%);
        z-index: 2147483645;
        background: #0F172A;
        color: #fff;
        padding: 10px 18px;
        border-radius: 999px;
        font-family: "BIZ UDPGothic", "Hiragino Maru Gothic ProN", sans-serif;
        font-size: 14px;
        font-weight: 800;
        box-shadow: 0 8px 24px rgba(0,0,0,0.25);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease;
      }
      .wks-toast.show { opacity: 1; }
    `;
    document.head.appendChild(style);

    // 右下フローティングバー
    const fab = document.createElement('div');
    fab.className = 'wks-fab-bar';
    fab.id = 'wks-fab-bar';
    fab.innerHTML = `
      <button type="button" class="wks-fab-btn primary" id="wks-btn-open-card"></button>
      <button type="button" class="wks-fab-btn sub" id="wks-btn-quick-save"></button>
      <button type="button" class="wks-fab-close" id="wks-btn-hide-fab" aria-label="とじる">✕</button>
    `;
    document.body.appendChild(fab);

    // 提出カードモーダル
    const modal = document.createElement('div');
    modal.className = 'wks-modal-backdrop';
    modal.id = 'wks-modal-backdrop';
    modal.innerHTML = `
      <div class="wks-modal-panel" role="dialog" aria-modal="true">
        <div class="wks-canvas-wrap">
          <canvas id="wks-sdk-canvas" width="1280" height="720"></canvas>
        </div>
        <div class="wks-modal-controls">
          <label class="wks-no-group">
            <span id="wks-no-label"></span>
            <input type="text" class="wks-no-input" id="wks-no-input" maxlength="16">
          </label>
          <div class="wks-btn-row">
            <button type="button" class="wks-m-btn save" id="wks-btn-modal-save"></button>
            <button type="button" class="wks-m-btn close" id="wks-btn-modal-close"></button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const toast = document.createElement('div');
    toast.className = 'wks-toast';
    toast.id = 'wks-sdk-toast';
    document.body.appendChild(toast);

    document.getElementById('wks-btn-open-card').addEventListener('click', openCardModal);
    document.getElementById('wks-btn-quick-save').addEventListener('click', downloadCardPng);
    document.getElementById('wks-btn-hide-fab').addEventListener('click', () => {
      fab.classList.remove('show');
    });
    document.getElementById('wks-btn-modal-save').addEventListener('click', downloadCardPng);
    document.getElementById('wks-btn-modal-close').addEventListener('click', closeCardModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeCardModal();
    });

    const noInput = document.getElementById('wks-no-input');
    noInput.value = getStudentLabel();
    noInput.addEventListener('input', () => {
      setStudentLabel(noInput.value);
      if (lastResultPayload) {
        renderCardToCanvas(document.getElementById('wks-sdk-canvas'), lastResultPayload);
      }
    });
  }

  function updateUiLabels() {
    const openBtn = document.getElementById('wks-btn-open-card');
    if (!openBtn) return;
    openBtn.textContent = '📸 ' + t('ていしゅつカード', '提出カード', '提出カード');
    document.getElementById('wks-btn-quick-save').textContent = '⬇️ ' + t('がぞうほぞん', '画像保存', '画像保存');
    document.getElementById('wks-no-label').textContent = t('ばんごう・メモ（なくてもOK）：', '番号・メモ（任意）：');
    document.getElementById('wks-no-input').placeholder = t('れい：12ばん', '例：3-1 12番');
    document.getElementById('wks-btn-modal-save').textContent = '⬇️ ' + t('がぞうを ほぞん', '画像を保存', '画像を保存');
    document.getElementById('wks-btn-modal-close').textContent = t('とじる', 'とじる', '閉じる');
  }

  function showSdkToast(msg) {
    ensureSubmissionUi();
    const el = document.getElementById('wks-sdk-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showSdkToast._t);
    showSdkToast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function openCardModal() {
    if (!lastResultPayload) return;
    ensureSubmissionUi();
    updateUiLabels();
    const canvas = document.getElementById('wks-sdk-canvas');
    renderCardToCanvas(canvas, lastResultPayload);
    document.getElementById('wks-modal-backdrop').classList.add('open');
  }

  function closeCardModal() {
    const m = document.getElementById('wks-modal-backdrop');
    if (m) m.classList.remove('open');
  }

  function hideSubmissionUi() {
    const fab = document.getElementById('wks-fab-bar');
    if (fab) fab.classList.remove('show');
    closeCardModal();
  }

  function showSubmissionBar(payload) {
    lastResultPayload = payload;
    const run = () => {
      ensureSubmissionUi();
      updateUiLabels();
      const fab = document.getElementById('wks-fab-bar');
      if (fab) fab.classList.add('show');
    };
    if (document.body) run();
    else window.addEventListener('DOMContentLoaded', run, { once: true });
  }

  // ========== LearningApp SDK Public API ==========
  window.LearningApp = {
    _t0: Date.now(),

    startTimer() {
      this._t0 = Date.now();
      hideSubmissionUi();
    },

    getElapsedSeconds() {
      return Math.max(1, Math.round((Date.now() - this._t0) / 1000));
    },

    getStudentName() {
      return Promise.resolve(getStudentLabel() || t('じどう', '児童', '児童'));
    },

    getStudentGrade() {
      const s = getAppSettings();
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

    reportClear(arg1, arg2) {
      const fallbackElapsed = this.getElapsedSeconds();
      const norm = normalizeClearArgs(arg1, arg2, fallbackElapsed);

      const key = getAppKey();
      const today = getTodayStr();
      const cur = safeGet(key) || { clearCount: 0, bestScore: 0, playCount: 0, todayDate: today, todayClears: 0 };

      const todayClears = (cur.todayDate === today ? (cur.todayClears || 0) : 0) + 1;
      cur.todayDate = today;
      cur.todayClears = todayClears;
      cur.clearCount = (cur.clearCount || 0) + 1;
      cur.playCount = (cur.playCount || 0) + 1;
      if (norm.score > (cur.bestScore || 0)) cur.bestScore = norm.score;
      cur.lastScore = norm.score;
      if (norm.isPerfect) cur.perfectCount = (cur.perfectCount || 0) + 1;
      cur.updatedAt = new Date().toISOString();
      safeSet(key, cur);

      const s = getAppSettings();
      showSubmissionBar({
        title: s.title || document.title || 'さんすうアプリ',
        unit: s.unit || '',
        refs: formatRefs(s.textbookRefs || ''),
        score: norm.score,
        elapsed: norm.elapsed,
        missCount: norm.missCount,
        isPerfect: norm.isPerfect,
        todayClears: cur.todayClears,
        clearCount: cur.clearCount,
        bestScore: cur.bestScore,
        dateLabel: formatNowLabel()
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
})();
