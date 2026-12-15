'use strict';
// Solo Studio trên điện thoại. Đọc/ghi thẳng vào kho dữ liệu trên mây (Supabase);
// Solo trên máy tính tự kéo về sau vài giây. Đăng nhập bằng Google (PKCE).

const CFG = window.SOLO_CFG;
const TZ = 'Asia/Ho_Chi_Minh';
const K = { ses: 'solo.ses2', data: 'solo.data2', hide: 'solo.hide', pkce: 'solo.pkce' };
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => (v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)));
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const APP_URL = location.origin + location.pathname;
const VERSION = '1.8';

let ses = load(K.ses), D = null, X = null, hide = localStorage.getItem(K.hide) === '1';
let loading = null;
const ui = { cal: 'lich', month: null, day: null, lq: '', lt: 'sap', kq: '', fm: null };

// ---------------- định dạng ----------------
const fNum = new Intl.NumberFormat('vi-VN');
const num = (n) => fNum.format(Math.round(n || 0));
const money = (n) => (hide ? '••••••' : num(n) + ' ₫');
const short = (n) => { if (hide) return '•••'; const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + 'tr' : a >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n); };
const fDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const fTime = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const vnDay = (t) => fDay.format(new Date(t));                 // 'YYYY-MM-DD' theo giờ Việt Nam
const time = (t) => fTime.format(new Date(t));
const today = () => vnDay(Date.now());
const dmy = (d) => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
const addDays = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
const wd = (d) => new Date(d + 'T00:00:00Z').getUTCDay();      // 0 = CN
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WDL = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const dayLong = (d) => WDL[wd(d)] + ', ' + dmy(d);
const dayShort = (d) => WD[wd(d)] + ' · ' + d.slice(8, 10) + '/' + d.slice(5, 7);
const toIso = (d, hm) => new Date(`${d}T${hm}:00+07:00`).toISOString();
const startOf = (d) => toIso(d, '00:00');
const daysTo = (d) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 864e5);
const addMonth = (m, n) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
const monthName = (m) => 'Tháng ' + Number(m.slice(5, 7)) + ', ' + m.slice(0, 4);
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const digits = (s) => String(s || '').replace(/\D/g, '');
const telOf = (p) => String(p || '').replace(/[^\d+]/g, '');
const parseMoney = (s) => Number(digits(s)) || 0;
const STATUS = { pending: 'Chờ xác nhận', scheduled: 'Sắp chụp', completed: 'Hoàn thành', cancelled: 'Đã huỷ' };
const PLACE = { studio: 'Tại studio', outdoor: 'Ngoại cảnh', client_home: 'Tại nhà khách', other: 'Khác' };
const KIND = { deposit: 'Đặt cọc', installment: 'Thanh toán đợt', final: 'Tất toán', refund: 'Hoàn tiền' };
const METHOD = { transfer: 'Chuyển khoản', cash: 'Tiền mặt', other: 'Khác' };
const TAG = { new: 'Khách mới', regular: 'Khách quen', vip: 'VIP' };
const TYPES = ['Cưới', 'Ăn hỏi', 'Pre-wedding', 'Kỷ yếu', 'Tốt nghiệp', 'Chân dung', 'Gia đình', 'Em bé', 'Sự kiện', 'Sản phẩm'];
const st = (s) => `<span class="st ${esc(s)}">${esc(STATUS[s] || s)}</span>`;
const I = (p) => `<svg viewBox="0 0 24 24">${p}</svg>`;
const IC = {
  back: I('<path d="m15 18-6-6 6-6"/>'), next: I('<path d="m9 18 6-6-6-6"/>'), x: I('<path d="M18 6 6 18M6 6l12 12"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'), check: I('<path d="M20 6 9 17l-5-5"/>'),
  cam: I('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>'),
  clock: I('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
  cal: I('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  img: I('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'),
  list: I('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
  user: I('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  users: I('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
  pin: I('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'),
  note: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  tagI: I('<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>'),
  wallet: I('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),
  money: I('<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),
  phone: I('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>'),
  chat: I('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  eye: I('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: I('<path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M2 2l20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  reload: I('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>'),
  out: I('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
  search: I('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  studio: I('<path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M10 12h.01"/>'),
  tree: I('<path d="M12 22v-7M9 9l3-6 3 6M7 15l5-8 5 8z"/>'),
  home: I('<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>'),
  layers: I('<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>'),
  trash: I('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
  edit: I('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  receipt: I('<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  gear: I('<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
  palette: I('<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2a10 10 0 0 0 0 20 1.7 1.7 0 0 0 1.7-1.7c0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.7 1.7 0 0 1 1.7-1.7h2A5.6 5.6 0 0 0 22 11c0-5-4.5-9-10-9z"/>'),
  bank: I('<path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"/>'),
  box: I('<path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>'),
  sunMoon: I('<path d="M12 8a2.8 2.8 0 0 0 4 4"/><path d="M12 3v1M12 20v1M3 12h1M20 12h1M5.6 5.6l.7.7M17.7 17.7l.7.7M5.6 18.4l.7-.7"/><circle cx="12" cy="12" r="4"/>'),
  info: I('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'),
  book: I('<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>'),
  history: I('<path d="M3 12a9 9 0 1 0 9-9 9.8 9.8 0 0 0-6.7 2.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>'),
  shield: I('<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.7 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>'),
  doc: I('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>'),
  db: I('<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>'),
  building: I('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>'),
  sheet: I('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
  lang: I('<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>'),
  ext: I('<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
  download: I('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
  phone2: I('<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>'),
  bell: I('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
  google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>',
};

// ---------------- Supabase ----------------
async function req(method, path, body, opt = {}) {
  const h = { apikey: CFG.key, ...(opt.headers || {}) };
  if (opt.auth !== false) h.authorization = 'Bearer ' + (await token());
  if (body !== undefined) h['content-type'] = 'application/json';
  let r;
  try { r = await fetch(CFG.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' }); }
  catch { throw new Error(navigator.onLine === false ? 'Không có mạng' : 'Không kết nối được máy chủ'); }
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { j = txt; }
  if (!r.ok) {
    const e = new Error((j && (j.error_description || j.message || j.msg || j.error)) || 'Lỗi ' + r.status);
    e.status = r.status; e.code = j && j.code; throw e;
  }
  return j;
}
function setSes(d) {
  ses = { at: d.access_token, rt: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, email: (d.user && d.user.email) || (ses && ses.email) || '', name: (d.user && d.user.user_metadata && (d.user.user_metadata.full_name || d.user.user_metadata.name)) || (ses && ses.name) || '',
    pic: (d.user && d.user.user_metadata && (d.user.user_metadata.avatar_url || d.user.user_metadata.picture)) || (ses && ses.pic) || '' };
  save(K.ses, ses);
}
let refreshing = null;
async function token() {
  if (!ses) throw Object.assign(new Error('Chưa đăng nhập'), { login: true });
  if (ses.exp - Date.now() > 60000) return ses.at;
  refreshing ||= req('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.rt }, { auth: false })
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
const ins = async (t, row) => (await req('POST', `/rest/v1/${t}`, row, { headers: { prefer: 'return=representation' } }))[0];
const upd = async (t, id, row) => (await req('PATCH', `/rest/v1/${t}?id=eq.${encodeURIComponent(id)}`, row, { headers: { prefer: 'return=representation' } }))[0];
const del = (t, id) => req('DELETE', `/rest/v1/${t}?id=eq.${encodeURIComponent(id)}`, undefined, { headers: { prefer: 'return=minimal' } });

function viErr(e) {
  const m = String((e && e.message) || e);
  if (/clients_phone_key/.test(m)) return 'Số điện thoại này đã có khách khác dùng';
  if (/bookings_code_key/.test(m)) return 'Trùng mã lịch, thử lại';
  if (/foreign key|violates foreign/i.test(m)) return 'Còn dữ liệu liên quan nên chưa xoá được';
  if (/row-level security|permission denied/i.test(m)) return 'Tài khoản chưa được cấp quyền';
  return m;
}

async function fetchData() {
  const [profile, packages, clients, bookings, payments, expenses] = await Promise.all([
    req('GET', '/rest/v1/profile_settings?select=brand_name,photographer_name,phone,email,facebook_url,instagram_url,bank_bin,bank_name,bank_account_no,bank_account_name,default_deposit_pct,expense_categories,confirmation_terms'),
    all('service_packages', 'id,name,description,price,included_photos,extra_photo_price,duration_minutes,is_active,sort_order', 'sort_order,name'),
    all('clients', 'id,full_name,phone,zalo_phone,tag,social_url,notes,created_at', 'id'),
    all('bookings', 'id,code,client_id,package_id,title,status,shoot_start,shoot_end,location_type,location_note,delivery_deadline,package_name,package_price,included_photos,extra_charges,extra_photos_count,extra_photo_price,discount,total_amount,deposit_required,notes,completed_at,created_at,updated_at', 'shoot_start'),
    all('payments', 'id,booking_id,kind,amount,method,paid_at,note,created_at', 'paid_at'),
    all('expenses', 'id,booking_id,category,amount,spent_on,note,created_at', 'spent_on'),
  ]);
  const p = profile[0] || {};
  const d = { at: Date.now(), profile: p, brand: p.brand_name || 'Solo Studio', who: p.photographer_name || '', depPct: p.default_deposit_pct ?? 30, cats: p.expense_categories || [], packages, clients, bookings, payments, expenses };
  save(K.data, d);
  return d;
}

// ---------------- dữ liệu dẫn xuất ----------------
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
const live = (b) => b.status !== 'cancelled';

// ---------------- khung ----------------
function bar(text, err) { const b = $('#bar'); b.hidden = !text; b.textContent = text || ''; b.className = err ? 'err' : ''; }
let toastT = 0;
function toast(t, err) { const el = $('#toast'); el.textContent = t; el.className = err ? 'err' : ''; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, err ? 4500 : 2600); }
function ago(t) { const s = Math.round((Date.now() - t) / 1000); if (s < 60) return 'vừa xong'; if (s < 3600) return Math.floor(s / 60) + ' phút trước'; if (s < 86400) return Math.floor(s / 3600) + ' giờ trước'; return new Date(t).toLocaleString('vi-VN'); }
const route = () => (location.hash.replace(/^#\/?/, '') || 'tong-quan').split('/');
const go = (h) => { if (location.hash === h) render(); else location.hash = h; };

async function refresh(silent) {
  if (!ses) return render();
  if (loading) return loading;
  const rb = $('#rl'); if (rb) rb.classList.add('spin');
  loading = (async () => {
    try { D = await fetchData(); index(D); bar(''); }
    catch (e) {
      if (e.login) { bar(''); D = null; return render(); }
      bar(e.message + (D ? ' · đang xem bản lưu ' + ago(D.at) : ''), true);
    } finally { loading = null; }
    if (!ui.fm || !$('#view').contains(document.activeElement) || document.activeElement === document.body) render();
  })();
  if (!silent) return loading;
}

function render() {
  closeSheet(true);
  const parts = route();
  if (!ses) { document.body.className = 'bare'; return loginView(); }
  const bare = ['tao', 'sua'].includes(parts[0]);
  document.body.className = bare ? 'bare' : '';
  const tab = { 'tong-quan': 'tong-quan', lich: 'lich', khach: 'khach', album: 'album', them: 'them', 'tai-chinh': 'them', 'cai-dat': 'them', 'nhat-ky': 'them', 'huong-dan': 'them', 'phap-ly': 'them' }[parts[0]] || '';
  for (const a of $$('#tabs a')) a.classList.toggle('on', a.dataset.t === tab);
  $('#fab').hidden = !(parts.length === 1 && (parts[0] === 'tong-quan' || parts[0] === 'lich'));
  if (!D) { $('#view').innerHTML = '<div class="empty" style="padding-top:40vh">Đang tải dữ liệu…</div>'; return; }
  const v = {
    'tong-quan': overview, lich: parts[1] ? bookingDetail : calendar, khach: parts[1] ? clientDetail : clientList, album: typeof albumList !== 'function' ? () => '<div class="empty" style="padding-top:30vh">Đang tải…</div>' : parts[1] ? albumDetail : albumList,
    them: more, 'tai-chinh': finance, tao: wizard, sua: wizard, 'khach-moi': clientForm, 'khach-sua': clientForm, 'cai-dat': settings, 'nhat-ky': activityLog, 'huong-dan': guide, 'phap-ly': legal,
  }[parts[0]] || overview;
  const keepY = render.last === location.hash ? scrollY : 0;
  $('#view').innerHTML = v(parts[1], parts[0]);
  render.last = location.hash;
  scrollTo(0, keepY);
  const af = $('[autofocus]'); if (af && !af.value) af.focus();
  for (const on of $$('.chips:not(.wrap) .on')) { const p = on.parentElement; p.scrollLeft = on.offsetLeft - p.offsetLeft - 16; }
}

// ---------------- đăng nhập ----------------
const b64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function googleLogin() {
  const v = b64u(crypto.getRandomValues(new Uint8Array(48)));
  const ch = b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
  localStorage.setItem(K.pkce, v);
  location.href = `${CFG.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(APP_URL)}&code_challenge=${ch}&code_challenge_method=s256`;
}
let loginMsg = '';
function loginView() {
  $('#fab').hidden = true;
  $('#view').innerHTML = `<div class="login">
    <div class="logo">Solo Studio</div>
    <h1>Chào mừng trở lại</h1>
    <p>Đăng nhập bằng tài khoản Google đã dùng ở Solo trên máy tính. Lịch chụp, khách hàng và thu chi sẽ hiện ngay.</p>
    <button class="gbtn" data-act="google">${IC.google}Tiếp tục với Google</button>
    <div class="msg" id="lm">${esc(loginMsg)}</div>
  </div>`;
}
async function afterLogin() {
  const mem = await req('GET', '/rest/v1/solo_members?select=user_id');
  if (!Array.isArray(mem) || !mem.length) {
    const em = ses.email;
    try { await req('POST', '/auth/v1/logout', {}); } catch {}
    ses = null; save(K.ses, null);
    loginMsg = `Tài khoản ${em} chưa được cấp quyền dùng dữ liệu Solo. Hãy đăng nhập đúng tài khoản Google đã dùng trên máy tính.`;
    return false;
  }
  return true;
}
async function finishOAuth() {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  const err = q.get('error_description') || h.get('error_description') || q.get('error') || h.get('error');
  const code = q.get('code');
  if (!err && !code) return;
  history.replaceState(null, '', location.pathname + '#/tong-quan');
  if (err) { loginMsg = /signup|sign up|not allowed/i.test(err) ? 'Tài khoản Google này chưa được phép dùng Solo.' : err; return; }
  const v = localStorage.getItem(K.pkce); localStorage.removeItem(K.pkce);
  if (!v) { loginMsg = 'Lượt đăng nhập bị gián đoạn, bấm lại "Tiếp tục với Google".'; return; }
  try {
    setSes(await req('POST', '/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: v }, { auth: false }));
    await afterLogin();
  } catch (e) { ses = null; save(K.ses, null); loginMsg = viErr(e); }
}

// ---------------- Tổng quan ----------------
function bookingRow(b, opt = {}) {
  const c = X.cli.get(b.client_id) || {};
  const sub = [b.title, b.location_note || PLACE[b.location_type]].filter(Boolean).join(' · ');
  const right = opt.due != null ? `<div class="rt bad">${money(opt.due)}<small>còn nợ</small></div>`
    : opt.right != null ? opt.right : (b.total_amount ? `<div class="rt">${short(b.total_amount)}</div>` : '');
  return `<a class="row" href="#/lich/${esc(b.id)}"><div class="tm">${opt.date ? `${b.shoot_start ? vnDay(b.shoot_start).slice(8, 10) + '/' + vnDay(b.shoot_start).slice(5, 7) : ''}<small>${time(b.shoot_start)}</small>` : `${time(b.shoot_start)}${b.shoot_end ? `<small>${time(b.shoot_end)}</small>` : ''}`}</div>
    <i class="dot ${esc(b.status)}"></i><div class="bd"><b>${esc(c.full_name || '—')}</b><small>${esc(sub || STATUS[b.status])}</small></div>${right}</a>`;
}
function monthNums(m) {
  let revenue = 0, expense = 0;
  for (const p of D.payments) if (vnDay(p.paid_at).slice(0, 7) === m) revenue += p.kind === 'refund' ? -p.amount : p.amount;
  for (const e of D.expenses) if (e.spent_on.slice(0, 7) === m) expense += e.amount;
  return { revenue, expense, profit: revenue - expense };
}
function overview() {
  const t = today(), tm = addDays(t, 1), m = t.slice(0, 7), nowIso = new Date().toISOString();
  const on = (d) => D.bookings.filter((b) => live(b) && vnDay(b.shoot_start) === d).sort((a, b) => a.shoot_start.localeCompare(b.shoot_start));
  const todays = on(t), tomorrow = on(tm);
  const pend = D.bookings.filter((b) => b.status === 'pending' && b.shoot_start >= startOf(t));
  const week = D.bookings.filter((b) => live(b) && b.shoot_start >= nowIso && b.shoot_start < startOf(addDays(t, 7)));
  const dl = D.bookings.filter((b) => b.delivery_deadline && (b.status === 'pending' || b.status === 'scheduled') && daysTo(b.delivery_deadline) <= 7)
    .sort((a, b) => a.delivery_deadline.localeCompare(b.delivery_deadline));
  const n = monthNums(m);
  const debts = D.bookings.filter((b) => b.status !== 'pending' && b.status !== 'cancelled' && X.due(b) > 0);
  const debt = debts.reduce((s, b) => s + X.due(b), 0);
  const hr = +time(Date.now()).slice(0, 2);
  const greet = hr < 11 ? 'Chào buổi sáng' : hr < 14 ? 'Chào buổi trưa' : hr < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const name = D.who || (ses.name || '').split(' ').slice(-2).join(' ');
  let h = `<div class="top"><span class="chip-brand">${IC.studio}${esc(D.brand)}</span><span style="flex:1"></span>
      <button class="ib" data-act="eye" aria-label="Ẩn hoặc hiện số tiền">${hide ? IC.eyeOff : IC.eye}</button>
      <button class="ib" id="rl" data-act="reload" aria-label="Tải lại">${IC.reload}</button></div>
    <div class="hello"><h2>${greet}${name ? ', ' + esc(name) : ''} 👋</h2><p>Hôm nay <b>${dayLong(t)}</b></p></div>
    <div class="stats">
      <a class="sc" href="#/lich" data-act="cal-today"><i class="ic v">${IC.cam}</i><div><b>${todays.length}</b><span>Buổi hôm nay</span></div></a>
      <a class="sc" href="#/lich" data-act="cal-list"><i class="ic o">${IC.clock}</i><div><b>${pend.length}</b><span>Chờ xác nhận</span></div></a>
      <a class="sc" href="#/lich" data-act="cal-list"><i class="ic s">${IC.layers}</i><div><b>${week.length}</b><span>Sắp chụp 7 ngày</span></div></a>
      <a class="sc" href="#deadline"><i class="ic g">${IC.img}</i><div><b>${dl.length}</b><span>Hạn giao ảnh</span></div></a>
    </div>
    <div class="card"><h3>${monthName(m)}<a href="#/tai-chinh">Thu – chi</a></h3><p class="sub">Tiền đã thu trong tháng</p>
      <div class="money-grid">
        <div><span>Đã thu</span><b class="ok">${money(n.revenue)}</b></div>
        <div><span>Chi phí</span><b>${money(n.expense)}</b></div>
        <div><span>Thực nhận</span><b class="${n.profit < 0 ? 'bad' : ''}">${money(n.profit)}</b></div>
        <div><span>Khách còn nợ</span><b class="${debt > 0 ? 'bad' : ''}">${money(debt)}</b></div>
      </div></div>
    <div class="card"><h3>Lịch hôm nay<a href="#/lich" data-act="cal-list">Xem tất cả</a></h3><p class="sub">${todays.length} buổi · ${todays.filter((b) => b.status === 'pending').length} chờ xác nhận</p>
      ${todays.length ? `<div class="rows">${todays.map((b) => bookingRow(b)).join('')}</div>` : `<div class="empty"><b>Không có buổi chụp nào hôm nay</b></div>`}
      <div class="day">Ngày mai · ${dayShort(tm)}<small>${tomorrow.length} buổi</small></div>
      ${tomorrow.length ? `<div class="rows">${tomorrow.map((b) => bookingRow(b)).join('')}</div>` : '<p class="sub" style="margin:0">Chưa có buổi chụp nào.</p>'}
    </div>
    <div class="card" id="deadline"><h3>Hạn giao ảnh</h3><p class="sub">${dl.length} lịch tới hạn trong 7 ngày · trễ hạn xếp trước</p>
      ${dl.length ? `<div class="rows">${dl.map((b) => { const k = daysTo(b.delivery_deadline); return bookingRow(b, { date: true, right: `<div class="rt ${k < 0 ? 'bad' : ''}">${dmy(b.delivery_deadline).slice(0, 5)}<small>${k < 0 ? 'trễ ' + -k + ' ngày' : k === 0 ? 'hôm nay' : 'còn ' + k + ' ngày'}</small></div>` }); }).join('')}</div>`
        : '<div class="empty"><b>Không có lịch nào tới hạn</b>Lịch đã giao xong hoặc chưa đặt hạn giao ảnh.</div>'}
    </div>`;
  if (debts.length) h += `<div class="card"><h3>Khách còn nợ</h3><p class="sub">${debts.length} lịch · ${money(debt)}</p><div class="rows">${debts.sort((a, b) => a.shoot_start.localeCompare(b.shoot_start)).map((b) => bookingRow(b, { date: true, due: X.due(b) })).join('')}</div></div>`;
  h += `<div class="foot">Cập nhật ${ago(D.at)} · tự đồng bộ với Solo trên máy tính</div>`;
  return h;
}

// ---------------- Lịch hẹn ----------------
function calendar() {
  const m = ui.month || today().slice(0, 7);
  const inMonth = D.bookings.filter((b) => live(b) && vnDay(b.shoot_start).slice(0, 7) === m);
  let h = `<div class="top"><h1>Lịch hẹn<small>${monthName(m)} · ${inMonth.length} buổi</small></h1>
      <button class="ib" id="rl" data-act="reload" aria-label="Tải lại">${IC.reload}</button></div>
    <div class="seg"><button data-act="cal-mode" data-v="lich" class="${ui.cal === 'lich' ? 'on' : ''}">${IC.cal}Lịch</button><button data-act="cal-mode" data-v="ds" class="${ui.cal === 'ds' ? 'on' : ''}">${IC.list}Danh sách</button></div>`;
  if (ui.cal === 'ds') {
    return h + `<div class="seg"><button data-act="lt" data-v="sap" class="${ui.lt === 'sap' ? 'on' : ''}">Sắp tới</button><button data-act="lt" data-v="qua" class="${ui.lt === 'qua' ? 'on' : ''}">Đã qua</button><button data-act="lt" data-v="huy" class="${ui.lt === 'huy' ? 'on' : ''}">Đã huỷ</button></div>
      <input class="q" id="lq" type="search" placeholder="Tìm tên khách, số điện thoại, mã lịch…" value="${esc(ui.lq)}" data-in="lq"><div id="res">${listResults()}</div>`;
  }
  const first = m + '-01', lead = (wd(first) + 6) % 7;
  const start = addDays(first, -lead);
  const byDay = new Map();
  for (const b of D.bookings) { if (b.status === 'cancelled') continue; const d = vnDay(b.shoot_start); (byDay.get(d) || byDay.set(d, []).get(d)).push(b); }
  const sel = ui.day && ui.day.slice(0, 7) === m ? ui.day : (today().slice(0, 7) === m ? today() : null);
  h += `<div class="mnav"><button class="ib" data-act="month" data-v="-1" aria-label="Tháng trước">${IC.back}</button><b>${monthName(m)}</b><button class="ib" data-act="month" data-v="1" aria-label="Tháng sau">${IC.next}</button></div>
    <div class="cal">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((x) => `<div class="h">${x}</div>`).join('')}`;
  const cells = Math.ceil((lead + new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate()) / 7) * 7;
  for (let i = 0; i < cells; i++) {
    const d = addDays(start, i), bs = byDay.get(d) || [];
    h += `<button data-act="day" data-v="${d}" class="${d.slice(0, 7) !== m ? 'out' : ''} ${d === today() ? 'today' : ''} ${d === sel ? 'on' : ''}"><span>${+d.slice(8, 10)}</span><i>${bs.slice(0, 3).map((b) => `<b class="${esc(b.status)}"></b>`).join('')}</i></button>`;
  }
  h += `</div><div class="legend"><span style="--c:#d97706">Chờ xác nhận</span><span style="--c:var(--pri)">Sắp chụp</span><span style="--c:#16a34a">Hoàn thành</span></div>`;
  if (sel) {
    const bs = (byDay.get(sel) || []).sort((a, b) => a.shoot_start.localeCompare(b.shoot_start));
    h += `<div class="card"><h3>${dayLong(sel)}${sel === today() ? '<span class="pill">Hôm nay</span>' : ''}<button data-act="new-on" data-v="${sel}">+ Tạo lịch</button></h3>
      ${bs.length ? `<div class="rows" style="margin-top:8px">${bs.map((b) => bookingRow(b)).join('')}</div>` : '<div class="empty">Chưa có buổi chụp nào.</div>'}</div>`;
  }
  return h;
}
function listResults() {
  const s0 = startOf(today()), q = fold(ui.lq);
  let list = D.bookings.filter((b) => ui.lt === 'huy' ? b.status === 'cancelled' : live(b) && (ui.lt === 'sap' ? b.shoot_start >= s0 : b.shoot_start < s0));
  if (q) list = list.filter((b) => { const c = X.cli.get(b.client_id) || {}; return fold([c.full_name, c.phone, b.code, b.title, b.location_note].join(' ')).includes(q); });
  list.sort((a, b) => (ui.lt === 'sap' ? a.shoot_start.localeCompare(b.shoot_start) : b.shoot_start.localeCompare(a.shoot_start)));
  if (!list.length) return '<div class="card"><div class="empty">Không có lịch nào.</div></div>';
  let h = '', last = '';
  for (const b of list.slice(0, 300)) {
    const d = vnDay(b.shoot_start);
    if (d !== last) { if (last) h += '</div></div>'; h += `<div class="day">${dayShort(d)}${d === today() ? '<span class="today">Hôm nay</span>' : ''}</div><div class="card" style="padding:4px 16px"><div class="rows">`; last = d; }
    h += bookingRow(b);
  }
  return h + '</div></div>';
}

function bookingDetail(id) {
  const b = X.bk.get(id);
  if (!b) return `<button class="bk" data-act="back">${IC.back}Quay lại</button><div class="card"><div class="empty">Không tìm thấy lịch này (có thể đã bị xoá).</div></div>`;
  const c = X.cli.get(b.client_id) || {};
  const paid = X.paid.get(b.id) || 0, due = X.due(b);
  const pays = (X.pays.get(b.id) || []).slice().sort((a, b2) => a.paid_at.localeCompare(b2.paid_at));
  const exps = X.exps.get(b.id) || [];
  const tel = telOf(c.phone), zalo = telOf(c.zalo_phone || c.phone);
  const extras = Array.isArray(b.extra_charges) ? b.extra_charges : [];
  const next = { pending: [['scheduled', 'Xác nhận lịch']], scheduled: [['completed', 'Đã giao xong']], completed: [['scheduled', 'Mở lại']], cancelled: [['pending', 'Khôi phục lịch']] }[b.status] || [];
  let h = `<div class="top" style="margin-bottom:8px"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><span style="flex:1"></span>
      <button class="btn sm ghost" data-act="edit-booking" data-v="${esc(b.id)}">${IC.edit}Sửa</button></div>
    <div class="hero"><h2>${esc(c.full_name || '—')}</h2><p>${esc(b.title || 'Lịch chụp')} · #${esc(b.code)}</p>${st(b.status)}</div>
    <div class="acts">${tel ? `<a class="btn sm" href="tel:${esc(tel)}">${IC.phone}Gọi</a>` : ''}${zalo ? `<a class="btn sm soft" href="https://zalo.me/${esc(zalo.replace(/^\+84/, '0'))}">${IC.chat}Zalo</a>` : ''}<a class="btn sm ghost" href="#/khach/${esc(c.id)}">${IC.user}Hồ sơ</a>${live(b) ? `<a class="btn sm ghost" href="${esc(gcalLink(b))}" target="_blank" rel="noopener noreferrer">${IC.cal}Google Calendar</a>` : ''}</div>
    <div class="card kv">
      <div><span>Ngày chụp</span><b>${dayLong(vnDay(b.shoot_start))}</b></div>
      <div><span>Giờ</span><b>${time(b.shoot_start)}${b.shoot_end ? ' → ' + time(b.shoot_end) : ''}</b></div>
      <div><span>Nơi chụp</span><b>${esc([PLACE[b.location_type], b.location_note].filter(Boolean).join(' · '))}</b></div>
      <div><span>Hạn giao ảnh</span><b>${b.delivery_deadline ? dmy(b.delivery_deadline) : '<span class="mut">Chưa đặt</span>'}</b></div>
      ${b.package_name ? `<div><span>Gói</span><b>${esc(b.package_name)}${b.included_photos ? ` · ${b.included_photos} ảnh` : ''}</b></div>` : ''}
    </div>
    ${next.length || b.status !== 'cancelled' ? `<div class="btns" style="margin-bottom:14px">${next.map(([s, t]) => `<button class="btn sm ${s === 'scheduled' && b.status === 'pending' ? '' : 'soft'}" data-act="status" data-v="${s}" data-id="${esc(b.id)}">${t}</button>`).join('')}${b.status !== 'cancelled' ? `<button class="btn sm danger" data-act="status" data-v="cancelled" data-id="${esc(b.id)}">Huỷ lịch</button>` : ''}</div>` : ''}
    <div class="card"><h3>Tiền<button data-act="pay" data-v="${esc(b.id)}">+ Ghi nhận thanh toán</button></h3>
      <div class="sum"><span>Giá gói</span><b>${money(b.package_price)}</b></div>
      ${extras.map((x) => `<div class="sum"><span>${esc(x.label || x.name || 'Phụ thu')}</span><b>${money(x.amount)}</b></div>`).join('')}
      ${b.extra_photos_count ? `<div class="sum"><span>Ảnh thêm (${b.extra_photos_count})</span><b>${money(b.extra_photos_count * b.extra_photo_price)}</b></div>` : ''}
      ${b.discount ? `<div class="sum"><span>Giảm giá</span><b>−${money(b.discount)}</b></div>` : ''}
      <div class="sum big"><span>Tổng</span><b>${money(b.total_amount)}</b></div>
      ${b.deposit_required ? `<div class="sum"><span>Cọc yêu cầu</span><b>${money(b.deposit_required)}</b></div>` : ''}
      <div class="sum"><span>Đã thu</span><b class="ok">${money(paid)}</b></div>
      <div class="sum"><span>Còn lại</span><b class="${due > 0 ? 'bad' : ''}">${money(Math.max(0, due))}</b></div>
    </div>`;
  if (pays.length) h += `<div class="card"><h3>Các lần thu</h3><div class="rows">${pays.map((p) => `<button class="row" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left" data-act="pay-menu" data-v="${esc(p.id)}"><div class="bd"><b>${KIND[p.kind] || esc(p.kind)}</b><small>${dmy(vnDay(p.paid_at))} · ${METHOD[p.method] || esc(p.method)}${p.note ? ' · ' + esc(p.note) : ''}</small></div><div class="rt ${p.kind === 'refund' ? 'bad' : 'ok'}">${p.kind === 'refund' ? '−' : '+'}${money(p.amount)}</div></button>`).join('')}</div></div>`;
  if (exps.length) h += `<div class="card"><h3>Chi phí cho lịch này</h3><div class="rows">${exps.map((e) => `<div class="row"><div class="bd"><b>${esc(e.category)}</b><small>${dmy(e.spent_on)}${e.note ? ' · ' + esc(e.note) : ''}</small></div><div class="rt">${money(e.amount)}</div></div>`).join('')}</div></div>`;
  if (b.notes) h += `<div class="card"><h3>Ghi chú</h3><div class="note">${esc(b.notes)}</div></div>`;
  h += `<button class="link" data-act="del-booking" data-v="${esc(b.id)}" style="color:var(--red)">Xoá lịch này</button>`;
  return h;
}

// ---------------- Tạo / sửa lịch (4 bước) ----------------
let W = null;
function newW(pre = {}) {
  const d = pre.date || today();
  return { id: null, step: 1, clientId: pre.clientId || null, cname: '', cphone: '', cq: '', type: '', title: '', date: d, start: '08:00', dur: 180, loc: 'studio', locNote: '',
    deadline: '', pkgId: null, pkgName: '', price: 0, included: 0, extraPrice: 0, discount: 0, discPct: false, deposit: null, payAmount: 0, payMethod: 'transfer', notes: '', status: 'pending', _custom: false };
}
function wFromBooking(b) {
  const s = vnDay(b.shoot_start), st0 = time(b.shoot_start);
  const dur = b.shoot_end ? Math.round((Date.parse(b.shoot_end) - Date.parse(b.shoot_start)) / 60000) : 0;
  return { ...newW(), id: b.id, clientId: b.client_id, title: b.title || '', date: s, start: st0, dur, loc: b.location_type, locNote: b.location_note || '',
    deadline: b.delivery_deadline || '', pkgId: b.package_id, pkgName: b.package_name || '', price: b.package_price, included: b.included_photos, extraPrice: b.extra_photo_price,
    discount: b.discount, deposit: b.deposit_required, notes: b.notes || '', status: b.status, _custom: !b.package_id };
}
const STEPS = ['Khách hàng', 'Lịch chụp', 'Dịch vụ', 'Xác nhận'];
const hm = (min) => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
const toMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const total = () => Math.max(0, (W.price || 0) - discAmt());
const discAmt = () => (W.discPct ? Math.round((W.price || 0) * Math.min(100, W.discount || 0) / 100) : W.discount || 0);
const depDefault = () => Math.round(total() * (D.depPct ?? 30) / 100 / 1000) * 1000;

function wizard(id, kind) {
  if (kind === 'sua') { if (!W || W.id !== id) { const b = X.bk.get(id); if (!b) return '<div class="empty">Không tìm thấy lịch.</div>'; W = wFromBooking(b); } }
  else if (!W || W.id) W = newW();
  ui.fm = 'w';
  const s = W.step;
  let h = `<div class="top" style="margin-bottom:10px"><button class="ib" data-act="w-close" aria-label="Đóng">${IC.back}</button><h1 style="font-size:22px">${W.id ? 'Sửa lịch hẹn' : 'Tạo lịch hẹn'}<small>${esc(D.brand)}</small></h1></div>
    <div class="steps">${STEPS.map((t, i) => {
      const n = i + 1, cls = n < s ? 'done' : n === s ? 'on' : '';
      return `${i ? `<hr class="${n <= s ? 'done' : ''}">` : ''}<i class="${cls}">${n < s ? IC.check : n}</i>${n === s ? `<em>${t}</em>` : ''}`;
    }).join('')}</div>`;
  h += [null, wStep1, wStep2, wStep3, wStep4][s]();
  h += `<div class="wbar">${s > 1 ? '<button class="btn ghost" data-act="w-prev">Quay lại</button>' : ''}<button class="btn" data-act="${s < 4 ? 'w-next' : 'w-save'}" id="wgo">${s < 4 ? 'Tiếp theo ' + IC.next : (W.id ? 'Lưu thay đổi' : 'Tạo lịch hẹn')}</button></div>`;
  return h;
}
function wStep1() {
  const c = W.clientId && X.cli.get(W.clientId);
  let h = `<div class="card"><div class="sec"><i class="ic">${IC.user}</i><b>Khách hàng</b><span class="tag">Bắt buộc</span></div>`;
  if (c) {
    h += `<div class="sel"><div class="bd"><b>${esc(c.full_name)}</b><small>${esc(c.phone || 'Chưa có số')} · ${TAG[c.tag] || ''}</small></div>${W.id ? '' : '<button data-act="w-unpick">Đổi</button>'}</div>`;
  } else {
    h += `<label class="f"><span>Tìm khách cũ</span><input id="wq" type="search" placeholder="Gõ tên hoặc số điện thoại…" value="${esc(W.cq)}" data-in="w-cq" autocomplete="off"></label>
      <div id="wpick">${pickResults()}</div>
      <p class="hint" style="margin-top:0">Hoặc nhập khách mới:</p>
      <label class="f"><span>Họ tên</span><input data-w="cname" value="${esc(W.cname)}" placeholder="Nguyễn Văn A" autocomplete="off"></label>
      <label class="f"><span>Số điện thoại</span><input data-w="cphone" value="${esc(W.cphone)}" placeholder="0912 345 678" inputmode="tel" autocomplete="off"></label>
      <p class="hint">Dùng để gọi, nhắn Zalo cho khách.</p>`;
  }
  h += `</div><div class="card"><div class="sec"><i class="ic">${IC.tagI}</i><b>Tên lịch</b><span class="tag opt">Hiện trên lịch</span></div>
    <label class="f"><span>Loại buổi chụp</span></label><div class="chips" style="margin-top:-8px;margin-bottom:14px">${TYPES.map((t) => `<button class="chip ${W.type === t ? 'on' : ''}" data-act="w-type" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <label class="f" style="margin:0"><span>Tên hiển thị</span><input data-w="title" id="wtitle" value="${esc(W.title)}" placeholder="Ví dụ: Cưới · Minh Tâm" autocomplete="off"></label></div>`;
  return h;
}
function pickResults() {
  const q = fold(W.cq), qd = digits(W.cq);
  if (!q) return '';
  const list = D.clients.filter((c) => fold(c.full_name).includes(q) || (qd.length >= 3 && digits(c.phone + ' ' + c.zalo_phone).includes(qd))).slice(0, 30);
  if (!list.length) return '<p class="hint" style="margin-top:-6px">Không thấy khách nào. Nhập khách mới ở dưới.</p>';
  return `<div class="pick">${list.map((c) => `<button data-act="w-pick" data-v="${esc(c.id)}"><b>${esc(c.full_name)}</b><small>${esc(c.phone || '')}</small></button>`).join('')}</div>`;
}
function wStep2() {
  const days = Array.from({ length: 21 }, (_, i) => addDays(today(), i));
  if (W.date && !days.includes(W.date)) days.unshift(W.date);
  const starts = []; for (let m = 6 * 60; m <= 21 * 60; m += 30) starts.push(hm(m));
  if (!starts.includes(W.start)) starts.push(W.start), starts.sort();
  const durs = [[60, '1 giờ'], [120, '2 giờ'], [180, '3 giờ'], [240, '4 giờ'], [300, '5 giờ'], [360, '6 giờ'], [480, '8 giờ'], [0, 'Không đặt']];
  const end = W.dur ? hm(toMin(W.start) + W.dur) : '';
  const dl = W.deadline;
  return `<div class="card"><div class="sec"><i class="ic">${IC.cal}</i><b>Ngày chụp</b></div>
      <p style="margin:0 0 10px;font-size:18px;font-weight:700">${dayLong(W.date)}</p>
      <div class="chips" style="margin-bottom:12px">${days.map((d) => `<button class="dchip ${d === W.date ? 'on' : ''} ${wd(d) === 0 ? 'sun' : ''}" data-act="w-date" data-v="${d}"><span>${WD[wd(d)]}</span><b>${+d.slice(8, 10)}</b></button>`).join('')}</div>
      <label class="f" style="margin:0"><span>Ngày khác</span><input type="date" data-w="date" data-re="1" value="${W.date}"></label></div>
    <div class="card"><div class="sec"><i class="ic">${IC.clock}</i><b>Giờ chụp</b></div>
      <div class="range"><b>${W.start}</b>${end ? `<i>→</i><b style="color:var(--pri)">${end}</b><span>${W.dur % 60 ? (W.dur / 60).toLocaleString('vi-VN') : W.dur / 60} giờ</span>` : ''}</div>
      <label class="f"><span>Bắt đầu</span></label><div class="chips" style="margin-top:-8px;margin-bottom:14px" id="wstarts">${starts.map((t) => `<button class="chip ${t === W.start ? 'on' : ''}" data-act="w-start" data-v="${t}">${t}</button>`).join('')}</div>
      <label class="f"><span>Kéo dài</span></label><div class="chips wrap" style="margin-top:-8px">${durs.map(([m, t]) => `<button class="chip ${m === W.dur ? 'on' : ''}" data-act="w-dur" data-v="${m}">${t}</button>`).join('')}</div></div>
    <div class="card"><div class="sec"><i class="ic">${IC.pin}</i><b>Nơi chụp</b></div>
      <div class="seg">${[['studio', IC.studio, 'Studio'], ['outdoor', IC.tree, 'Ngoại cảnh'], ['client_home', IC.home, 'Nhà khách']].map(([v, ic, t]) => `<button class="${W.loc === v ? 'on' : ''}" data-act="w-loc" data-v="${v}">${ic}${t}</button>`).join('')}</div>
      <label class="f" style="margin:0"><span>Địa điểm cụ thể</span><input data-w="locNote" value="${esc(W.locNote)}" placeholder="Ví dụ: Hồ Gươm, studio ABC…" autocomplete="off"></label></div>
    <div class="card"><div class="sec"><i class="ic">${IC.img}</i><b>Hạn giao ảnh</b><span class="tag opt">Tuỳ chọn</span></div>
      <div class="chips wrap" style="margin-bottom:12px">${[7, 14, 30].map((n) => `<button class="chip ${dl === addDays(W.date, n) ? 'on' : ''}" data-act="w-dl" data-v="${n}">+${n} ngày</button>`).join('')}<button class="chip ${!dl ? 'on' : ''}" data-act="w-dl" data-v="0">Chưa đặt</button></div>
      <label class="f" style="margin:0"><span>Ngày giao ảnh</span><input type="date" data-w="deadline" data-re="1" value="${esc(dl)}"></label></div>`;
}
function wStep3() {
  const pk = D.packages.filter((p) => p.is_active || p.id === W.pkgId);
  let h = `<div class="card"><div class="sec"><i class="ic">${IC.cam}</i><b>Dịch vụ</b><span class="tag">Bắt buộc</span></div>
    <div class="seg"><button class="${!W._custom ? 'on' : ''}" data-act="w-mode" data-v="goi">${IC.cam}Gói</button><button class="${W._custom ? 'on' : ''}" data-act="w-mode" data-v="tuy">${IC.tagI}Tuỳ chỉnh</button></div>`;
  if (!W._custom) {
    h += pk.length ? pk.map((p) => `<button class="pkg ${p.id === W.pkgId ? 'on' : ''}" data-act="w-pkg" data-v="${esc(p.id)}"><div class="bd"><b>${esc(p.name)}</b><small>${p.included_photos ? p.included_photos + ' ảnh' : ''}${p.duration_minutes ? ' · ' + Math.round(p.duration_minutes / 6) / 10 + ' giờ' : ''}</small></div><b>${money(p.price)}</b></button>`).join('')
      : '<div class="empty">Chưa có gói nào. Tạo gói trong Solo trên máy tính, hoặc chọn <b style="display:inline">Tuỳ chỉnh</b>.</div>';
  } else {
    h += `<label class="f"><span>Tên dịch vụ</span><input data-w="pkgName" value="${esc(W.pkgName)}" placeholder="Ví dụ: Chụp chân dung" autocomplete="off"></label>
      <label class="f money-in"><span>Giá</span><input data-w="price" data-money="1" value="${W.price ? num(W.price) : ''}" inputmode="numeric" placeholder="0"></label>`;
  }
  h += `<div class="sum" style="margin-top:6px"><span>Giá gốc</span><b>${money(W.price)}</b></div>
    <div class="sum" style="align-items:center"><span>Giảm giá</span><span style="display:flex;gap:8px;align-items:center"><input class="inp" style="width:120px;padding:9px 10px;text-align:right" data-w="discount" data-money="1" value="${W.discount ? num(W.discount) : ''}" inputmode="numeric" placeholder="0">
      <span class="seg" style="margin:0;padding:3px"><button style="padding:6px 10px" class="${!W.discPct ? 'on' : ''}" data-act="w-disc" data-v="d">₫</button><button style="padding:6px 10px" class="${W.discPct ? 'on' : ''}" data-act="w-disc" data-v="p">%</button></span></span></div>
    <div class="sum big"><span>Thành tiền</span><b id="wtotal">${money(total())}</b></div></div>
    <div class="card"><div class="sec"><i class="ic n">${IC.wallet}</i><b>Đặt cọc</b><span class="tag opt">Tuỳ chọn</span></div>
      <label class="f money-in"><span>Cọc yêu cầu (mặc định ${D.depPct ?? 30}%)</span><input data-w="deposit" data-money="1" value="${num(W.deposit != null ? W.deposit : depDefault())}" inputmode="numeric"></label>
      ${W.id ? '' : `<label class="f money-in"><span>Khách đã chuyển cọc ngay</span><input data-w="payAmount" data-money="1" value="${W.payAmount ? num(W.payAmount) : ''}" inputmode="numeric" placeholder="0"></label>
      <div class="seg" style="margin:0"><button class="${W.payMethod === 'transfer' ? 'on' : ''}" data-act="w-pm" data-v="transfer">Chuyển khoản</button><button class="${W.payMethod === 'cash' ? 'on' : ''}" data-act="w-pm" data-v="cash">Tiền mặt</button></div>`}</div>
    <div class="card"><div class="sec"><i class="ic n">${IC.note}</i><b>Ghi chú</b><span class="tag opt">Tuỳ chọn</span></div>
      <label class="f" style="margin:0"><textarea data-w="notes" placeholder="Ví dụ: chụp trong studio, ánh sáng chủ động">${esc(W.notes)}</textarea></label></div>`;
  return h;
}
function wStep4() {
  const c = W.clientId ? X.cli.get(W.clientId) : { full_name: W.cname, phone: W.cphone };
  const end = W.dur ? hm(toMin(W.start) + W.dur) : '';
  return `<div class="card"><div class="sum"><span>Khách</span><b>${esc(c.full_name)}${c.phone ? `<br><small class="mut">${esc(c.phone)}</small>` : ''}${W.clientId ? '' : '<br><small class="mut">khách mới</small>'}</b></div>
      ${W.title ? `<div class="sum"><span>Tên lịch</span><b>${esc(W.title)}</b></div>` : ''}
      <div class="sum"><span>Ngày</span><b>${dayLong(W.date)}</b></div>
      <div class="sum"><span>Giờ</span><b>${W.start}${end ? ' → ' + end : ''}</b></div>
      <div class="sum"><span>Nơi chụp</span><b>${esc([PLACE[W.loc], W.locNote].filter(Boolean).join(' · '))}</b></div>
      <div class="sum"><span>Hạn giao ảnh</span><b>${W.deadline ? dmy(W.deadline) : 'Chưa đặt'}</b></div>
      <div class="sum"><span>Dịch vụ</span><b>${esc(W.pkgName || '—')}</b></div>
      ${discAmt() ? `<div class="sum"><span>Giảm giá</span><b>−${money(discAmt())}</b></div>` : ''}
      <div class="sum big"><span>Thành tiền</span><b>${money(total())}</b></div>
      <div class="sum"><span>Cọc yêu cầu</span><b>${money(W.deposit != null ? W.deposit : depDefault())}</b></div>
      ${W.payAmount ? `<div class="sum"><span>Đã nhận cọc</span><b class="ok">${money(W.payAmount)} · ${METHOD[W.payMethod]}</b></div>` : ''}
    </div>
    <div class="card"><div class="sec"><i class="ic">${IC.check}</i><b>Trạng thái</b></div>
      <div class="seg" style="margin:0"><button class="${W.status === 'pending' ? 'on' : ''}" data-act="w-st" data-v="pending">Chờ xác nhận</button><button class="${W.status === 'scheduled' ? 'on' : ''}" data-act="w-st" data-v="scheduled">Đã xác nhận</button>${W.id && (W.status === 'completed' || W.status === 'cancelled') ? `<button class="on">${STATUS[W.status]}</button>` : ''}</div></div>`;
}
function wCheck(s) {
  if (s === 1) {
    if (!W.clientId) {
      if (!W.cname.trim()) return 'Chọn khách cũ hoặc nhập họ tên khách mới';
      const pd = digits(W.cphone);
      if (pd) { const dup = D.clients.find((c) => digits(c.phone) === pd); if (dup) return `Số này đã có khách "${dup.full_name}". Gõ tìm khách cũ ở trên để chọn.`; }
    }
  }
  if (s === 2) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(W.date)) return 'Chọn ngày chụp';
    if (W.dur && toMin(W.start) + W.dur > 24 * 60) return 'Giờ kết thúc vượt qua nửa đêm, chọn thời lượng ngắn hơn';
    if (W.deadline && W.deadline < W.date) return 'Hạn giao ảnh phải sau ngày chụp';
  }
  if (s === 3) {
    if (!W.pkgName.trim()) return W._custom ? 'Nhập tên dịch vụ' : 'Chọn một gói, hoặc chọn Tuỳ chỉnh';
  }
  return '';
}
async function wSave() {
  for (const s of [1, 2, 3]) { const e = wCheck(s); if (e) { W.step = s; render(); return toast(e, true); } }
  const btn = $('#wgo'); btn.disabled = true; btn.textContent = 'Đang lưu…';
  try {
    let clientId = W.clientId, created = false;
    if (!clientId) {
      const c = await ins('clients', { full_name: W.cname.trim(), phone: W.cphone.trim() || null });
      clientId = c.id; created = true;
    }
    const startIso = toIso(W.date, W.start);
    const row = {
      client_id: clientId, package_id: W._custom ? null : W.pkgId, title: W.title.trim() || null, status: W.status,
      shoot_start: startIso, shoot_end: W.dur ? new Date(Date.parse(startIso) + W.dur * 60000).toISOString() : null,
      location_type: W.loc, location_note: W.locNote.trim() || null, delivery_deadline: W.deadline || null,
      package_name: W.pkgName.trim() || null, package_price: W.price || 0, included_photos: W.included || 0, extra_photo_price: W.extraPrice || 0,
      discount: discAmt(), deposit_required: W.deposit != null ? W.deposit : depDefault(), notes: W.notes.trim() || null,
    };
    let b;
    if (W.id) b = await upd('bookings', W.id, row);
    else {
      const pre = W.date.slice(2).replace(/-/g, '');
      for (let tries = 0; ; tries++) {
        const codes = await req('GET', `/rest/v1/bookings?select=code&code=like.${pre}-*`);
        const n = codes.reduce((m, x) => Math.max(m, Number(String(x.code).split('-')[1]) || 0), 0) + 1 + tries;
        try { b = await ins('bookings', { ...row, code: `${pre}-${String(n).padStart(2, '0')}`, extra_charges: [], extra_photos_count: 0 }); break; }
        catch (e) { if (!/bookings_code_key/.test(e.message) || tries > 5) throw e; }
      }
      if (W.payAmount > 0) await ins('payments', { booking_id: b.id, kind: 'deposit', amount: W.payAmount, method: W.payMethod, paid_at: new Date().toISOString(), note: null });
      const c = X.cli.get(clientId);
      if (!created && c && c.tag === 'new' && (X.byClient.get(clientId) || []).filter(live).length + 1 >= 2) await upd('clients', clientId, { tag: 'regular' });
    }
    const id = b.id, wasNew = !W.id;
    W = null; ui.fm = null;
    await refresh();
    toast(wasNew ? `Đã tạo lịch #${b.code}` : 'Đã lưu thay đổi');
    location.replace('#/lich/' + id);
  } catch (e) { toast(viErr(e), true); btn.disabled = false; btn.textContent = W && W.id ? 'Lưu thay đổi' : 'Tạo lịch hẹn'; }
}

// ---------------- Khách hàng ----------------
function clientList() {
  return `<div class="top"><h1>Khách hàng<small>${D.clients.length} khách</small></h1><a class="ib" href="#/khach-moi" aria-label="Thêm khách">${IC.plus}</a></div>
    <input class="q" id="kq" type="search" placeholder="Tìm tên hoặc số điện thoại…" value="${esc(ui.kq)}" data-in="kq"><div id="res">${clientResults()}</div>`;
}
function clientResults() {
  const q = fold(ui.kq), qd = digits(ui.kq);
  let list = D.clients.map((c) => {
    const bs = (X.byClient.get(c.id) || []).filter(live);
    return { c, shows: bs.length, due: bs.filter((b) => b.status !== 'pending').reduce((s, b) => s + Math.max(0, X.due(b)), 0), last: bs.reduce((m, b) => (b.shoot_start > m ? b.shoot_start : m), '') };
  });
  if (q) list = list.filter((x) => fold(x.c.full_name).includes(q) || (qd.length >= 3 && digits((x.c.phone || '') + ' ' + (x.c.zalo_phone || '')).includes(qd)));
  list.sort((a, b) => (b.last || b.c.created_at).localeCompare(a.last || a.c.created_at));
  if (!list.length) return '<div class="card"><div class="empty">Không có khách nào.</div></div>';
  return `<div class="card" style="padding:4px 16px"><div class="rows">${list.slice(0, 300).map((x) => `<a class="row" href="#/khach/${esc(x.c.id)}"><div class="av" style="width:40px;height:40px;font-size:15px">${esc((x.c.full_name.trim().split(/\s+/).pop() || '?')[0].toUpperCase())}</div><div class="bd"><b>${esc(x.c.full_name)}</b><small>${esc(x.c.phone || 'Chưa có số')} · ${x.shows} lịch${x.c.tag && x.c.tag !== 'new' ? ' · ' + TAG[x.c.tag] : ''}</small></div>${x.due > 0 ? `<div class="rt bad">${short(x.due)}<small>còn nợ</small></div>` : ''}</a>`).join('')}</div></div>`;
}
function clientDetail(id) {
  const c = X.cli.get(id);
  if (!c) return `<button class="bk" data-act="back">${IC.back}Quay lại</button><div class="card"><div class="empty">Không tìm thấy khách này.</div></div>`;
  const bs = (X.byClient.get(id) || []).slice().sort((a, b) => b.shoot_start.localeCompare(a.shoot_start));
  const due = bs.filter((b) => live(b) && b.status !== 'pending').reduce((s, b) => s + Math.max(0, X.due(b)), 0);
  const paid = bs.reduce((s, b) => s + (X.paid.get(b.id) || 0), 0);
  const tel = telOf(c.phone), zalo = telOf(c.zalo_phone || c.phone);
  return `<div class="top" style="margin-bottom:8px"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><span style="flex:1"></span><a class="btn sm ghost" href="#/khach-sua/${esc(c.id)}">${IC.edit}Sửa</a></div>
    <div class="hero"><h2>${esc(c.full_name)}</h2><p>${esc(c.phone || 'Chưa có số điện thoại')} · ${TAG[c.tag] || ''}</p></div>
    <div class="acts">${tel ? `<a class="btn sm" href="tel:${esc(tel)}">${IC.phone}Gọi</a>` : ''}${zalo ? `<a class="btn sm soft" href="https://zalo.me/${esc(zalo.replace(/^\+84/, '0'))}">${IC.chat}Zalo</a>` : ''}${c.social_url && /^https?:\/\//i.test(c.social_url) ? `<a class="btn sm ghost" href="${esc(c.social_url)}" rel="noopener noreferrer">Facebook</a>` : ''}</div>
    <div class="card"><div class="money-grid"><div><span>Đã thu</span><b class="ok">${money(paid)}</b></div><div><span>Còn nợ</span><b class="${due > 0 ? 'bad' : ''}">${money(due)}</b></div></div></div>
    <div class="card"><h3>Lịch chụp<button data-act="new-for" data-v="${esc(c.id)}">+ Tạo lịch</button></h3><p class="sub">${bs.length} lịch</p>
      ${bs.length ? `<div class="rows">${bs.map((b) => bookingRow(b, { date: true, due: live(b) && b.status !== 'pending' && X.due(b) > 0 ? X.due(b) : null })).join('')}</div>` : '<div class="empty">Chưa có lịch chụp.</div>'}</div>
    ${c.notes ? `<div class="card"><h3>Ghi chú</h3><div class="note">${esc(c.notes)}</div></div>` : ''}`;
}
function clientForm(id) {
  const c = id ? X.cli.get(id) : {};
  if (id && !c) return '<div class="empty">Không tìm thấy khách.</div>';
  ui.fm = 'c';
  return `<div class="top" style="margin-bottom:10px"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:22px">${id ? 'Sửa khách hàng' : 'Khách hàng mới'}</h1></div>
    <div class="card"><label class="f"><span>Họ tên</span><input id="cf-name" value="${esc(c.full_name)}" autocomplete="off" ${id ? '' : 'autofocus'}></label>
      <label class="f"><span>Số điện thoại</span><input id="cf-phone" value="${esc(c.phone)}" inputmode="tel" autocomplete="off"></label>
      <label class="f"><span>Số Zalo (nếu khác)</span><input id="cf-zalo" value="${esc(c.zalo_phone)}" inputmode="tel" autocomplete="off"></label>
      <label class="f"><span>Link Facebook / mạng xã hội</span><input id="cf-social" value="${esc(c.social_url)}" inputmode="url" autocomplete="off" placeholder="https://…"></label>
      <label class="f"><span>Phân loại</span><select id="cf-tag">${Object.entries(TAG).map(([k, v]) => `<option value="${k}" ${(c.tag || 'new') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f" style="margin:0"><span>Ghi chú</span><textarea id="cf-notes">${esc(c.notes)}</textarea></label></div>
    <button class="btn" data-act="client-save" data-v="${esc(id || '')}" id="cfgo">${id ? 'Lưu' : 'Thêm khách'}</button>
    ${id && !(X.byClient.get(id) || []).length ? `<button class="link" style="color:var(--red)" data-act="client-del" data-v="${esc(id)}">Xoá khách này</button>` : ''}`;
}
async function clientSave(id) {
  const v = (s) => $(s).value.trim();
  const row = { full_name: v('#cf-name'), phone: v('#cf-phone') || null, zalo_phone: v('#cf-zalo') || null, social_url: v('#cf-social') || null, tag: $('#cf-tag').value, notes: v('#cf-notes') || null };
  if (!row.full_name) return toast('Nhập họ tên', true);
  const pd = digits(row.phone);
  if (pd) { const dup = D.clients.find((c) => c.id !== id && digits(c.phone) === pd); if (dup) return toast(`Số này đã có khách "${dup.full_name}"`, true); }
  const btn = $('#cfgo'); btn.disabled = true;
  try {
    const c = id ? await upd('clients', id, row) : await ins('clients', row);
    ui.fm = null; await refresh(); toast(id ? 'Đã lưu' : 'Đã thêm khách'); location.replace('#/khach/' + c.id);
  } catch (e) { toast(viErr(e), true); btn.disabled = false; }
}

// ---------------- Thêm + Tài chính ----------------
function more() {
  const nm = myName();
  return `<div class="top"><h1>Thêm</h1></div>
    <div class="menu"><a class="me" href="#/cai-dat/tai-khoan">${avatar(nm)}<div style="flex:1;min-width:0"><b>${esc(nm)}</b><small>${esc(ses.email)}</small></div>${CHEV}</a></div>
    <div class="grp">Lịch hẹn</div>
    <div class="menu"><a href="#/cai-dat/phieu">${IC.receipt}<span>Phiếu xác nhận</span>${CHEV}</a></div>
    <div class="grp">Vận hành</div>
    <div class="menu"><a href="#/khach">${IC.users}<span>Khách hàng</span>${CHEV}</a></div>
    <div class="grp">Tiền</div>
    <div class="menu"><a href="#/tai-chinh">${IC.money}<span>Tài chính</span>${CHEV}</a></div>
    <div class="grp">Hệ thống</div>
    <div class="menu"><a href="#/cai-dat">${IC.gear}<span>Cài đặt</span>${CHEV}</a>
      <a href="#/huong-dan">${IC.book}<span>Xem lại hướng dẫn</span>${CHEV}</a>
      <a href="#/nhat-ky">${IC.history}<span>Nhật ký hoạt động</span>${CHEV}</a></div>
    <div class="grp">Pháp lý</div>
    <div class="menu"><a href="#/phap-ly/bao-mat">${IC.shield}<span>Chính sách bảo mật</span>${CHEV}</a>
      <a href="#/phap-ly/dieu-khoan">${IC.doc}<span>Điều khoản dịch vụ</span>${CHEV}</a>
      <a href="#/phap-ly/du-lieu">${IC.db}<span>Dữ liệu và quyền truy cập</span>${CHEV}</a></div>
    <div class="grp">Liên hệ hỗ trợ</div>
    <div class="menu">${contactRows()}</div>
    <div class="foot">Solo Studio ${VERSION} · đồng bộ với máy tính qua mây</div>`;
}
function finance() {
  const m = ui.month2 || today().slice(0, 7);
  const n = monthNums(m);
  const rows = [];
  for (const p of D.payments) if (vnDay(p.paid_at).slice(0, 7) === m) rows.push({ d: vnDay(p.paid_at), t: p.paid_at, p });
  for (const e of D.expenses) if (e.spent_on.slice(0, 7) === m) rows.push({ d: e.spent_on, t: e.spent_on + 'T23:59' + (e.created_at || ''), e });
  rows.sort((a, b) => b.d.localeCompare(a.d) || b.t.localeCompare(a.t));
  let h = `<div class="top"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:22px">Tài chính</h1><button class="btn sm" data-act="exp-new">+ Chi phí</button></div>
    <div class="mnav"><button class="ib" data-act="month2" data-v="-1" aria-label="Tháng trước">${IC.back}</button><b>${monthName(m)}</b><button class="ib" data-act="month2" data-v="1" aria-label="Tháng sau">${IC.next}</button></div>
    <div class="card"><div class="money-grid"><div><span>Đã thu</span><b class="ok">${money(n.revenue)}</b></div><div><span>Chi phí</span><b>${money(n.expense)}</b></div><div class="wide"><span>Thực nhận</span><b class="${n.profit < 0 ? 'bad' : ''}">${money(n.profit)}</b></div></div></div>`;
  if (!rows.length) return h + '<div class="card"><div class="empty">Tháng này chưa có khoản thu chi nào.</div></div>';
  let last = '';
  for (const r of rows) {
    if (r.d !== last) { if (last) h += '</div></div>'; h += `<div class="day">${dayShort(r.d)}</div><div class="card" style="padding:4px 16px"><div class="rows">`; last = r.d; }
    if (r.p) {
      const b = X.bk.get(r.p.booking_id) || {}, c = X.cli.get(b.client_id) || {};
      h += `<a class="row" href="#/lich/${esc(r.p.booking_id)}"><div class="bd"><b>${esc(c.full_name || '—')}</b><small>${KIND[r.p.kind] || ''} · ${METHOD[r.p.method] || ''}${r.p.note ? ' · ' + esc(r.p.note) : ''}</small></div><div class="rt ${r.p.kind === 'refund' ? 'bad' : 'ok'}">${r.p.kind === 'refund' ? '−' : '+'}${money(r.p.amount)}</div></a>`;
    } else {
      const b = r.e.booking_id && X.bk.get(r.e.booking_id), c = b && X.cli.get(b.client_id);
      h += `<button class="row" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left" data-act="exp-menu" data-v="${esc(r.e.id)}"><div class="bd"><b>${esc(r.e.category)}</b><small>${[c && c.full_name, r.e.note].filter(Boolean).map(esc).join(' · ') || 'Chi phí chung'}</small></div><div class="rt">−${money(r.e.amount)}</div></button>`;
    }
  }
  return h + '</div></div>';
}

// ---------------- Cài đặt (ghi vào profile_settings / service_packages, máy tính tự kéo về) ----------------
const CHEV = IC.next.replace('<svg', '<svg class="chev"');
const BANKS = [['970436', 'Vietcombank'], ['970415', 'VietinBank'], ['970418', 'BIDV'], ['970405', 'Agribank'], ['970407', 'Techcombank'], ['970422', 'MB Bank'], ['970416', 'ACB'], ['970432', 'VPBank'], ['970423', 'TPBank'], ['970403', 'Sacombank'], ['970441', 'VIB'], ['970443', 'SHB'], ['970437', 'HDBank'], ['970448', 'OCB'], ['970426', 'MSB'], ['970440', 'SeABank'], ['970431', 'Eximbank'], ['970449', 'LPBank'], ['970428', 'Nam A Bank'], ['970409', 'Bac A Bank'], ['970425', 'ABBANK'], ['970454', 'BVBank'], ['970412', 'PVcomBank'], ['970452', 'KienlongBank'], ['970427', 'VietABank'], ['970424', 'Shinhan Bank'], ['546034', 'CAKE'], ['546035', 'Ubank']];
const SEC = { 'tai-khoan': 'Tài khoản', 'google-calendar': 'Google Calendar', workspace: 'Workspace', 'google-sheets': 'Google Sheets', 'ngon-ngu': 'Ngôn ngữ', 'thong-bao': 'Thông báo', 'thuong-hieu': 'Thương hiệu', 'ngan-hang': 'Ngân hàng nhận tiền', phieu: 'Phiếu xác nhận', goi: 'Gói dịch vụ', 'chi-phi': 'Danh mục chi phí' };
const THEMES = { auto: 'Theo hệ thống', light: 'Sáng', dark: 'Tối' };
const theme = () => (THEMES[localStorage.getItem('solo.theme')] ? localStorage.getItem('solo.theme') : 'auto');
function applyTheme() {
  const t = theme();
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').content = dark ? '#0c0c10' : '#f4f4f7';
}
const prof = () => (D && D.profile) || {};
const myName = () => ses.name || D.who || 'Tài khoản';
function avatar(nm, big) {
  const s = big ? ' style="width:84px;height:84px;font-size:32px"' : '';
  return ses.pic && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(ses.pic)
    ? `<img class="av" src="${esc(ses.pic)}" alt="" referrerpolicy="no-referrer"${s}>`
    : `<div class="av"${s}>${esc((nm.trim().split(/\s+/).pop() || '?')[0].toUpperCase())}</div>`;
}
function settingsHome() {
  const P = prof(), bank = P.bank_account_no ? ((BANKS.find((b) => b[0] === P.bank_bin) || [])[1] || P.bank_name || 'Đã đặt') : 'Chưa đặt';
  const row = (h, ic, t, sub) => `<a href="#/cai-dat/${h}">${ic}<span>${t}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${CHEV}</a>`;
  return `<div class="grp">Cá nhân</div><div class="menu">${row('tai-khoan', IC.user, 'Tài khoản', ses.email)}${row('google-calendar', IC.cal, 'Google Calendar', 'Đưa lịch chụp vào lịch điện thoại')}${row('thong-bao', IC.bell, 'Thông báo', 'Nhắc lịch chụp, hạn giao ảnh, album')}</div>
    <div class="grp">Chung</div><div class="menu">${row('workspace', IC.building, 'Workspace', D.brand)}${row('thuong-hieu', IC.palette, 'Thương hiệu')}${row('ngan-hang', IC.bank, 'Ngân hàng nhận tiền', bank)}${row('phieu', IC.receipt, 'Phiếu xác nhận', 'Cọc mặc định ' + D.depPct + '%')}</div>
    <div class="grp">Studio</div><div class="menu">${row('goi', IC.box, 'Gói dịch vụ', D.packages.length + ' gói')}${row('chi-phi', IC.tagI, 'Danh mục chi phí', (P.expense_categories || D.cats || []).length + ' danh mục')}</div>
    <div class="grp">Tích hợp</div><div class="menu">${row('google-sheets', IC.sheet, 'Google Sheets', 'Xuất dữ liệu ra bảng tính')}</div>
    <div class="grp">Ứng dụng</div><div class="menu">
      <button data-act="theme">${IC.sunMoon}<span>Giao diện<small>${THEMES[theme()]}</small></span>${CHEV}</button>
      ${row('ngon-ngu', IC.lang, 'Ngôn ngữ', 'Tiếng Việt')}
      <button data-act="eye">${hide ? IC.eyeOff : IC.eye}<span>Ẩn số tiền<small>Che số tiền trên mọi màn hình</small></span><i class="sw ${hide ? 'on' : ''}"></i></button>
      <div class="mi">${IC.info}<span>Phiên bản<small>Solo Studio ${VERSION}</small></span></div></div>`;
}
function settings(sec) {
  const P = prof();
  const head = (t, sub) => `<div class="top" style="margin-bottom:10px"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:22px">${t}${sub ? `<small>${sub}</small>` : ''}</h1></div>`;
  const inp = (id, label, val, extra = '') => `<label class="f"><span>${label}</span><input id="${id}" value="${esc(val)}" autocomplete="off" ${extra}></label>`;
  const save = (t) => `<button class="btn" data-act="set-save" data-v="${sec}" id="sgo">${t}</button>`;
  if (!SEC[sec]) return head('Cài đặt', 'Cấu hình studio của bạn') + settingsHome();
  if (sec === 'tai-khoan') {
    const nm = myName();
    return head('Tài khoản') + `<div class="card" style="text-align:center;padding:24px 16px">
        <div style="display:flex;justify-content:center;margin-bottom:12px">${avatar(nm, true)}</div>
        <b style="font-size:19px;display:block">${esc(nm)}</b><span class="mut">${esc(ses.email)}</span></div>
      <div class="menu"><div class="mi">${IC.google}<span>Đăng nhập bằng Google<small>Dùng chung dữ liệu với Solo trên máy tính</small></span></div>
        <button data-act="reload" id="rl">${IC.reload}<span>Tải lại dữ liệu<small>Cập nhật ${ago(D.at)}</small></span>${CHEV}</button></div>
      <div class="menu" style="margin-top:18px"><button data-act="logout">${IC.out}<span style="color:var(--red)">Đăng xuất</span></button></div>`;
  }
  if (sec === 'goi') return head('Gói dịch vụ', 'Dùng để điền nhanh giá khi tạo lịch') + packagesView();
  if (sec === 'google-calendar') return head('Google Calendar', 'Đưa lịch chụp vào lịch điện thoại') + calendarPage();
  if (sec === 'thong-bao') return head('Thông báo', 'Nhắc lịch chụp, hạn giao ảnh, album') + pushPage();
  if (sec === 'workspace') return head('Workspace', 'Thông tin studio của bạn') + workspacePage();
  if (sec === 'google-sheets') return head('Google Sheets', 'Xuất dữ liệu ra bảng tính') + sheetsPage();
  if (sec === 'ngon-ngu') return head('Ngôn ngữ') + `<div class="menu"><div class="mi"><span>Tiếng Việt</span>${IC.check}</div></div><p class="hint" style="margin:8px 4px">Hiện Solo Studio chỉ có tiếng Việt.</p>`;
  if (!D.profile) return head(SEC[sec]) + '<div class="card"><div class="empty">Đang tải cài đặt… Cần có mạng.</div></div>';
  ui.fm = 's';
  if (sec === 'thuong-hieu') {
    return head('Thương hiệu', 'Hiện trên Phiếu xác nhận gửi khách') + `<div class="card">
      ${inp('s-brand', 'Tên thương hiệu *', P.brand_name, 'placeholder="VD: Linh Film"')}
      ${inp('s-who', 'Tên nhiếp ảnh gia', P.photographer_name)}
      ${inp('s-phone', 'Số điện thoại / Zalo', P.phone, 'inputmode="tel"')}
      ${inp('s-email', 'Email liên hệ', P.email, 'inputmode="email"')}
      ${inp('s-fb', 'Facebook', P.facebook_url, 'inputmode="url" placeholder="https://facebook.com/…"')}
      ${inp('s-ig', 'Instagram', P.instagram_url, 'inputmode="url" placeholder="https://instagram.com/…"')}
      <p class="hint" style="margin:0">Logo đổi trên Solo ở máy tính.</p></div>${save('Lưu thông tin')}`;
  }
  if (sec === 'ngan-hang') {
    const other = P.bank_bin && !BANKS.some((b) => b[0] === P.bank_bin);
    return head('Ngân hàng nhận tiền', 'Tạo mã VietQR trên Phiếu xác nhận') + `<div class="card">
      <label class="f"><span>Ngân hàng</span><select id="s-bank"><option value="">— Chưa chọn —</option>${BANKS.map(([bin, n]) => `<option value="${bin}" ${P.bank_bin === bin ? 'selected' : ''}>${n}</option>`).join('')}<option value="khac" ${other ? 'selected' : ''}>Ngân hàng khác (nhập mã BIN)</option></select></label>
      <div id="s-bin-wrap" ${other ? '' : 'hidden'}>${inp('s-bin', 'Mã BIN (6 số)', other ? P.bank_bin : '', 'inputmode="numeric" maxlength="6"')}</div>
      ${inp('s-no', 'Số tài khoản', P.bank_account_no, 'inputmode="numeric"')}
      ${inp('s-name', 'Tên chủ tài khoản', P.bank_account_name, 'placeholder="NGUYEN VAN A" style="text-transform:uppercase"')}
      <p class="hint" style="margin:0">Viết hoa không dấu, đúng như trên app ngân hàng. Để trống cả ba ô để bỏ tài khoản.</p></div>${save('Lưu tài khoản')}`;
  }
  if (sec === 'chi-phi') {
    return head('Danh mục chi phí', 'Dùng khi ghi chi phí') + `<div class="card">
      <label class="f" style="margin:0"><span>Mỗi dòng một danh mục</span><textarea id="s-cats" style="min-height:220px">${esc((P.expense_categories || []).join('\n'))}</textarea></label></div>${save('Lưu danh mục')}`;
  }
  return head('Phiếu xác nhận', 'Gửi khách khi chốt lịch') + `<div class="card">
    ${inp('s-pct', 'Tỷ lệ cọc mặc định (%)', P.default_deposit_pct ?? 30, 'inputmode="numeric" maxlength="3"')}
    <p class="hint" style="margin-top:-6px">Tự gợi ý số tiền cọc khi tạo lịch chụp.</p>
    <label class="f" style="margin:0"><span>Điều khoản in trên phiếu</span><textarea id="s-terms" style="min-height:160px">${esc(P.confirmation_terms)}</textarea></label></div>${save('Lưu cài đặt')}`;
}
// ---------------- Liên hệ, Workspace, Google Calendar/Sheets, Nhật ký, Hướng dẫn, Pháp lý ----------------
function contactRows() {
  const P = prof(), fb = P.facebook_url && /^https?:\/\//i.test(P.facebook_url) ? P.facebook_url : '', zalo = telOf(P.phone);
  if (!fb && !zalo) return `<a href="#/cai-dat/thuong-hieu">${IC.chat}<span>Facebook ${esc(D.brand)}<small>Chưa có — thêm ở Cài đặt › Thương hiệu</small></span>${CHEV}</a>`;
  return (fb ? `<a href="${esc(fb)}" target="_blank" rel="noopener noreferrer">${IC.chat}<span>Facebook ${esc(D.brand)}</span>${IC.ext}</a>` : '')
    + (zalo ? `<a href="https://zalo.me/${esc(zalo.replace(/^\+84/, '0'))}" target="_blank" rel="noopener noreferrer">${IC.phone}<span>Zalo ${esc(P.phone)}</span>${IC.ext}</a>` : '');
}
function saveFile(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const stamp = () => today().replace(/-/g, '');
function workspacePage() {
  const P = prof(), live2 = D.bookings.filter(live), done = D.bookings.filter((b) => b.status === 'completed').length;
  const first = D.bookings.reduce((m, b) => (!m || b.created_at < m ? b.created_at : m), '');
  return `<div class="card kv">
      <div><span>Tên studio</span><b>${esc(D.brand)}</b></div>
      <div><span>Nhiếp ảnh gia</span><b>${esc(P.photographer_name || '—')}</b></div>
      <div><span>Chủ tài khoản</span><b>${esc(ses.email)}</b></div>
      <div><span>Dùng từ</span><b>${first ? dmy(vnDay(first)) : '—'}</b></div></div>
    <div class="grp">Số liệu</div>
    <div class="card kv">
      <div><span>Khách hàng</span><b>${num(D.clients.length)}</b></div>
      <div><span>Lịch hẹn</span><b>${num(live2.length)} <small class="mut">(${num(done)} đã xong)</small></b></div>
      <div><span>Gói dịch vụ</span><b>${num(D.packages.length)}</b></div>
      <div><span>Lần thu tiền</span><b>${num(D.payments.length)}</b></div>
      <div><span>Khoản chi</span><b>${num(D.expenses.length)}</b></div></div>
    <div class="grp">Lưu trữ</div>
    <div class="menu"><div class="mi">${IC.db}<span>Kho dữ liệu trên mây<small>Riêng của bạn · tự đồng bộ với Solo trên máy tính</small></span></div>
      <button data-act="reload" id="rl">${IC.reload}<span>Tải lại dữ liệu<small>Cập nhật ${ago(D.at)}</small></span>${CHEV}</button></div>
    <a class="link" href="#/cai-dat/thuong-hieu">Sửa tên và thông tin studio</a>`;
}
// ---- Google Calendar: tệp .ics (Google Calendar mở được) + nút thêm từng lịch ----
const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsTime = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
// gập dòng dài (chuẩn iCalendar), cắt theo ký tự thật để không chẻ đôi emoji/chữ có dấu
function icsFold(line) { const ch = Array.from(line), out = []; for (let i = 0; i < ch.length; i += 60) out.push((i ? ' ' : '') + ch.slice(i, i + 60).join('')); return out.join('\r\n'); }
function shootText(b) {
  const c = X.cli.get(b.client_id) || {};
  return { title: '📷 ' + (b.title || c.full_name || 'Lịch chụp'), place: [PLACE[b.location_type], b.location_note].filter(Boolean).join(' · '),
    desc: [`Khách: ${c.full_name || '—'}`, c.phone ? `SĐT: ${c.phone}` : '', `Mã lịch: #${b.code}`, `Trạng thái: ${STATUS[b.status]}`, b.package_name ? `Gói: ${b.package_name}` : '', b.notes || ''].filter(Boolean).join('\n') };
}
function buildIcs() {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Solo Studio//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(D.brand + ' – Lịch chụp'), 'X-WR-TIMEZONE:' + TZ];
  const now = icsTime(new Date().toISOString());
  const alarm = (t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Nhắc lịch', 'TRIGGER:' + t, 'END:VALARM'];
  let n = 0;
  for (const b of D.bookings) {
    if (!live(b)) continue;
    const t = shootText(b), end = b.shoot_end || new Date(Date.parse(b.shoot_start) + 2 * 3600e3).toISOString();
    L.push('BEGIN:VEVENT', 'UID:solo-' + b.id + '@solo-studio', 'DTSTAMP:' + now, 'DTSTART:' + icsTime(b.shoot_start), 'DTEND:' + icsTime(end),
      'SUMMARY:' + icsEsc(t.title), 'LOCATION:' + icsEsc(t.place), 'DESCRIPTION:' + icsEsc(t.desc), ...alarm('-P1D'), ...alarm('-PT2H'), 'END:VEVENT'); n++;
    if (b.delivery_deadline && b.status !== 'completed') {
      const c = X.cli.get(b.client_id) || {};
      L.push('BEGIN:VEVENT', 'UID:solo-dl-' + b.id + '@solo-studio', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + b.delivery_deadline.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + addDays(b.delivery_deadline, 1).replace(/-/g, ''),
        'SUMMARY:' + icsEsc('🖼 Hạn giao ảnh: ' + (c.full_name || b.title || '#' + b.code)), 'DESCRIPTION:' + icsEsc('Mã lịch: #' + b.code), ...alarm('-P1D'), 'END:VEVENT'); n++;
    }
  }
  L.push('END:VCALENDAR');
  return { text: L.map(icsFold).join('\r\n') + '\r\n', n };
}
function gcalLink(b) {
  const t = shootText(b), end = b.shoot_end || new Date(Date.parse(b.shoot_start) + 2 * 3600e3).toISOString();
  const q = new URLSearchParams({ action: 'TEMPLATE', text: t.title, dates: icsTime(b.shoot_start) + '/' + icsTime(end), details: t.desc, location: t.place, ctz: TZ });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
function calendarPage() {
  const up = D.bookings.filter((b) => live(b) && b.shoot_start >= startOf(today())).length;
  return `<div class="card"><p style="margin:0 0 12px">Tải tệp lịch rồi mở bằng <b>Google Calendar</b> để thêm toàn bộ lịch chụp và hạn giao ảnh vào lịch điện thoại. Mỗi buổi chụp có nhắc trước <b>1 ngày</b> và <b>2 giờ</b>.</p>
      <div class="sum"><span>Buổi chụp sắp tới</span><b>${up}</b></div>
      <button class="btn" data-act="ics" style="margin-top:12px">${IC.download}Tải tệp lịch (.ics)</button></div>
    <div class="card"><h3 style="margin-top:0">Cách thêm vào Google Calendar</h3>
      <p class="sub" style="margin:0">1. Bấm <b>Tải tệp lịch</b>.<br>2. Mở thông báo "Đã tải xuống" và chọn <b>Lịch Google</b>.<br>3. Bấm <b>Nhập</b>.<br>Khi lịch thay đổi, tải và nhập lại: lịch cũ được cập nhật, không bị nhân đôi.</p></div>
    <p class="hint" style="margin:0 4px">Muốn thêm một buổi lẻ: mở lịch hẹn đó và bấm <b>Google Calendar</b>.</p>`;
}
// ---- Google Sheets: xuất CSV (UTF-8 có BOM để Excel/Sheets đọc đúng tiếng Việt) ----
const csvCell = (v) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = (rows) => '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
function exportCsv(kind) {
  let rows, name;
  if (kind === 'lich') {
    rows = [['Mã lịch', 'Khách', 'SĐT', 'Tên lịch', 'Trạng thái', 'Ngày chụp', 'Giờ', 'Nơi chụp', 'Hạn giao ảnh', 'Gói', 'Tổng tiền', 'Đã thu', 'Còn lại', 'Ghi chú']];
    for (const b of D.bookings.slice().sort((a, c) => a.shoot_start.localeCompare(c.shoot_start))) {
      const c = X.cli.get(b.client_id) || {}, paid = X.paid.get(b.id) || 0;
      rows.push([b.code, c.full_name, c.phone, b.title, STATUS[b.status], dmy(vnDay(b.shoot_start)), time(b.shoot_start) + (b.shoot_end ? '–' + time(b.shoot_end) : ''), [PLACE[b.location_type], b.location_note].filter(Boolean).join(' · '),
        b.delivery_deadline ? dmy(b.delivery_deadline) : '', b.package_name, b.total_amount || 0, paid, (b.total_amount || 0) - paid, b.notes]);
    }
    name = 'lich-hen';
  } else if (kind === 'khach') {
    rows = [['Họ tên', 'SĐT', 'Zalo', 'Phân loại', 'Số lịch', 'Đã thu', 'Mạng xã hội', 'Ghi chú', 'Ngày thêm']];
    for (const c of D.clients) {
      const bs = (X.byClient.get(c.id) || []).filter(live);
      rows.push([c.full_name, c.phone, c.zalo_phone, TAG[c.tag] || '', bs.length, bs.reduce((s, b) => s + (X.paid.get(b.id) || 0), 0), c.social_url, c.notes, c.created_at ? dmy(vnDay(c.created_at)) : '']);
    }
    name = 'khach-hang';
  } else {
    rows = [['Ngày', 'Loại', 'Nội dung', 'Khách / Danh mục', 'Phương thức', 'Thu', 'Chi', 'Ghi chú']];
    const all2 = [];
    for (const p of D.payments) { const b = X.bk.get(p.booking_id) || {}, c = X.cli.get(b.client_id) || {}; all2.push([vnDay(p.paid_at), 'Thu', KIND[p.kind] + (b.code ? ' · #' + b.code : ''), c.full_name || '', METHOD[p.method] || '', p.kind === 'refund' ? -p.amount : p.amount, '', p.note]); }
    for (const e of D.expenses) all2.push([e.spent_on, 'Chi', 'Chi phí', e.category, '', '', e.amount, e.note]);
    all2.sort((a, b) => a[0].localeCompare(b[0]));
    rows.push(...all2.map((r) => [dmy(r[0]), ...r.slice(1)]));
    name = 'thu-chi';
  }
  saveFile(`solo-${name}-${stamp()}.csv`, toCsv(rows), 'text/csv;charset=utf-8');
  toast(`Đã tải ${rows.length - 1} dòng`);
}
function sheetsPage() {
  const b = (k, ic, t, n) => `<button data-act="csv" data-v="${k}">${ic}<span>${t}<small>${n} dòng</small></span>${IC.download}</button>`;
  return `<div class="menu">${b('lich', IC.cal, 'Lịch hẹn', D.bookings.length)}${b('khach', IC.users, 'Khách hàng', D.clients.length)}${b('thu-chi', IC.money, 'Thu – chi', D.payments.length + D.expenses.length)}</div>
    <div class="card" style="margin-top:12px"><h3 style="margin-top:0">Mở bằng Google Sheets</h3>
      <p class="sub" style="margin:0">Tải tệp .csv về rồi mở bằng ứng dụng <b>Google Trang tính</b>, hoặc vào sheets.google.com › Tệp › Nhập › Tải lên. Excel cũng mở được và đọc đúng tiếng Việt.</p></div>`;
}
// ---- Nhật ký hoạt động: dựng từ thời điểm tạo/sửa của dữ liệu (không có bảng nhật ký riêng) ----
function activityLog() {
  const ev = [], name = (b) => (X.cli.get(b.client_id) || {}).full_name || '—';
  for (const b of D.bookings) {
    if (b.created_at) ev.push({ t: b.created_at, ic: IC.cal, s: `Tạo lịch #${b.code}`, d: name(b) + ' · chụp ' + dmy(vnDay(b.shoot_start)), h: '#/lich/' + b.id });
    if (b.completed_at) ev.push({ t: b.completed_at, ic: IC.check, s: `Hoàn thành lịch #${b.code}`, d: name(b), h: '#/lich/' + b.id });
    else if (b.updated_at && b.created_at && Date.parse(b.updated_at) - Date.parse(b.created_at) > 60000) ev.push({ t: b.updated_at, ic: IC.edit, s: `Cập nhật lịch #${b.code}`, d: name(b) + ' · ' + STATUS[b.status], h: '#/lich/' + b.id });
  }
  for (const c of D.clients) if (c.created_at) ev.push({ t: c.created_at, ic: IC.user, s: 'Thêm khách hàng', d: c.full_name, h: '#/khach/' + c.id });
  for (const p of D.payments) { const b = X.bk.get(p.booking_id) || {}; ev.push({ t: p.created_at || p.paid_at, ic: IC.money, s: (p.kind === 'refund' ? 'Hoàn ' : 'Thu ') + money(p.amount), d: KIND[p.kind] + ' · ' + name(b), h: '#/lich/' + p.booking_id }); }
  for (const e of D.expenses) ev.push({ t: e.created_at || e.spent_on, ic: IC.wallet, s: 'Chi ' + money(e.amount), d: e.category + (e.note ? ' · ' + e.note : ''), h: '#/tai-chinh' });
  ev.sort((a, b) => b.t.localeCompare(a.t));
  let h = `<div class="top"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:22px">Nhật ký hoạt động<small>Việc làm gần đây trên điện thoại và máy tính</small></h1></div>`;
  if (!ev.length) return h + '<div class="card"><div class="empty">Chưa có hoạt động nào.</div></div>';
  let last = '';
  for (const e of ev.slice(0, 150)) {
    const d = vnDay(e.t);
    if (d !== last) { if (last) h += '</div>'; h += `<div class="day">${dayShort(d)}${d === today() ? '<span class="today">Hôm nay</span>' : ''}</div><div class="menu">`; last = d; }
    h += `<a href="${esc(e.h)}">${e.ic}<span>${e.s}<small>${esc(e.d)}</small></span><i>${time(e.t)}</i></a>`;
  }
  return h + '</div>';
}
// ---- Hướng dẫn & Pháp lý: trang tĩnh ----
function guide() {
  const st = (n, t, p) => `<div class="card"><div class="sec"><i class="ic">${n}</i><b>${t}</b></div><p class="sub" style="margin:0">${p}</p></div>`;
  return `<div class="top"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:22px">Hướng dẫn<small>Dùng Solo Studio trên điện thoại</small></h1></div>`
    + st(1, 'Đăng nhập & đồng bộ', 'Đăng nhập đúng tài khoản Google đã dùng ở Solo trên máy tính. Sửa ở đâu thì bên kia cũng tự cập nhật sau vài giây — máy tính cần đang mở Solo và có mạng.')
    + st(2, 'Tạo lịch hẹn', 'Bấm nút <b>+</b> ở Tổng quan hoặc Lịch hẹn, đi qua 4 bước: khách hàng → ngày giờ, nơi chụp, hạn giao ảnh → gói dịch vụ, giảm giá, cọc → xác nhận.')
    + st(3, 'Xác nhận, giao ảnh, huỷ', 'Mở một lịch hẹn để <b>Xác nhận lịch</b>, bấm <b>Đã giao xong</b> khi giao ảnh, hoặc <b>Huỷ lịch</b> (vẫn khôi phục được ở mục Đã huỷ).')
    + st(4, 'Ghi nhận tiền', 'Trong lịch hẹn bấm <b>+ Ghi nhận thanh toán</b> mỗi lần khách trả tiền. Số còn nợ tự tính. Chi phí ghi ở <b>Tài chính › + Chi phí</b>.')
    + st(5, 'Gọi & nhắn khách', 'Ở hồ sơ khách hoặc lịch hẹn có nút <b>Gọi</b> và <b>Zalo</b>.')
    + st(6, 'Ẩn số tiền', 'Bấm hình con mắt ở Tổng quan (hoặc Cài đặt › Ẩn số tiền) để che số tiền khi đưa máy cho khách xem.')
    + st(7, 'Đưa lịch vào Google Calendar', 'Cài đặt › Google Calendar › Tải tệp lịch, rồi mở bằng Lịch Google. Mỗi buổi có nhắc trước 1 ngày và 2 giờ.')
    + st(8, 'Xuất bảng tính', 'Cài đặt › Google Sheets để tải lịch hẹn, khách hàng, thu chi dạng bảng tính.');
}
function legal(kind) {
  const head2 = (t) => `<div class="top"><button class="ib" data-act="back" aria-label="Quay lại">${IC.back}</button><h1 style="font-size:22px">${t}</h1></div>`;
  const sec = (t, p) => `<div class="card"><h3 style="margin-top:0">${t}</h3><p class="sub" style="margin:0">${p}</p></div>`;
  if (kind === 'bao-mat') return head2('Chính sách bảo mật')
    + sec('Dữ liệu gì được lưu', 'Khách hàng, lịch chụp, thu chi, gói dịch vụ và thông tin studio do bạn nhập. Khi đăng nhập Google, ứng dụng chỉ nhận tên, email và ảnh đại diện.')
    + sec('Lưu ở đâu', 'Trên máy tính chạy Solo Studio và trong kho dữ liệu trên mây (Supabase) của riêng studio. Điện thoại giữ một bản tạm để mở nhanh khi mạng yếu. Mọi đường truyền đều mã hoá (HTTPS).')
    + sec('Ai xem được', 'Chỉ tài khoản Google đã được cấp quyền cho studio. Dữ liệu không được bán, không dùng để quảng cáo, không gửi cho bên thứ ba ngoài nhà cung cấp lưu trữ.')
    + sec('Quyền của bạn', 'Bạn có thể xuất toàn bộ dữ liệu (Cài đặt › Google Sheets), xoá bản tạm trên điện thoại hoặc đăng xuất bất cứ lúc nào (Thêm › Dữ liệu và quyền truy cập).');
  if (kind === 'dieu-khoan') return head2('Điều khoản dịch vụ')
    + sec('Phạm vi sử dụng', 'Solo Studio dùng để quản lý lịch chụp, khách hàng và tiền của studio bạn. Bạn chịu trách nhiệm về nội dung mình nhập, kể cả thông tin cá nhân của khách hàng.')
    + sec('Tài khoản', 'Giữ an toàn tài khoản Google dùng để đăng nhập. Ai đăng nhập được tài khoản đó sẽ xem và sửa được dữ liệu studio.')
    + sec('Sao lưu', 'Nên sao lưu định kỳ thư mục dữ liệu trên máy tính (Cài đặt › Dữ liệu trong Solo trên máy tính). Kho dữ liệu trên mây gói miễn phí có thể tạm dừng nếu lâu không dùng; mở Solo trên máy tính sẽ dùng lại bình thường.')
    + sec('Giới hạn', 'Ứng dụng được cung cấp nguyên trạng. Hãy kiểm tra lại số tiền và lịch hẹn quan trọng trước khi gửi cho khách.');
  const P = prof();
  return head2('Dữ liệu và quyền truy cập')
    + `<div class="grp">Quyền ứng dụng dùng</div><div class="menu">
        <div class="mi">${IC.google}<span>Tài khoản Google<small>Tên, email, ảnh đại diện — chỉ để đăng nhập</small></span></div>
        <div class="mi">${IC.db}<span>Bộ nhớ của ứng dụng<small>Lưu bản tạm dữ liệu để mở nhanh</small></span></div>
        <div class="mi">${IC.shield}<span>Không dùng<small>Vị trí, danh bạ, máy ảnh, micro, thông báo đẩy</small></span></div></div>
      <div class="grp">Dữ liệu của studio</div><div class="card kv">
        <div><span>Khách hàng</span><b>${num(D.clients.length)}</b></div><div><span>Lịch hẹn</span><b>${num(D.bookings.length)}</b></div>
        <div><span>Thu / chi</span><b>${num(D.payments.length)} / ${num(D.expenses.length)}</b></div><div><span>Tài khoản ngân hàng</span><b>${P.bank_account_no ? 'Đã lưu' : 'Chưa lưu'}</b></div></div>
      <div class="menu" style="margin-top:12px"><a href="#/cai-dat/google-sheets">${IC.download}<span>Xuất toàn bộ dữ liệu</span>${CHEV}</a>
        <button data-act="clear-cache">${IC.trash}<span>Xoá bản tạm trên điện thoại<small>Không ảnh hưởng dữ liệu trên máy tính và trên mây</small></span>${CHEV}</button>
        <button data-act="logout">${IC.out}<span style="color:var(--red)">Đăng xuất</span></button></div>`;
}
// ---- Thông báo nhắc lịch (Web Push qua dịch vụ nhac-lich trên Supabase) ----
// Mốc nhắc trước giờ chụp (phút), tối đa 3. prefs.shoot = còn mốc nào không (giữ cho máy chủ bản cũ).
const LEADS = [[10, '10 phút'], [15, '15 phút'], [30, '30 phút'], [60, '1 giờ'], [120, '2 giờ'], [1440, '1 ngày']];
function pushNorm(p = {}) {
  let lead = Array.isArray(p.lead) ? p.lead.map(Number).filter((v) => LEADS.some(([m]) => m === v)) : p.shoot === false ? [] : [120, 1440];
  lead = [...new Set(lead)].sort((x, y) => y - x).slice(0, 3);
  return { shoot: lead.length > 0, deadline: p.deadline !== false, album: p.album !== false, lead };
}
const PUSH = { checked: false, busy: false, on: false, prefs: pushNorm(load('solo.pushPrefs') || {}), err: '' };
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol === 'https:';
const nhac = (act, extra = {}) => req('POST', '/functions/v1/nhac-lich', { act, ...extra });
const u8key = (s) => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
async function pushSub() { const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
async function pushLoad() {
  PUSH.checked = true;
  try {
    const s = await pushSub();
    if (s && Notification.permission === 'granted') {
      const r = await nhac('state', { endpoint: s.endpoint });
      PUSH.on = r.on; if (r.prefs) { PUSH.prefs = pushNorm(r.prefs); save('solo.pushPrefs', PUSH.prefs); }
      if (!r.on) await nhac('sub', { sub: s.toJSON(), prefs: PUSH.prefs }).then(() => { PUSH.on = true; }); // máy chủ mất đăng ký → gửi lại
    } else PUSH.on = false;
    PUSH.err = '';
  } catch (e) { PUSH.err = viErr(e); }
  if (location.hash === '#/cai-dat/thong-bao') render();
}
async function pushOn() {
  if (!pushOk()) return toast('Điện thoại này không hỗ trợ thông báo', true);
  PUSH.busy = true; render();
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Thông báo đang bị chặn. Mở Cài đặt điện thoại › Ứng dụng › Solo Studio › Thông báo để bật.' : 'Chưa cho phép thông báo');
    const reg = await navigator.serviceWorker.ready;
    let s = await reg.pushManager.getSubscription();
    if (!s) { const { key } = await nhac('key'); s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8key(key) }); }
    await nhac('sub', { sub: s.toJSON(), prefs: PUSH.prefs });
    PUSH.on = true; PUSH.err = ''; toast('Đã bật thông báo nhắc lịch');
  } catch (e) { toast(e.message && !e.status ? e.message : viErr(e), true); }
  PUSH.busy = false; render();
}
async function pushOff() {
  PUSH.busy = true; render();
  try { const s = await pushSub(); if (s) { await nhac('unsub', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } PUSH.on = false; toast('Đã tắt thông báo'); }
  catch (e) { toast(viErr(e), true); }
  PUSH.busy = false; render();
}
// Lưu trên máy (để bật thông báo sau vẫn giữ lựa chọn) và gửi lên máy chủ nếu đang bật
async function pushSave(next) {
  const old = PUSH.prefs; PUSH.prefs = pushNorm(next); save('solo.pushPrefs', PUSH.prefs); render();
  if (!PUSH.on) return;
  try { const s = await pushSub(); if (s) await nhac('sub', { sub: s.toJSON(), prefs: PUSH.prefs }); }
  catch (e) { PUSH.prefs = old; save('solo.pushPrefs', old); render(); toast(viErr(e), true); }
}
const pushPref = (k) => pushSave({ ...PUSH.prefs, [k]: !PUSH.prefs[k] });
function pushLead(v) {
  const cur = PUSH.prefs.lead;
  if (!v) return pushSave({ ...PUSH.prefs, lead: [] });
  if (cur.includes(v)) return pushSave({ ...PUSH.prefs, lead: cur.filter((x) => x !== v) });
  if (cur.length >= 3) return toast('Chọn tối đa 3 mốc nhắc · bỏ bớt một mốc trước', true);
  pushSave({ ...PUSH.prefs, lead: [...cur, v] });
}
function pushPage() {
  const ok = pushOk();
  if (ok && !PUSH.checked) { pushLoad(); return '<div class="card"><div class="empty">Đang kiểm tra…</div></div>'; }
  const blocked = ok && Notification.permission === 'denied', P = PUSH.prefs;
  const sw = (on) => `<i class="sw ${on ? 'on' : ''}"></i>`;
  const sec = (t, sub) => `<div class="grp np-g">${t}</div>${sub ? `<p class="np-sub">${sub}</p>` : ''}`;
  const tg = (k, on) => `<div class="menu"><button data-act="push-pref" data-v="${k}"><i class="np-ic">${IC.phone2}</i><span>Thông báo đẩy</span>${sw(on)}</button></div>`;
  const state = !ok ? 'Trình duyệt này không hỗ trợ. Hãy mở bằng app Solo Studio đã cài.' : PUSH.busy ? 'Đang xử lý…' : blocked ? 'Đang bị chặn trong cài đặt điện thoại.' : PUSH.on ? 'Đang nhận thông báo trên máy này.' : 'Nhận thông báo trên máy này.';
  const chip = (v, t, on) => `<button class="chip np-c ${on ? 'on' : ''}" data-act="push-lead" data-v="${v}">${on && v ? '<i></i>' : ''}${t}</button>`;
  return `<p class="np-intro">Chọn những thông báo bạn muốn nhận. Cài đặt áp dụng cho điện thoại này.</p>
    ${sec('Trên máy này')}
    <div class="card np-dev"><i class="np-ic gry">${IC.bell}</i><div class="bd"><b>Thông báo đẩy</b><small>${state}</small></div>${ok ? `<button class="btn sm ${PUSH.on ? 'ghost' : ''}" data-act="push-toggle" ${PUSH.busy ? 'disabled' : ''}>${PUSH.on ? 'Tắt' : 'Bật'}</button>` : ''}</div>
    ${sec('Nhắc trước giờ chụp', 'Chọn tối đa 3 mốc nhắc. Solo Studio gửi thông báo đẩy đến điện thoại của bạn theo các mốc này.')}
    <div class="card np-leads"><div class="chips wrap">${chip(0, 'Không nhắc', !P.lead.length)}${LEADS.map(([v, t]) => chip(v, t, P.lead.includes(v))).join('')}</div></div>
    ${sec('Hạn giao ảnh', 'Lúc 8 giờ sáng hôm trước và sáng đúng ngày hạn giao ảnh cho khách.')}${tg('deadline', P.deadline)}
    ${sec('Album chọn ảnh', 'Khi khách chọn xong và bấm "Gửi hậu kỳ" trong album.')}${tg('album', P.album)}
    ${PUSH.on ? `<button class="btn ghost" data-act="push-test" style="margin-top:18px">${IC.bell}Gửi thử một thông báo</button>` : ''}
    ${PUSH.err ? `<p class="hint" style="margin:10px 4px;color:var(--red)">${esc(PUSH.err)}</p>` : ''}
    <p class="hint" style="margin:14px 4px">${PUSH.on ? '' : 'Bấm <b>Bật</b> ở trên để bắt đầu nhận thông báo; các lựa chọn bên dưới được giữ lại. '}Thông báo được gửi từ máy chủ trên mây, nên vẫn nhận được khi máy tính tắt và khi app đang đóng. Lịch hẹn đã huỷ hoặc đã giao xong thì không nhắc.</p>`;
}
function themeSheet() {
  const t = theme();
  openSheet(`${shHead('Giao diện')}<div class="menu">${Object.entries(THEMES).map(([k, v]) => `<button data-act="theme-set" data-v="${k}"><span>${v}</span>${k === t ? IC.check : ''}</button>`).join('')}</div>`);
}
async function setSave(sec) {
  const v = (s) => ($(s) ? $(s).value : '').trim();
  const P = prof();
  let row;
  if (sec === 'thuong-hieu') {
    row = { brand_name: v('#s-brand'), photographer_name: v('#s-who') || null, phone: v('#s-phone') || null, email: v('#s-email') || null, facebook_url: v('#s-fb') || null, instagram_url: v('#s-ig') || null };
    if (!row.brand_name) return toast('Nhập tên thương hiệu', true);
    for (const k of ['facebook_url', 'instagram_url']) if (row[k] && !/^https?:\/\//i.test(row[k])) row[k] = 'https://' + row[k];
  } else if (sec === 'ngan-hang') {
    const sel = v('#s-bank'), bin = sel === 'khac' ? v('#s-bin') : sel, no = v('#s-no').replace(/\s+/g, '');
    const name = fold(v('#s-name')).toUpperCase().replace(/\s+/g, ' ');
    if (!bin && !no && !name) row = { bank_bin: null, bank_name: null, bank_account_no: null, bank_account_name: null };
    else {
      if (!/^\d{6}$/.test(bin)) return toast(sel === 'khac' ? 'Mã BIN gồm đúng 6 chữ số' : 'Chọn ngân hàng', true);
      if (!/^[0-9A-Za-z]{4,19}$/.test(no)) return toast('Số tài khoản gồm 4–19 chữ số', true);
      if (!name) return toast('Nhập tên chủ tài khoản', true);
      const b = BANKS.find((x) => x[0] === bin);
      row = { bank_bin: bin, bank_name: b ? b[1] : (P.bank_bin === bin && P.bank_name) || 'Mã ' + bin, bank_account_no: no, bank_account_name: name };
    }
  } else if (sec === 'chi-phi') {
    const cats = [...new Set($('#s-cats').value.split('\n').map((s) => s.trim()).filter(Boolean))];
    if (!cats.length) return toast('Cần ít nhất một danh mục chi phí', true);
    row = { expense_categories: cats };
  } else {
    const pct = Number(v('#s-pct'));
    if (!/^\d{1,3}$/.test(v('#s-pct')) || pct > 100) return toast('Tỷ lệ cọc từ 0 đến 100', true);
    row = { default_deposit_pct: pct, confirmation_terms: v('#s-terms') || null };
  }
  const btn = $('#sgo'); btn.disabled = true;
  try {
    if (!(await upd('profile_settings', 1, { ...row, updated_at: new Date().toISOString() }))) throw new Error('Chưa có dữ liệu cài đặt trên mây. Mở Solo trên máy tính để đồng bộ trước.');
    ui.fm = null; await refresh(); toast('Đã lưu · máy tính sẽ tự cập nhật'); location.replace('#/cai-dat');
  } catch (e) { toast(viErr(e), true); btn.disabled = false; }
}
function packagesView() {
  const list = D.packages.slice().sort((a, b) => (a.sort_order - b.sort_order) || a.name.localeCompare(b.name));
  const rows = list.map((p) => `<button class="row" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left${p.is_active ? '' : ';opacity:.55'}" data-act="pkg-edit" data-v="${esc(p.id)}"><div class="bd"><b>${esc(p.name)}</b><small>${[p.included_photos ? p.included_photos + ' ảnh' : '', p.duration_minutes ? (p.duration_minutes / 60).toLocaleString('vi-VN') + ' giờ' : '', p.is_active ? '' : 'Đang ẩn'].filter(Boolean).join(' · ') || 'Bấm để sửa'}</small></div><div class="rt">${money(p.price)}</div></button>`).join('');
  return `<button class="btn" data-act="pkg-new" style="margin-bottom:14px">${IC.plus}Thêm gói</button>` + (list.length ? `<div class="card" style="padding:4px 16px"><div class="rows">${rows}</div></div>`
    : '<div class="card"><div class="empty"><b>Chưa có gói chụp nào</b>Ví dụ “Chân dung cơ bản – 1.500.000 ₫ – 15 ảnh”.</div></div>');
}
function pkgSheet(id) {
  const p = id ? D.packages.find((x) => x.id === id) : { is_active: true };
  if (!p) return;
  ui.pkg = { id, active: p.is_active !== false };
  const used = id && D.bookings.some((b) => b.package_id === id);
  openSheet(`${shHead(id ? 'Sửa gói chụp' : 'Thêm gói chụp')}
    <label class="f"><span>Tên gói *</span><input id="pk-name" value="${esc(p.name)}" autocomplete="off" placeholder="Chân dung cơ bản"></label>
    <label class="f money-in"><span>Giá *</span><input id="pk-price" data-money="1" inputmode="numeric" value="${p.price ? num(p.price) : ''}" placeholder="0"></label>
    <div style="display:flex;gap:10px"><label class="f" style="flex:1"><span>Số ảnh</span><input id="pk-photos" inputmode="numeric" value="${p.included_photos || ''}" placeholder="0"></label>
      <label class="f" style="flex:1"><span>Thời lượng (giờ)</span><input id="pk-hours" inputmode="decimal" value="${p.duration_minutes ? String(p.duration_minutes / 60).replace('.', ',') : ''}" placeholder="—"></label></div>
    <label class="f money-in"><span>Giá mỗi ảnh thêm</span><input id="pk-extra" data-money="1" inputmode="numeric" value="${p.extra_photo_price ? num(p.extra_photo_price) : ''}" placeholder="0"></label>
    <label class="f"><span>Mô tả</span><textarea id="pk-desc">${esc(p.description)}</textarea></label>
    <div class="menu"><button data-act="pk-active"><span>Hiện khi tạo lịch</span><i class="sw ${ui.pkg.active ? 'on' : ''}" id="pk-sw"></i></button></div>
    <div class="btns"><button class="btn ghost" data-act="sheet-close">Huỷ</button><button class="btn" data-act="pk-save" id="pkgo">${id ? 'Lưu' : 'Thêm gói'}</button></div>
    ${id && !used ? `<button class="link" style="color:var(--red)" data-act="pk-del" data-v="${esc(id)}">Xoá gói này</button>` : id ? '<p class="hint">Gói đã dùng trong lịch chụp nên không xoá được, chỉ tắt “Hiện khi tạo lịch”.</p>' : ''}`);
}
async function pkgSave() {
  const name = $('#pk-name').value.trim(), hs = $('#pk-hours').value.trim(), hrs = Number(hs.replace(',', '.'));
  if (!name) return toast('Nhập tên gói', true);
  if (hs && !(hrs > 0)) return toast('Thời lượng không hợp lệ', true);
  const row = { name, price: parseMoney($('#pk-price').value), included_photos: Number(digits($('#pk-photos').value)) || 0, extra_photo_price: parseMoney($('#pk-extra').value),
    duration_minutes: hrs > 0 ? Math.round(hrs * 60) : null, description: $('#pk-desc').value.trim() || null, is_active: ui.pkg.active };
  const btn = $('#pkgo'); btn.disabled = true;
  try {
    if (ui.pkg.id) await upd('service_packages', ui.pkg.id, row);
    else await ins('service_packages', { ...row, sort_order: D.packages.reduce((m, p) => Math.max(m, p.sort_order || 0), 0) + 1 });
    closeSheet(); await refresh(); toast(ui.pkg.id ? 'Đã lưu gói' : 'Đã thêm gói');
  } catch (e) { toast(viErr(e), true); btn.disabled = false; }
}

// ---------------- bảng trượt ----------------
function openSheet(html) { $('#sheetBox').innerHTML = html; $('#sheet').hidden = false; document.body.style.overflow = 'hidden'; }
function closeSheet(silent) { if ($('#sheet').hidden) return; $('#sheet').hidden = true; $('#sheetBox').innerHTML = ''; document.body.style.overflow = ''; if (!silent) ui.sheet = null; }
const shHead = (t, s) => `<div class="sh-h"><div><b>${t}</b>${s ? `<small>${s}</small>` : ''}</div><button data-act="sheet-close" aria-label="Đóng">${IC.x}</button></div>`;
function paySheet(bid) {
  const b = X.bk.get(bid); if (!b) return;
  const paid = X.paid.get(bid) || 0, due = Math.max(0, X.due(b));
  const kind = paid === 0 ? 'deposit' : 'final';
  const amt = paid === 0 && b.deposit_required ? Math.min(b.deposit_required, due || b.deposit_required) : due;
  ui.pay = { bid, kind, method: 'transfer' };
  openSheet(`${shHead('Ghi nhận thanh toán', 'Một lần khách trả tiền')}
    <label class="f money-in"><span>Số tiền</span><input id="pay-amt" data-money="1" value="${amt ? num(amt) : ''}" inputmode="numeric" placeholder="0"></label>
    <p class="hint">Còn phải thu: <b class="${due ? 'bad' : 'ok'}">${money(due)}</b></p>
    <label class="f"><span>Loại</span></label><div class="chips wrap" style="margin:-8px 0 14px" id="pay-kind">${Object.entries(KIND).map(([k, v]) => `<button class="chip ${k === kind ? 'on' : ''}" data-act="pay-kind" data-v="${k}">${v}</button>`).join('')}</div>
    <label class="f"><span>Phương thức</span></label><div class="seg" style="margin-top:-8px" id="pay-m"><button class="on" data-act="pay-m" data-v="transfer">Chuyển khoản</button><button data-act="pay-m" data-v="cash">Tiền mặt</button></div>
    <label class="f"><span>Ngày</span><input type="date" id="pay-day" value="${today()}"></label>
    <label class="f"><span>Ghi chú</span><input id="pay-note" placeholder="Ví dụ: khách cọc giữ lịch" autocomplete="off"></label>
    <div class="btns"><button class="btn ghost" data-act="sheet-close">Huỷ</button><button class="btn" data-act="pay-save" id="paygo">Lưu thanh toán</button></div>`);
}
async function paySave() {
  const amount = parseMoney($('#pay-amt').value);
  if (!amount) return toast('Nhập số tiền', true);
  const d = $('#pay-day').value || today();
  const btn = $('#paygo'); btn.disabled = true;
  try {
    await ins('payments', { booking_id: ui.pay.bid, kind: ui.pay.kind, amount, method: ui.pay.method, paid_at: d === today() ? new Date().toISOString() : toIso(d, '12:00'), note: $('#pay-note').value.trim() || null });
    closeSheet(); await refresh(); toast('Đã ghi nhận ' + num(amount) + ' ₫');
  } catch (e) { toast(viErr(e), true); btn.disabled = false; }
}
function expSheet() {
  const cats = D.cats.length ? D.cats : ['Thuê studio', 'Makeup', 'Thuê đồ', 'In ấn', 'Khác'];
  ui.exp = { cat: cats[0] };
  openSheet(`${shHead('Thêm chi phí')}
    <label class="f money-in"><span>Số tiền</span><input id="ex-amt" data-money="1" inputmode="numeric" placeholder="0" autofocus></label>
    <label class="f"><span>Danh mục</span></label><div class="chips wrap" style="margin:-8px 0 14px" id="ex-cat">${cats.map((c, i) => `<button class="chip ${i ? '' : 'on'}" data-act="ex-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <label class="f"><span>Ngày</span><input type="date" id="ex-day" value="${today()}"></label>
    <label class="f"><span>Ghi chú</span><input id="ex-note" autocomplete="off"></label>
    <div class="btns"><button class="btn ghost" data-act="sheet-close">Huỷ</button><button class="btn" data-act="ex-save" id="exgo">Lưu chi phí</button></div>`);
}
async function expSave() {
  const amount = parseMoney($('#ex-amt').value);
  if (!amount) return toast('Nhập số tiền', true);
  const btn = $('#exgo'); btn.disabled = true;
  try {
    await ins('expenses', { category: ui.exp.cat, amount, spent_on: $('#ex-day').value || today(), note: $('#ex-note').value.trim() || null });
    closeSheet(); await refresh(); toast('Đã thêm chi phí');
  } catch (e) { toast(viErr(e), true); btn.disabled = false; }
}
function confirmSheet(title, text, okText, act, v) {
  openSheet(`${shHead(title)}<p style="margin:0 0 18px;color:var(--mut)">${text}</p>
    <div class="btns"><button class="btn ghost" data-act="sheet-close">Thôi</button><button class="btn" style="background:var(--red)" data-act="${act}" data-v="${esc(v)}">${okText}</button></div>`);
}

// ---------------- sự kiện ----------------
const ACT = {
  google: async (el) => { el.disabled = true; loginMsg = ''; try { await googleLogin(); } catch (e) { el.disabled = false; $('#lm').textContent = e.message; } },
  reload: () => refresh(),
  eye: () => { hide = !hide; localStorage.setItem(K.hide, hide ? '1' : '0'); render(); },
  back: () => { if (history.length > 1) history.back(); else go('#/tong-quan'); },
  'cal-today': () => { ui.cal = 'lich'; ui.month = null; ui.day = today(); },
  'cal-list': () => { ui.cal = 'ds'; ui.lt = 'sap'; },
  'cal-mode': (el) => { ui.cal = el.dataset.v; render(); },
  lt: (el) => { ui.lt = el.dataset.v; render(); },
  month: (el) => { ui.month = addMonth(ui.month || today().slice(0, 7), +el.dataset.v); ui.day = null; render(); },
  month2: (el) => { ui.month2 = addMonth(ui.month2 || today().slice(0, 7), +el.dataset.v); render(); },
  day: (el) => { ui.day = el.dataset.v; ui.month = el.dataset.v.slice(0, 7); render(); },
  'new-on': (el) => { W = newW({ date: el.dataset.v }); go('#/tao'); },
  'new-for': (el) => { W = newW({ clientId: el.dataset.v }); go('#/tao'); },
  'edit-booking': (el) => { W = wFromBooking(X.bk.get(el.dataset.v)); go('#/sua/' + el.dataset.v); },
  status: async (el) => {
    const s = el.dataset.v, id = el.dataset.id;
    if (s === 'cancelled') return confirmSheet('Huỷ lịch này?', 'Lịch vẫn được giữ lại trong mục Đã huỷ, có thể khôi phục.', 'Huỷ lịch', 'status-go', id + '|' + s);
    ACT['status-go']({ dataset: { v: id + '|' + s } });
  },
  'status-go': async (el) => {
    const [id, s] = el.dataset.v.split('|');
    try { await upd('bookings', id, { status: s }); closeSheet(); await refresh(); toast(STATUS[s]); } catch (e) { toast(viErr(e), true); }
  },
  'del-booking': (el) => {
    const b = X.bk.get(el.dataset.v), n = (X.pays.get(b.id) || []).length;
    confirmSheet('Xoá hẳn lịch #' + esc(b.code) + '?', `Lịch${n ? ` và ${n} lần thu tiền của lịch` : ''} sẽ bị xoá ở cả điện thoại và máy tính, không lấy lại được. Nếu chỉ không chụp nữa, hãy bấm <b>Huỷ lịch</b>.`, 'Xoá hẳn', 'del-booking-go', b.id);
  },
  'del-booking-go': async (el) => {
    try { await del('bookings', el.dataset.v); closeSheet(); await refresh(); toast('Đã xoá lịch'); location.replace('#/lich'); } catch (e) { toast(viErr(e), true); }
  },
  pay: (el) => paySheet(el.dataset.v),
  'pay-kind': (el) => { ui.pay.kind = el.dataset.v; $$('#pay-kind .chip').forEach((b) => b.classList.toggle('on', b === el)); },
  'pay-m': (el) => { ui.pay.method = el.dataset.v; $$('#pay-m button').forEach((b) => b.classList.toggle('on', b === el)); },
  'pay-save': () => paySave(),
  'pay-menu': (el) => {
    const p = D.payments.find((x) => x.id === el.dataset.v); if (!p) return;
    confirmSheet('Xoá lần thu này?', `${KIND[p.kind]} ${money(p.amount)} ngày ${dmy(vnDay(p.paid_at))}. Xoá ở cả điện thoại và máy tính.`, 'Xoá', 'pay-del', p.id);
  },
  'pay-del': async (el) => { try { await del('payments', el.dataset.v); closeSheet(); await refresh(); toast('Đã xoá'); } catch (e) { toast(viErr(e), true); } },
  'exp-new': () => expSheet(),
  'ex-cat': (el) => { ui.exp.cat = el.dataset.v; $$('#ex-cat .chip').forEach((b) => b.classList.toggle('on', b === el)); },
  'ex-save': () => expSave(),
  'exp-menu': (el) => {
    const e = D.expenses.find((x) => x.id === el.dataset.v); if (!e) return;
    confirmSheet('Xoá khoản chi này?', `${esc(e.category)} ${money(e.amount)} ngày ${dmy(e.spent_on)}.`, 'Xoá', 'exp-del', e.id);
  },
  'exp-del': async (el) => { try { await del('expenses', el.dataset.v); closeSheet(); await refresh(); toast('Đã xoá'); } catch (e) { toast(viErr(e), true); } },
  'client-save': (el) => clientSave(el.dataset.v || null),
  'client-del': (el) => confirmSheet('Xoá khách này?', 'Khách chưa có lịch nào. Xoá ở cả điện thoại và máy tính.', 'Xoá', 'client-del-go', el.dataset.v),
  'client-del-go': async (el) => { try { await del('clients', el.dataset.v); closeSheet(); ui.fm = null; await refresh(); toast('Đã xoá khách'); location.replace('#/khach'); } catch (e) { toast(viErr(e), true); } },
  logout: () => confirmSheet('Đăng xuất?', 'Dữ liệu vẫn còn nguyên trên máy tính và trên mây.', 'Đăng xuất', 'logout-go', ''),
  'logout-go': async () => { try { await req('POST', '/auth/v1/logout', {}); } catch {} ses = null; save(K.ses, null); D = null; save(K.data, null); X = null; closeSheet(); location.hash = '#/tong-quan'; render(); },
  'sheet-close': () => closeSheet(),
  // ---- cài đặt ----
  'set-save': (el) => setSave(el.dataset.v),
  theme: () => themeSheet(),
  ics: () => { const r = buildIcs(); if (!r.n) return toast('Chưa có lịch chụp nào', true); saveFile(`solo-lich-chup-${stamp()}.ics`, r.text, 'text/calendar;charset=utf-8'); toast(`Đã tải ${r.n} sự kiện · mở bằng Lịch Google`); },
  csv: (el) => exportCsv(el.dataset.v),
  'push-toggle': () => (PUSH.on ? pushOff() : pushOn()),
  'push-pref': (el) => pushPref(el.dataset.v),
  'push-lead': (el) => pushLead(+el.dataset.v),
  'push-test': async () => { try { const s = await pushSub(); if (!s) throw new Error('Điện thoại này chưa bật thông báo'); await nhac('test', { endpoint: s.endpoint }); toast('Đã gửi · chờ vài giây'); } catch (e) { toast(e.status ? viErr(e) : e.message, true); } },
  'clear-cache': () => confirmSheet('Xoá bản tạm?', 'Dữ liệu trên máy tính và trên mây giữ nguyên. Ứng dụng sẽ tải lại từ mây.', 'Xoá bản tạm', 'clear-cache-go', ''),
  'clear-cache-go': async () => { save(K.data, null); closeSheet(); D = null; render(); await refresh(); toast('Đã xoá bản tạm và tải lại'); },
  'theme-set': (el) => { if (el.dataset.v === 'auto') localStorage.removeItem('solo.theme'); else localStorage.setItem('solo.theme', el.dataset.v); applyTheme(); closeSheet(); render(); },
  'pkg-new': () => pkgSheet(null),
  'pkg-edit': (el) => pkgSheet(el.dataset.v),
  'pk-active': () => { ui.pkg.active = !ui.pkg.active; $('#pk-sw').classList.toggle('on', ui.pkg.active); },
  'pk-save': () => pkgSave(),
  'pk-del': (el) => confirmSheet('Xoá gói này?', 'Gói chưa dùng trong lịch nào. Xoá ở cả điện thoại và máy tính.', 'Xoá', 'pk-del-go', el.dataset.v),
  'pk-del-go': async (el) => { try { await del('service_packages', el.dataset.v); closeSheet(); await refresh(); toast('Đã xoá gói'); } catch (e) { toast(viErr(e), true); } },
  // ---- tạo lịch ----
  'w-close': () => { W = null; ui.fm = null; if (history.length > 1) history.back(); else go('#/lich'); },
  'w-prev': () => { W.step--; render(); },
  'w-next': () => { const e = wCheck(W.step); if (e) return toast(e, true); W.step++; render(); },
  'w-save': () => wSave(),
  'w-pick': (el) => { W.clientId = el.dataset.v; W.cq = ''; render(); },
  'w-unpick': () => { W.clientId = null; render(); },
  'w-type': (el) => {
    const t = el.dataset.v; W.type = W.type === t ? '' : t;
    const c = W.clientId ? X.cli.get(W.clientId) : { full_name: W.cname };
    const nm = (c && c.full_name || '').trim().split(/\s+/).slice(-2).join(' ');
    if (W.type && (!W.title || TYPES.some((x) => W.title.startsWith(x)))) W.title = W.type + (nm ? ' · ' + nm : '');
    render();
  },
  'w-date': (el) => { const old = W.date; W.date = el.dataset.v; if (W.deadline) W.deadline = addDays(W.deadline, (Date.parse(W.date) - Date.parse(old)) / 864e5); render(); },
  'w-start': (el) => { W.start = el.dataset.v; render(); },
  'w-dur': (el) => { W.dur = +el.dataset.v; render(); },
  'w-loc': (el) => { W.loc = el.dataset.v; render(); },
  'w-dl': (el) => { W.deadline = +el.dataset.v ? addDays(W.date, +el.dataset.v) : ''; render(); },
  'w-mode': (el) => { W._custom = el.dataset.v === 'tuy'; if (W._custom) W.pkgId = null; else { W.pkgName = ''; W.price = 0; } render(); },
  'w-pkg': (el) => {
    const p = D.packages.find((x) => x.id === el.dataset.v);
    Object.assign(W, { pkgId: p.id, pkgName: p.name, price: p.price, included: p.included_photos, extraPrice: p.extra_photo_price, deposit: null });
    if (p.duration_minutes && !W.id) W.dur = p.duration_minutes;
    render();
  },
  'w-disc': (el) => { W.discPct = el.dataset.v === 'p'; W.discount = 0; render(); },
  'w-pm': (el) => { W.payMethod = el.dataset.v; render(); },
  'w-st': (el) => { W.status = el.dataset.v; render(); },
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const f = ACT[a.dataset.act];
  if (!f) return;
  if (a.tagName === 'BUTTON' || a.dataset.act !== 'cal-list' && a.dataset.act !== 'cal-today') e.preventDefault();
  if (a.tagName === 'A' && (a.dataset.act === 'cal-list' || a.dataset.act === 'cal-today')) { f(a, e); return; }
  f(a, e);
});
// Ô nhập: chỉ ghi vào trạng thái, không vẽ lại cả trang (giữ bộ gõ tiếng Việt đang ghép chữ)
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.money) {
    const n = parseMoney(el.value), pos = el.value.length - el.selectionStart;
    el.value = n ? num(n) : '';
    try { el.setSelectionRange(el.value.length - pos, el.value.length - pos); } catch {}
  }
  if (el.dataset.w && W) {
    const k = el.dataset.w;
    W[k] = el.dataset.money ? parseMoney(el.value) : el.value;
    if (k === 'title') W.type = '';
    if (k === 'price' || k === 'discount') {
      const t = $('#wtotal'); if (t) t.textContent = money(total());
      const dp = $('[data-w=deposit]'); if (dp && W.deposit == null) dp.value = num(depDefault());
    }
  }
  if (el.dataset.in === 'lq') { ui.lq = el.value; $('#res').innerHTML = listResults(); }
  if (el.dataset.in === 'kq') { ui.kq = el.value; $('#res').innerHTML = clientResults(); }
  if (el.dataset.in === 'w-cq') { W.cq = el.value; $('#wpick').innerHTML = pickResults(); }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 's-bank') $('#s-bin-wrap').hidden = el.value !== 'khac';
  if (el.dataset.w && el.dataset.re && W) {
    if (el.dataset.w === 'date' && !el.value) { el.value = W.date; return; }
    W[el.dataset.w] = el.value; render();
  }
});
$('#fab').onclick = () => { W = newW(ui.cal === 'lich' && ui.day && location.hash.startsWith('#/lich') ? { date: ui.day >= today() ? ui.day : today() } : {}); go('#/tao'); };
addEventListener('hashchange', () => { const p = route(); if (!['tao', 'sua', 'khach-moi', 'khach-sua'].includes(p[0])) ui.fm = null; render(); });
addEventListener('online', () => refresh(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden && ses && (!D || Date.now() - D.at > 20000) && !ui.fm) refresh(true); });
setInterval(() => { if (!document.hidden && ses && !ui.fm && $('#sheet').hidden) refresh(true); }, 30000);

// ---------------- khởi động ----------------
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
(async () => {
  if (!location.hash.startsWith('#/') && !location.search.includes('code=') && !location.search.includes('error')) history.replaceState(null, '', location.pathname + location.search + '#/tong-quan');
  await finishOAuth();
  D = ses ? load(K.data) : null;
  if (D) index(D);
  render();
  if (ses) { if (D) bar('Đang cập nhật…'); refresh(true); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Tự cập nhật: mỗi lần mở lại app thì hỏi có bản mới không; bản mới nhận quyền điều khiển thì tải lại trang
    // (chờ nếu đang điền dở biểu mẫu hay đang mở bảng trượt, để không mất chữ đang gõ).
    const hadCtl = !!navigator.serviceWorker.controller;
    let pending = false;
    const safe = () => !ui.fm && $('#sheet').hidden;
    const reloadIfSafe = () => { if (pending && safe()) { pending = false; location.reload(); } };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtl) return; pending = true; reloadIfSafe(); });
    addEventListener('hashchange', () => setTimeout(reloadIfSafe, 0));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
      reloadIfSafe();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
  }
})();
