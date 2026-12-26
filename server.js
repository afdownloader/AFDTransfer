// AFD انتقال‌یار (AFD Transfer) — سرور شبکه‌ی محلی
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { pipeline } = require('stream');

const PORT = Number(process.env.PORT) || 8080;
const DIR = path.join(__dirname, 'shared'), PUB = path.join(__dirname, 'public');
const PIN = String(crypto.randomInt(100000, 1000000));
const TOKEN = crypto.randomBytes(24).toString('hex');
const clients = new Set(), fails = new Map();

fs.mkdirSync(DIR, { recursive: true });
for (const f of fs.readdirSync(DIR)) if (f.startsWith('.up-')) fs.rmSync(path.join(DIR, f), { force: true });

// آداپتورهای مجازی در انتهای فهرست آدرس‌ها قرار می‌گیرند
const rank = ({ n, ip }) => (/virtual|vethernet|vmware|vbox|wsl|docker|vpn|tun/i.test(n) ? 10 : 0) + (ip.startsWith('192.168.') ? 0 : 1);
const ips = () => Object.entries(os.networkInterfaces())
  .flatMap(([n, a]) => a.filter(i => i.family === 'IPv4' && !i.internal).map(i => ({ n, ip: i.address })))
  .sort((a, b) => rank(a) - rank(b)).map(i => i.ip);

const json = (res, code, data, headers = {}) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
};
const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const authed = req => isLocal(req) || (req.headers.cookie || '').includes('ty=' + TOKEN);
const push = () => { for (const r of clients) r.write(`data: ${JSON.stringify({ devices: clients.size })}\n\n`); };

function clean(name) {
  let n = path.basename(String(name || '').replace(/\\/g, '/')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '');
  if (!n || n.startsWith('.')) n = 'file' + n;
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) n = '_' + n;
  const ext = path.extname(n);
  return n.slice(0, n.length - ext.length).slice(0, 100) + ext.slice(0, 16);
}
function unique(name) {
  const e = path.extname(name), b = name.slice(0, name.length - e.length);
  let n = name;
  for (let i = 2; fs.existsSync(path.join(DIR, n)); i++) n = `${b} (${i})${e}`;
  return n;
}
const list = () => fs.readdirSync(DIR, { withFileTypes: true })
  .filter(d => d.isFile() && !d.name.startsWith('.'))
  .map(d => { const s = fs.statSync(path.join(DIR, d.name)); return { name: d.name, size: s.size, time: s.mtimeMs }; })
  .sort((a, b) => b.time - a.time);

function download(req, res, name) {
  const file = path.join(DIR, path.basename(name));
  if (path.basename(file).startsWith('.') || !fs.existsSync(file)) return json(res, 404, {});
  const size = fs.statSync(file).size;
  let start = 0, end = size - 1, code = 200;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], end); }
    else start = Math.max(size - +m[2], 0);
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
    code = 206;
  }
  const utf = encodeURIComponent(path.basename(file)).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  res.writeHead(code, {
    'Content-Type': 'application/octet-stream', 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes',
    'Content-Disposition': `attachment; filename="download"; filename*=UTF-8''${utf}`,
    ...(code === 206 && { 'Content-Range': `bytes ${start}-${end}/${size}` })
  });
  if (!size) return res.end();
  pipeline(fs.createReadStream(file, { start, end }), res, () => {});
}

function handle(req, res) {
  // جلوگیری از دسترسی سایت‌های دیگر به سرور
  const host = (req.headers.host || '').replace(/:\d+$/, '');
  if (!['localhost', '127.0.0.1', ...ips()].includes(host)) return json(res, 403, {});
  if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return json(res, 403, {});

  const url = new URL(req.url, 'http://x'), p = url.pathname, name = url.searchParams.get('name') || '';
  const pages = { '/': 'index.html', '/style.css': 'style.css', '/app.js': 'app.js', '/qrcode.js': 'qrcode.js', '/logo.jpg': 'logo.jpg', '/icon.png': 'icon.png' };
  if (pages[p]) {
    const type = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg' }[pages[p].split('.').pop()];
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
    return pipeline(fs.createReadStream(path.join(PUB, pages[p])), res, () => {});
  }
  if (p === '/api/login' && req.method === 'POST') {
    const ip = req.socket.remoteAddress, f = fails.get(ip) || { n: 0, until: 0 };
    if (Date.now() < f.until) return json(res, 429, {});
    let body = '';
    req.on('data', d => { body += d; if (body.length > 20) req.destroy(); });
    return req.on('end', () => {
      if (body === PIN) { fails.delete(ip); return json(res, 200, {}, { 'Set-Cookie': `ty=${TOKEN}; HttpOnly; SameSite=Strict; Path=/` }); }
      if (++f.n >= 5) { f.n = 0; f.until = Date.now() + 60000; }
      fails.set(ip, f);
      json(res, 401, {});
    });
  }
  if (!authed(req)) return json(res, 401, {});

  if (p === '/api/info') return json(res, 200, isLocal(req) ? { pin: PIN, urls: ips().map(i => `http://${i}:${PORT}`) } : {});
  if (p === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    clients.add(res);
    req.on('close', () => { clients.delete(res); push(); });
    return push();
  }
  if (p === '/api/files' && req.method === 'GET') return json(res, 200, list());
  if (p === '/api/files' && req.method === 'DELETE') {
    const file = path.basename(name);
    if (file.startsWith('.')) return json(res, 400, {});
    fs.rmSync(path.join(DIR, file), { force: true });
    json(res, 200, {});
    return push();
  }
  if (p === '/api/upload' && req.method === 'PUT') {
    const tmp = path.join(DIR, '.up-' + crypto.randomUUID());
    return pipeline(req, fs.createWriteStream(tmp), err => {
      try {
        if (err || !req.complete) throw err;
        const saved = unique(clean(name));
        fs.renameSync(tmp, path.join(DIR, saved));
        json(res, 200, { name: saved });
        push();
      } catch {
        fs.rm(tmp, { force: true }, () => {});
        if (!res.headersSent) json(res, 500, {});
      }
    });
  }
  if (p === '/api/download') return download(req, res, name);
  json(res, 404, {});
}

const server = http.createServer((req, res) => {
  try { handle(req, res); } catch (e) { console.error(e.message); if (!res.headersSent) json(res, 500, {}); }
});
server.requestTimeout = 0; // فایل‌های بزرگ قطع نشوند
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy.` : e.message); process.exit(1); });
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  AFD Transfer is running\n  This PC:  http://localhost:${PORT}`);
  ips().forEach(i => console.log(`  Devices:  http://${i}:${PORT}`));
  console.log(`  PIN:      ${PIN}\n`);
  if (process.platform === 'win32') require('child_process').exec(`start http://localhost:${PORT}`);
});
