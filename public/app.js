const $ = s => document.querySelector(s);
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const fa = n => n.toLocaleString('fa-IR', { maximumFractionDigits: 1 });
const fmt = b => {
  const units = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت'];
  let i = 0;
  while (b >= 1024 && i < 3) { b /= 1024; i++; }
  return fa(b) + ' ' + units[i];
};

async function login(pin) {
  const r = await fetch('/api/login', { method: 'POST', body: pin });
  if (r.ok) return start();
  $('#login').hidden = false;
  $('#err').textContent = r.status === 429 ? 'تلاش زیاد بود. یک دقیقه صبر کنید.' : 'کد نادرست است. دوباره وارد کنید.';
}

async function start() {
  const r = await fetch('/api/info');
  if (r.status === 401) { $('#login').hidden = false; return; }
  const info = await r.json();
  $('#login').hidden = true;
  $('#main').hidden = false;
  if (info.pin) showQR(info);

  const es = new EventSource('/api/events');
  es.onmessage = e => {
    $('#status').textContent = `متصل، ${fa(JSON.parse(e.data).devices)} دستگاه`;
    $('#status').className = 'on';
    load();
  };
  es.onerror = () => {
    $('#status').textContent = 'ارتباط قطع است';
    $('#status').className = '';
    if (es.readyState === EventSource.CLOSED) location.reload();
  };
}

function showQR({ urls, pin }) {
  $('#connect').hidden = false;
  $('#pinShow').textContent = pin;
  const select = $('#ip');
  if (!urls.length) { $('#qr').hidden = select.hidden = true; return; }
  select.replaceChildren(...urls.map(u => new Option(u, u)));
  select.onchange = () => {
    const qr = qrcode(0, 'M');
    qr.addData(`${select.value}/?pin=${pin}`);
    qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ scalable: true });
  };
  select.onchange();
}

async function load() {
  const r = await fetch('/api/files');
  if (!r.ok) return;
  const files = await r.json();
  $('#empty').hidden = files.length > 0;
  $('#list').replaceChildren(...files.map(f => {
    const li = el('li'), info = el('div', 'info'), q = '?name=' + encodeURIComponent(f.name);
    const title = el('b', '', f.name);
    title.dir = 'auto';
    info.append(title, el('small', '', `${fmt(f.size)}، ${new Date(f.time).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' })}`));
    const ext = f.name.includes('.') ? f.name.split('.').pop().slice(0, 4).toUpperCase() : 'FILE';
    const get = Object.assign(el('a', 'btn primary', 'دانلود'), { href: '/api/download' + q, download: f.name });
    const del = el('button', 'btn danger', 'حذف');
    del.onclick = async () => {
      if (confirm(`«${f.name}» برای همه حذف شود؟`)) await fetch('/api/files' + q, { method: 'DELETE' });
    };
    li.append(el('span', 'ext', ext), info, get, del);
    return li;
  }));
}

// صف ارسال: فایل‌ها یکی‌یکی فرستاده می‌شوند
let chain = Promise.resolve(), pending = 0;
function enqueue(file) {
  const li = el('li'), info = el('div', 'info'), note = el('small', '', 'در صف');
  const bar = el('progress'), cancel = el('button', 'btn', 'لغو');
  bar.value = 0;
  info.append(el('b', '', file.name), note, bar);
  li.append(info, cancel);
  $('#queue').append(li);

  let xhr, cancelled = false;
  cancel.onclick = () => { cancelled = true; xhr?.abort(); li.remove(); };
  pending++;
  chain = chain.then(() => new Promise(done => {
    if (cancelled) return done();
    const t0 = Date.now();
    const fail = () => { note.textContent = 'ارسال نشد. اتصال را بررسی کنید و دوباره بفرستید.'; cancel.textContent = 'بستن'; };
    xhr = new XMLHttpRequest();
    xhr.upload.onprogress = e => {
      bar.value = e.loaded / e.total;
      note.textContent = `${fa(Math.round(bar.value * 100))}٪، ${fmt(e.loaded / ((Date.now() - t0) / 1000 || 1))} در ثانیه`;
    };
    xhr.onload = () => {
      if (xhr.status !== 200) return fail();
      note.textContent = 'ارسال شد';
      cancel.remove();
      setTimeout(() => li.remove(), 2500);
    };
    xhr.onerror = fail;
    xhr.onloadend = done;
    xhr.open('PUT', '/api/upload?name=' + encodeURIComponent(file.name));
    xhr.send(file);
  })).then(() => { pending--; });
}

const drop = $('#drop');
$('#input').onchange = e => { [...e.target.files].forEach(enqueue); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); drop.classList.toggle('over', drop.contains(e.target)); });
addEventListener('drop', e => {
  e.preventDefault();
  drop.classList.remove('over');
  if (!$('#main').hidden) [...e.dataTransfer.files].forEach(enqueue);
});
addEventListener('beforeunload', e => { if (pending) e.preventDefault(); });

$('#login').onsubmit = e => {
  e.preventDefault();
  login($('#pin').value.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
};

const pinFromQR = new URLSearchParams(location.search).get('pin');
if (pinFromQR) { history.replaceState(null, '', '/'); login(pinFromQR); }
else start();
