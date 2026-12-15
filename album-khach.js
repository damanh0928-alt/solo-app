// Trang khách chọn ảnh: album.html#t=<token>. Không cần đăng nhập; mọi thao tác qua hàm album_* trên Supabase (kiểm tra token, khoá SĐT, giới hạn số ảnh).
(function () {
  'use strict';
  var CFG = window.SOLO_CFG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nf = new Intl.NumberFormat('vi-VN'); var n = function (x) { return nf.format(x || 0); };
  var P = {
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    back: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>',
    note: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  };
  var ic = function (k) { return '<svg class="i" viewBox="0 0 24 24">' + P[k] + '</svg>'; };
  var TOKEN = (/[#&]t=([a-f0-9]{16,64})/i.exec(location.hash) || [])[1] || '';
  var KEY = 'soloAlbum:' + TOKEN;
  var mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { mem = {}; }
  var saveMem = function () { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* riêng tư */ } };

  var S = { d: null, picks: {}, notes: {}, filter: 'all', shown: 120, busy: false };

  function rpc(fn, args) {
    return fetch(String(CFG.url || '').replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { apikey: CFG.key, 'content-type': 'application/json' }, body: JSON.stringify(args),
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || 'Lỗi ' + r.status); return j; }); });
  }
  var base = function () { return { p_token: TOKEN, p_phone: mem.phone || null }; };
  var thumb = function (id, w) { return 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=w' + w; };
  var thumb2 = function (id, w) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + w; };
  document.addEventListener('error', function (e) {
    var im = e.target; if (!(im instanceof HTMLImageElement) || !im.dataset.fid || im.dataset.fb) return;
    im.dataset.fb = '1'; im.src = thumb2(im.dataset.fid, im.dataset.w || 600);
  }, true);
  document.addEventListener('load', function (e) { if (e.target instanceof HTMLImageElement) e.target.classList.remove('ld'); }, true);
  var img = function (id, w) { return '<img class="ld" loading="lazy" decoding="async" alt="" data-fid="' + esc(id) + '" data-w="' + w + '" src="' + thumb(id, w) + '">'; };

  var tt = null;
  function toast(msg, err) {
    var t = $('#toast'); t.textContent = msg; t.className = err ? 'err' : ''; t.hidden = false;
    clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, err ? 4200 : 2400);
  }
  function sheet(html) { $('#sheetBox').innerHTML = '<div class="grab"></div>' + html; $('#sheet').hidden = false; }
  function closeSheet() { $('#sheet').hidden = true; $('#sheetBox').innerHTML = ''; }
  var ERR = {
    max: function (j) { return 'Bạn đã chọn đủ ' + n(j.max || (S.d && S.d.album.max)) + ' ảnh. Bỏ bớt ảnh khác để chọn ảnh này.'; },
    not_choosing: 'Album đã khoá chọn ảnh.', submitted: 'Bạn đã gửi hậu kỳ, không sửa được nữa.', phone: 'Số điện thoại không đúng.',
    closed: 'Album đã đóng.', not_found: 'Album không còn tồn tại.', empty: 'Bạn chưa chọn ảnh nào.', no_list: 'Hãy nhập tên của bạn trước.',
    too_many: 'Album đã đủ số người chọn.',
  };
  var errMsg = function (j) { var e = ERR[j.error]; return typeof e === 'function' ? e(j) : e || ('Lỗi: ' + j.error); };

  /* ---------------- mở album ---------------- */
  function load() {
    if (!TOKEN || !CFG.url) { gate('Link chưa đúng', 'Hãy mở lại đúng link studio gửi cho bạn.'); return; }
    return rpc('album_open', { p_token: TOKEN, p_phone: mem.phone || null, p_list: mem.list || null }).then(function (j) {
      if (!j.ok) {
        if (j.error === 'phone') return phoneGate(j.album);
        if (j.error === 'closed') return gate('Album đã đóng', 'Liên hệ studio nếu bạn cần xem lại ảnh.', j.album);
        return gate('Không tìm thấy album', 'Link có thể đã hết hạn hoặc bị xoá. Hãy hỏi lại studio nhé.');
      }
      S.d = j;
      document.title = j.album.name + (j.brand && j.brand.name ? ' · ' + j.brand.name : '');
      S.picks = {}; S.notes = {};
      if (j.my) { mem.list = j.my.id; saveMem(); (j.my.picks || []).forEach(function (p) { if (p[1]) S.picks[p[0]] = p[1]; if (p[2]) S.notes[p[0]] = p[2]; }); }
      if (j.album.multi && !j.my && j.album.status === 'choosing') return whoGate();
      render();
    }).catch(function (e) { gate('Không tải được album', 'Kiểm tra mạng rồi thử lại. (' + e.message + ')', null, true); });
  }
  function gate(title, msg, album, retry) {
    $('#app').innerHTML = '<div class="gate">' + (album && album.cover ? '<div class="cv" style="background-image:url(\'' + thumb(album.cover, 900) + '\');background-position:50% ' + (album.cover_y == null ? 50 : album.cover_y) + '%"></div>' : '') +
      '<h1>' + esc(title) + '</h1><p class="muted">' + esc(msg) + '</p>' + (retry ? '<button class="btn gold" data-act="reload">Thử lại</button>' : '') + '</div>';
  }
  function phoneGate(album, wrong) {
    $('#app').innerHTML = '<form class="gate" id="fphone">' + (album && album.cover ? '<div class="cv" style="background-image:url(\'' + thumb(album.cover, 900) + '\');background-position:50% ' + (album.cover_y == null ? 50 : album.cover_y) + '%"></div>' : '') +
      '<div class="brand">' + ic('lock') + '</div><h1>' + esc(album && album.name || 'Album ảnh') + '</h1>' +
      '<p class="muted">Album này được bảo vệ. Nhập số điện thoại bạn đã đăng ký với studio để xem ảnh.</p>' +
      '<input class="input" id="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Số điện thoại" value="' + esc(mem.phone || '') + '">' +
      (wrong ? '<div style="color:var(--red);font-size:14px">Số điện thoại chưa đúng, thử lại nhé.</div>' : '') +
      '<button class="btn gold block" type="submit">Xem album</button></form>';
    $('#fphone').addEventListener('submit', function (e) {
      e.preventDefault(); var v = $('#phone').value.trim(); if (!v) return;
      mem.phone = v; saveMem();
      rpc('album_open', { p_token: TOKEN, p_phone: v, p_list: mem.list || null }).then(function (j) { if (!j.ok && j.error === 'phone') phoneGate(album, true); else load(); });
    });
  }
  function whoGate() {
    var d = S.d, a = d.album;
    $('#app').innerHTML = '<form class="gate" id="fwho">' + (a.cover ? '<div class="cv" style="background-image:url(\'' + thumb(a.cover, 900) + '\');background-position:50% ' + (a.cover_y == null ? 50 : a.cover_y) + '%"></div>' : '') +
      (d.brand && d.brand.name ? '<div class="brand">' + esc(d.brand.name) + '</div>' : '') + '<h1>' + esc(a.name) + '</h1>' +
      '<p class="muted">Mỗi người có danh sách chọn ảnh riêng' + (a.max > 0 ? ' (tối đa ' + n(a.max) + ' ảnh/người)' : '') + '. Nhập tên của bạn để bắt đầu.</p>' +
      '<input class="input" id="who" maxlength="60" autocomplete="name" placeholder="Tên của bạn" value="' + esc(mem.name || '') + '">' +
      '<button class="btn gold block" type="submit">Bắt đầu chọn ảnh</button>' +
      ((d.lists || []).length ? '<p class="muted" style="margin:10px 0 0;font-size:13px">Đã chọn trước đó trên máy khác? Chọn tên của bạn:</p><div class="lists">' + d.lists.map(function (l) {
        return '<button type="button" data-act="use-list" data-id="' + l.id + '"><span>' + ic('user') + ' ' + esc(l.name || 'Không tên') + '</span><span class="muted">' + n(l.picks) + ' ảnh' + (l.submitted_at ? ' · đã gửi' : '') + '</span></button>';
      }).join('') + '</div>' : '') + '</form>';
    $('#fwho').addEventListener('submit', function (e) {
      e.preventDefault(); var v = $('#who').value.trim(); if (!v) { $('#who').focus(); return; }
      mem.name = v; saveMem();
      rpc('album_join', Object.assign(base(), { p_name: v })).then(function (j) { if (!j.ok) return toast(errMsg(j), true); mem.list = j.my.id; saveMem(); load(); });
    });
  }
  // album một người: tạo danh sách ở thao tác đầu tiên
  function ensureList() {
    if (mem.list && S.d.my) return Promise.resolve(mem.list);
    if (S.d.album.multi) { whoGate(); return Promise.reject(new Error('who')); }
    return rpc('album_join', Object.assign(base(), { p_name: '' })).then(function (j) {
      if (!j.ok) throw new Error(errMsg(j));
      mem.list = j.my.id; saveMem(); S.d.my = j.my; return j.my.id;
    });
  }

  /* ---------------- trang chính ---------------- */
  var editable = function () { return S.d.album.status === 'choosing' && !(S.d.my && S.d.my.submitted_at); };
  var count = function (st) { var c = 0; for (var k in S.picks) if (S.picks[k] === st) c++; return c; };
  var dd = function (iso) { return iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; };
  function filtered() {
    var ph = S.d.photos;
    if (S.filter === 'all') return ph;
    if (S.filter === 'note') return ph.filter(function (p) { return S.notes[p[0]]; });
    return ph.filter(function (p) { return S.picks[p[0]] === S.filter; });
  }
  function wm() { var b = S.d.brand && S.d.brand.name; return S.d.album.watermark && b ? '<div class="wm"><span>' + esc(b) + '</span></div>' : ''; }
  function cell(p) {
    var st = S.picks[p[0]] || '';
    return '<div class="ph ' + st + '" data-act="view" data-id="' + esc(p[0]) + '">' + img(p[0], 500) + wm() +
      (st === 'later' ? '<span class="tag">Chọn sau</span>' : st === 'skip' ? '<span class="tag">Đã bỏ</span>' : '') +
      (S.notes[p[0]] ? '<span class="nt">' + ic('note') + '</span>' : '') +
      (editable() || st === 'pick' ? '<button class="pk" data-act="quick" data-id="' + esc(p[0]) + '" aria-label="Chọn ảnh">' + ic(st === 'pick' ? 'check' : 'heart') + '</button>' : '') + '</div>';
  }
  function render() {
    var d = S.d, a = d.album, b = d.brand || {};
    var list = filtered(), show = list.slice(0, S.shown);
    var picked = count('pick');
    var chip = function (k, t, c) { return '<button class="' + (S.filter === k ? 'on' : '') + '" data-act="filter" data-v="' + k + '">' + t + '<b>' + n(c) + '</b></button>'; };
    var nNotes = Object.keys(S.notes).filter(function (k) { return S.notes[k]; }).length;
    var sub = d.my && d.my.submitted_at;
    var banner = '';
    if (sub) banner = '<div class="banner ok">' + ic('check') + '<div>Bạn đã gửi <b>' + n(picked) + ' ảnh</b> cho studio hậu kỳ lúc ' + dd(sub) + '.' + (a.due_at ? ' Dự kiến giao ảnh trước <b>' + dd(a.due_at) + '</b>.' : '') + ' Cảm ơn bạn!</div></div>';
    else if (a.status === 'editing') banner = '<div class="banner info">' + ic('clock') + '<div>Studio đang hậu kỳ ảnh của bạn' + (a.due_at ? ', dự kiến giao trước <b>' + dd(a.due_at) + '</b>' : '') + '.</div></div>';
    else if (a.status === 'delivered') banner = '<div class="banner ok">' + ic('check') + '<div>Studio đã giao ảnh. Cảm ơn bạn!</div></div>';
    else if (a.status === 'submitted') banner = '<div class="banner ok">' + ic('check') + '<div>Danh sách chọn đã được gửi cho studio.</div></div>';
    $('#app').innerHTML =
      '<header class="hero" style="' + (a.cover ? 'background-image:url(\'' + thumb(a.cover, 1600) + '\');background-position:50% ' + (a.cover_y == null ? 50 : a.cover_y) + '%' : '') + '"><div class="t">' +
        (b.name ? '<div class="brand">' + esc(b.name) + '</div>' : '') + '<h1>' + esc(a.name) + '</h1><div class="sub">' + n(d.photos.length) + ' ảnh' + (a.max > 0 && editable() ? ' · chọn tối đa ' + n(a.max) + ' ảnh' : '') + '</div></div></header>' +
      '<div class="wrap">' + (a.note ? '<div class="note">' + esc(a.note) + '</div>' : '') + banner +
        (editable() && !picked && !Object.keys(S.picks).length ? '<div class="banner info">' + ic('heart') + '<div>Bấm vào ảnh để xem lớn, nhấn <b>Chọn</b> với ảnh bạn ưng. Chưa chắc thì để <b>Chọn sau</b>. Chọn xong bấm <b>Gửi hậu kỳ</b>.</div></div>' : '') +
        '<div class="chips">' + chip('all', 'Tất cả', d.photos.length) + chip('pick', 'Đã chọn', picked) + chip('later', 'Chọn sau', count('later')) + chip('skip', 'Đã bỏ', count('skip')) + (nNotes ? chip('note', 'Ghi chú', nNotes) : '') + '</div>' +
        (show.length ? '<div class="grid">' + show.map(cell).join('') + '</div>' : '<div class="empty">' + (S.filter === 'all' ? 'Album chưa có ảnh.' : 'Chưa có ảnh nào ở mục này.') + '</div>') +
        (list.length > show.length ? '<div class="more"><button class="btn" data-act="more">Xem thêm ' + n(Math.min(240, list.length - show.length)) + ' ảnh</button></div>' : '') +
      '</div>' + dock();
  }
  function dock() {
    var a = S.d.album, picked = count('pick');
    var who = S.d.album.multi && S.d.my ? '<div class="who">' + esc(S.d.my.name || '') + ' · <a href="#" data-act="switch">đổi người</a></div>' : '';
    if (!editable()) return who ? '<div class="dock"><div class="in"><div class="cnt">' + who + '<b>' + n(picked) + '</b> ảnh đã chọn</div></div></div>' : '';
    var pct = a.max > 0 ? Math.min(100, Math.round(picked / a.max * 100)) : 0;
    return '<div class="dock"><div class="in"><div class="cnt">' + who + 'Đã chọn <b>' + n(picked) + (a.max > 0 ? '/' + n(a.max) : '') + '</b>' + (a.max > 0 ? '<div class="meter"><i style="width:' + pct + '%"></i></div>' : '') + '</div>' +
      '<button class="btn gold" data-act="submit" ' + (picked ? '' : 'disabled') + '>' + ic('send') + ' Gửi hậu kỳ</button></div></div>';
  }
  function refreshCounts() {
    // vẽ lại nhẹ: chỉ thanh dưới + chip, giữ chỗ cuộn
    var y = window.scrollY; render(); window.scrollTo(0, y);
  }

  /* ---------------- chọn ảnh ---------------- */
  function setState(id, st) {
    if (!editable()) { toast(ERR.not_choosing, true); return Promise.resolve(false); }
    var prev = S.picks[id] || null; if (prev === st) st = null; // bấm lại = bỏ đánh dấu
    if (st === 'pick' && S.d.album.max > 0 && prev !== 'pick' && count('pick') >= S.d.album.max) { toast(ERR.max({}), true); return Promise.resolve(false); }
    if (st) S.picks[id] = st; else delete S.picks[id];
    return ensureList().then(function (lid) {
      return rpc('album_pick', Object.assign(base(), { p_list: lid, p_file: id, p_state: st }));
    }).then(function (j) {
      if (!j.ok) { if (prev) S.picks[id] = prev; else delete S.picks[id]; toast(errMsg(j), true); if (j.error === 'submitted' || j.error === 'not_choosing') load(); return false; }
      if (st === 'pick' && S.d.album.max > 0 && j.picked === S.d.album.max) toast('Bạn đã chọn đủ ' + n(j.picked) + ' ảnh. Bấm "Gửi hậu kỳ" khi đã ưng ý.');
      return true;
    }).catch(function (e) { if (e.message === 'who') return false; if (prev) S.picks[id] = prev; else delete S.picks[id]; toast('Chưa lưu được, kiểm tra mạng nhé.', true); return false; });
  }
  function noteSheet(id, after) {
    if (!editable()) return;
    sheet('<h2>Ghi chú cho ảnh</h2><p>Ví dụ: làm mịn da, xoá người phía sau, chỉnh sáng hơn…</p><textarea class="input" id="ntx" maxlength="500">' + esc(S.notes[id] || '') + '</textarea>' +
      '<div class="row"><button class="btn" data-act="sh-close">Huỷ</button><button class="btn gold" data-act="note-save" data-id="' + esc(id) + '">Lưu ghi chú</button></div>');
    S.afterNote = after; setTimeout(function () { var t = $('#ntx'); if (t) t.focus(); }, 60);
  }
  function saveNote(id) {
    var v = $('#ntx').value.trim();
    ensureList().then(function (lid) { return rpc('album_note', Object.assign(base(), { p_list: lid, p_file: id, p_note: v })); }).then(function (j) {
      if (!j.ok) return toast(errMsg(j), true);
      if (v) S.notes[id] = v; else delete S.notes[id];
      closeSheet(); toast(v ? 'Đã lưu ghi chú' : 'Đã xoá ghi chú');
      if (S.afterNote) S.afterNote(); else refreshCounts();
    }).catch(function (e) { if (e.message !== 'who') toast('Chưa lưu được, kiểm tra mạng nhé.', true); });
  }
  function submitSheet() {
    var a = S.d.album, picked = count('pick'), later = count('later');
    sheet('<h2>Gửi ' + n(picked) + ' ảnh cho studio?</h2><p>Sau khi gửi, bạn không sửa được danh sách nữa' + (a.days > 0 ? '. Studio sẽ giao ảnh trong khoảng <b>' + n(a.days) + ' ngày</b>' : '') + '.</p>' +
      (later ? '<p style="color:var(--blue)">Bạn còn ' + n(later) + ' ảnh "Chọn sau" chưa quyết định — những ảnh này sẽ không được gửi.</p>' : '') +
      (a.max > 0 && picked < a.max ? '<p>Bạn còn được chọn thêm ' + n(a.max - picked) + ' ảnh.</p>' : '') +
      '<div class="row"><button class="btn" data-act="sh-close">Xem lại</button><button class="btn gold" data-act="submit-yes">' + ic('send') + ' Gửi hậu kỳ</button></div>');
  }
  function doSubmit(btn) {
    btn.disabled = true; btn.textContent = 'Đang gửi…';
    ensureList().then(function (lid) { return rpc('album_submit', Object.assign(base(), { p_list: lid })); }).then(function (j) {
      closeSheet();
      if (!j.ok) return toast(errMsg(j), true);
      toast('Đã gửi cho studio. Cảm ơn bạn!'); load();
      // báo lên điện thoại của studio (nếu hụt, máy chủ tự báo trong vòng 10 phút)
      try { fetch(String(CFG.url).replace(/\/+$/, '') + '/functions/v1/nhac-lich', { method: 'POST', headers: { apikey: CFG.key, 'content-type': 'application/json' }, body: JSON.stringify({ act: 'album' }), keepalive: true }).catch(function () {}); } catch (e) { /* bỏ qua */ }
    }).catch(function () { btn.disabled = false; btn.textContent = 'Gửi hậu kỳ'; toast('Chưa gửi được, kiểm tra mạng nhé.', true); });
  }

  /* ---------------- xem ảnh lớn ---------------- */
  var V = null;
  function openViewer(id) {
    var list = filtered(); var i = list.findIndex(function (p) { return p[0] === id; });
    if (i < 0) { list = S.d.photos; i = list.findIndex(function (p) { return p[0] === id; }); }
    V = { list: list, i: i }; $('#viewer').hidden = false; document.body.style.overflow = 'hidden'; drawViewer();
    try { history.pushState({ v: 1 }, ''); } catch (e) { /* bỏ qua */ }
  }
  function closeViewer(fromPop) {
    if (!V) return; V = null; $('#viewer').hidden = true; $('#viewer').innerHTML = ''; document.body.style.overflow = '';
    if (!fromPop) { try { history.back(); } catch (e) { /* bỏ qua */ } }
    refreshCounts();
  }
  function drawViewer() {
    var p = V.list[V.i], id = p[0], st = S.picks[id] || '', a = S.d.album, ed = editable();
    var nxt = V.list[(V.i + 1) % V.list.length];
    $('#viewer').innerHTML = '<div class="top"><button class="ib" data-act="v-close" aria-label="Đóng">' + ic('x') + '</button><div class="n">' + esc(p[1]) + ' · ' + n(V.i + 1) + '/' + n(V.list.length) + '</div>' +
      (a.download ? '<a class="ib" href="https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id) + '" target="_blank" rel="noopener" aria-label="Tải ảnh">' + ic('dl') + '</a>' : '<span style="width:44px"></span>') + '</div>' +
      '<div class="stage" id="stage"><div class="frame"><img alt="" data-fid="' + esc(id) + '" data-w="2000" src="' + thumb(id, 2000) + '">' + wm() + '</div>' +
      '<button class="nav l" data-act="v-prev" aria-label="Ảnh trước">' + ic('back') + '</button><button class="nav r" data-act="v-next" aria-label="Ảnh sau">' + ic('next') + '</button></div>' +
      '<div class="bot">' + (ed ? '<div class="meta"><span class="nt">' + (S.notes[id] ? ic('note') + ' ' + esc(S.notes[id]) : '<span style="opacity:.7">Chưa có ghi chú</span>') + '</span><button class="btn" style="min-height:36px;background:transparent;color:#fff;border-color:rgba(255,255,255,.25)" data-act="v-note">' + ic('note') + ' Ghi chú</button></div>' +
        '<div class="acts"><button class="skip ' + (st === 'skip' ? 'on' : '') + '" data-act="v-set" data-v="skip">' + ic('x') + ' Bỏ</button><button class="later ' + (st === 'later' ? 'on' : '') + '" data-act="v-set" data-v="later">' + ic('clock') + ' Chọn sau</button><button class="pick ' + (st === 'pick' ? 'on' : '') + '" data-act="v-set" data-v="pick">' + ic(st === 'pick' ? 'check' : 'heart') + (st === 'pick' ? ' Đã chọn' : ' Chọn') + '</button></div>' +
        '<div class="meta" style="justify-content:center;opacity:.75">Đã chọn ' + n(count('pick')) + (a.max > 0 ? '/' + n(a.max) : '') + '</div>'
        : (st === 'pick' ? '<div class="meta" style="justify-content:center">' + ic('check') + ' Ảnh bạn đã chọn</div>' : '') + (S.notes[id] ? '<div class="meta" style="justify-content:center">' + ic('note') + ' ' + esc(S.notes[id]) + '</div>' : '')) + '</div>';
    if (nxt) { var pre = new Image(); pre.src = thumb(nxt[0], 2000); }
    swipe($('#stage'));
  }
  function move(d) { if (!V) return; V.i = (V.i + d + V.list.length) % V.list.length; drawViewer(); }
  function swipe(el) {
    var x0 = null, y0 = null, t0 = 0;
    el.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    el.addEventListener('touchmove', function (e) { if (x0 == null) return; var dx = e.touches[0].clientX - x0; var im = el.querySelector('.frame'); if (im && Math.abs(dx) > 8) im.style.transform = 'translateX(' + dx + 'px)'; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (x0 == null) return; var t = e.changedTouches[0]; var dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      var im = el.querySelector('.frame'); if (im) im.style.transform = '';
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) move(dx < 0 ? 1 : -1);
      else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.5 && Date.now() - t0 < 600) closeViewer();
    });
  }
  window.addEventListener('popstate', function () { if (V) closeViewer(true); });
  document.addEventListener('keydown', function (e) {
    if (!V || !$('#sheet').hidden) return;
    if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'Escape') closeViewer();
    else if (editable() && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); var id = V.list[V.i][0]; setState(id, 'pick').then(function () { if (V) drawViewer(); }); }
  });

  /* ---------------- sự kiện ---------------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.dataset.act, id = b.dataset.id;
    switch (act) {
      case 'reload': load(); break;
      case 'filter': S.filter = b.dataset.v; S.shown = 120; render(); break;
      case 'more': S.shown += 240; refreshCounts(); break;
      case 'view': openViewer(id); break;
      case 'quick': e.stopPropagation(); setState(id, 'pick').then(function () { refreshCounts(); }); refreshCounts(); break;
      case 'submit': submitSheet(); break;
      case 'submit-yes': doSubmit(b); break;
      case 'sh-close': closeSheet(); break;
      case 'note-save': saveNote(id); break;
      case 'use-list': mem.list = id; saveMem(); load(); break;
      case 'switch': e.preventDefault(); mem.list = null; saveMem(); load(); break;
      case 'v-close': closeViewer(); break;
      case 'v-prev': move(-1); break;
      case 'v-next': move(1); break;
      case 'v-set': { var cur = V.list[V.i][0]; var v = b.dataset.v; setState(cur, v).then(function (ok) { if (!V) return; drawViewer(); if (ok && S.picks[cur] && v !== 'later' && V.list.length > 1) setTimeout(function () { if (V && V.list[V.i][0] === cur) move(1); }, 260); }); drawViewer(); break; }
      case 'v-note': { var nid = V.list[V.i][0]; noteSheet(nid, function () { if (V) drawViewer(); }); break; }
    }
  });
  window.addEventListener('hashchange', function () { var t = (/[#&]t=([a-f0-9]{16,64})/i.exec(location.hash) || [])[1]; if (t && t !== TOKEN) location.reload(); });
  load();
})();
