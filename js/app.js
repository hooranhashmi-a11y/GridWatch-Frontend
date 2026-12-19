// ---------- helpers ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let token = localStorage.getItem('gw_token');
let user = JSON.parse(localStorage.getItem('gw_user') || 'null');
let tipsCache = [];

async function api(path, method = 'GET', body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) logout(true);
    throw new Error(data.error || 'Something went wrong');
  }
  return data;
}

let toastTimer;
function toast(msg, isErr) {
  const t = $('#toast');
  t.textContent = msg; t.className = isErr ? 'err' : ''; t.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.style.display = 'none'), 3000);
}
const formData = (form) => Object.fromEntries(new FormData(form));
const fail = (e) => toast(e.message === 'Failed to fetch' ? 'Cannot reach the server. Is the backend running?' : e.message, true);

function ago(iso) {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  if (m < 1440) return Math.floor(m / 60) + ' hr ago';
  return Math.floor(m / 1440) + ' day(s) ago';
}
const sClass = (s) => (s === 'Power On' ? 's-on' : s === 'Outage' ? 's-out' : 's-low');
const sLabel = (s) => (s === 'Low Voltage' ? 'Low Voltage / Fluctuating' : s);

// ---------- navigation & auth state ----------
function show(view) {
  if (['profile', 'admin'].includes(view) && !user) view = 'auth';
  if (view === 'admin' && user && user.role !== 'admin') view = 'feed';
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== 'view-' + view));
  document.querySelectorAll('#nav [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
  if (view === 'feed') loadFeed();
  if (view === 'tips') loadTips();
  if (view === 'advisories') loadAdvisories();
  if (view === 'profile') { fillProfile(); loadFollows(); }
  if (view === 'admin') loadAdmin();
  window.scrollTo(0, 0);
}

function updateNav() {
  document.querySelectorAll('.auth-only').forEach((b) => (b.hidden = !user));
  document.querySelectorAll('.admin-only').forEach((b) => (b.hidden = !(user && user.role === 'admin')));
  $('#authBtn').textContent = user ? 'Log out' : 'Log in';
  $('#reportLogin').hidden = !!user;
  $('#reportForm').querySelectorAll('input,select,textarea,button').forEach((el) => (el.disabled = !user));
}

function setSession(data) {
  token = data.token; user = data.user;
  localStorage.setItem('gw_token', token); localStorage.setItem('gw_user', JSON.stringify(user));
  updateNav();
}

function logout(expired) {
  token = null; user = null;
  localStorage.removeItem('gw_token'); localStorage.removeItem('gw_user');
  updateNav(); show('auth');
  if (expired) toast('Session expired, please log in again', true);
}

document.querySelectorAll('#nav [data-view]').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
$('#authBtn').addEventListener('click', () => (user ? (logout(), toast('Logged out')) : show('auth')));

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { setSession(await api('/api/auth/login', 'POST', formData(e.target))); toast('Welcome back, ' + user.name); show('feed'); } catch (err) { fail(err); }
});
$('#registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { setSession(await api('/api/auth/register', 'POST', formData(e.target))); toast('Account created'); show('feed'); } catch (err) { fail(err); }
});

// ---------- live feed ----------
async function loadFeed() {
  const q = new URLSearchParams(formData($('#filterForm')));
  [...q.keys()].forEach((k) => !q.get(k) && q.delete(k));
  try {
    const [reports, advs] = await Promise.all([api('/api/reports?' + q), api('/api/advisories')]);
    const b = $('#banner');
    b.hidden = !advs.length;
    if (advs.length) b.innerHTML = 'Official advisory: ' + esc(advs[0].title);
    const n = (s) => reports.filter((r) => r.status === s).length;
$('#liveCounts').innerHTML =
  `<div class="s-on"><b>${n('Power On')}</b>Power on</div>
   <div class="s-out"><b>${n('Outage')}</b>Outages</div>
   <div class="s-low"><b>${n('Low Voltage')}</b>Low voltage</div>`;
    $('#reportList').innerHTML = reports.length
      ? reports.map(reportCard).join('')
      : '<p class="hint">No reports match yet. Be the first to post one for your area.</p>';
  } catch (err) { fail(err); }
}

function reportCard(r) {
  const mine = user && r.user_id === user.id, admin = user && user.role === 'admin';
  const inMyArea = user && user.area && r.area.toLowerCase() === user.area.toLowerCase();
  return `<article class="card ${sClass(r.status)}${r.resolved ? ' resolved' : ''}" data-id="${r.id}">
    <header><h3>${esc(r.area)}${inMyArea ? ' (your area)' : ''}</h3>
      <span><span class="badge ${sClass(r.status)}">${esc(sLabel(r.status))}</span>
      ${r.verified ? '<span class="badge ok">Verified by admin</span>' : ''}
      ${r.resolved ? '<span class="badge">Resolved</span>' : ''}</span></header>
    ${r.est_duration ? `<div class="meta">Estimated duration: ${esc(r.est_duration)}</div>` : ''}
    ${r.notes ? `<p>${esc(r.notes)}</p>` : ''}
    <div class="meta">Posted by ${esc(r.reporter || 'a user')}, ${ago(r.created_at)} (${new Date(r.created_at).toLocaleString()})</div>
    <div class="actions">
      <button data-act="confirm" class="${r.confirmed_by_me ? 'on' : ''}">${r.confirmed_by_me ? 'Confirmed' : 'Confirm'} (${r.confirmations})</button>
      <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Power update for ${r.area}: ${sLabel(r.status)} (${ago(r.created_at)}). Shared from GridWatch GH`)}">Share</a>
      <button data-act="comments">Comments (${r.comment_count})</button>
      ${mine || admin ? `<button data-act="resolve">${r.resolved ? 'Reopen' : 'Mark resolved'}</button>` : ''}
      ${admin && !r.verified ? '<button data-act="verify">Verify</button>' : ''}
      ${mine || admin ? '<button data-act="delete" class="danger">Remove</button>' : ''}
    </div>
    <div class="comments" hidden></div></article>`;
}

$('#reportList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  if (['comments', 'delcomment'].includes(btn.dataset.act)) return;
  if (!user) return toast('Log in to do that', true);
  const id = btn.closest('.card').dataset.id;
  try {
    if (btn.dataset.act === 'confirm') await api(`/api/reports/${id}/confirm`, 'POST');
    if (btn.dataset.act === 'resolve') await api(`/api/reports/${id}/resolve`, 'PATCH');
    if (btn.dataset.act === 'verify') await api(`/api/reports/${id}/verify`, 'PATCH');
    if (btn.dataset.act === 'delete') { if (!confirm('Remove this report?')) return; await api(`/api/reports/${id}`, 'DELETE'); }
    loadFeed();
  } catch (err) { fail(err); }
});

$('#filterForm').addEventListener('submit', (e) => { e.preventDefault(); loadFeed(); });
$('#reportForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await api('/api/reports', 'POST', formData(e.target)); e.target.reset(); toast('Report posted'); loadFeed(); } catch (err) { fail(err); }
});

// ---------- comments ----------
async function loadComments(card) {
  const box = card.querySelector('.comments');
  const list = await api(`/api/reports/${card.dataset.id}/comments`);
  box.innerHTML = list.map((c) => `<div class="comment" data-cid="${c.id}"><b>${esc(c.author || 'a user')}</b> <span class="meta">${ago(c.created_at)}</span>
      ${user && (user.role === 'admin' || user.id === c.user_id) ? '<button data-act="delcomment" class="link">delete</button>' : ''}<br>${esc(c.body)}</div>`).join('')
    || '<p class="hint">No comments yet.</p>';
  box.innerHTML += user
    ? '<form class="commentForm"><input name="body" maxlength="500" placeholder="Write a comment" required><button class="primary">Send</button></form>'
    : '<p class="hint">Log in to comment.</p>';
  card.querySelector('[data-act="comments"]').textContent = `Comments (${list.length})`;
}

$('#reportList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act="comments"], button[data-act="delcomment"]');
  if (!btn) return;
  const card = btn.closest('.card'), box = card.querySelector('.comments');
  try {
    if (btn.dataset.act === 'comments') {
      box.hidden = !box.hidden;
      if (!box.hidden) await loadComments(card);
    } else {
      await api('/api/comments/' + btn.closest('.comment').dataset.cid, 'DELETE');
      await loadComments(card);
    }
  } catch (err) { fail(err); }
});

$('#reportList').addEventListener('submit', async (e) => {
  e.preventDefault();
  const card = e.target.closest('.card');
  try {
    await api(`/api/reports/${card.dataset.id}/comments`, 'POST', formData(e.target));
    await loadComments(card);
  } catch (err) { fail(err); }
});
// ---------- area summary ----------
$('#summaryForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const s = await api('/api/summary?area=' + encodeURIComponent(formData(e.target).area));
    const l = s.latest;
    $('#summaryOut').className = 'panel';
    $('#summaryOut').innerHTML = `<h2>${esc(s.area)}: ${s.total} report(s) in the last 24 hours</h2>
      <div class="counts">
        <div><b>${s.byStatus['Power On']}</b>Power on</div>
        <div><b>${s.byStatus.Outage}</b>Outage</div>
        <div><b>${s.byStatus['Low Voltage']}</b>Low voltage</div>
      </div>
      ${l ? `<p>Latest report: <span class="badge ${sClass(l.status)}">${esc(sLabel(l.status))}</span> ${ago(l.created_at)}${l.notes ? ', "' + esc(l.notes) + '"' : ''}${l.verified ? ' (verified)' : ''}</p>`
          : '<p class="hint">No reports for this area yet.</p>'}`;
  } catch (err) { fail(err); }
});

// ---------- tips ----------
async function loadTips() {
  const f = formData($('#tipFilter'));
  const q = new URLSearchParams();
  if (f.q) q.set('q', f.q);
  if (f.category) q.set('category', f.category);
  try {
    tipsCache = await api('/api/tips?' + q);
    const list = f.saved ? tipsCache.filter((t) => t.bookmarked) : tipsCache;
    $('#tipList').innerHTML = list.length
      ? list.map((t) => `<article class="card" data-id="${t.id}"><header><h3>${esc(t.title)}</h3><span class="badge">${esc(t.category)}</span></header>
          <p>${esc(t.content)}</p>
          <div class="actions"><button data-act="bookmark" class="${t.bookmarked ? 'on' : ''}">${t.bookmarked ? 'Saved' : 'Save for later'}</button></div></article>`).join('')
      : `<p class="hint">${f.saved ? 'You have not saved any tips yet.' : 'No tips match your search.'}</p>`;
  } catch (err) { fail(err); }
}
$('#tipFilter').addEventListener('submit', (e) => { e.preventDefault(); loadTips(); });
$('#tipList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act="bookmark"]');
  if (!btn) return;
  if (!user) return toast('Log in to save tips', true);
  try { await api(`/api/tips/${btn.closest('.card').dataset.id}/bookmark`, 'POST'); loadTips(); } catch (err) { fail(err); }
});

// ---------- advisories ----------
const advCard = (a, admin) => `<article class="card" data-id="${a.id}"><header><h3>${esc(a.title)}</h3><span class="meta">Updated ${ago(a.updated_at)}</span></header>
  <p>${esc(a.body)}</p>${admin ? '<div class="actions"><button data-act="edit">Edit</button><button data-act="del" class="danger">Delete</button></div>' : ''}</article>`;

async function loadAdvisories() {
  try {
    const advs = await api('/api/advisories');
    $('#advList').innerHTML = advs.length ? advs.map((a) => advCard(a, false)).join('') : '<p class="hint">No official advisories right now.</p>';
  } catch (err) { fail(err); }
}

// ---------- profile ----------
async function fillProfile() {
  try {
    const me = await api('/api/me');
    const f = $('#profileForm');
    ['name', 'email', 'city', 'area', 'backup_setup'].forEach((k) => (f.elements[k].value = me[k] || (k === 'backup_setup' ? 'none' : '')));
  } catch (err) { fail(err); }
}
$('#profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const u = await api('/api/me', 'PUT', formData(e.target));
    user = { ...user, ...u }; localStorage.setItem('gw_user', JSON.stringify(user));
    toast('Profile saved');
  } catch (err) { fail(err); }
});

// ---------- followed areas ----------
async function loadFollows() {
  try {
    const areas = await api('/api/follows');
    $('#followList').innerHTML = areas.length
      ? areas.map((a) => `<span class="chip">${esc(a)} <button type="button" data-area="${esc(a)}" aria-label="Unfollow ${esc(a)}">×</button></span>`).join('')
      : '<p class="hint">You are not following any areas yet.</p>';
  } catch (err) { fail(err); }
}
$('#followForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await api('/api/follows', 'POST', formData(e.target)); e.target.reset(); loadFollows(); } catch (err) { fail(err); }
});
$('#followList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-area]');
  if (!b) return;
  try { await api('/api/follows/' + encodeURIComponent(b.dataset.area), 'DELETE'); loadFollows(); } catch (err) { fail(err); }
});
// ---------- admin ----------
let adminAdvs = [];
async function loadAdmin() {
  try {
    const [s, advs, areas] = await Promise.all([api('/api/admin/stats'), api('/api/advisories'), api('/api/admin/areas')]);
    const max = Math.max(1, ...areas.map((a) => a.count));
    $('#areaChart').innerHTML = areas.length
      ? areas.map((a) => `<div class="bar"><span>${esc(a.area)}</span><i style="width:${(a.count / max) * 100}%"></i><b>${a.count}</b></div>`).join('')
      : '<p class="hint">No reports yet.</p>';
    adminAdvs = advs;
    $('#stats').innerHTML = `<div class="stat"><b>${s.total_reports}</b>Total reports</div>
      <div class="stat"><b>${s.active_outage_areas}</b>Areas with an outage (last 12 hours)</div>
      <div class="stat"><b>${s.registered_users}</b>Registered users</div>`;
    $('#adminAdvList').innerHTML = advs.map((a) => advCard(a, true)).join('');
  } catch (err) { fail(err); }
}
function resetAdvForm() {
  const f = $('#advForm'); f.reset(); f.elements.id.value = '';
  $('#advFormTitle').textContent = 'Publish an advisory'; $('#advCancel').hidden = true;
}
$('#advCancel').addEventListener('click', resetAdvForm);
$('#advForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = formData(e.target);
  try {
    if (d.id) await api('/api/advisories/' + d.id, 'PUT', d); else await api('/api/advisories', 'POST', d);
    toast(d.id ? 'Advisory updated' : 'Advisory published'); resetAdvForm(); loadAdmin();
  } catch (err) { fail(err); }
});
$('#adminAdvList').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('.card').dataset.id;
  if (btn.dataset.act === 'edit') {
    const a = adminAdvs.find((x) => String(x.id) === id), f = $('#advForm');
    f.elements.id.value = a.id; f.elements.title.value = a.title; f.elements.body.value = a.body;
    $('#advFormTitle').textContent = 'Edit advisory'; $('#advCancel').hidden = false; f.scrollIntoView();
  } else if (confirm('Delete this advisory?')) {
    try { await api('/api/advisories/' + id, 'DELETE'); toast('Advisory deleted'); loadAdmin(); } catch (err) { fail(err); }
  }
});

// ---------- dark mode ----------
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('gw_theme', t);
  $('#themeBtn').textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
}
applyTheme(localStorage.getItem('gw_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('#themeBtn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
// ---------- start ----------
updateNav();
show('feed');
