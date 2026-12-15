'use strict';
// Tab "Album" trong app điện thoại: xem album gửi khách chọn ảnh, copy mã ảnh, sửa thông tin, tạo album từ link Drive.
// Dữ liệu: bảng albums / album_photos / album_lists / album_picks trên mây (tài khoản thành viên đọc/ghi trực tiếp).
// Album tạo trên điện thoại nằm ở trạng thái "đang chuẩn bị" cho tới khi Solo trên máy tính (có Fast Drive) lấy danh sách ảnh.

const AL = { list: null, at: 0, err: '', loading: null, cur: null, curAt: 0, curLoading: null, tab: 'anh', f: 'all', lsel: 'all', st: 'all', due: 'all', shown: 90, form: null, codes: null };
const AL_ST = { draft: 'Đang chuẩn bị', choosing: 'Khách đang chọn', submitted: 'Khách đã gửi', editing: 'Đang hậu kỳ', delivered: 'Đã giao', closed: 'Đã đóng' };
const AL_CLS = { draft: 'gry', choosing: 'sky', submitted: 'warn', editing: 'warn', delivered: 'ok', closed: 'gry' };
IC.album = I('<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>');
IC.share = I('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>');
IC.copy = I('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>');
IC.heart = I('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>');
IC.globe = I('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>');
IC.drive = I('<path d="M12 2 2 19h20L12 2z"/><path d="M7.5 11 12 19"/>');

const alSw = (on) => `<i class="sw ${on ? 'on' : ''}"></i>`;
const alChip = (s) => `<span class="al-st ${AL_CLS[s] || 'gry'}">${esc(AL_ST[s] || s)}</span>`;
const alThumb = (id, w = 400) => `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${w}`;
const alImg = (id, w = 400) => `<img loading="lazy" decoding="async" alt="" data-fid="${esc(id)}" data-w="${w}" src="${alThumb(id, w)}">`;
document.addEventListener('error', (e) => {
  const im = e.target; if (!(im instanceof HTMLImageElement) || !im.dataset.fid || im.dataset.fb) return;
  im.dataset.fb = '1'; im.src = `https://drive.google.com/thumbnail?id=${encodeURIComponent(im.dataset.fid)}&sz=w${im.dataset.w || 400}`;
}, true);
const alStem = (n) => n.replace(/\.[^.]+$/, '');
const alMax = (a) => (a.max_select > 0 && !a.multi ? '/' + num(a.max_select) : '');

async function alAll(path) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const page = await req('GET', `${path}${path.includes('?') ? '&' : '?'}limit=1000&offset=${off}`);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}
function alStats(albums, lists, picks) {
  const m = new Map(albums.map((a) => [a.id, { picked: 0, later: 0, notes: 0, lists: [], fresh: false }]));
  const lm = new Map();
  for (const l of lists) { const s = m.get(l.album_id); if (!s) continue; const x = { ...l, picked: 0 }; s.lists.push(x); lm.set(l.id, x); if (l.submitted_at && (!l.seen_at || l.seen_at < l.submitted_at)) s.fresh = true; }
  for (const p of picks) { const s = m.get(p.album_id); if (!s) continue; if (p.state === 'pick') { s.picked++; const x = lm.get(p.list_id); if (x) x.picked++; } else if (p.state === 'later') s.later++; if (p.note) s.notes++; }
  return albums.map((a) => ({ ...a, s: m.get(a.id) }));
}
async function alLoad() {
  if (AL.loading) return AL.loading;
  AL.loading = (async () => {
    try {
      const albums = await alAll('/rest/v1/albums?select=id,token,name,client_name,client_phone,status,max_select,delivery_days,multi,phone_lock,allow_download,watermark,cover_file,cover_y,photo_count,submitted_at,due_at,created_at,note,prep,folders,booking_id&order=created_at.desc');
      const lists = albums.length ? await alAll('/rest/v1/album_lists?select=id,album_id,name,submitted_at,seen_at&order=created_at.asc') : [];
      const picks = albums.length ? await alAll('/rest/v1/album_picks?select=album_id,list_id,state,note') : [];
      AL.list = alStats(albums, lists, picks); AL.err = ''; AL.at = Date.now();
    } catch (e) { AL.err = /album/.test(e.message) && (e.status === 404 || /schema cache|does not exist/.test(e.message)) ? 'nosql' : viErr(e); AL.list = AL.list || []; }
    finally { AL.loading = null; }
    if (route()[0] === 'album' && $('#sheet').hidden) render();
  })();
  return AL.loading;
}
async function alLoadCur(id) {
  if (AL.curLoading) return AL.curLoading;
  AL.curLoading = (async () => {
    try {
      const [a] = await req('GET', `/rest/v1/albums?select=*&id=eq.${encodeURIComponent(id)}`);
      if (!a) { AL.cur = { id, missing: true }; return; }
      const [photos, lists, picks] = await Promise.all([
        alAll(`/rest/v1/album_photos?select=file_id,name,folder_id,idx&album_id=eq.${encodeURIComponent(id)}&order=idx.asc,name.asc`),
        alAll(`/rest/v1/album_lists?select=id,album_id,name,submitted_at,seen_at&album_id=eq.${encodeURIComponent(id)}&order=created_at.asc`),
        alAll(`/rest/v1/album_picks?select=list_id,album_id,file_id,state,note&album_id=eq.${encodeURIComponent(id)}`),
      ]);
      AL.cur = { ...alStats([a], lists, picks)[0], photos, picks }; AL.curAt = Date.now();
      if (AL.cur.s.fresh) req('PATCH', `/rest/v1/album_lists?album_id=eq.${encodeURIComponent(id)}&submitted_at=not.is.null`, { seen_at: new Date().toISOString() }, { headers: { prefer: 'return=minimal' } }).catch(() => {});
    } catch (e) { toast(viErr(e), true); }
    finally { AL.curLoading = null; }
    if (route()[0] === 'album' && route()[1] === id && $('#sheet').hidden) render();
  })();
  return AL.curLoading;
}
function alDue(a) {
  if (!a.due_at || !['submitted', 'editing'].includes(a.status)) return null;
  const d = vnDay(a.due_at), t = today();
  if (d < t) return { k: 'over', cls: 'bad', t: 'Quá hạn · ' + dmy(d) };
  if (d === t) return { k: 'today', cls: 'warn', t: 'Đến hạn hôm nay' };
  return { k: 'soon', cls: 'sky', t: 'Hạn giao ' + dmy(d) };
}

/* ---------------- danh sách ---------------- */
function albumList() {
  if (!AL.list || Date.now() - AL.at > 30000) alLoad();
  if (!AL.list) return `<div class="top"><h1>Album</h1></div><div class="empty" style="padding-top:30vh">Đang tải album…</div>`;
  if (AL.err === 'nosql') return `<div class="top"><h1>Album</h1></div><div class="card"><div class="empty">Trên mây chưa có bảng Album.<br>Mở Solo trên máy tính → mục <b>Album</b> để làm theo hướng dẫn cài một lần.</div></div>`;
  const L = AL.list;
  const rows = L.filter((a) => (AL.st === 'all' || a.status === AL.st) && (AL.due === 'all' || (alDue(a) || {}).k === AL.due));
  const cnt = (k) => L.filter((a) => (alDue(a) || {}).k === k).length;
  const ch = (k, v, t) => `<button class="chip ${AL[k] === v ? 'on' : ''}" data-act="al-f" data-k="${k}" data-v="${v}">${t}</button>`;
  return `<div class="top"><h1>Album<small>${num(L.length)} album</small></h1><a class="ib" href="#/album/moi" aria-label="Tạo album">${IC.plus}</a></div>
    ${AL.err ? `<p class="hint" style="color:var(--red)">${esc(AL.err)}</p>` : ''}
    <div class="chips">${ch('st', 'all', 'Tất cả')}${ch('st', 'choosing', 'Đang chọn')}${ch('st', 'submitted', 'Đã gửi')}${ch('st', 'editing', 'Hậu kỳ')}${ch('st', 'delivered', 'Đã giao')}</div>
    <div class="chips">${ch('due', 'all', 'Mọi hạn')}${ch('due', 'over', 'Quá hạn' + (cnt('over') ? ' · ' + cnt('over') : ''))}${ch('due', 'today', 'Đến hạn hôm nay' + (cnt('today') ? ' · ' + cnt('today') : ''))}${ch('due', 'soon', 'Sắp tới')}</div>
    ${rows.length ? rows.map(alCard).join('') : `<div class="card"><div class="empty">${L.length ? 'Không có album nào khớp bộ lọc.' : 'Chưa có album nào.<br>Bấm <b>+</b> và dán link thư mục Drive, hoặc tạo trên Solo máy tính từ thư mục ảnh.'}</div></div>`}`;
}
function alCard(a) {
  const due = alDue(a), s = a.s;
  const pct = a.max_select > 0 && !a.multi ? Math.min(100, Math.round(s.picked / a.max_select * 100)) : 0;
  return `<a class="card al-card" href="#/album/${esc(a.id)}">
    <div class="al-cv">${a.cover_file ? alImg(a.cover_file, 700).replace('<img', `<img style="object-position:50% ${a.cover_y ?? 50}%"`) : ''}${s.fresh ? '<span class="al-new">Mới gửi</span>' : ''}</div>
    <div class="al-bd"><b>${esc(a.name)}</b><small>${esc(a.client_name || '')}</small>
      <div class="al-ln">${alChip(a.status)}<span>${num(a.photo_count)} ảnh</span>${due ? `<span class="${due.cls}">${due.t}</span>` : ''}</div>
      ${a.status === 'draft' ? `<small>${a.prep && a.prep.stage === 'error' ? '<span class="bad">Chuẩn bị lỗi: ' + esc(a.prep.error || '') + '</span>' : 'Chờ Solo trên máy tính lấy danh sách ảnh…'}</small>`
        : `<small>Đã chọn ${num(s.picked)}${alMax(a)}${a.multi ? ' · ' + num(s.lists.length) + ' người' : ''}</small>${pct || (a.max_select > 0 && !a.multi) ? `<div class="al-meter"><i style="width:${pct}%"></i></div>` : ''}`}
    </div></a>`;
}

/* ---------------- chi tiết ---------------- */
function albumDetail(id) {
  if (id === 'moi') return albumNew();
  if (!AL.cur || AL.cur.id !== id) { AL.tab = 'anh'; AL.f = 'all'; AL.lsel = 'all'; AL.shown = 90; const c = (AL.list || []).find((x) => x.id === id); AL.cur = c ? { ...c, photos: null, picks: [] } : null; alLoadCur(id); }
  else if (Date.now() - AL.curAt > 30000) alLoadCur(id);
  const a = AL.cur;
  const head = `<div class="top" style="margin-bottom:10px"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:20px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a ? a.name || '' : 'Album')}</h1>${a && !a.missing && a.status !== 'draft' ? `<button class="ib" data-act="al-share" aria-label="Chia sẻ">${IC.share}</button>` : ''}</div>`;
  if (!a) return head + '<div class="empty" style="padding-top:20vh">Đang tải…</div>';
  if (a.missing) return head + '<div class="card"><div class="empty">Album đã bị xoá.</div></div>';
  return head + `<div class="seg al-tabs"><button class="${AL.tab === 'anh' ? 'on' : ''}" data-act="al-tab" data-v="anh">${IC.img}Ảnh</button><button class="${AL.tab === 'tt' ? 'on' : ''}" data-act="al-tab" data-v="tt">${IC.doc}Thông tin</button></div>` + (AL.tab === 'tt' ? alInfo(a) : alPhotos(a));
}
function alPickMap(a) {
  const m = new Map();
  for (const p of a.picks || []) {
    if (AL.lsel !== 'all' && p.list_id !== AL.lsel) continue;
    const o = m.get(p.file_id) || { pick: 0, later: 0, skip: 0, notes: [] };
    if (p.state) o[p.state]++; if (p.note) o.notes.push(p.note); m.set(p.file_id, o);
  }
  return m;
}
function alPhotos(a) {
  const s = a.s, due = alDue(a);
  const pct = a.max_select > 0 && !a.multi ? Math.min(100, Math.round(s.picked / a.max_select * 100)) : 0;
  const sent = s.lists.filter((l) => l.submitted_at).length;
  const acts = { submitted: [['editing', 'Bắt đầu hậu kỳ'], ['reopen', 'Cho khách chọn lại']], editing: [['delivered', 'Đã giao ảnh'], ['reopen', 'Cho khách chọn lại']], closed: [['reopen', 'Mở lại cho khách chọn']] }[a.status] || [];
  let h = `<div class="card al-sum" style="padding:0;overflow:hidden">
      <div class="al-cv" style="aspect-ratio:16/9">${a.cover_file ? alImg(a.cover_file, 900).replace('<img', `<img style="object-position:50% ${a.cover_y ?? 50}%"`) : ''}</div>
      <div style="padding:14px 16px 16px"><h2 style="margin:0;font-size:20px">${esc(a.name)}</h2>${a.client_name ? `<p class="hint" style="margin:2px 0 8px">${esc(a.client_name)}</p>` : ''}
        <div class="al-ln">${alChip(a.status)}<span>${num(a.photo_count)} ảnh</span>${due ? `<span class="${due.cls}">${due.t}</span>` : ''}</div>
        ${a.status === 'draft' ? `<p class="hint" style="margin:10px 0 0">${a.prep && a.prep.stage === 'error' ? '<span style="color:var(--red)">Chuẩn bị lỗi: ' + esc(a.prep.error || '') + '</span><br>Mở Solo trên máy tính → Album để thử lại.' : 'Đang chờ Solo trên máy tính lấy danh sách ảnh từ Drive (máy tính cần đang mở Solo). Xong là gửi link cho khách được.'}</p>`
          : `<p style="margin:12px 0 6px">Đã chọn <b>${num(s.picked)}${alMax(a)}</b></p>${a.max_select > 0 && !a.multi ? `<div class="al-meter big"><i style="width:${pct}%"></i></div>` : ''}
        <div class="al-2"><button class="btn ghost" data-act="al-codes" ${s.picked ? '' : 'disabled'}>${IC.check}Ds mã ảnh <b>${num(s.picked)}</b></button><button class="btn ghost" data-act="al-notes" ${s.notes ? '' : 'disabled'}>${IC.chat}Ghi chú <b>${num(s.notes)}</b></button></div>`}
        ${acts.length ? `<div class="al-2" style="margin-top:8px">${acts.map(([v, t], i) => `<button class="btn ${i ? 'ghost' : ''}" data-act="al-status" data-v="${v}">${t}</button>`).join('')}</div>` : ''}
      </div></div>`;
  if (a.status !== 'draft') h += `<div class="menu"><button data-act="al-lists">${IC.list}<span>Danh sách chọn<small>${num(s.lists.length)} danh sách · ${num(sent)} đã gửi</small></span>${CHEV}</button></div>`;
  if (!a.photos) return h + '<div class="empty">Đang tải ảnh…</div>';
  const pm = alPickMap(a);
  const has = (p, k) => { const o = pm.get(p.file_id); return o && o[k]; };
  const F = { all: a.photos, pick: a.photos.filter((p) => has(p, 'pick')), later: a.photos.filter((p) => has(p, 'later')), skip: a.photos.filter((p) => has(p, 'skip')) };
  const list = F[AL.f] || F.all, show = list.slice(0, AL.shown);
  const ch = (k, t) => `<button class="chip ${AL.f === k ? 'on' : ''}" data-act="al-ff" data-v="${k}">${t} ${num(F[k].length)}</button>`;
  h += `${AL.lsel !== 'all' ? `<p class="hint">Đang xem danh sách của <b>${esc((s.lists.find((l) => l.id === AL.lsel) || {}).name || 'khách')}</b> · <a href="#" data-act="al-lsel" data-v="all">xem tất cả</a></p>` : ''}
    <div class="chips">${ch('all', 'Tất cả')}${ch('pick', 'Khách đã chọn')}${ch('later', 'Chọn sau')}${ch('skip', 'Đã bỏ')}</div>
    ${show.length ? `<div class="al-grid">${show.map((p) => { const o = pm.get(p.file_id); return `<div class="al-ph ${o && o.pick ? 'pk' : ''}" data-act="al-view" data-v="${esc(p.file_id)}">${alImg(p.file_id, 400)}${o && o.pick ? `<i class="ok">${IC.check}</i>` : o && o.later ? '<em>Chọn sau</em>' : o && o.skip ? '<em class="gry">Bỏ</em>' : ''}${o && o.notes.length ? `<u>${IC.chat}</u>` : ''}</div>`; }).join('')}</div>` : '<div class="card"><div class="empty">Không có ảnh nào ở mục này.</div></div>'}
    ${list.length > show.length ? `<button class="btn ghost" data-act="al-more" style="margin-top:12px">Xem thêm ${num(Math.min(180, list.length - show.length))} ảnh</button>` : ''}`;
  return h;
}
function alInfo(a) {
  AL.form = AL.form && AL.form.id === a.id ? AL.form : { id: a.id, status: a.status, multi: a.multi, phone_lock: a.phone_lock, allow_download: a.allow_download, watermark: a.watermark };
  const F = AL.form;
  const most = Math.max(0, ...a.s.lists.map((l) => l.picked));
  const tg = (k, t, sub, dis) => `<button data-act="al-tg" data-v="${k}" ${dis ? 'disabled' : ''}>${'<span>' + t + (sub ? `<small>${sub}</small>` : '') + '</span>'}${alSw(F[k])}</button>`;
  return `<div class="card"><h3>Album</h3>
      <label class="f"><span>Tên album</span><input id="al-name" value="${esc(a.name)}" maxlength="120"></label>
      <label class="f"><span>Trạng thái</span></label><div class="chips wrap" style="margin:-8px 0 12px">${Object.entries(AL_ST).filter(([k]) => k !== 'draft' || a.status === 'draft').map(([k, v]) => `<button class="chip ${F.status === k ? 'on' : ''}" data-act="al-fst" data-v="${k}">${v}</button>`).join('')}</div>
      <label class="f" style="margin:0"><span>Ghi chú cho khách</span><textarea id="al-note" maxlength="255">${esc(a.note || '')}</textarea></label></div>
    <div class="card"><h3>Khách hàng</h3>
      <label class="f"><span>Tên khách hàng</span><input id="al-client" value="${esc(a.client_name || '')}" maxlength="120"></label>
      <label class="f" style="margin:0"><span>Số điện thoại khách</span><input id="al-phone" value="${esc(a.client_phone || '')}" inputmode="tel" maxlength="20"></label></div>
    <div class="menu">${tg('phone_lock', 'Khoá link bằng số điện thoại', 'Khách nhập đúng số mới xem được')}</div>
    <div class="card"><h3>Chọn & giao ảnh</h3>
      <label class="f"><span>Số ảnh khách được chọn${most ? ` (tối thiểu ${num(most)})` : ''}</span><input id="al-max" type="number" inputmode="numeric" min="${most}" value="${a.max_select}"></label>
      <label class="f" style="margin:0"><span>Số ngày giao ảnh (tính từ lúc khách gửi hậu kỳ)</span><input id="al-days" type="number" inputmode="numeric" min="0" value="${a.delivery_days}"></label></div>
    <div class="menu">${tg('multi', 'Nhiều người chọn ảnh riêng', 'Mỗi người nhập tên, có danh sách riêng')}${tg('allow_download', 'Cho phép khách tải ảnh', '')}${tg('watermark', 'Hiện chữ chìm (watermark)', 'Tên studio phủ lên ảnh khi khách xem')}</div>
    <div class="card"><h3>Thư mục Drive</h3>${(a.folders || []).map((f) => `<div class="row" style="padding:8px 0">${IC.drive}<div class="bd"><b>${esc(f.name)}</b><small>${num(f.count)} ảnh${f.anyone ? '' : ' · chưa chia sẻ link'}</small></div><a class="btn sm ghost" href="https://drive.google.com/drive/folders/${esc(f.id)}" target="_blank" rel="noopener">${IC.ext}</a></div>`).join('') || '<p class="hint">Chưa có thư mục.</p>'}
      <p class="hint" style="margin-bottom:0">Thêm thư mục hoặc cập nhật ảnh: dùng Solo trên máy tính → Album.</p></div>
    <button class="btn" data-act="al-save" id="al-go">Lưu thay đổi</button>
    <button class="link" style="color:var(--red)" data-act="al-del">Xoá album</button>`;
}

/* ---------------- tạo album ---------------- */
function albumNew() {
  ui.fm = 'al';
  AL.nf = AL.nf || { links: [''], download: false, watermark: true, multi: false };
  const N = AL.nf;
  return `<div class="top" style="margin-bottom:10px"><button class="ib" data-act="al-new-close" aria-label="Đóng">${IC.x}</button><h1 style="font-size:22px">Tạo album</h1></div>
    <div class="card"><h3>Thư mục Drive</h3><p class="sub">Dán link thư mục chứa ảnh (tối đa 5). Thư mục cần chia sẻ "Bất kỳ ai có đường liên kết"; nếu là thư mục của anh, Solo trên máy tính sẽ tự bật.</p>
      ${N.links.map((l, i) => `<label class="f"><span>Link thư mục ${i + 1}</span><input data-alnk="${i}" value="${esc(l)}" placeholder="https://drive.google.com/drive/folders/…" inputmode="url" autocomplete="off"></label>`).join('')}
      ${N.links.length < 5 ? '<button class="link" data-act="al-addlink" style="margin:0">+ Thêm thư mục Drive</button>' : ''}</div>
    <div class="card">
      <label class="f"><span>Tên album</span><input id="an-name" maxlength="120" placeholder="Ví dụ: Gia đình Hạnh"></label>
      <label class="f"><span>Lịch chụp (không bắt buộc)</span></label><button type="button" class="al-pick" data-act="an-bk"><span>${esc(alBkLabel(N.bk))}</span>${CHEV}</button>
      <label class="f"><span>Tên khách hàng</span><input id="an-client" maxlength="120"></label>
      <label class="f"><span>Số điện thoại khách</span><input id="an-phone" inputmode="tel" maxlength="20"></label>
      <label class="f"><span>Ghi chú cho khách</span><textarea id="an-note" maxlength="255"></textarea></label>
      <label class="f"><span>Số ảnh khách được chọn</span><input id="an-max" type="number" inputmode="numeric" value="30"></label>
      <label class="f" style="margin:0"><span>Số ngày giao ảnh</span><input id="an-days" type="number" inputmode="numeric" value="7"></label></div>
    <div class="menu"><button data-act="an-tg" data-v="download"><span>Cho phép khách tải ảnh</span>${alSw(N.download)}</button><button data-act="an-tg" data-v="watermark"><span>Hiện chữ chìm (watermark)</span>${alSw(N.watermark)}</button><button data-act="an-tg" data-v="multi"><span>Nhiều người chọn ảnh riêng</span>${alSw(N.multi)}</button></div>
    <button class="btn" data-act="an-save" id="an-go">Tạo album</button>
    <p class="hint">Sau khi tạo, Solo trên máy tính (đang mở) sẽ lấy danh sách ảnh trong vòng 1 phút. Xong là có link gửi khách.</p>`;
}
const alDriveId = (s) => { s = String(s || '').trim(); const m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(s) || /^([A-Za-z0-9_-]{15,})$/.exec(s); return m ? m[1] : null; };

/* ---------------- bảng trượt ---------------- */
// Tên miền "thân thiện": trang solochonanh.github.io chỉ chuyển khách sang album.html của app (link ngắn: /#<mã>)
const AL_FRIENDLY = 'https://solochonanh.github.io/';
function alLink(a) { const b = alBase(); return b === AL_FRIENDLY ? b + '#' + a.token : b + 'album.html#t=' + a.token; }
function alBase() { const d = load('solo.alDomain'); return d || APP_URL.replace(/[^/]*$/, ''); }
function alMsg(a) {
  const l = [`Chào ${a.client_name || 'bạn'}, mình gửi album "${a.name}" để bạn chọn ảnh nhé:`, alLink(a), ''];
  if (a.max_select > 0) l.push(`Bạn được chọn ${a.max_select} ảnh${a.multi ? ' mỗi người' : ''}.`);
  l.push('Bấm vào ảnh để xem lớn, nhấn Chọn ảnh ưng ý; chọn xong bấm "Gửi hậu kỳ" giúp mình.');
  if (a.phone_lock) l.push('Album cần nhập số điện thoại của bạn để mở.');
  return l.join('\n');
}
async function alCopy(t, msg) {
  try { await navigator.clipboard.writeText(t); } catch { const ta = document.createElement('textarea'); ta.value = t; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast(msg || 'Đã chép');
}
function alShareSheet() {
  const a = AL.cur;
  openSheet(`${shHead('Gửi album cho khách', esc(a.name))}
    <div class="al-link">${esc(alLink(a))}</div>
    <div class="btns" style="margin-top:12px"><button class="btn ghost" data-act="al-cp-link">${IC.copy}Chép link</button><button class="btn" data-act="al-cp-msg">${IC.chat}Chép lời nhắn</button></div>
    ${navigator.share ? `<button class="btn soft" style="margin-top:10px;width:100%" data-act="al-native">${IC.share}Chia sẻ qua Zalo, Messenger…</button>` : ''}
    <div class="menu" style="margin-top:14px"><button data-act="al-domain">${IC.globe}<span>Tên miền chia sẻ<small>${esc(alBase().replace(/^https?:\/\//, '').replace(/\/$/, ''))}</small></span>${CHEV}</button>
      <a href="${esc(alLink(a))}" target="_blank" rel="noopener">${IC.ext}<span>Mở thử trang khách</span>${CHEV}</a></div>`);
}
function alDomainSheet() {
  const def = APP_URL.replace(/[^/]*$/, ''), cur = alBase();
  const mine = load('solo.alDomains') || [];
  const row = (u, label, tag) => `<button data-act="al-dom-pick" data-v="${esc(u)}">${tag === 'def' ? IC.drive : IC.globe}<span>${esc(u.replace(/^https?:\/\//, '').replace(/\/$/, ''))}${tag === 'fr' ? ' <em class="al-tag">Thân thiện</em>' : ''}<small>${label}</small></span>${u === cur ? `<i style="color:var(--pri)">${IC.check}</i>` : ''}</button>`;
  openSheet(`${shHead('Chọn tên miền chia sẻ')}
    <div class="menu"><button data-act="al-dom-new">${IC.shield}<span>Tạo tên miền riêng của bạn<small>Link mang tên studio, ví dụ chonanh.tenstudio.vn</small></span>${CHEV}</button></div>
    <div class="menu" style="margin-top:10px">${row(def, 'Mặc định · địa chỉ app Solo', 'def')}${row(AL_FRIENDLY, 'Link ngắn, dễ nhớ với khách', 'fr')}${mine.filter((u) => u !== AL_FRIENDLY).map((u) => row(u, 'Tên miền riêng')).join('')}</div>
    <p class="hint">Tên miền riêng cần trỏ về solochonanh.github.io trước (làm một lần, xem hướng dẫn ở Solo trên máy tính → Album → nút chia sẻ).</p>`);
}
function alCodesSheet() {
  const a = AL.cur;
  AL.codes = AL.codes || { ...{ comma: true, space: false, line: false, ext: false }, ...(load('solo.alCodes') || {}) };
  const C = AL.codes;
  const ids = new Set(a.picks.filter((p) => p.state === 'pick' && (AL.lsel === 'all' || p.list_id === AL.lsel)).map((p) => p.file_id));
  const ph = (a.photos || []).filter((p) => ids.has(p.file_id));
  const sep = (C.comma ? ',' : '') + (C.space ? ' ' : '') + (C.line ? '\n' : '');
  const nm = (p) => (C.ext ? p.name : alStem(p.name));
  C.text = ph.map(nm).join(sep); C.n = ph.length;
  const folders = (a.folders || []).map((f) => ({ ...f, n: ph.filter((p) => p.folder_id === f.id).length })).filter((f) => f.n);
  const t = (k, label) => `<button class="chip ${C[k] ? 'on' : ''}" data-act="al-ct" data-v="${k}">${label}</button>`;
  openSheet(`${shHead('Copy mã ảnh', num(ph.length) + ' ảnh khách đã chọn')}
    <label class="f"><span>Dấu tách</span></label><div class="chips wrap" style="margin:-8px 0 4px">${t('comma', 'Dấu phẩy')}${t('space', 'Khoảng cách')}${t('line', 'Xuống dòng')}${t('ext', 'Đuôi file')}</div>
    <p class="hint" style="margin-top:0">Luôn giữ ít nhất một dấu tách.</p>
    ${folders.length > 1 ? `<div class="menu">${folders.map((f) => `<button data-act="al-cp-folder" data-v="${esc(f.id)}">${IC.drive}<span>${esc(f.name)}<small>${num(f.n)} mã</small></span>${IC.copy}</button>`).join('')}</div>` : ''}
    <div class="al-codes">${esc(C.text)}</div>
    <button class="btn" style="width:100%;margin-top:12px" data-act="al-cp-codes" ${ph.length ? '' : 'disabled'}>${IC.copy}Copy ${num(ph.length)} mã</button>`);
}
function alNotesSheet() {
  const a = AL.cur; const name = new Map((a.photos || []).map((p) => [p.file_id, p.name])); const ln = new Map(a.s.lists.map((l) => [l.id, l.name]));
  const notes = a.picks.filter((p) => p.note);
  openSheet(`${shHead('Ghi chú của khách', num(notes.length) + ' ghi chú')}
    <div class="rows">${notes.map((p) => `<div class="row" data-act="al-view" data-v="${esc(p.file_id)}"><div class="al-mini">${alImg(p.file_id, 160)}</div><div class="bd"><b>${esc(name.get(p.file_id) || p.file_id)}</b><small style="white-space:normal">${esc(p.note)}${a.multi ? ' · ' + esc(ln.get(p.list_id) || '') : ''}</small></div></div>`).join('')}</div>`);
}
function alListsSheet() {
  const a = AL.cur;
  openSheet(`${shHead('Danh sách chọn', num(a.s.lists.length) + ' danh sách')}
    ${a.s.lists.length ? `<div class="rows">${a.s.lists.map((l) => `<div class="row"><div class="bd" data-act="al-lsel" data-v="${esc(l.id)}"><b>${esc(l.name || a.client_name || 'Khách')}</b><small>${num(l.picked)}${a.max_select > 0 ? '/' + num(a.max_select) : ''} ảnh · ${l.submitted_at ? 'đã gửi ' + dmy(vnDay(l.submitted_at)) : 'đang chọn'}</small></div>${l.submitted_at ? `<button class="btn sm ghost" data-act="al-lreopen" data-v="${esc(l.id)}">Cho chọn lại</button>` : ''}</div>`).join('')}</div>` : '<div class="empty">Khách chưa mở album.</div>'}`);
}
function alViewer(fid) {
  const a = AL.cur, p = (a.photos || []).find((x) => x.file_id === fid); if (!p) return;
  const o = alPickMap(a).get(fid);
  openSheet(`${shHead(esc(p.name), o && o.pick ? 'Khách đã chọn' : o && o.later ? 'Chọn sau' : '')}
    <div class="al-big">${alImg(fid, 1400)}</div>
    ${o && o.notes.length ? `<div class="note" style="margin-top:10px">${o.notes.map(esc).join('<br>')}</div>` : ''}
    <div class="btns" style="margin-top:12px"><button class="btn ghost" data-act="al-cover" data-v="${esc(fid)}">Đặt làm ảnh bìa</button></div>`);
}

/* ---------------- lưu ---------------- */
async function alPatch(id, row, msg) {
  try { await upd('albums', id, row); if (msg) toast(msg); await alLoadCur(id); alLoad(); } catch (e) { toast(viErr(e), true); }
}
async function alReopen(id) {
  await req('PATCH', `/rest/v1/album_lists?album_id=eq.${encodeURIComponent(id)}`, { submitted_at: null }, { headers: { prefer: 'return=minimal' } });
  await alPatch(id, { status: 'choosing', submitted_at: null, due_at: null }, 'Khách có thể chọn lại (giữ nguyên ảnh đã chọn)');
}
async function alSave() {
  const a = AL.cur, F = AL.form, v = (s) => $(s).value.trim();
  const row = { name: v('#al-name'), note: v('#al-note') || null, client_name: v('#al-client') || null, client_phone: v('#al-phone') || null, max_select: Math.max(0, Math.round(+v('#al-max') || 0)), delivery_days: Math.max(0, Math.round(+v('#al-days') || 0)), multi: F.multi, phone_lock: F.phone_lock, allow_download: F.allow_download, watermark: F.watermark };
  if (!row.name) return toast('Nhập tên album', true);
  if (row.phone_lock && digits(row.client_phone).length < 8) return toast('Khoá link cần số điện thoại khách', true);
  const most = Math.max(0, ...a.s.lists.map((l) => l.picked));
  if (row.max_select > 0 && row.max_select < most) return toast(`Khách đã chọn ${most} ảnh, tối thiểu là ${most}`, true);
  const btn = $('#al-go'); btn.disabled = true;
  try {
    if (F.status !== a.status) {
      if (F.status === 'choosing' && ['submitted', 'editing', 'delivered', 'closed'].includes(a.status)) { await req('PATCH', `/rest/v1/album_lists?album_id=eq.${encodeURIComponent(a.id)}`, { submitted_at: null }, { headers: { prefer: 'return=minimal' } }); row.submitted_at = null; row.due_at = null; }
      row.status = F.status;
    }
    await upd('albums', a.id, row); AL.form = null; toast('Đã lưu'); await alLoadCur(a.id); alLoad();
  } catch (e) { toast(viErr(e), true); btn.disabled = false; }
}
async function alCreate() {
  const N = AL.nf, v = (s) => $(s).value.trim();
  $$('[data-alnk]').forEach((el) => { N.links[+el.dataset.alnk] = el.value.trim(); });
  const ids = []; for (const l of N.links.filter(Boolean)) { const id = alDriveId(l); if (!id) return toast('Link chưa đúng: ' + l.slice(0, 40), true); if (!ids.includes(id)) ids.push(id); }
  if (!ids.length) return toast('Dán ít nhất một link thư mục Drive', true);
  const name = v('#an-name'); if (!name) return toast('Nhập tên album', true);
  const row = { name, client_name: v('#an-client') || null, client_phone: v('#an-phone') || null, booking_id: N.bk || null, note: v('#an-note') || null, max_select: Math.max(0, Math.round(+v('#an-max') || 0)), delivery_days: Math.max(0, Math.round(+v('#an-days') || 0)), allow_download: N.download, watermark: N.watermark, multi: N.multi, status: 'draft', prep: { sources: ids.map((id) => ({ type: 'drive', id, share: true })), stage: 'queued', from: 'phone' } };
  const btn = $('#an-go'); btn.disabled = true;
  try { const a = await ins('albums', row); AL.nf = null; ui.fm = null; toast('Đã tạo album'); await alLoad(); location.replace('#/album/' + a.id); }
  catch (e) { toast(viErr(e), true); btn.disabled = false; }
}

Object.assign(ACT, {
  'al-f': (el) => { AL[el.dataset.k] = el.dataset.v; render(); },
  'al-tab': (el) => { AL.tab = el.dataset.v; AL.form = null; render(); },
  'al-ff': (el) => { AL.f = el.dataset.v; AL.shown = 90; render(); },
  'al-more': () => { AL.shown += 180; render(); },
  'al-share': () => alShareSheet(),
  'al-cp-link': () => alCopy(alLink(AL.cur), 'Đã chép link album'),
  'al-cp-msg': () => alCopy(alMsg(AL.cur), 'Đã chép lời nhắn kèm link'),
  'al-native': async () => { try { await navigator.share({ title: AL.cur.name, text: alMsg(AL.cur).replace(alLink(AL.cur), '').trim(), url: alLink(AL.cur) }); } catch { /* huỷ */ } },
  'al-domain': () => alDomainSheet(),
  'al-dom-pick': (el) => { const def = APP_URL.replace(/[^/]*$/, ''); save('solo.alDomain', el.dataset.v === def ? null : el.dataset.v); toast('Đã đổi tên miền chia sẻ'); alShareSheet(); },
  'al-dom-new': () => openSheet(`${shHead('Tên miền riêng của bạn')}<label class="f"><span>Tên miền</span><input id="al-dom-in" placeholder="chonanh.tenstudio.vn" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <p class="hint">Cần làm một lần: tạo bản ghi CNAME trỏ về <b>solochonanh.github.io</b> ở nơi mua tên miền, rồi thêm tên miền vào kho solochonanh.github.io trên GitHub (Settings → Pages → Custom domain).</p>
    <div class="btns"><button class="btn ghost" data-act="al-domain">Quay lại</button><button class="btn" data-act="al-dom-add">Thêm</button></div>`),
  'al-dom-add': () => {
    let s = $('#al-dom-in').value.trim().toLowerCase(); if (!s) return toast('Nhập tên miền', true);
    s = s.replace(/^https?:\/\//, '').replace(/\/album\.html.*$/, '').replace(/\/+$/, '');
    if (!/^[a-z0-9.-]+\.[a-z]{2,}(\/[\w./-]*)?$/.test(s)) return toast('Tên miền chưa đúng, ví dụ chonanh.tenstudio.vn', true);
    const u = 'https://' + s + '/'; const mine = load('solo.alDomains') || []; if (!mine.includes(u)) mine.push(u);
    save('solo.alDomains', mine.slice(-5)); save('solo.alDomain', u); toast('Đã thêm và chọn tên miền'); alDomainSheet();
  },
  'al-codes': () => { AL.codes = null; alCodesSheet(); },
  'al-ct': (el) => { const C = AL.codes, k = el.dataset.v; C[k] = !C[k]; if (!C.comma && !C.space && !C.line) C[k] = true; save('solo.alCodes', { comma: C.comma, space: C.space, line: C.line, ext: C.ext }); alCodesSheet(); },
  'al-cp-codes': () => alCopy(AL.codes.text, `Đã copy ${num(AL.codes.n)} mã`),
  'al-cp-folder': (el) => {
    const a = AL.cur, C = AL.codes, sep = (C.comma ? ',' : '') + (C.space ? ' ' : '') + (C.line ? '\n' : '');
    const ids = new Set(a.picks.filter((p) => p.state === 'pick' && (AL.lsel === 'all' || p.list_id === AL.lsel)).map((p) => p.file_id));
    const ph = a.photos.filter((p) => ids.has(p.file_id) && p.folder_id === el.dataset.v);
    alCopy(ph.map((p) => (C.ext ? p.name : alStem(p.name))).join(sep), `Đã copy ${num(ph.length)} mã`);
  },
  'al-notes': () => alNotesSheet(),
  'al-lists': () => alListsSheet(),
  'al-lsel': (el) => { AL.lsel = el.dataset.v; closeSheet(); render(); },
  'al-lreopen': async (el) => {
    try { await req('PATCH', `/rest/v1/album_lists?id=eq.${encodeURIComponent(el.dataset.v)}`, { submitted_at: null }, { headers: { prefer: 'return=minimal' } }); if (AL.cur.status === 'submitted') await upd('albums', AL.cur.id, { status: 'choosing' }); closeSheet(); toast('Người này có thể chọn lại'); await alLoadCur(AL.cur.id); }
    catch (e) { toast(viErr(e), true); }
  },
  'al-view': (el) => alViewer(el.dataset.v),
  'al-cover': (el) => { closeSheet(); alPatch(AL.cur.id, { cover_file: el.dataset.v }, 'Đã đặt làm ảnh bìa'); },
  'al-status': (el) => (el.dataset.v === 'reopen' ? alReopen(AL.cur.id) : alPatch(AL.cur.id, { status: el.dataset.v }, AL_ST[el.dataset.v])),
  'al-tg': (el) => { const k = el.dataset.v; AL.form[k] = !AL.form[k]; el.querySelector('.sw').classList.toggle('on', AL.form[k]); },
  'al-fst': (el) => { AL.form.status = el.dataset.v; $$('[data-act="al-fst"]').forEach((b) => b.classList.toggle('on', b === el)); },
  'al-save': () => alSave(),
  'al-del': () => confirmSheet('Xoá album này?', 'Xoá album và lựa chọn của khách; link gửi khách sẽ không mở được nữa. Ảnh trên Drive không bị xoá.', 'Xoá album', 'al-del-go', AL.cur.id),
  'al-del-go': async (el) => { try { await del('albums', el.dataset.v); closeSheet(); AL.cur = null; toast('Đã xoá album'); await alLoad(); location.replace('#/album'); } catch (e) { toast(viErr(e), true); } },
  'al-addlink': () => { $$('[data-alnk]').forEach((el) => { AL.nf.links[+el.dataset.alnk] = el.value.trim(); }); AL.nf.links.push(''); render(); },
  'an-tg': (el) => { const k = el.dataset.v; AL.nf[k] = !AL.nf[k]; el.querySelector('.sw').classList.toggle('on', AL.nf[k]); },
  'an-save': () => alCreate(),
  'al-new-close': () => { AL.nf = null; ui.fm = null; if (history.length > 1) history.back(); else go('#/album'); },
});
// Chọn lịch chụp: bảng trượt gọn có ô tìm (thay ô chọn mặc định của Android, vốn chữ to chiếm cả màn hình)
const alBkName = (b) => { const c = X.cli.get(b.client_id); return (c && c.full_name) || b.title || '#' + b.code; };
const alBkLabel = (id) => { const b = id && X.bk.get(id); return b ? dmy(vnDay(b.shoot_start)) + ' · ' + alBkName(b) : '— Không liên kết —'; };
function alBkRows(q) {
  const f = fold(q).trim();
  const all = (D.bookings || []).filter((b) => b.status !== 'cancelled').slice().sort((x, y) => y.shoot_start.localeCompare(x.shoot_start));
  const list = (f ? all.filter((b) => fold(alBkName(b) + ' ' + (b.title || '') + ' ' + b.code + ' ' + dmy(vnDay(b.shoot_start))).includes(f)) : all).slice(0, 80);
  const cur = AL.nf && AL.nf.bk, t = today();
  const row = (id, name, sub) => `<button class="al-bk ${cur === id || (!cur && !id) ? 'on' : ''}" data-act="an-bk-pick" data-v="${esc(id)}"><span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${cur === id || (!cur && !id) ? IC.check : ''}</button>`;
  return (f ? '' : row('', 'Không liên kết', '')) + list.map((b) => { const d = vnDay(b.shoot_start); return row(b.id, alBkName(b), dmy(d) + (d === t ? ' · hôm nay' : d > t ? ' · sắp tới' : '') + (b.title && b.title !== alBkName(b) ? ' · ' + b.title : '')); }).join('')
    + (list.length ? '' : '<div class="empty" style="padding:24px 0">Không thấy lịch chụp nào.</div>');
}
document.addEventListener('input', (e) => { if (e.target.id === 'al-bk-q') $('#al-bks').innerHTML = alBkRows(e.target.value); });
Object.assign(ACT, {
  'an-bk': () => openSheet(`${shHead('Chọn lịch chụp')}<input id="al-bk-q" class="al-bk-q" placeholder="Tìm tên khách, ngày…" autocomplete="off"><div class="al-bks" id="al-bks">${alBkRows('')}</div>`),
  'an-bk-pick': (el) => {
    const id = el.dataset.v || null; AL.nf.bk = id; closeSheet();
    const btn = $('[data-act="an-bk"] span'); if (btn) btn.textContent = alBkLabel(id);
    const b = id && X.bk.get(id); if (!b) return; const c = X.cli.get(b.client_id);
    const set = (s, val) => { const x = $(s); if (x && !x.value && val) x.value = val; };
    set('#an-client', c && c.full_name); set('#an-phone', c && c.phone); set('#an-name', [b.title || (c && c.full_name), dmy(vnDay(b.shoot_start)).slice(0, 5)].filter(Boolean).join(' '));
  },
});
// app.js có thể đã vẽ màn hình trước khi file này nạp xong
if (route()[0] === 'album' && typeof D !== 'undefined' && D) render();
