// Ô mật khẩu đứng trước game trên Vercel, chạy ở máy chủ nên trang và file không ra trước khi nhập.
// Chưa đặt biến môi trường MATKHAU_GAME trong Vercel: gõ mật khẩu nào cũng vào.
// Đã đặt MATKHAU_GAME (và Redeploy): chỉ đúng mật khẩu đó mới vào.
// Không lưu, không ghi log và không gửi đi đâu những gì người vào gõ.
// Biểu tượng và manifest để ngoài, vì trình duyệt tải chúng không kèm cookie khi cài app.
export const config = { runtime: 'edge', matcher: ['/((?!icons/|manifest\\.json$).*)'] };

const COOKIE = 'cvcb_vao';
const DAYS = 180;
const enc = new TextEncoder();

async function token(pw) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('co-vua-vao-v1'));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function readCookie(req) {
  for (const p of (req.headers.get('cookie') || '').split(';')) {
    const i = p.indexOf('=');
    if (i > 0 && p.slice(0, i).trim() === COOKIE) return p.slice(i + 1).trim();
  }
  return '';
}
// Chỉ quay lại đường dẫn trên chính trang này.
function safePath(p) {
  if (typeof p !== 'string' || p[0] !== '/' || p.length > 500) return '/';
  try {
    const u = new URL(p, 'https://x.invalid');
    return u.origin === 'https://x.invalid' ? u.pathname + u.search : '/';
  } catch { return '/'; }
}
const escHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HEAD = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow, noarchive' };

function screen(back, wrong) {
  return new Response(`<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive">
<title>Nhập mật khẩu</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;font:17px/1.5 system-ui,-apple-system,sans-serif;background:#2a1f3d;color:#fff6e6}
form{width:100%;max-width:360px;padding:28px 24px;border-radius:18px;background:#3a2c54;border:1px solid #5b4a7c}
h1{font-size:22px;margin:0 0 16px}label{display:block;font-size:15px;margin-bottom:6px}
input,button{width:100%;font:inherit;padding:12px 14px;border-radius:12px}
input{border:1px solid #8c7bb0;background:#1f1630;color:inherit}
button{margin-top:14px;border:0;background:#f2b636;color:#2a2233;font-weight:700;cursor:pointer}
.err{color:#ffb3a8;margin:10px 0 0;font-size:15px}
</style></head><body><form method="post" action="/__vao"><h1>Game của gia đình</h1>
<label for="p">Mật khẩu</label>
<input id="p" name="p" type="password" autocomplete="current-password" autocapitalize="none" required autofocus>
<input type="hidden" name="b" value="${escHtml(back)}">
${wrong ? '<p class="err" role="alert">Chưa đúng, thử lại nhé.</p>' : ''}
<button>Vào chơi</button></form></body></html>`, { status: 401, headers: { ...HEAD, 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY' } });
}

export default async function middleware(req) {
  const url = new URL(req.url);
  const real = (process.env.MATKHAU_GAME || '').trim();
  const want = real ? await token(real) : 'mo';

  if (url.pathname === '/__vao') {
    if (req.method !== 'POST') return new Response(null, { status: 303, headers: { ...HEAD, location: '/' } });
    let typed = '', back = '/';
    try { const f = new URLSearchParams(await req.text()); typed = (f.get('p') || '').trim(); back = safePath(f.get('b')); } catch { }
    if (!typed || (real && !same(await token(typed), want))) return screen(back, true);
    return new Response(null, { status: 303, headers: { ...HEAD, location: back,
      'set-cookie': `${COOKIE}=${want}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (same(readCookie(req), want)) return; // đi tiếp vào game
  const page = req.method === 'GET' && (req.headers.get('accept') || '').includes('text/html');
  return page ? screen(safePath(url.pathname + url.search), false)
    : new Response('Cần mật khẩu', { status: 401, headers: { ...HEAD, 'content-type': 'text/plain; charset=utf-8' } });
}
