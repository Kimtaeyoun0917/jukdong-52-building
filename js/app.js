/* 죽동 52 건물관리 - 앱 로직 (상태·localStorage·UI·백업)
 *
 * 보안 원칙
 *  - 실제 임차인 성명·연락처·보증금·월세·메모는 절대 코드에 넣지 않는다.
 *  - 모든 호실 데이터는 브라우저 localStorage('jukdong52.rooms.v1')에만 저장된다.
 *  - 기본값은 빈 호실 구조 + 사진에서 확인된 '101호 상가 (THE LX)' 참고 라벨뿐이다.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'jukdong52.rooms.v1';
  var APP_ID = 'jukdong-52-building';

  var RENT_TYPES = ['월세', '전세', '반전세', '자가', '공실'];
  var RENT_HEX = { '월세': '#f59e0b', '전세': '#3b82f6', '반전세': '#a855f7', '자가': '#10b981', '공실': '#94a3b8' };
  var USE_TYPES = ['상가', '원룸', '투룸', '쓰리룸', '주인세대', '기타'];
  var OPTIONS_LIST = ['에어컨', '세탁기', '냉장고', '인덕션', '주차', '붙박이장', '엘리베이터', '인터넷', 'CCTV', '베란다', '건조기', '식기세척기'];
  var NUM_FIELDS = ['floor', 'areaM2', 'rooms', 'baths', 'occupants', 'deposit', 'monthlyRent', 'maintFee'];
  var MONEY_FIELDS = ['deposit', 'monthlyRent', 'maintFee'];

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmt(n) {
    var v = Number(n) || 0;
    return v.toLocaleString('ko-KR');
  }

  function round1(n) { return Math.round((Number(n) || 0) * 10) / 10; }

  function uid() {
    return 'r_' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  }

  /* ---------------- 날짜 · D-day ---------------- */

  function parseYMD(s) {
    if (!s) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
    if (!m) return null;
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }

  function todayMidnight() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function daysUntil(dateStr) {
    var d = parseYMD(dateStr);
    if (!d) return null;
    return Math.round((d.getTime() - todayMidnight().getTime()) / 86400000);
  }

  function ymdStamp() {
    var n = new Date();
    function p(v) { return (v < 10 ? '0' : '') + v; }
    return '' + n.getFullYear() + p(n.getMonth() + 1) + p(n.getDate());
  }

  function ddayInfo(dateStr) {
    var d = daysUntil(dateStr);
    if (d === null) return null;
    if (d < 0) return { d: d, text: '만기 지남 D+' + (-d), cls: 'over', short: 'D+' + (-d) };
    if (d === 0) return { d: d, text: '오늘 만기 D-0', cls: 'soon', short: 'D-0' };
    if (d <= 60) return { d: d, text: '만기 임박 D-' + d, cls: 'soon', short: 'D-' + d };
    return { d: d, text: 'D-' + d, cls: 'ok', short: 'D-' + d };
  }

  /* ---------------- 데이터 모델 ---------------- */

  function blankRoom(over) {
    var r = {
      id: uid(), name: '', floor: 2, useType: '원룸', areaM2: 0,
      rooms: 0, baths: 1, options: [], facing: '',
      tenantName: '', tenantPhone: '', occupants: 0, moveInDate: '', leaseEndDate: '',
      rentType: '공실', deposit: 0, monthlyRent: 0, maintFee: 0, payDay: '',
      memo: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    if (over) { Object.keys(over).forEach(function (k) { r[k] = over[k]; }); }
    return r;
  }

  function normalizeRoom(raw) {
    var r = blankRoom();
    if (!raw || typeof raw !== 'object') return r;
    Object.keys(r).forEach(function (k) {
      if (raw[k] !== undefined && raw[k] !== null) r[k] = raw[k];
    });
    if (!r.id) r.id = uid();
    r.id = String(r.id);
    r.name = String(r.name || '호실').slice(0, 60);
    r.floor = Math.min(4, Math.max(1, Math.round(Number(r.floor) || 1)));
    if (USE_TYPES.indexOf(r.useType) < 0) r.useType = '기타';
    if (RENT_TYPES.indexOf(r.rentType) < 0) r.rentType = '공실';
    NUM_FIELDS.forEach(function (k) { r[k] = Math.max(0, Number(r[k]) || 0); });
    r.floor = Math.min(4, Math.max(1, Math.round(r.floor)));
    r.options = Array.isArray(r.options) ? r.options.map(String) : [];
    ['tenantName', 'tenantPhone', 'facing', 'moveInDate', 'leaseEndDate', 'payDay', 'memo'].forEach(function (k) {
      r[k] = String(r[k] == null ? '' : r[k]);
    });
    return r;
  }

  function defaultRooms() {
    return [
      blankRoom({
        id: 'r_101', name: '101호 상가', floor: 1, useType: '상가', baths: 1,
        options: ['에어컨', '주차'], facing: '서향(도로변)', rentType: '공실',
        memo: '사진에서 확인된 상가 라벨: THE LX 유성 죽동점\n1층 왼쪽은 필로티 주차장입니다. 실제 임대 정보를 입력해 보세요.'
      }),
      blankRoom({ id: 'r_201', name: '201호', floor: 2, useType: '원룸', baths: 1 }),
      blankRoom({ id: 'r_301', name: '301호', floor: 3, useType: '원룸', baths: 1 }),
      blankRoom({ id: 'r_401', name: '401호', floor: 4, useType: '원룸', baths: 1 })
    ];
  }

  var state = {
    rooms: [],
    selectedId: null,
    view: '3d',
    mode: 'solid',
    floorFilter: 0
  };
  var building = null;
  var saveTimer = null;
  var pendingConfirm = null;

  /* ---------------- 저장 ---------------- */

  function loadRooms() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return null;
      return arr.map(normalizeRoom);
    } catch (e) { return null; }
  }

  function saveRooms() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.rooms));
      return true;
    } catch (e) {
      toast('저장하지 못했습니다 — 브라우저 저장 공간을 확인해 주세요');
      return false;
    }
  }

  function saveRoomsSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      if (saveRooms()) flashSaved();
    }, 220);
  }

  function flashSaved() {
    var el = $('#save-state');
    if (!el) return;
    el.textContent = '저장됨 ✓';
    el.classList.add('show');
    clearTimeout(flashSaved._t);
    flashSaved._t = setTimeout(function () { el.classList.remove('show'); }, 1400);
  }

  /* ---------------- 요약 계산 ---------------- */

  function isRented(r) { return r.rentType === '월세' || r.rentType === '전세' || r.rentType === '반전세'; }

  function summarize() {
    var rooms = state.rooms;
    var total = rooms.length;
    var rented = 0, vacant = 0, owner = 0, monthly = 0, maint = 0, deposit = 0;
    var expiring = [], overdue = [];
    rooms.forEach(function (r) {
      if (isRented(r)) { rented++; monthly += Number(r.monthlyRent) || 0; maint += Number(r.maintFee) || 0; deposit += Number(r.deposit) || 0; }
      else if (r.rentType === '자가') owner++;
      else vacant++;
      var dd = daysUntil(r.leaseEndDate);
      if (dd !== null && isRented(r)) {
        if (dd < 0) overdue.push({ r: r, d: dd });
        else if (dd <= 60) expiring.push({ r: r, d: dd });
      }
    });
    expiring.sort(function (a, b) { return a.d - b.d; });
    overdue.sort(function (a, b) { return b.d - a.d; });
    return { total: total, rented: rented, vacant: vacant, owner: owner, monthly: monthly, maint: maint, deposit: deposit, expiring: expiring, overdue: overdue };
  }

  function renderDash() {
    var s = summarize();
    var nearText = '60일 이내 만기 없음';
    if (s.expiring.length) nearText = s.expiring[0].r.name + ' ' + ddayInfo(s.expiring[0].r.leaseEndDate).short;
    if (s.overdue.length) nearText = '만기 지남 ' + s.overdue.length + '건' + (s.expiring.length ? ' · 임박 ' + s.expiring[0].r.name + ' ' + ddayInfo(s.expiring[0].r.leaseEndDate).short : '');
    var warnCls = (s.expiring.length || s.overdue.length) ? ' warn' : '';
    var subParts = ['1~4층'];
    subParts.unshift('임대 ' + s.rented + ' · 공실 ' + s.vacant + (s.owner ? ' · 자가 ' + s.owner : ''));
    var html = ''
      + '<div class="stat info"><span class="k">🏢 총 호실</span><span class="v">' + s.total + '<small>칸</small></span><span class="s">' + subParts.join(' · ') + '</span></div>'
      + '<div class="stat"><span class="k">📌 임대중 / 공실</span><span class="v">' + s.rented + '<span class="sep">/</span>' + s.vacant + '</span><span class="s">' + (s.owner ? '자가(주인세대) ' + s.owner + '칸' : (s.rented ? '임대중 ' + s.rented + '칸' : '아직 임대중인 호실이 없습니다')) + '</span></div>'
      + '<div class="stat ' + (s.monthly > 0 ? 'good' : '') + '"><span class="k">💰 월세 합계</span><span class="v">' + fmt(s.monthly) + '<small>만원</small></span><span class="s">관리비 합계 ' + fmt(s.maint) + '만원</span></div>'
      + '<div class="stat"><span class="k">🏦 총 보증금</span><span class="v">' + fmt(s.deposit) + '<small>만원</small></span><span class="s">임대중 ' + s.rented + '칸 기준</span></div>'
      + '<div class="stat' + warnCls + '"><span class="k">⏰ 만기 임박 (60일)</span><span class="v">' + s.expiring.length + '<small>건</small></span><span class="s">' + esc(nearText) + '</span></div>';
    $('#dash').innerHTML = html;
  }

  /* ---------------- 목록 뷰 ---------------- */

  function moneyText(r) {
    var d = fmt(r.deposit), m = fmt(r.monthlyRent), f = fmt(r.maintFee);
    if (r.rentType === '공실') return '공실';
    if (r.rentType === '자가') return '자가 (주인세대)';
    if (r.rentType === '전세') return '전세 ' + d + '만원' + (Number(r.maintFee) ? ' · 관리비 ' + f : '');
    if (r.rentType === '반전세') return '보증 ' + d + ' / 월 ' + m + '만원' + (Number(r.maintFee) ? ' + 관리비 ' + f : '');
    return '보증 ' + d + ' / 월 ' + m + '만원' + (Number(r.maintFee) ? ' + 관리비 ' + f : '');
  }

  function areaText(r) {
    var m2 = Number(r.areaM2) || 0;
    if (m2 <= 0) return '면적 미입력';
    return m2 + '㎡ · ' + (m2 / 3.3058).toFixed(1) + '평';
  }

  function roomCardHtml(r) {
    var color = RENT_HEX[r.rentType] || '#94a3b8';
    var dd = ddayInfo(r.leaseEndDate);
    var meta = [];
    meta.push(areaText(r));
    if (Number(r.rooms) > 0) meta.push('방 ' + r.rooms);
    if (Number(r.baths) > 0) meta.push('욕실 ' + r.baths);
    if (r.facing) meta.push(r.facing);
    var tenant = '';
    if (r.tenantName || r.tenantPhone) {
      tenant = '👤 ' + esc(r.tenantName || '이름 미입력') + (r.tenantPhone ? ' · ' + esc(r.tenantPhone) : '') + (Number(r.occupants) ? ' · ' + r.occupants + '인' : '');
    }
    var memoHtml = r.memo ? '<div class="rc-memo">' + esc(r.memo) + '</div>' : '';
    return '<button type="button" class="room-card' + (state.selectedId === r.id ? ' selected' : '') + '" data-id="' + esc(r.id) + '" style="--c:' + color + '">'
      + '<div class="rc-top"><span class="rc-name">' + esc(r.name) + '</span>'
      + '<span class="badge" style="color:' + color + ';border-color:' + color + '55;background:' + color + '1a">' + esc(r.rentType) + '</span>'
      + (dd ? '<span class="badge dday ' + dd.cls + '">' + esc(dd.text) + '</span>' : '')
      + '</div>'
      + '<div class="rc-money">' + esc(moneyText(r)) + '</div>'
      + (tenant ? '<div class="rc-tenant">' + tenant + '</div>' : '')
      + '<div class="rc-meta">' + meta.map(esc).join(' · ') + (r.leaseEndDate ? ' · 만기 ' + esc(r.leaseEndDate) : '') + '</div>'
      + memoHtml
      + '</button>';
  }

  function renderList() {
    var wrap = $('#room-list');
    var html = '';
    for (var f = 1; f <= 4; f++) {
      var list = state.rooms.filter(function (r) { return Number(r.floor) === f; });
      html += '<div class="floor-block"><h3>' + f + '층 <span class="cnt">' + list.length + '개 호실</span></h3><div class="cards">';
      list.forEach(function (r) { html += roomCardHtml(r); });
      html += '<button type="button" class="add-inline" data-add-floor="' + f + '">＋ ' + f + '층에 호실 추가</button>';
      html += '</div></div>';
    }
    wrap.innerHTML = html;
    $$('.room-card', wrap).forEach(function (card) {
      card.addEventListener('click', function () { openPanel(card.getAttribute('data-id')); });
    });
    $$('.add-inline', wrap).forEach(function (btn) {
      btn.addEventListener('click', function () { openAddRoomModal(Number(btn.getAttribute('data-add-floor'))); });
    });
  }

  /* ---------------- 3D 라벨 ---------------- */

  function labelInfo(r) {
    var color = RENT_HEX[r.rentType] || RENT_HEX['공실'];
    var t2 = '공실';
    if (r.rentType === '자가') t2 = '자가';
    else if (r.rentType === '전세') t2 = '전세 ' + fmt(r.deposit);
    else if (r.rentType === '반전세') t2 = '반전세 ' + fmt(r.deposit) + '/' + fmt(r.monthlyRent);
    else if (r.rentType === '월세') t2 = '월세 ' + fmt(r.monthlyRent) + ' · 보 ' + fmt(r.deposit);
    return { t1: r.name || '호실', t2: t2, color: color };
  }

  /* ---------------- 상세 패널 ---------------- */

  function currentRoom() {
    if (!state.selectedId) return null;
    for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === state.selectedId) return state.rooms[i];
    return null;
  }

  function setVal(id, v) {
    var el = $('#' + id);
    if (el) el.value = (v == null) ? '' : v;
  }

  function fillPanel(r) {
    setVal('p-name', r.name);
    setVal('p-floor', String(r.floor));
    setVal('p-useType', r.useType);
    setVal('p-areaM2', Number(r.areaM2) > 0 ? r.areaM2 : '');
    setVal('p-rooms', r.rooms);
    setVal('p-baths', r.baths);
    setVal('p-facing', r.facing);
    setVal('p-tenantName', r.tenantName);
    setVal('p-tenantPhone', r.tenantPhone);
    setVal('p-occupants', r.occupants);
    setVal('p-moveInDate', r.moveInDate);
    setVal('p-leaseEndDate', r.leaseEndDate);
    setVal('p-rentType', r.rentType);
    MONEY_FIELDS.forEach(function (k) {
      var el = $('#p-' + k);
      if (el) el.value = Number(r[k]) > 0 ? r[k] : '';
    });
    setVal('p-payDay', r.payDay);
    setVal('p-memo', r.memo);
    renderOptionChips(r);
    refreshPanelDerived(r);
  }

  function refreshPanelDerived(r) {
    var color = RENT_HEX[r.rentType] || '#94a3b8';
    $('#p-color-dot').style.background = color;
    $('#p-floor-badge').textContent = r.floor + '층';
    var rb = $('#p-rent-badge');
    rb.textContent = r.rentType;
    rb.style.color = color;
    rb.style.borderColor = color + '66';
    rb.style.background = color + '1c';

    var pyeong = $('#p-pyeong');
    var m2 = Number(r.areaM2) || 0;
    pyeong.value = m2 > 0 ? (m2 / 3.3058).toFixed(1) + '평' : '—';

    var dd = ddayInfo(r.leaseEndDate);
    var db = $('#p-dday-badge');
    var di = $('#p-dday-inline');
    db.className = 'badge dday';
    if (dd) {
      db.textContent = dd.text;
      db.classList.add(dd.cls);
      di.textContent = dd.text;
    } else {
      db.textContent = '만기일 미입력';
      di.textContent = '';
    }
  }

  function renderOptionChips(r) {
    var all = OPTIONS_LIST.slice();
    (r.options || []).forEach(function (o) { if (all.indexOf(o) < 0) all.push(o); });
    var html = all.map(function (o) {
      var on = r.options.indexOf(o) >= 0;
      return '<button type="button" class="opt-chip' + (on ? ' on' : '') + '" data-opt="' + esc(o) + '" aria-pressed="' + on + '">' + esc(o) + '</button>';
    }).join('');
    var box = $('#p-options');
    box.innerHTML = html;
    $$('.opt-chip', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var room = currentRoom();
        if (!room) return;
        var opt = b.getAttribute('data-opt');
        var i = room.options.indexOf(opt);
        if (i >= 0) room.options.splice(i, 1); else room.options.push(opt);
        b.classList.toggle('on');
        b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false');
        room.updatedAt = new Date().toISOString();
        saveRoomsSoon();
        renderList();
        if (building) building.setRooms(state.rooms);
      });
    });
  }

  function applyField(field, raw) {
    var room = currentRoom();
    if (!room || NUM_FIELDS.indexOf(field) < 0 && !(field in room)) return;
    if (NUM_FIELDS.indexOf(field) >= 0) {
      var n = parseFloat(raw);
      room[field] = isNaN(n) ? 0 : Math.max(0, n);
      if (field === 'floor') room.floor = Math.min(4, Math.max(1, Math.round(room.floor)));
      if (field === 'areaM2') room.areaM2 = round1(room.areaM2);
    } else {
      room[field] = raw;
    }
    room.updatedAt = new Date().toISOString();
    refreshPanelDerived(room);
    if (field === 'name') {
      // 목록 카드·3D 라벨 갱신 (패널 입력은 그대로 유지)
    }
    saveRoomsSoon();
    renderDash();
    renderList();
    if (building) building.setRooms(state.rooms);
    // 패널을 다시 그리지 않고 파생값만 갱신 (입력 포커스 유지)
  }

  function bindPanel() {
    var panel = $('#panel');
    function onEdit(e) {
      var t = e.target;
      if (!t || !t.dataset || !t.dataset.field) return;
      applyField(t.dataset.field, t.value);
    }
    panel.addEventListener('input', onEdit);
    panel.addEventListener('change', onEdit);
    $('#p-close').addEventListener('click', closePanel);
    $('#backdrop').addEventListener('click', closePanel);
    $('#p-merge').addEventListener('click', function () { if (state.selectedId) openMergeModal(state.selectedId); });
    $('#p-delete').addEventListener('click', function () { if (state.selectedId) deleteRoom(state.selectedId); });
  }

  function openPanel(id) {
    var room = null;
    for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === id) room = state.rooms[i];
    if (!room) return;
    state.selectedId = id;
    fillPanel(room);
    var panel = $('#panel');
    panel.classList.remove('closed');
    $('#backdrop').classList.remove('hidden');
    if (building) building.select(id);
    renderList();
    hideTooltip();
  }

  function closePanel() {
    state.selectedId = null;
    $('#panel').classList.add('closed');
    $('#backdrop').classList.add('hidden');
    if (building) building.select(null);
    renderList();
  }

  /* ---------------- 호실 추가 / 병합 / 삭제 ---------------- */

  function nextRoomName(floor) {
    var used = {};
    state.rooms.forEach(function (r) { used[r.name] = true; });
    var idx = state.rooms.filter(function (r) { return Number(r.floor) === floor; }).length + 1;
    for (var k = idx; k < idx + 50; k++) {
      var name = floor + (k < 10 ? '0' + k : String(k)) + '호';
      if (!used[name]) return name;
    }
    return floor + '0' + idx + '호';
  }

  function openAddRoomModal(presetFloor) {
    var fl = Math.min(4, Math.max(1, Number(presetFloor) || 1));
    var html = '<h3>＋ 호실 추가</h3>'
      + '<p>새 호실을 만들고 3D 건물과 목록에 추가합니다. 세부 정보는 추가 후 패널에서 입력하세요.</p>'
      + '<label class="field">층<select id="add-floor">'
      + [1, 2, 3, 4].map(function (f) { return '<option value="' + f + '"' + (f === fl ? ' selected' : '') + '>' + f + '층</option>'; }).join('')
      + '</select></label>'
      + '<label class="field">호실명<input id="add-name" type="text" maxlength="40" value="' + esc(nextRoomName(fl)) + '"></label>'
      + '<div class="grid2">'
      + '<label class="field">용도<select id="add-use">' + USE_TYPES.map(function (u) { return '<option' + (u === (fl === 1 ? '상가' : '원룸') ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></label>'
      + '<label class="field">면적 (㎡)<input id="add-area" type="number" min="0" step="0.1" placeholder="0"></label>'
      + '</div>'
      + '<label class="field">임대 유형<select id="add-rent">' + RENT_TYPES.map(function (t) { return '<option' + (t === '공실' ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>'
      + '<div class="m-actions"><button type="button" class="btn" data-cancel>취소</button><button type="button" class="btn btn-primary" data-ok>추가</button></div>';

    openModal(html, function (card) {
      var floorSel = $('#add-floor', card), nameInp = $('#add-name', card);
      floorSel.addEventListener('change', function () {
        nameInp.value = nextRoomName(Number(floorSel.value));
        $('#add-use', card).value = Number(floorSel.value) === 1 ? '상가' : '원룸';
      });
      $('[data-cancel]', card).addEventListener('click', closeModal);
      $('[data-ok]', card).addEventListener('click', function () {
        var floor = Number(floorSel.value) || 1;
        var name = (nameInp.value || '').trim() || nextRoomName(floor);
        var room = blankRoom({
          name: name, floor: floor,
          useType: $('#add-use', card).value,
          areaM2: Math.max(0, parseFloat($('#add-area', card).value) || 0),
          rentType: $('#add-rent', card).value,
          baths: 1, rooms: floor === 1 ? 0 : 1
        });
        state.rooms.push(room);
        saveRooms();
        closeModal();
        renderAll();
        openPanel(room.id);
        toast('“' + room.name + '” 호실이 추가되었습니다');
      });
    });
  }

  function openMergeModal(id) {
    var target = null;
    for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === id) target = state.rooms[i];
    if (!target) return;
    var others = state.rooms.filter(function (r) { return r.id !== id; })
      .sort(function (a, b) { return (Number(a.floor) - Number(b.floor)) || a.name.localeCompare(b.name); });
    if (!others.length) { toast('병합할 다른 호실이 없습니다'); return; }
    var items = others.map(function (r) {
      var c = RENT_HEX[r.rentType] || '#94a3b8';
      return '<label class="merge-item"><input type="checkbox" value="' + esc(r.id) + '">'
        + '<span class="color-dot" style="background:' + c + '"></span>'
        + '<span>' + esc(r.name) + ' <small style="color:var(--muted)">(' + r.floor + '층)</small></span>'
        + '<span class="mi-sub">' + esc(r.rentType) + (Number(r.areaM2) > 0 ? ' · ' + r.areaM2 + '㎡' : '') + '</span></label>';
    }).join('');
    var html = '<h3>🔀 호실 병합</h3>'
      + '<p><b>' + esc(target.name) + '</b>에 아래 호실을 합칩니다. 합쳐진 호실은 목록에서 삭제되며, 비어 있는 항목(임차인·일정·보증금·월세 등)은 선택한 호실의 값으로 채워지고 메모·옵션은 합쳐집니다.</p>'
      + '<div class="merge-list">' + items + '</div>'
      + '<label class="check-row"><input type="checkbox" id="merge-area" checked> 선택한 호실의 면적을 합산합니다</label>'
      + '<div class="m-actions"><button type="button" class="btn" data-cancel>취소</button><button type="button" class="btn btn-primary" data-ok>병합</button></div>';

    openModal(html, function (card) {
      $('[data-cancel]', card).addEventListener('click', closeModal);
      $('[data-ok]', card).addEventListener('click', function () {
        var ids = $$('.merge-item input:checked', card).map(function (c) { return c.value; });
        if (!ids.length) { toast('병합할 호실을 선택해 주세요'); return; }
        var sumArea = $('#merge-area', card).checked;
        var names = ids.map(function (x) {
          var rr = state.rooms.filter(function (q) { return q.id === x; })[0];
          return rr ? rr.name : x;
        });
        closeModal();
        confirmDialog('호실 병합 확인', '“' + target.name + '”에 ' + names.join(', ') + '을(를) 합칩니다. 합쳐진 호실은 삭제되며 되돌릴 수 없습니다.', '병합').then(function (ok) {
          if (ok) performMerge(target, ids, sumArea);
        });
      });
    });
  }

  function performMerge(target, ids, sumArea) {
    var mergedNames = [];
    var copyFields = ['tenantName', 'tenantPhone', 'moveInDate', 'leaseEndDate', 'facing', 'payDay'];
    ids.forEach(function (id) {
      var b = null;
      for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === id) b = state.rooms[i];
      if (!b) return;
      mergedNames.push(b.name);
      copyFields.forEach(function (f) {
        if (!target[f] && b[f]) target[f] = b[f];
      });
      if (sumArea) target.areaM2 = round1((Number(target.areaM2) || 0) + (Number(b.areaM2) || 0));
      if (!Number(target.occupants) && Number(b.occupants)) target.occupants = b.occupants;
      if (!Number(target.baths) && Number(b.baths)) target.baths = b.baths;
      if (!Number(target.rooms) && Number(b.rooms)) target.rooms = b.rooms;
      if ((target.rentType === '공실' || !target.rentType) && b.rentType && b.rentType !== '공실') {
        target.rentType = b.rentType;
        ['deposit', 'monthlyRent', 'maintFee'].forEach(function (f) {
          if (!Number(target[f]) && Number(b[f])) target[f] = b[f];
        });
      } else if (target.rentType === b.rentType) {
        // 같은 유형이면 비어 있는 금액만 채움
        ['deposit', 'monthlyRent', 'maintFee'].forEach(function (f) {
          if (!Number(target[f]) && Number(b[f])) target[f] = b[f];
        });
      }
      (b.options || []).forEach(function (o) { if (target.options.indexOf(o) < 0) target.options.push(o); });
      if (b.memo) {
        target.memo = (target.memo ? target.memo.replace(/\s+$/, '') + '\n' : '') + '— [' + b.name + ' 병합 메모] —\n' + b.memo;
      }
    });
    target.memo = (target.memo ? target.memo.replace(/\s+$/, '') + '\n' : '') + '— 병합: ' + mergedNames.join(', ') + ' (' + ymdStamp().replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3') + ') —';
    target.updatedAt = new Date().toISOString();
    state.rooms = state.rooms.filter(function (r) { return ids.indexOf(r.id) < 0; });
    saveRooms();
    closeModal();
    renderAll();
    if (state.selectedId === target.id) fillPanel(target);
    toast(mergedNames.join(', ') + ' 호실을 “' + target.name + '”에 병합했습니다');
  }

  function deleteRoom(id) {
    var room = null;
    for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === id) room = state.rooms[i];
    if (!room) return;
    confirmDialog('호실 삭제', '“' + room.name + '” 호실을 삭제할까요? 입력한 임차인·임대 정보와 메모도 함께 삭제되며 되돌릴 수 없습니다.', '삭제', true).then(function (ok) {
      if (!ok) return;
      state.rooms = state.rooms.filter(function (r) { return r.id !== id; });
      saveRooms();
      closePanel();
      renderAll();
      toast('“' + room.name + '” 호실이 삭제되었습니다');
    });
  }

  /* ---------------- 백업 (JSON/CSV) ---------------- */

  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 600);
  }

  function exportJSON() {
    var data = { app: APP_ID, version: 1, exportedAt: new Date().toISOString(), rooms: state.rooms };
    downloadText('죽동52-건물관리-' + ymdStamp() + '.json', JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
    toast('JSON 백업 파일을 내려받았습니다 (' + state.rooms.length + '개 호실)');
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCSV() {
    var head = ['호실명', '층', '용도', '면적(㎡)', '평', '방', '화장실', '방향', '옵션', '임차인/상호', '연락처', '거주인원', '입주일', '계약만기일', 'D-day', '임대유형', '보증금(만원)', '월세(만원)', '관리비(만원)', '납부일', '메모'];
    var lines = [head.map(csvCell).join(',')];
    state.rooms.slice().sort(function (a, b) { return (a.floor - b.floor) || a.name.localeCompare(b.name); }).forEach(function (r) {
      var dd = daysUntil(r.leaseEndDate);
      var ddText = dd === null ? '' : (dd < 0 ? 'D+' + (-dd) : 'D-' + dd);
      var row = [r.name, r.floor + '층', r.useType, r.areaM2 || '', Number(r.areaM2) > 0 ? (r.areaM2 / 3.3058).toFixed(1) : '',
        r.rooms || '', r.baths || '', r.facing, (r.options || []).join(' '), r.tenantName, r.tenantPhone,
        r.occupants || '', r.moveInDate, r.leaseEndDate, ddText, r.rentType,
        r.deposit || 0, r.monthlyRent || 0, r.maintFee || 0, r.payDay, r.memo];
      lines.push(row.map(csvCell).join(','));
    });
    downloadText('죽동52-건물관리-' + ymdStamp() + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    toast('CSV 파일을 내려받았습니다 (' + state.rooms.length + '개 호실)');
  }

  function importJSONFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (e) {
        toast('JSON 파일을 읽을 수 없습니다 — 형식을 확인해 주세요');
        return;
      }
      var arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.rooms) ? parsed.rooms : null);
      if (!arr) { toast('호실 목록(rooms)이 없는 JSON 파일입니다'); return; }
      var incoming = arr.map(normalizeRoom).slice(0, 500);
      confirmDialog('JSON 불러오기', '이 브라우저에 저장된 호실 ' + state.rooms.length + '개를 파일의 ' + incoming.length + '개 호실로 바꿉니다. 지금 데이터는 사라지니 필요하면 먼저 JSON으로 백업해 두세요.', '불러오기 (' + incoming.length + '개)', true).then(function (ok) {
        if (!ok) return;
        state.rooms = incoming;
        saveRooms();
        closePanel();
        renderAll();
        toast('호실 ' + incoming.length + '개를 불러왔습니다');
      });
    };
    reader.onerror = function () { toast('파일을 읽지 못했습니다'); };
    reader.readAsText(file);
  }

  function resetDefaults() {
    confirmDialog('기본값으로 초기화', '모든 호실 정보를 지우고 기본 호실 구조(101호 상가 + 201~401호 빈 호실)로 되돌립니다. 입력한 임차인·임대 정보와 메모는 모두 사라지며 되돌릴 수 없습니다.', '초기화', true).then(function (ok) {
      if (!ok) return;
      state.rooms = defaultRooms();
      saveRooms();
      closePanel();
      renderAll();
      toast('기본값으로 초기화했습니다');
    });
  }

  /* ---------------- 모달 · 확인 대화상자 ---------------- */

  function openModal(html, onBind) {
    var root = $('#modal-root');
    root.innerHTML = '<div class="modal-card">' + html + '</div>';
    root.classList.remove('hidden');
    if (onBind) onBind(root.firstChild);
    var first = root.querySelector('input, select, button.btn-primary');
    if (first && first.focus) { try { first.focus(); } catch (e) {} }
  }

  function closeModal() {
    var root = $('#modal-root');
    root.classList.add('hidden');
    root.innerHTML = '';
    if (pendingConfirm) { var res = pendingConfirm; pendingConfirm = null; res(false); }
  }

  function confirmDialog(title, msg, okLabel, danger) {
    return new Promise(function (resolve) {
      pendingConfirm = resolve;
      var html = '<h3>' + esc(title) + '</h3><p>' + esc(msg) + '</p>'
        + '<div class="m-actions"><button type="button" class="btn" data-cancel>취소</button>'
        + '<button type="button" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-ok>' + esc(okLabel || '확인') + '</button></div>';
      openModal(html, function (card) {
        $('[data-cancel]', card).addEventListener('click', function () { closeModal(); });
        $('[data-ok]', card).addEventListener('click', function () {
          pendingConfirm = null;
          $('#modal-root').classList.add('hidden');
          $('#modal-root').innerHTML = '';
          resolve(true);
        });
      });
    });
  }

  /* ---------------- 앱 설치 안내 ---------------- */

  function openInstallGuide() {
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone;
    var html = '<h3>📲 앱으로 설치하기</h3>'
      + (standalone ? '<p>이미 앱(standalone) 모드로 실행 중입니다.</p>' : '')
      + '<p>브라우저 메뉴에서 <b>앱 설치 · 홈 화면에 추가</b>를 선택하면 일반 앱처럼 아이콘이 생기고 오프라인에서도 열립니다.</p>'
      + '<ul class="install-steps">'
      + '<li><b>Android Chrome</b>: 주소창 오른쪽 ⋮ 메뉴 → <b>앱 설치</b>(또는 홈 화면에 추가)</li>'
      + '<li><b>iPhone Safari</b>: 공유(⬆️) 버튼 → <b>홈 화면에 추가</b></li>'
      + '<li><b>PC Chrome · Edge</b>: 주소창 오른쪽의 설치 아이콘(⊕/💻) 또는 메뉴 → 앱 설치</li>'
      + '</ul>'
      + '<p style="margin-top:10px">이미 설치한 뒤 새 버전이 올라오면, 앱을 새로고침할 때 자동으로 최신 화면을 받아옵니다.</p>'
      + '<div class="m-actions"><button type="button" class="btn btn-primary" data-close>확인</button></div>';
    openModal(html, function (card) {
      $('[data-close]', card).addEventListener('click', closeModal);
    });
  }

  /* ---------------- 토스트 · 툴팁 ---------------- */

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2600);
  }

  function showTooltip(id, x, y) {
    var el = $('#tooltip');
    if (!id) { el.classList.add('hidden'); return; }
    var room = null;
    for (var i = 0; i < state.rooms.length; i++) if (state.rooms[i].id === id) room = state.rooms[i];
    if (!room) { el.classList.add('hidden'); return; }
    el.textContent = room.name + ' · ' + room.rentType + ' · ' + moneyText(room);
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.classList.remove('hidden');
  }
  function hideTooltip() { $('#tooltip').classList.add('hidden'); }

  /* ---------------- 3D 초기화 · 모드 ---------------- */

  function init3D() {
    var stage = $('#stage');
    if (!window.THREE || !window.Building3D) {
      show3DFallback('3D 라이브러리를 불러오지 못했습니다. 목록 뷰에서는 호실을 관리할 수 있습니다.');
      return;
    }
    try {
      building = new window.Building3D(stage, {
        labelFor: labelInfo,
        onSelect: function (id) { if (id) openPanel(id); else closePanel(); },
        onHover: function (id, x, y) { showTooltip(id, x, y); }
      });
      building.setRooms(state.rooms);
      building.start();
      if (state.selectedId) building.select(state.selectedId);
    } catch (e) {
      console.error('3D 초기화 실패: ' + (e && e.message ? e.message : e));
      show3DFallback('이 브라우저에서 3D(WebGL)를 시작하지 못했습니다. 목록 뷰에서는 호실을 관리할 수 있습니다.');
    }
  }

  function show3DFallback(msg) {
    var fb = $('#stage-fallback');
    fb.textContent = msg;
    fb.classList.remove('hidden');
  }

  function setMode(mode) {
    state.mode = mode;
    $$('.chip.mode').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mode') === mode); });
    if (building) building.setMode(mode);
    updateLegend();
  }

  function setFloorFilter(fl) {
    fl = Number(fl) || 0;
    state.floorFilter = fl;
    if (fl > 0 && state.mode === 'solid') setMode('xray');   // 층 선택은 투시 보기에서 의미가 있어 자동 전환
    $$('.chip.floor').forEach(function (b) { b.classList.toggle('active', Number(b.getAttribute('data-floor')) === fl); });
    if (building) building.setFloorFilter(fl);
  }

  function renderLegend() {
    var html = RENT_TYPES.map(function (t) {
      return '<span><i style="background:' + RENT_HEX[t] + '"></i>' + t + '</span>';
    }).join('');
    $('#legend').innerHTML = html;
  }
  function updateLegend() {}

  function setView(v) {
    state.view = v;
    var is3d = v === '3d';
    $('#view-3d').classList.toggle('hidden', !is3d);
    $('#view-list').classList.toggle('hidden', is3d);
    $('#tab-3d').classList.toggle('active', is3d);
    $('#tab-list').classList.toggle('active', !is3d);
    $('#tab-3d').setAttribute('aria-selected', is3d ? 'true' : 'false');
    $('#tab-list').setAttribute('aria-selected', is3d ? 'false' : 'true');
    if (is3d) {
      setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 40);
    }
  }

  /* ---------------- 전체 렌더 ---------------- */

  function renderAll() {
    renderDash();
    renderList();
    if (building) building.setRooms(state.rooms);
  }

  /* ---------------- 이벤트 바인딩 ---------------- */

  function bindUI() {
    // 탭
    $('#tab-3d').addEventListener('click', function () { setView('3d'); });
    $('#tab-list').addEventListener('click', function () { setView('list'); });

    // 카메라 프리셋
    $$('.chip[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () { if (building) building.setPreset(b.getAttribute('data-preset')); });
    });
    // 모드
    $$('.chip.mode').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });
    // 층 필터
    $$('.chip.floor').forEach(function (b) {
      b.addEventListener('click', function () { setFloorFilter(b.getAttribute('data-floor')); });
    });

    // 호실 추가
    $('#btn-add-room-top').addEventListener('click', function () { openAddRoomModal(1); });

    // 백업 메뉴
    var menu = $('#backup-menu');
    var btnBackup = $('#btn-backup');
    btnBackup.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !open);
      btnBackup.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!menu.classList.contains('hidden') && !menu.contains(e.target) && e.target !== btnBackup) {
        menu.classList.add('hidden');
        btnBackup.setAttribute('aria-expanded', 'false');
      }
    });
    menu.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute ? e.target.getAttribute('data-act') : null;
      if (!act) return;
      menu.classList.add('hidden');
      btnBackup.setAttribute('aria-expanded', 'false');
      if (act === 'export-json') exportJSON();
      else if (act === 'import-json') $('#file-import').click();
      else if (act === 'export-csv') exportCSV();
      else if (act === 'reset') resetDefaults();
    });
    $('#file-import').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importJSONFile(f);
      e.target.value = '';
    });

    // 설치
    $('#btn-install').addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          deferredPrompt = null;
          $('#btn-install').classList.remove('ready');
        });
      } else {
        openInstallGuide();
      }
    });

    // 모달 배경 클릭 · ESC
    $('#modal-root').addEventListener('click', function (e) {
      if (e.target === $('#modal-root')) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('#modal-root').classList.contains('hidden')) closeModal();
        else if (!menu.classList.contains('hidden')) { menu.classList.add('hidden'); btnBackup.setAttribute('aria-expanded', 'false'); }
        else if (state.selectedId) closePanel();
      }
    });

    bindPanel();
  }

  /* ---------------- PWA 설치 · 서비스 워커 ---------------- */

  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var b = $('#btn-install');
    if (b) b.classList.add('ready');
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    var b = $('#btn-install');
    if (b) b.classList.remove('ready');
    toast('앱이 설치되었습니다 🎉');
  });

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              toast('새 버전이 준비되었습니다 — 새로고침하면 최신 화면으로 바뀝니다');
            }
          });
        });
      }).catch(function () { /* 오프라인 파일 등록 실패는 무시 */ });
    });
  }

  /* ---------------- 시작 ---------------- */

  function init() {
    var saved = loadRooms();
    state.rooms = saved && saved.length ? saved : defaultRooms();
    if (!saved) saveRooms();

    renderDash();
    renderList();
    renderLegend();
    bindUI();
    init3D();
    setMode('solid');
    registerSW();
    window.__JD = {
      state: state,
      openPanel: openPanel,
      closePanel: closePanel,
      setMode: setMode,
      setFloorFilter: setFloorFilter,
      setView: setView,
      defaultRooms: defaultRooms
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
