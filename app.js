'use strict';
// Solo Studio trên điện thoại — chỉ XEM dữ liệu đồng bộ từ máy tính lên Supabase.
// Toàn bộ dữ liệu (ít) tải về một lần, tính số liệu ngay trên máy, lưu bản gần nhất để xem khi mất mạng.

const TZ = 'Asia/Ho_Chi_Minh';
const K = { cfg: 'solo.cfg', ses: 'solo.ses', data: 'solo.data', hide: 'solo.hide' };
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => (v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)));
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let cfg = load(K.cfg), ses = load(K.ses), D = null, hide = localStorage.getItem(K.hide) === '1';
let loading = null, ui = { lichTab: 'sap', lichQ: '', khachQ: '', month: null };

// Liên kết cài đặt từ Solo: .../#cfg=<base64 {"url","key"}>
if (location.hash.startsWith('#cfg=')) {
  try {
    const o = JSON.parse(atob(decodeURIComponent(location.hash.slice(5))));
    if (/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(o.url) || /^http:\/\/127\.0\.0\.1:\d+$/.test(o.url)) {
      if (!cfg || cfg.url !== o.url) { save(K.ses, null); save(K.data, null); ses = null; }
      cfg = { url: o.url, key: String(o.key) }; save(K.cfg, cfg);
    }
  } catch {}
  history.replaceState(null, '', location.pathname + location.search + '#/tong-quan');
}

// ---------------- định dạng ----------------
const fNum = new Intl.NumberFormat('vi-VN');
const money = (n) => (hide ? '••••••' : fNum.format(Math.round(n || 0)) + ' ₫');
const fDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const fTime = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const fWeek = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, weekday: 'long' });
const vnDay = (iso) => fDay.format(new Date(iso));                    // 'YYYY-MM-DD' giờ Việt Nam
const dmy = (d) => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
const dayTitle = (d) => { const w = fWeek.format(new Date(d + 'T05:00:00Z')); return w.charAt(0).toUpperCase() + w.slice(1) + ' · ' + dmy(d); };
const time = (iso) => fTime.format(new Date(iso));
const monthName = (m) => 'Tháng ' + Number(m.slice(5, 7)) + '/' + m.slice(0, 4);
const addMonth = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const daysTo = (d) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(vnDay(Date.now()) + 'T00:00:00Z')) / 864e5);
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const STATUS = { pending: 'Chờ xác nhận', scheduled: 'Sắp chụp', completed: 'Hoàn thành', cancelled: 'Đã huỷ' };
const PLACE = { studio: 'Studio thuê', outdoor: 'Ngoại cảnh', client_home: 'Tại nhà khách', other: 'Khác' };
const KIND = { deposit: 'Đặt cọc', installment: 'Thanh toán đợt', final: 'Tất toán', refund: 'Hoàn tiền' };
const METHOD = { transfer: 'Chuyển khoản', cash: 'Tiền mặt', other: 'Khác' };
const TAG = { new: 'Khách mới', regular: 'Khách quen', vip: 'VIP' };
const badge = (s) => `<span class="badge b-${esc(s)}">${esc(STATUS[s] || s)}</span>`;
const telOf = (p) => String(p || '').replace(/[^\d+]/g, '');
const ICON = {
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24"><path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M2 2l20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
};

// ---------------- Supabase ----------------
async function req(method, path, body, auth = true) {
  const h = { apikey: cfg.key };
  if (auth) h.authorization = 'Bearer ' + (await token());
  if (body) h['content-type'] = 'application/json';
  let r;
  try { r = await fetch(cfg.url + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
  catch { throw new Error(navigator.onLine === false ? 'Không có mạng' : 'Không kết nối được máy chủ'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error((j && (j.error_description || j.message || j.msg)) || 'Lỗi ' + r.status); e.status = r.status; throw e; }
  return j;
}
function setSes(d) { ses = { at: d.access_token, rt: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000 }; save(K.ses, ses); }
let refreshing = null;
async function token() {
  if (!ses) throw Object.assign(new Error('Chưa đăng nhập'), { login: true });
  if (ses.exp - Date.now() > 60000) return ses.at;
  refreshing ||= req('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.rt }, false)
    .then(setSes)
    .catch((e) => { if (e.status === 400 || e.status === 401) { ses = null; save(K.ses, null); e.login = true; } throw e; })
    .finally(() => { refreshing = null; });
  await refreshing;
  return ses.at;
}
async function all(t, select, order) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const page = await req('GET', `/rest/v1/${t}?select=${select}&order=${order}&limit=1000&offset=${off}`);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}
async function fetchData() {
  const [profile, clients, bookings, payments, expenses] = await Promise.all([
    req('GET', '/rest/v1/profile_settings?select=brand_name,photographer_name'),
    all('clients', 'id,full_name,phone,zalo_phone,tag,social_url,notes,created_at', 'id'),
    all('bookings', 'id,code,client_id,title,status,shoot_start,shoot_end,location_type,location_note,delivery_deadline,package_name,package_price,extra_charges,extra_photos_count,extra_photo_price,discount,total_amount,deposit_required,notes,completed_at', 'shoot_start'),
    all('payments', 'id,booking_id,kind,amount,method,paid_at,note', 'paid_at'),
    all('expenses', 'id,booking_id,category,amount,spent_on,note,created_at', 'spent_on'),
  ]);
  const d = { at: Date.now(), brand: (profile[0] && profile[0].brand_name) || 'Solo Studio', who: profile[0] && profile[0].photographer_name, clients, bookings, payments, expenses };
  save(K.data, d);
  return d;
}

// ---------------- dữ liệu dẫn xuất ----------------
let X = null;
function index(d) {
  const cli = new Map(d.clients.map((c) => [c.id, c]));
  const bk = new Map(d.bookings.map((b) => [b.id, b]));
  const paid = new Map(), pays = new Map(), exps = new Map(), byClient = new Map();
  for (const p of d.payments) {
    paid.set(p.booking_id, (paid.get(p.booking_id) || 0) + (p.kind === 'refund' ? -p.amount : p.amount));
    (pays.get(p.booking_id) || pays.set(p.booking_id, []).get(p.booking_id)).push(p);
  }
  for (const e of d.expenses) if (e.booking_id) (exps.get(e.booking_id) || exps.set(e.booking_id, []).get(e.booking_id)).push(e);
  for (const b of d.bookings) (byClient.get(b.client_id) || byClient.set(b.client_id, []).get(b.client_id)).push(b);
  const due = (b) => (b.total_amount || 0) - (paid.get(b.id) || 0);
  X = { cli, bk, paid, pays, exps, byClient, due };
}

// ---------------- khung ----------------
function bar(text, err) { const b = $('#bar'); b.hidden = !text; b.textContent = text || ''; b.className = err ? 'err' : ''; }
function ago(t) { const s = Math.round((Date.now() - t) / 1000); if (s < 60) return 'vừa xong'; if (s < 3600) return Math.floor(s / 60) + ' phút trước'; if (s < 86400) return Math.floor(s / 3600) + ' giờ trước'; return new Date(t).toLocaleString('vi-VN'); }
function setEye() { $('#eye').innerHTML = hide ? ICON.eyeOff : ICON.eye; }

async function refresh(silent) {
  if (!cfg || !ses) return render();
  if (loading) return loading;
  $('#reload').classList.add('spin');
  loading = (async () => {
    try { D = await fetchData(); index(D); bar(''); }
    catch (e) {
      if (e.login) { bar(''); return render(); }
      bar(e.message + (D ? ' · đang xem bản lưu lúc ' + ago(D.at) : ''), true);
    } finally { $('#reload').classList.remove('spin'); loading = null; }
    render();
  })();
  if (!silent) return loading;
}

function render() {
  const loggedIn = cfg && ses;
  document.body.classList.toggle('login-mode', !loggedIn);
  if (!loggedIn) return loginView();
  $('#brand').textContent = (D && D.brand) || 'Solo Studio';
  const parts = (location.hash.replace(/^#\/?/, '') || 'tong-quan').split('/');
  for (const a of document.querySelectorAll('#tabs a')) a.classList.toggle('on', a.dataset.t === parts[0]);
  if (!D) { $('#view').innerHTML = '<div class="empty">Đang tải dữ liệu…</div>'; return; }
  const v = { 'tong-quan': overview, lich: parts[1] ? bookingDetail : bookingList, khach: parts[1] ? clientDetail : clientList, 'thu-chi': finance }[parts[0]] || overview;
  const keepY = render.last === location.hash ? scrollY : 0;
  $('#view').innerHTML = v(parts[1]);
  render.last = location.hash;
  scrollTo(0, keepY);
  bindView();
}

// ---------------- đăng nhập ----------------
function loginView() {
  const needCfg = !cfg;
  $('#view').innerHTML = `<form class="login" id="lf" autocomplete="on">
    <h3>Solo Studio</h3>
    <p>${needCfg ? 'Mở <b>đường link cài đặt</b> gửi từ Solo trên máy tính (mục Đồng bộ mây → Liên kết app điện thoại), hoặc điền tay:' : 'Đăng nhập bằng tài khoản app đã tạo trên Supabase.'}</p>
    ${needCfg ? `<label>Project URL</label><input id="lu" placeholder="https://xxxx.supabase.co" autocapitalize="off" spellcheck="false">
    <label>Khoá anon / Publishable key</label><input id="lk" autocapitalize="off" spellcheck="false">` : ''}
    <label>Email</label><input id="le" type="email" autocomplete="username" autocapitalize="off" spellcheck="false">
    <label>Mật khẩu</label><input id="lp" type="password" autocomplete="current-password">
    <button class="btn" id="lb">Đăng nhập</button>
    ${needCfg ? '' : '<button class="btn ghost" type="button" id="lc">Đổi máy chủ</button>'}
    <div class="msg bad" id="lm"></div></form>`;
  $('#lf').onsubmit = async (e) => {
    e.preventDefault();
    const m = $('#lm'); m.textContent = '';
    if (needCfg) {
      const url = $('#lu').value.trim().replace(/\/+$/, ''), key = $('#lk').value.trim();
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url)) { m.textContent = 'Project URL phải có dạng https://xxxx.supabase.co'; return; }
      if (key.length < 20) { m.textContent = 'Thiếu khoá'; return; }
      cfg = { url, key };
    }
    $('#lb').disabled = true; $('#lb').textContent = 'Đang đăng nhập…';
    try {
      setSes(await req('POST', '/auth/v1/token?grant_type=password', { email: $('#le').value.trim(), password: $('#lp').value }, false));
      save(K.cfg, cfg);
      $('#lp').value = '';
      if (!location.hash.startsWith('#/')) location.hash = '#/tong-quan';
      render(); await refresh();
      if (D && !D.bookings.length && !D.clients.length) bar('Đăng nhập được nhưng chưa thấy dữ liệu. Kiểm tra Solo trên máy tính đã đồng bộ lên chưa.', true);
    } catch (err) {
      if (needCfg) cfg = null;
      m.textContent = err.status === 400 ? 'Sai email hoặc mật khẩu' : (navigator.onLine === false ? 'Không có mạng' : err.message);
      $('#lb').disabled = false; $('#lb').textContent = 'Đăng nhập';
    }
  };
  const lc = $('#lc'); if (lc) lc.onclick = () => { if (confirm('Xoá địa chỉ máy chủ đã lưu trên điện thoại này?')) { cfg = null; save(K.cfg, null); save(K.data, null); D = null; render(); } };
}

// ---------------- Tổng quan ----------------
function stat(label, value, hint, cls = '', href = '') {
  return `<${href ? `a href="${href}"` : 'div'} class="st ${cls}"><span>${label}</span><b class="money ${cls}">${value}</b>${hint ? `<i>${hint}</i>` : ''}</${href ? 'a' : 'div'}>`;
}
function monthNums(m) {
  let revenue = 0, expense = 0;
  for (const p of D.payments) if (vnDay(p.paid_at).slice(0, 7) === m) revenue += p.kind === 'refund' ? -p.amount : p.amount;
  for (const e of D.expenses) if (e.spent_on.slice(0, 7) === m) expense += e.amount;
  return { revenue, expense, profit: revenue - expense };
}
function bookingRow(b, opt = {}) {
  const c = X.cli.get(b.client_id) || {};
  const sub = [b.title, b.location_note || PLACE[b.location_type]].filter(Boolean).join(' · ');
  return `<a class="it" href="#/lich/${esc(b.id)}"><div class="tm">${opt.date ? `${dmy(vnDay(b.shoot_start)).slice(0, 5)}<small>${time(b.shoot_start)}</small>` : time(b.shoot_start)}</div>
    <div class="bd"><b>${esc(c.full_name || '—')}</b><small>${esc(sub)}</small>${badge(b.status)}</div>
    ${opt.due != null ? `<div class="rt money bad">${money(opt.due)}<small>còn nợ</small></div>` : ''}</a>`;
}
function overview() {
  const now = new Date(), today = vnDay(now), m = today.slice(0, 7);
  const inMonth = D.bookings.filter((b) => b.status !== 'cancelled' && vnDay(b.shoot_start).slice(0, 7) === m);
  const shot = inMonth.filter((b) => b.shoot_start < now.toISOString()).length;
  const n = monthNums(m);
  const debts = D.bookings.filter((b) => b.status !== 'pending' && b.status !== 'cancelled' && X.due(b) > 0);
  const debt = debts.reduce((s, b) => s + X.due(b), 0);
  const in7 = new Date(Date.parse(today + 'T00:00:00+07:00') + 8 * 864e5).toISOString();
  const start = new Date(Date.parse(today + 'T00:00:00+07:00')).toISOString();
  const week = D.bookings.filter((b) => b.status !== 'cancelled' && b.shoot_start >= start && b.shoot_start < in7).sort((a, b) => a.shoot_start.localeCompare(b.shoot_start));
  const dl = D.bookings.filter((b) => b.delivery_deadline && (b.status === 'pending' || b.status === 'scheduled') && daysTo(b.delivery_deadline) <= 7)
    .sort((a, b) => a.delivery_deadline.localeCompare(b.delivery_deadline));
  let h = `<div class="hero"><h3>Xin chào${D.who ? ', ' + esc(D.who) : ''}!</h3><p>${dayTitle(today)}</p></div>
    <div class="grid">
      ${stat('Show tháng này', `${shot} / ${inMonth.length}`, `đã chụp · còn ${inMonth.length - shot} sắp chụp`, '', '#/lich')}
      ${stat('Doanh thu (đã thu)', money(n.revenue), '', '', '#/thu-chi')}
      ${stat('Chi phí', money(n.expense), '', '', '#/thu-chi')}
      ${stat('Thu nhập thực nhận', money(n.profit), '', n.profit < 0 ? 'bad' : '', '#/thu-chi')}
      ${stat('Khách còn nợ', money(debt), `${debts.length} lịch chụp`, debt > 0 ? 'bad wide' : 'wide', '#/tong-quan/no')}
    </div>`;
  h += `<h2>Lịch chụp 7 ngày tới</h2>`;
  if (!week.length) h += '<div class="list"><div class="empty">Không có lịch chụp nào.</div></div>';
  else { let last = ''; for (const b of week) { const d = vnDay(b.shoot_start); if (d !== last) { if (last) h += '</div>'; h += `<div class="day">${dayTitle(d)}</div><div class="list">`; last = d; } h += bookingRow(b); } h += '</div>'; }
  h += `<h2>Deadline giao ảnh</h2><div class="list">` + (dl.length ? dl.map((b) => {
    const c = X.cli.get(b.client_id) || {}, k = daysTo(b.delivery_deadline);
    return `<a class="it" href="#/lich/${esc(b.id)}"><div class="bd"><b>${esc(c.full_name || '—')}</b><small>${esc(b.title || '#' + b.code)}</small></div><div class="rt ${k < 0 ? 'bad' : ''}">${dmy(b.delivery_deadline).slice(0, 5)}<small>${k < 0 ? 'trễ ' + -k + ' ngày' : k === 0 ? 'hôm nay' : 'còn ' + k + ' ngày'}</small></div></a>`;
  }).join('') : '<div class="empty">Không có deadline nào trong 7 ngày tới.</div>') + '</div>';
  if (location.hash === '#/tong-quan/no' || debts.length) {
    h += `<h2 id="no">Khách còn nợ<small>${debts.length} lịch</small></h2><div class="list">` +
      (debts.length ? debts.sort((a, b) => a.shoot_start.localeCompare(b.shoot_start)).map((b) => bookingRow(b, { date: true, due: X.due(b) })).join('') : '<div class="empty">Không ai còn nợ.</div>') + '</div>';
  }
  h += foot();
  return h;
}
function foot() { return `<div class="foot"><span>Cập nhật ${D ? ago(D.at) : ''}</span><button id="logout">Đăng xuất</button></div>`; }

// ---------------- Lịch chụp ----------------
function bookingList() {
  return `<div class="seg"><button data-lt="sap" class="${ui.lichTab === 'sap' ? 'on' : ''}">Sắp tới</button><button data-lt="qua" class="${ui.lichTab === 'qua' ? 'on' : ''}">Đã qua</button></div>
    <input class="q" id="lq" type="search" placeholder="Tìm tên khách, số điện thoại, mã…" value="${esc(ui.lichQ)}"><div id="res">${bookingResults()}</div>`;
}
function bookingResults() {
  const start = new Date(Date.parse(vnDay(Date.now()) + 'T00:00:00+07:00')).toISOString();
  const q = fold(ui.lichQ);
  let list = D.bookings.filter((b) => (ui.lichTab === 'sap' ? b.shoot_start >= start && b.status !== 'cancelled' : b.shoot_start < start));
  if (q) list = list.filter((b) => { const c = X.cli.get(b.client_id) || {}; return fold([c.full_name, c.phone, b.code, b.title, b.location_note].join(' ')).includes(q); });
  list.sort((a, b) => (ui.lichTab === 'sap' ? a.shoot_start.localeCompare(b.shoot_start) : b.shoot_start.localeCompare(a.shoot_start)));
  let h = '';
  if (!list.length) return '<div class="list"><div class="empty">Không có lịch chụp nào.</div></div>';
  let last = '';
  for (const b of list.slice(0, 300)) {
    const d = vnDay(b.shoot_start);
    if (d !== last) { if (last) h += '</div>'; h += `<div class="day">${dayTitle(d)}</div><div class="list">`; last = d; }
    h += bookingRow(b);
  }
  return h + '</div>';
}
function bookingDetail(id) {
  const b = X.bk.get(id);
  if (!b) return `<a class="back" href="#/lich">${ICON.back}Lịch chụp</a><div class="empty">Không tìm thấy lịch chụp này (có thể đã bị xoá).</div>`;
  const c = X.cli.get(b.client_id) || {};
  const paid = X.paid.get(b.id) || 0, due = X.due(b);
  const pays = (X.pays.get(b.id) || []).slice().sort((a, b2) => a.paid_at.localeCompare(b2.paid_at));
  const exps = X.exps.get(b.id) || [];
  const tel = telOf(c.phone), zalo = telOf(c.zalo_phone || c.phone);
  const extras = Array.isArray(b.extra_charges) ? b.extra_charges : [];
  let h = `<a class="back" href="#/lich" data-back>${ICON.back}Quay lại</a>
    <div class="hero"><h3>${esc(c.full_name || '—')}</h3><p>${esc(b.title || '')}${b.title ? ' · ' : ''}#${esc(b.code)}</p>${badge(b.status)}</div>
    <div class="acts">${tel ? `<a class="pri" href="tel:${esc(tel)}">${ICON.phone}Gọi</a>` : ''}${zalo ? `<a href="https://zalo.me/${esc(zalo.replace(/^\+84/, '0'))}">${ICON.chat}Zalo</a>` : ''}<a href="#/khach/${esc(c.id)}">Hồ sơ khách</a></div>
    <div class="kv">
      <div><span>Ngày chụp</span><b>${dayTitle(vnDay(b.shoot_start))}</b></div>
      <div><span>Giờ</span><b>${time(b.shoot_start)}${b.shoot_end ? ' – ' + time(b.shoot_end) : ''}</b></div>
      <div><span>Địa điểm</span><b>${esc([PLACE[b.location_type], b.location_note].filter(Boolean).join(' · '))}</b></div>
      ${b.delivery_deadline ? `<div><span>Hạn giao ảnh</span><b>${dmy(b.delivery_deadline)}</b></div>` : ''}
      ${b.package_name ? `<div><span>Gói</span><b>${esc(b.package_name)}</b></div>` : ''}
      ${c.phone ? `<div><span>Điện thoại</span><b>${esc(c.phone)}</b></div>` : ''}
    </div>
    <h2>Tiền</h2><div class="kv">
      <div><span>Giá gói</span><b class="money">${money(b.package_price)}</b></div>
      ${extras.map((x) => `<div><span>${esc(x.label || x.name || 'Phụ thu')}</span><b class="money">${money(x.amount)}</b></div>`).join('')}
      ${b.extra_photos_count ? `<div><span>Ảnh thêm (${b.extra_photos_count})</span><b class="money">${money(b.extra_photos_count * b.extra_photo_price)}</b></div>` : ''}
      ${b.discount ? `<div><span>Giảm giá</span><b class="money">−${money(b.discount)}</b></div>` : ''}
      <div><span>Tổng</span><b class="money">${money(b.total_amount)}</b></div>
      ${b.deposit_required ? `<div><span>Cọc yêu cầu</span><b class="money">${money(b.deposit_required)}</b></div>` : ''}
      <div><span>Đã thu</span><b class="money ok">${money(paid)}</b></div>
      <div><span>Còn lại</span><b class="money ${due > 0 ? 'bad' : ''}">${money(Math.max(0, due))}</b></div>
    </div>`;
  if (pays.length) h += `<h2>Các lần thu</h2><div class="list">` + pays.map((p) => `<div class="it"><div class="bd"><b>${KIND[p.kind] || esc(p.kind)}</b><small>${dmy(vnDay(p.paid_at))} · ${METHOD[p.method] || esc(p.method)}${p.note ? ' · ' + esc(p.note) : ''}</small></div><div class="rt money ${p.kind === 'refund' ? 'bad' : 'ok'}">${p.kind === 'refund' ? '−' : '+'}${money(p.amount)}</div></div>`).join('') + '</div>';
  if (exps.length) h += `<h2>Chi phí cho lịch này</h2><div class="list">` + exps.map((e) => `<div class="it"><div class="bd"><b>${esc(e.category)}</b><small>${dmy(e.spent_on)}${e.note ? ' · ' + esc(e.note) : ''}</small></div><div class="rt money">${money(e.amount)}</div></div>`).join('') + '</div>';
  if (b.notes) h += `<h2>Ghi chú</h2><div class="note">${esc(b.notes)}</div>`;
  return h;
}

// ---------------- Khách hàng ----------------
function clientList() {
  return `<input class="q" id="kq" type="search" placeholder="Tìm tên hoặc số điện thoại…" value="${esc(ui.khachQ)}"><div id="res">${clientResults()}</div>`;
}
function clientResults() {
  const q = fold(ui.khachQ);
  let list = D.clients.map((c) => {
    const bs = (X.byClient.get(c.id) || []).filter((b) => b.status !== 'cancelled');
    return { c, shows: bs.length, due: bs.reduce((s, b) => s + Math.max(0, X.due(b)), 0), last: bs.reduce((m, b) => (b.shoot_start > m ? b.shoot_start : m), '') };
  });
  if (q) list = list.filter((x) => fold(x.c.full_name + ' ' + (x.c.phone || '') + ' ' + (x.c.zalo_phone || '')).includes(q));
  list.sort((a, b) => (b.last || b.c.created_at).localeCompare(a.last || a.c.created_at));
  let h = '<div class="list">';
  if (!list.length) return h + '<div class="empty">Không có khách nào.</div></div>';
  for (const x of list.slice(0, 300)) {
    h += `<a class="it" href="#/khach/${esc(x.c.id)}"><div class="bd"><b>${esc(x.c.full_name)}</b><small>${esc(x.c.phone || 'Chưa có số')} · ${x.shows} lịch chụp${x.c.tag && x.c.tag !== 'new' ? ' · ' + TAG[x.c.tag] : ''}</small></div>${x.due > 0 ? `<div class="rt money bad">${money(x.due)}<small>còn nợ</small></div>` : ''}</a>`;
  }
  return h + '</div>' + (list.length > 300 ? '<div class="empty">Gõ tìm để xem thêm…</div>' : '');
}
function clientDetail(id) {
  const c = X.cli.get(id);
  if (!c) return `<a class="back" href="#/khach">${ICON.back}Khách hàng</a><div class="empty">Không tìm thấy khách này.</div>`;
  const bs = (X.byClient.get(id) || []).slice().sort((a, b) => b.shoot_start.localeCompare(a.shoot_start));
  const due = bs.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + Math.max(0, X.due(b)), 0);
  const paid = bs.reduce((s, b) => s + (X.paid.get(b.id) || 0), 0);
  const tel = telOf(c.phone), zalo = telOf(c.zalo_phone || c.phone);
  let h = `<a class="back" href="#/lich" data-back>${ICON.back}Quay lại</a>
    <div class="hero"><h3>${esc(c.full_name)}</h3><p>${esc(c.phone || 'Chưa có số điện thoại')}${c.tag ? ' · ' + TAG[c.tag] : ''}</p></div>
    <div class="acts">${tel ? `<a class="pri" href="tel:${esc(tel)}">${ICON.phone}Gọi</a>` : ''}${zalo ? `<a href="https://zalo.me/${esc(zalo.replace(/^\+84/, '0'))}">${ICON.chat}Zalo</a>` : ''}${c.social_url && /^https?:\/\//i.test(c.social_url) ? `<a href="${esc(c.social_url)}" rel="noopener noreferrer">Mạng xã hội</a>` : ''}</div>
    <div class="grid">${stat('Đã thu', money(paid), '', 'ok')}${stat('Còn nợ', money(due), '', due > 0 ? 'bad' : '')}</div>
    <h2>Lịch chụp<small>${bs.length}</small></h2><div class="list">` + (bs.length ? bs.map((b) => bookingRow(b, { date: true, due: X.due(b) > 0 && b.status !== 'cancelled' && b.status !== 'pending' ? X.due(b) : null })).join('') : '<div class="empty">Chưa có lịch chụp.</div>') + '</div>';
  if (c.notes) h += `<h2>Ghi chú</h2><div class="note">${esc(c.notes)}</div>`;
  return h;
}

// ---------------- Thu – chi ----------------
function finance() {
  const m = ui.month || vnDay(Date.now()).slice(0, 7);
  const n = monthNums(m);
  const rows = [];
  for (const p of D.payments) if (vnDay(p.paid_at).slice(0, 7) === m) rows.push({ d: vnDay(p.paid_at), t: p.paid_at, p });
  for (const e of D.expenses) if (e.spent_on.slice(0, 7) === m) rows.push({ d: e.spent_on, t: e.spent_on + 'T23:59:59' + (e.created_at || ''), e });
  rows.sort((a, b) => b.d.localeCompare(a.d) || b.t.localeCompare(a.t));
  let h = `<div class="mon"><button class="ib" data-m="-1" aria-label="Tháng trước">${ICON.prev}</button><b>${monthName(m)}</b><button class="ib" data-m="1" aria-label="Tháng sau">${ICON.next}</button></div>
    <div class="grid">${stat('Đã thu', money(n.revenue), '', 'ok')}${stat('Chi phí', money(n.expense))}${stat('Thu nhập thực nhận', money(n.profit), '', 'wide' + (n.profit < 0 ? ' bad' : ''))}</div>`;
  if (!rows.length) return h + '<h2>Chi tiết</h2><div class="list"><div class="empty">Tháng này chưa có khoản thu chi nào.</div></div>';
  let last = '';
  for (const r of rows) {
    if (r.d !== last) { h += (last ? '</div>' : '<h2>Chi tiết</h2>') + `<div class="day">${dayTitle(r.d)}</div><div class="list">`; last = r.d; }
    if (r.p) {
      const b = X.bk.get(r.p.booking_id) || {}, c = X.cli.get(b.client_id) || {};
      h += `<a class="it" href="#/lich/${esc(r.p.booking_id)}"><div class="bd"><b>${esc(c.full_name || '—')}</b><small>${KIND[r.p.kind] || ''} · ${METHOD[r.p.method] || ''}${r.p.note ? ' · ' + esc(r.p.note) : ''}</small></div><div class="rt money ${r.p.kind === 'refund' ? 'bad' : 'ok'}">${r.p.kind === 'refund' ? '−' : '+'}${money(r.p.amount)}</div></a>`;
    } else {
      const b = r.e.booking_id && X.bk.get(r.e.booking_id), c = b && X.cli.get(b.client_id);
      h += `<${b ? `a href="#/lich/${esc(b.id)}"` : 'div'} class="it"><div class="bd"><b>${esc(r.e.category)}</b><small>${[c && c.full_name, r.e.note].filter(Boolean).map(esc).join(' · ') || 'Chi phí chung'}</small></div><div class="rt money">−${money(r.e.amount)}</div></${b ? 'a' : 'div'}>`;
    }
  }
  return h + '</div>';
}

// ---------------- sự kiện ----------------
function bindView() {
  // chỉ vẽ lại kết quả, không đụng ô nhập (giữ bộ gõ tiếng Việt đang ghép chữ)
  const lq = $('#lq'); if (lq) lq.oninput = () => { ui.lichQ = lq.value; $('#res').innerHTML = bookingResults(); };
  const kq = $('#kq'); if (kq) kq.oninput = () => { ui.khachQ = kq.value; $('#res').innerHTML = clientResults(); };
  for (const a of document.querySelectorAll('[data-back]')) a.onclick = (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } };
  for (const b of document.querySelectorAll('[data-lt]')) b.onclick = () => { ui.lichTab = b.dataset.lt; render(); };
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { ui.month = addMonth(ui.month || vnDay(Date.now()).slice(0, 7), +b.dataset.m); render(); };
  const lo = $('#logout'); if (lo) lo.onclick = async () => {
    if (!confirm('Đăng xuất khỏi điện thoại này?')) return;
    try { await req('POST', '/auth/v1/logout', {}); } catch {}
    ses = null; save(K.ses, null); D = null; save(K.data, null); X = null; render();
  };
  if (location.hash === '#/tong-quan/no') { const el = document.getElementById('no'); if (el) el.scrollIntoView(); }
}
$('#eye').onclick = () => { hide = !hide; localStorage.setItem(K.hide, hide ? '1' : '0'); setEye(); render(); };
$('#reload').onclick = () => refresh();
addEventListener('hashchange', render);
addEventListener('online', () => refresh(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden && D && Date.now() - D.at > 60000) refresh(true); });

// ---------------- khởi động ----------------
setEye();
D = cfg && ses ? load(K.data) : null;
if (D) index(D);
if (!location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname + location.search + '#/tong-quan');
render();
if (D) bar('Đang cập nhật…');
refresh(true);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
