/* ============================================================
   口頭テスト予約 - フロントエンドのみ (HTML/CSS/JS)
   ------------------------------------------------------------
   構成:
     1. 定数・データ層 (CONFIG, INSTRUCTORS, STATUS)
     2. localStorage 永続化
     3. 日付ユーティリティ
     4. API スタブ (api.*)
        → 将来 Supabase / fetch に差し替えやすいよう関数化
     5. 状態 (state)
     6. レンダリング (render*)
     7. イベントハンドラ (handle*)
     8. 初期化 (init)
   ============================================================ */

'use strict';

/* ============================================================
   1. 定数・データ層
   ============================================================ */

// 講師一覧（複数想定）
const INSTRUCTORS = [
  { id: 'i1', name: '田中先生', color: 'blue' },
  { id: 'i2', name: '鈴木先生', color: 'green' },
  { id: 'i3', name: '佐藤先生', color: 'purple' },
];

// 予約状態
const STATUS = {
  AVAILABLE: 'available', // 予約可能
  PENDING: 'pending',     // 仮予約・確認中
  BOOKED: 'booked',       // 予約済み（講師確定後）
};

// カレンダー表示設定
const CONFIG = {
  START_HOUR: 9,
  END_HOUR: 17,    // 17:00 まで（最後のセルは 16:30〜17:00）
  STEP_MIN: 30,
  STORAGE_KEY: 'oral_test_booking_v1',
};

/* ============================================================
   2. localStorage 永続化
   ------------------------------------------------------------
   後で Supabase に置き換える際は、ここを丸ごと書き換えるか
   api.* 内で fetch するように差し替える。
   ============================================================ */

function loadStore() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    if (!raw) {
      const seeded = seedStore();
      saveStore(seeded);
      return seeded;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.warn('localStorage 読み込み失敗。シードを使用します。', err);
    return seedStore();
  }
}

function saveStore(store) {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('localStorage 保存失敗', err);
  }
}

// 初期データ：今週の月〜金に各講師の空き枠をいくつか配置
function seedStore() {
  const week = getWeekDates(getMondayStr(new Date()));
  const [mon, tue, wed, thu, fri /*, sat, sun*/] = week;
  return {
    slots: [
      // 田中先生（青）
      makeSlot('i1', mon, '09:00'),
      makeSlot('i1', mon, '10:00'),
      makeSlot('i1', tue, '13:00'),
      makeSlot('i1', wed, '11:00'),
      makeSlot('i1', thu, '14:30'),
      makeSlot('i1', fri, '09:30'),
      // 鈴木先生（緑）
      makeSlot('i2', mon, '11:00'),
      makeSlot('i2', tue, '09:30'),
      makeSlot('i2', wed, '13:30'),
      makeSlot('i2', thu, '10:30'),
      // 佐藤先生（紫）
      makeSlot('i3', mon, '14:00'),
      makeSlot('i3', tue, '15:00'),
      makeSlot('i3', wed, '09:00'),
      makeSlot('i3', fri, '15:30'),
    ],
  };
}

function makeSlot(instructorId, date, startTime) {
  return {
    id: 'slot_' + Math.random().toString(36).slice(2, 10),
    instructorId,
    date,
    startTime,
    endTime: addMinutes(startTime, CONFIG.STEP_MIN),
    status: STATUS.AVAILABLE,
    studentName: '',
    studentEmail: '',
    notes: '',
    meetLink: '',
    // 後で追加しやすいフィールド例:
    // createdAt: ..., updatedAt: ..., googleEventId: ...
  };
}

/* ============================================================
   3. 日付ユーティリティ
   ============================================================ */

const WEEKDAY_JP = ['日', '月', '火', '水', '木', '金', '土'];

function pad(n) { return String(n).padStart(2, '0'); }

function fmtDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// 引数日が属する週の月曜日 (Date)
function getMonday(base) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = d.getDay();             // 0=Sun, 1=Mon, ..., 6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function getMondayStr(base) { return fmtDate(getMonday(base)); }

function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

// 月〜日の 7 日分の YYYY-MM-DD 配列
function getWeekDates(weekStartStr) {
  const start = parseDate(weekStartStr);
  return Array.from({ length: 7 }, (_, i) => fmtDate(addDays(start, i)));
}

function isToday(s) {
  const d = parseDate(s);
  const t = new Date();
  return d.getFullYear() === t.getFullYear()
      && d.getMonth() === t.getMonth()
      && d.getDate() === t.getDate();
}

function isWeekend(s) {
  const day = parseDate(s).getDay();
  return day === 0 || day === 6;
}

function getTimeSlots() {
  const out = [];
  for (let h = CONFIG.START_HOUR; h < CONFIG.END_HOUR; h++) {
    for (let m = 0; m < 60; m += CONFIG.STEP_MIN) {
      out.push(`${pad(h)}:${pad(m)}`);
    }
  }
  return out;
}

function addMinutes(time, minutes) {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function formatJpDate(s) {
  const d = parseDate(s);
  return `${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAY_JP[d.getDay()]}）`;
}

function formatDayOfMonth(s) { return parseDate(s).getDate(); }

function formatJpWeekday(s) { return WEEKDAY_JP[parseDate(s).getDay()]; }

function formatWeekRange(weekStartStr) {
  const start = parseDate(weekStartStr);
  const end = addDays(start, 6);
  return `${start.getMonth() + 1}月${start.getDate()}日（${WEEKDAY_JP[start.getDay()]}） 〜 ${end.getMonth() + 1}月${end.getDate()}日（${WEEKDAY_JP[end.getDay()]}）`;
}

/* ============================================================
   4. API スタブ（後で fetch / Supabase に差し替え）
   ------------------------------------------------------------
   全関数 Promise を返す。
   ============================================================ */

const api = {
  // すべてのスロットを取得
  async getSlots() {
    // TODO: const res = await fetch('/api/slots'); return res.json();
    return store.slots.slice();
  },

  // スロットを追加（講師管理画面）
  async addSlot({ instructorId, date, startTime }) {
    // TODO: const res = await fetch('/api/slots', { method:'POST', body:... });
    const slot = makeSlot(instructorId, date, startTime);
    store.slots.push(slot);
    saveStore(store);
    return slot;
  },

  // スロットを削除（講師管理画面）
  async removeSlot(slotId) {
    // TODO: await fetch(`/api/slots/${slotId}`, { method:'DELETE' });
    store.slots = store.slots.filter((s) => s.id !== slotId);
    saveStore(store);
  },

  // 生徒の予約リクエスト送信 → 仮予約 (pending) へ
  async requestBooking(slotId, { studentName, studentEmail, notes }) {
    // TODO: await fetch('/api/bookings', { method:'POST', ... });
    //       実際にはサーバー側で講師宛メールを送信する
    const slot = store.slots.find((s) => s.id === slotId);
    if (!slot) throw new Error('スロットが見つかりません');
    slot.status = STATUS.PENDING;
    slot.studentName = studentName;
    slot.studentEmail = studentEmail;
    slot.notes = notes;
    saveStore(store);
    return slot;
  },

  // 講師が確定（デモ用）→ 予約済み (booked) へ + Meet リンク発行
  async confirmBooking(slotId) {
    // TODO: 本番では講師ダッシュボードから確定。
    //       Google Meet リンクはサーバー側 (Google Calendar API) で発行。
    //       確定後は生徒へメール通知。
    const slot = store.slots.find((s) => s.id === slotId);
    if (!slot) throw new Error('スロットが見つかりません');
    slot.status = STATUS.BOOKED;
    slot.meetLink = generateDummyMeetLink();
    saveStore(store);
    return slot;
  },
};

function generateDummyMeetLink() {
  const rand = () => Math.random().toString(36).slice(2, 6);
  return `https://meet.google.com/${rand()}-${rand()}-${rand().slice(0, 3)}`;
}

/* ============================================================
   5. 状態（state）
   ============================================================ */

let store = { slots: [] };           // データ本体（localStorage と同期）

const state = {
  tab: 'student',                    // 'student' | 'instructor'
  studentWeekStart: getMondayStr(new Date()),
  instructorWeekStart: getMondayStr(new Date()),
  currentInstructorId: null,         // ログイン中の講師（管理画面用）
  selectedSlotId: null,              // モーダルで操作中のスロット
  modalStep: 1,                      // 1:フォーム / 2:確認中 / 3:確定
};

/* ============================================================
   6. レンダリング
   ============================================================ */

function render() {
  renderTabs();
  if (state.tab === 'student') {
    renderWeekRange('student-week-range', state.studentWeekStart);
    renderCalendar('student');
  } else {
    if (state.currentInstructorId) {
      // ログイン済み → 管理画面
      document.getElementById('login-view').hidden = true;
      document.getElementById('manage-view').hidden = false;
      renderInstructorHeader();
      renderWeekRange('instructor-week-range', state.instructorWeekStart);
      renderCalendar('instructor');
    } else {
      // 未ログイン → ログイン画面
      document.getElementById('login-view').hidden = false;
      document.getElementById('manage-view').hidden = true;
    }
  }
}

function renderTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === state.tab;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    const isActive = p.id === `tab-${state.tab}`;
    p.classList.toggle('is-active', isActive);
    p.hidden = !isActive;
  });
}

function renderWeekRange(elId, weekStart) {
  const el = document.getElementById(elId);
  if (el) el.textContent = formatWeekRange(weekStart);
}

function renderInstructorHeader() {
  const inst = INSTRUCTORS.find((i) => i.id === state.currentInstructorId);
  if (!inst) return;

  const avatar = document.getElementById('instructor-avatar');
  const name = document.getElementById('instructor-name');
  avatar.textContent = inst.name.charAt(0);
  name.textContent = inst.name;

  // セレクトボックス更新
  const select = document.getElementById('instructor-select');
  if (select.dataset.populated !== 'true') {
    select.innerHTML = INSTRUCTORS
      .map((i) => `<option value="${i.id}">${i.name}</option>`)
      .join('');
    select.dataset.populated = 'true';
  }
  select.value = inst.id;
}

function renderCalendar(viewType) {
  const containerId = viewType === 'student' ? 'student-calendar' : 'instructor-calendar';
  const container = document.getElementById(containerId);
  if (!container) return;

  const weekStart = viewType === 'student' ? state.studentWeekStart : state.instructorWeekStart;
  const dates = getWeekDates(weekStart);
  const times = getTimeSlots();

  // フラグメントで一度に組み立て（再描画コスト抑制）
  let html = '';

  // ヘッダー行: 隅 + 7日付
  html += '<div class="cal-corner"></div>';
  for (const d of dates) {
    const todayCls = isToday(d) ? ' is-today' : '';
    const wkndCls = isWeekend(d) ? ' is-weekend' : '';
    html += `
      <div class="cal-header${todayCls}${wkndCls}">
        <span class="cal-weekday">${formatJpWeekday(d)}</span>
        <span class="cal-day">${formatDayOfMonth(d)}</span>
      </div>`;
  }

  // 本体行: 時間ラベル + 7セル
  for (const t of times) {
    html += `<div class="cal-time-label">${t}</div>`;
    for (const d of dates) {
      html += renderCell(viewType, d, t);
    }
  }

  container.innerHTML = html;
}

function renderCell(viewType, date, time) {
  const cellSlots = store.slots.filter((s) => s.date === date && s.startTime === time);
  const todayCls = isToday(date) ? ' is-today' : '';
  const isEmpty = cellSlots.length === 0;
  const clickable = isEmpty && viewType === 'instructor' && state.currentInstructorId;
  const clickableCls = clickable ? ' is-clickable' : '';

  let inner = '';
  for (const slot of cellSlots) {
    inner += renderSlotButton(slot, viewType);
  }

  // 空セル＆講師ログイン時のみ "+追加" を data 属性で受ける
  const dataAttrs = clickable
    ? ` data-action="add-slot" data-date="${date}" data-time="${time}"`
    : '';

  return `<div class="cal-cell${todayCls}${clickableCls}"${dataAttrs}>${inner}</div>`;
}

function renderSlotButton(slot, viewType) {
  const inst = INSTRUCTORS.find((i) => i.id === slot.instructorId);
  if (!inst) return '';

  let label;
  if (slot.status === STATUS.AVAILABLE) {
    label = inst.name;
  } else if (slot.status === STATUS.PENDING) {
    label = '確認中';
  } else {
    label = '予約済み';
  }

  const isOwn = viewType === 'instructor'
    && state.currentInstructorId === slot.instructorId
    && slot.status === STATUS.AVAILABLE;

  const classes = [
    'slot',
    `slot-color-${inst.color}`,
    `slot-status-${slot.status}`,
    isOwn ? 'slot-own' : '',
  ].filter(Boolean).join(' ');

  // クリック動作:
  // - student: available → 予約モーダル / pending → 確認中モーダル / booked → 無効
  // - instructor: own + available → 削除 / pending・booked → 詳細だけ（モーダルなし）
  const disabled = slot.status === STATUS.BOOKED ? ' disabled' : '';

  return `<button type="button" class="${classes}"${disabled}
    data-action="slot-click"
    data-slot-id="${slot.id}"
    data-view="${viewType}"
    title="${inst.name} ${slot.startTime}〜${slot.endTime}">${label}</button>`;
}

/* ============================================================
   7. モーダル描画
   ============================================================ */

function openBookingModal(slot, step) {
  state.selectedSlotId = slot.id;
  state.modalStep = step;

  // ステップ表示の切り替え
  for (let i = 1; i <= 3; i++) {
    document.getElementById(`modal-step-${i}`).hidden = (i !== step);
  }
  document.getElementById('modal-step-indicator').textContent = `ステップ ${step} / 3`;

  // スロット情報
  renderSlotSummary('slot-summary-1', slot);
  renderSlotSummary('slot-summary-2', slot);
  renderSlotSummary('slot-summary-3', slot);

  if (step === 3) {
    document.getElementById('confirm-mail-msg').innerHTML =
      `<strong>${escapeHtml(slot.studentEmail)}</strong> に Meet リンクを送信しました`;
    const linkEl = document.getElementById('meet-link');
    linkEl.href = slot.meetLink || '#';
    linkEl.textContent = slot.meetLink || '';
  }

  if (step === 1) {
    // フォームをリセット
    const form = document.getElementById('booking-form');
    form.reset();
    document.getElementById('form-error').hidden = true;
  }

  document.getElementById('booking-modal').hidden = false;
}

function closeBookingModal() {
  document.getElementById('booking-modal').hidden = true;
  state.selectedSlotId = null;
  state.modalStep = 1;
}

function renderSlotSummary(elId, slot) {
  const el = document.getElementById(elId);
  if (!el) return;
  const inst = INSTRUCTORS.find((i) => i.id === slot.instructorId);
  el.innerHTML = `
    <div class="slot-summary-row">
      <span class="slot-summary-label">講師</span>
      <span class="slot-summary-value">${escapeHtml(inst ? inst.name : '')}</span>
    </div>
    <div class="slot-summary-row">
      <span class="slot-summary-label">日時</span>
      <span class="slot-summary-value">${formatJpDate(slot.date)} ${slot.startTime}〜${slot.endTime}</span>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ============================================================
   8. イベントハンドラ
   ============================================================ */

function bindEvents() {
  // --- タブ切り替え ---
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      render();
    });
  });

  // --- 週ナビ ---
  document.querySelectorAll('[data-week-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.weekAction === 'next' ? 7 : -7;
      const view = btn.dataset.view;
      const key = view === 'student' ? 'studentWeekStart' : 'instructorWeekStart';
      state[key] = fmtDate(addDays(parseDate(state[key]), dir));
      render();
    });
  });

  // --- カレンダー上のクリック（イベント委譲）---
  ['student-calendar', 'instructor-calendar'].forEach((id) => {
    const root = document.getElementById(id);
    root.addEventListener('click', handleCalendarClick);
  });

  // --- ログイン ---
  populateLoginSelect();
  document.getElementById('login-btn').addEventListener('click', handleLogin);

  // --- 講師切り替え ---
  document.getElementById('instructor-select').addEventListener('change', (e) => {
    state.currentInstructorId = e.target.value;
    render();
  });

  // --- ログアウト ---
  document.getElementById('logout-btn').addEventListener('click', () => {
    state.currentInstructorId = null;
    render();
  });

  // --- モーダル close 系 ---
  document.querySelectorAll('[data-modal-close]').forEach((el) => {
    el.addEventListener('click', closeBookingModal);
  });

  // --- 予約フォーム送信 ---
  document.getElementById('booking-form').addEventListener('submit', handleBookingSubmit);

  // --- デモ確定 ---
  document.getElementById('demo-confirm-btn').addEventListener('click', handleDemoConfirm);

  // --- Esc キーでモーダル閉じる ---
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('booking-modal');
      if (!modal.hidden) closeBookingModal();
    }
  });
}

function populateLoginSelect() {
  const sel = document.getElementById('login-select');
  sel.innerHTML = '<option value="">選択してください</option>'
    + INSTRUCTORS.map((i) => `<option value="${i.id}">${i.name}</option>`).join('');
}

function handleLogin() {
  const sel = document.getElementById('login-select');
  const id = sel.value;
  if (!id) {
    sel.focus();
    return;
  }
  state.currentInstructorId = id;
  render();
}

async function handleCalendarClick(e) {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  if (action === 'add-slot') {
    // 講師管理：空きセル → 自分の予約可能時間を追加
    if (!state.currentInstructorId) return;
    await api.addSlot({
      instructorId: state.currentInstructorId,
      date: target.dataset.date,
      startTime: target.dataset.time,
    });
    render();
    return;
  }

  if (action === 'slot-click') {
    const slotId = target.dataset.slotId;
    const view = target.dataset.view;
    const slot = store.slots.find((s) => s.id === slotId);
    if (!slot) return;

    if (view === 'student') {
      handleStudentSlotClick(slot);
    } else {
      await handleInstructorSlotClick(slot);
    }
  }
}

function handleStudentSlotClick(slot) {
  if (slot.status === STATUS.BOOKED) return; // クリック無効
  if (slot.status === STATUS.AVAILABLE) {
    openBookingModal(slot, 1);
  } else if (slot.status === STATUS.PENDING) {
    // 確認中の枠を再度開く → ステップ 2 を表示（デモ確定可能）
    openBookingModal(slot, 2);
  }
}

async function handleInstructorSlotClick(slot) {
  if (slot.status !== STATUS.AVAILABLE) return;        // pending/booked は不可
  if (slot.instructorId !== state.currentInstructorId) return;  // 他講師の枠は不可
  await api.removeSlot(slot.id);
  render();
}

async function handleBookingSubmit(e) {
  e.preventDefault();
  if (!state.selectedSlotId) return;

  const form = e.target;
  const fd = new FormData(form);
  const studentName = String(fd.get('studentName') || '').trim();
  const studentEmail = String(fd.get('studentEmail') || '').trim();
  const notes = String(fd.get('notes') || '').trim();

  if (!studentName || !studentEmail) {
    const err = document.getElementById('form-error');
    err.textContent = 'お名前とメールアドレスを入力してください。';
    err.hidden = false;
    return;
  }

  try {
    const updated = await api.requestBooking(state.selectedSlotId, {
      studentName,
      studentEmail,
      notes,
    });
    // ステップ 2 へ
    openBookingModal(updated, 2);
    // カレンダーも再描画
    renderCalendar(state.tab === 'instructor' ? 'instructor' : 'student');
  } catch (err) {
    const errEl = document.getElementById('form-error');
    errEl.textContent = err.message || '送信に失敗しました。';
    errEl.hidden = false;
  }
}

async function handleDemoConfirm() {
  if (!state.selectedSlotId) return;
  const updated = await api.confirmBooking(state.selectedSlotId);
  openBookingModal(updated, 3);
  renderCalendar(state.tab === 'instructor' ? 'instructor' : 'student');
}

/* ============================================================
   9. 初期化
   ============================================================ */

function init() {
  store = loadStore();
  bindEvents();
  render();
}

document.addEventListener('DOMContentLoaded', init);
