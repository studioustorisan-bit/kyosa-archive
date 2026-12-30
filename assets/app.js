/* キョサのアーカイブ — static archive with password-protected editing via the GitHub API. */
(() => {
  'use strict';

  // ---------- state ----------
  const S = {
    posts: [],
    meta: { categories: [], aliases: {} },
    q: '',
    tags: new Set(),
    year: null,
    month: null,
    desc: true,
    edit: false,
    filter: 'all',
    list: [],          // currently shown posts, in order (for prev/next)
    viewIdx: -1,
    auth: null,        // {token, repo, branch}
    sel: null,         // Set of selected post ids while choosing several posts (編集モード)
  };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- text normalisation for search ----------
  const SMALL = { 'ㇰ': 'ク', 'ㇱ': 'シ', 'ㇲ': 'ス', 'ㇳ': 'ト', 'ㇴ': 'ヌ', 'ㇵ': 'ハ', 'ㇶ': 'ヒ', 'ㇷ': 'フ', 'ㇸ': 'ヘ', 'ㇹ': 'ホ', 'ㇺ': 'ム', 'ㇻ': 'ラ', 'ㇼ': 'リ', 'ㇽ': 'ル', 'ㇾ': 'レ', 'ㇿ': 'ロ', 'ㇷ゚': 'プ' };
  function norm(s) {
    s = String(s || '').normalize('NFKC').toLowerCase();
    s = s.replace(/[ㇰ-ㇿ]/g, (c) => SMALL[c] || c);
    s = s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
    return s.replace(/[\s#＃・]/g, '');
  }
  const cleanTag = (t) => String(t || '').replace(/^[#＃]+/, '').trim();

  // ---------- data ----------
  async function loadPublic() {
    const bust = `?t=${Date.now()}`;
    const [p, m] = await Promise.all([
      fetch(`data/posts.json${bust}`).then((r) => r.json()),
      fetch(`data/tags.json${bust}`).then((r) => r.json()).catch(() => ({ categories: [], aliases: {} })),
    ]);
    setData(p, m);
  }
  function setData(p, m) {
    S.posts = p.posts || [];
    S.meta = { categories: m.categories || [], aliases: m.aliases || {} };
    S.posts.forEach(index);
  }
  function index(p) {
    const parts = [...p.tags];
    p.tags.forEach((t) => (S.meta.aliases[t] || []).forEach((a) => parts.push(a)));
    parts.push(p.text || '');
    const d = p.date || '';
    parts.push(d.slice(0, 4) + '年', d.slice(0, 7).replace('-', '/'));
    p._hay = norm(parts.join('|'));
    p._noteHay = norm(p.note || '');
  }
  const catOf = (() => {
    let cache = null, key = null;
    return (tag) => {
      if (key !== S.meta.categories) { cache = new Map(); S.meta.categories.forEach((c) => c.tags.forEach((t) => cache.set(t, c.name))); key = S.meta.categories; }
      return cache.get(tag) || 'その他';
    };
  })();
  const isChar = (t) => catOf(t) === 'キャラクター';

  // ---------- filtering ----------
  function visibleBase() {
    return S.posts.filter((p) => {
      if (!S.edit) return !p.hidden;
      if (S.filter === 'hidden') return p.hidden;
      if (S.filter === 'check') return p.confidence === 'check' && !p.hidden;
      if (S.filter === 'sure') return p.confidence !== 'check' && !p.hidden;
      return true;
    });
  }
  function matchQuery(p) {
    for (const t of S.tags) if (!p.tags.includes(t)) return false;
    const terms = S.q.split(/[\s　]+/).map(norm).filter(Boolean);
    for (const term of terms) {
      if (!p._hay.includes(term) && !(S.edit && p._noteHay.includes(term))) return false;
    }
    return true;
  }

  // ---------- rendering ----------
  function render() {
    const base = visibleBase().filter(matchQuery);
    // time chips (counts reflect the search)
    const byYear = new Map();
    base.forEach((p) => { const y = p.date.slice(0, 4); byYear.set(y, (byYear.get(y) || 0) + 1); });
    const years = [...byYear.keys()].sort().reverse();
    if (S.year && !byYear.has(S.year)) { S.year = null; S.month = null; }
    $('#years').innerHTML = [`<button type="button" class="chip${S.year ? '' : ' on'}" data-year="">すべての年<span class="n">${base.length}</span></button>`]
      .concat(years.map((y) => `<button type="button" class="chip${S.year === y ? ' on' : ''}" data-year="${y}">${y}年<span class="n">${byYear.get(y)}</span></button>`)).join('');
    let list = S.year ? base.filter((p) => p.date.startsWith(S.year)) : base;
    if (S.year) {
      const byM = new Map();
      list.forEach((p) => { const m = p.date.slice(5, 7); byM.set(m, (byM.get(m) || 0) + 1); });
      $('#months').innerHTML = [`<button type="button" class="chip${S.month ? '' : ' on'}" data-month="">${S.year}年すべて</button>`]
        .concat(Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => {
          const n = byM.get(m) || 0;
          return `<button type="button" class="chip${S.month === m ? ' on' : ''}" data-month="${m}" ${n ? '' : 'disabled'}>${+m}月${n ? `<span class="n">${n}</span>` : ''}</button>`;
        })).join('');
      if (S.month) list = list.filter((p) => p.date.slice(5, 7) === S.month);
    } else {
      $('#months').innerHTML = '';
    }
    list = list.slice().sort((a, b) => (S.desc ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
    S.list = list;

    // active filters
    $('#activeTags').innerHTML = [...S.tags].map((t) => `<button type="button" class="chip on x" data-untag="${esc(t)}">#${esc(t)}</button>`).join('')
      + (S.tags.size || S.q || S.year ? '<button type="button" class="chip" data-clear="1">条件をクリア</button>' : '');

    $('#resultCount').textContent = `${list.length} 件`;
    $('#sortBtn').textContent = S.desc ? '新しい順 ↓' : '古い順 ↑';
    $('#empty').hidden = list.length > 0;

    S.shown = PAGE;
    renderTimeline();

    renderTagBrowser(base);
    if (S.edit) $('#cntCheck').textContent = `(${S.posts.filter((p) => p.confidence === 'check' && !p.hidden).length})`;
  }

  // timeline grouped by month, drawn in pages so 2000+ posts stay light on phones
  const PAGE = 60;
  let moreObs = null;
  function renderTimeline() {
    const list = S.list;
    const perMonth = new Map();
    list.forEach((p) => { const ym = p.date.slice(0, 7); perMonth.set(ym, (perMonth.get(ym) || 0) + 1); });
    const groups = [];
    let cur = null;
    list.slice(0, S.shown).forEach((p, i) => {
      const ym = p.date.slice(0, 7);
      if (!cur || cur.ym !== ym) { cur = { ym, items: [] }; groups.push(cur); }
      cur.items.push([p, i]);
    });
    const rest = list.length - Math.min(S.shown, list.length);
    $('#timeline').innerHTML = groups.map((g) => {
      const [y, m] = g.ym.split('-');
      return `<section class="month"><h2>${y}年${+m}月 <span class="n">${perMonth.get(g.ym)}件</span></h2><div class="grid">${g.items.map(([p, i]) => card(p, i)).join('')}</div></section>`;
    }).join('') + (rest > 0 ? `<button type="button" class="btn more-btn" id="moreBtn">もっと見る（あと ${rest} 件）</button>` : '');
    if (moreObs) moreObs.disconnect();
    const mb = $('#moreBtn');
    if (mb && 'IntersectionObserver' in window) {
      moreObs = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) showMore(); }, { rootMargin: '600px' });
      moreObs.observe(mb);
    }
  }
  function showMore() {
    const y = window.scrollY;
    S.shown += PAGE;
    renderTimeline();
    window.scrollTo(0, y);
  }

  function card(p, i) {
    const img = p.images[0];
    const chars = p.tags.filter(isChar);
    const others = p.tags.filter((t) => !isChar(t) && !['カラー', 'モノクロ'].includes(t));
    const shown = chars.concat(others).slice(0, 6).map((t) => '#' + t).join(' ');
    const cls = ['card'];
    let badge = '';
    if (S.edit && p.hidden) { cls.push('is-hidden'); badge = '<span class="badge hidden">非表示</span>'; }
    else if (S.edit && p.confidence === 'check') { cls.push('is-check'); badge = '<span class="badge check">！要確認</span>'; }
    if (S.sel) { cls.push('selectable'); if (S.sel.has(p.id)) cls.push('is-sel'); }
    return `<button type="button" class="${cls.join(' ')}" data-i="${i}">
      <div class="thumb">${img ? `<img src="${esc(img.thumb)}" alt="" loading="lazy" decoding="async">` : ''}${S.sel ? `<span class="selbox" aria-hidden="true">${S.sel.has(p.id) ? '✓' : ''}</span>` : ''}</div>
      ${badge}${p.images.length > 1 ? `<span class="count">${p.images.length}枚</span>` : ''}${p.images.some((im) => im.video) ? '<span class="play" aria-label="動画">▶</span>' : ''}
      <div class="meta"><time>${fmtDate(p.date)}</time><div class="ctags">${esc(shown)}</div></div>
    </button>`;
  }
  const fmtDate = (d) => (d ? `${d.slice(0, 4)}/${d.slice(5, 7)}/${d.slice(8, 10)}` : '');

  function renderTagBrowser(base) {
    const counts = new Map();
    base.forEach((p) => p.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
    const groups = new Map(S.meta.categories.map((c) => [c.name, []]));
    groups.set('その他', []);
    let rare = 0;
    [...counts.keys()].forEach((t) => {
      const c = catOf(t);
      // one-off keywords (足ツボ, オカリナ…) stay searchable but don't flood the list
      if (c === 'その他' && counts.get(t) < 2 && !S.tags.has(t)) { rare++; return; }
      groups.get(c).push(t);
    });
    const order = new Map();
    S.meta.categories.forEach((c) => c.tags.forEach((t, i) => order.set(t, i)));
    $('#tagGroups').innerHTML = [...groups].filter(([, ts]) => ts.length).map(([name, ts]) => {
      ts.sort((a, b) => (order.has(a) && order.has(b) ? order.get(a) - order.get(b) : counts.get(b) - counts.get(a) || a.localeCompare(b, 'ja')));
      return `<div class="tag-group"><h3>${esc(name)}</h3><div class="chips">${ts.map((t) => `<button type="button" class="chip${S.tags.has(t) ? ' on' : ''}${name === 'キャラクター' ? ' char' : ''}" data-tag="${esc(t)}">${esc(t)}<span class="n">${counts.get(t)}</span></button>`).join('')}</div></div>`;
    }).join('') + (rare ? `<p class="tiny">ほかに ${rare} 個のキーワードがあります。上の検索欄に覚えている言葉（例：足ツボ、オカリナ）を入れると見つかります。</p>` : '');
  }

  // ---------- viewer ----------
  function openViewer(i) {
    S.viewIdx = i;
    const p = S.list[i];
    if (!p) return;
    $('#vImages').innerHTML = p.images.map((im, k) => (im.video
      ? `<video src="${esc(im.video)}" poster="${esc(im.full)}" width="${im.w || ''}" height="${im.h || ''}" playsinline preload="metadata" ${im.loop ? 'autoplay loop muted' : 'controls'}></video>`
      : `<img src="${esc(im.full)}" alt="${k + 1}枚目" width="${im.w || ''}" height="${im.h || ''}" loading="${k ? 'lazy' : 'eager'}">`)).join('')
      + (p.tags.includes('動画') && !p.images.some((im) => im.video) ? '<p class="video-note">※動画の投稿です。動きはXで見られます。</p>' : '');
    $('#vDate').textContent = p.date.replace('T', ' ').replace(/-/g, '/');
    $('#vText').textContent = p.text || '';
    $('#vTags').innerHTML = p.tags.map((t) => `<button type="button" class="chip${isChar(t) ? ' char' : ''}" data-vtag="${esc(t)}">#${esc(t)}</button>`).join('');
    const link = $('#vLink');
    link.hidden = !p.url;
    if (p.url && /^https:\/\//.test(p.url)) link.href = p.url;
    $('#vEditBtn').hidden = !S.edit;
    const info = $('#vEditInfo');
    info.hidden = !S.edit || (p.confidence !== 'check' && !p.note && !p.hidden);
    info.textContent = S.edit ? [p.hidden ? '非表示中' : '', p.confidence === 'check' ? '！要確認' : '✓ 確認済み', p.note ? 'メモ：' + p.note : ''].filter(Boolean).join('\n') : '';
    $('#prevBtn').disabled = i <= 0;
    $('#nextBtn').disabled = i >= S.list.length - 1;
    const dlg = $('#viewer');
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }

  // ---------- events (public) ----------
  let qTimer;
  $('#q').addEventListener('input', (e) => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = e.target.value; render(); }, 150); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.i !== undefined && t.classList.contains('card')) return S.sel ? toggleSel(t) : openViewer(+t.dataset.i);
    if (t.id === 'moreBtn') return showMore();
    if (t.dataset.tag !== undefined) { S.tags.has(t.dataset.tag) ? S.tags.delete(t.dataset.tag) : S.tags.add(t.dataset.tag); return render(); }
    if (t.dataset.untag !== undefined) { S.tags.delete(t.dataset.untag); return render(); }
    if (t.dataset.clear) { S.tags.clear(); S.q = ''; $('#q').value = ''; S.year = S.month = null; return render(); }
    if (t.dataset.year !== undefined) { S.year = t.dataset.year || null; S.month = null; return render(); }
    if (t.dataset.month !== undefined) { S.month = t.dataset.month || null; return render(); }
    if (t.dataset.vtag !== undefined) { $('#viewer').close(); S.tags = new Set([t.dataset.vtag]); S.q = ''; $('#q').value = ''; S.year = S.month = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (t.hasAttribute('data-close')) { t.closest('dialog').close(); }
  });
  $('#sortBtn').addEventListener('click', () => { S.desc = !S.desc; render(); });
  $('#prevBtn').addEventListener('click', () => openViewer(S.viewIdx - 1));
  $('#nextBtn').addEventListener('click', () => openViewer(S.viewIdx + 1));
  $('#viewer').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' && S.viewIdx > 0) openViewer(S.viewIdx - 1);
    if (e.key === 'ArrowRight' && S.viewIdx < S.list.length - 1) openViewer(S.viewIdx + 1);
  });
  // tap on the dark backdrop closes dialogs
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => {
    if (e.target !== d || d.id === 'editor') return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  }));

  // ---------- toast ----------
  let toastTimer;
  function toast(msg, err = false, ms = 3500) {
    const el = $('#toast');
    el.textContent = msg; el.className = 'toast' + (err ? ' err' : ''); el.hidden = false;
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------- crypto (password → GitHub token) ----------
  const b64 = { enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))), dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) };
  async function deriveKey(pw, salt, iter) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptToken(token, pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 310000;
    const key = await deriveKey(pw, salt, iter);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token));
    return { salt: b64.enc(salt), iv: b64.enc(iv), iter, ct: b64.enc(ct) };
  }
  async function decryptToken(enc, pw) {
    const key = await deriveKey(pw, b64.dec(enc.salt), enc.iter);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.dec(enc.iv) }, key, b64.dec(enc.ct));
    return new TextDecoder().decode(pt);
  }

  // ---------- GitHub API ----------
  async function gh(path, opts = {}) {
    const a = S.auth;
    const res = await fetch(`https://api.github.com/repos/${a.repo}${path}`, {
      ...opts,
      headers: { Authorization: `Bearer ${a.token}`, Accept: opts.accept || 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    });
    if (!res.ok) { const err = new Error(`GitHub ${res.status}`); err.status = res.status; err.body = await res.text().catch(() => ''); throw err; }
    return opts.raw ? res.text() : res.json();
  }
  const utf8b64 = (s) => { const bytes = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };
  // files: [{path, content (base64) }] or {path, delete:true}
  async function commitFiles(files, message, attempt = 0) {
    const br = S.auth.branch;
    try {
      const ref = await gh(`/git/ref/heads/${br}`);
      const head = await gh(`/git/commits/${ref.object.sha}`);
      const tree = [];
      for (const f of files) {
        if (f.delete) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
        const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.content, encoding: 'base64' }) });
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
      const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [ref.object.sha] }) });
      await gh(`/git/refs/heads/${br}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
    } catch (e) {
      if (attempt < 2 && (e.status === 422 || e.status === 409)) return commitFiles(files, message, attempt + 1);
      throw e;
    }
  }
  const SITE_ROOT = () => S.auth.root || '';
  function postsJson() {
    const clean = S.posts.map(({ _hay, _noteHay, ...p }) => p);
    return JSON.stringify({ version: 1, posts: clean }, null, 1) + '\n';
  }
  const metaJson = () => JSON.stringify(S.meta, null, 1) + '\n';

  // serialise saves so quick successive edits never collide
  let saveChain = Promise.resolve();
  function save(message, extraFiles = [], withMeta = false) {
    const run = async () => {
      toast('保存中…', false, 0);
      const files = [{ path: SITE_ROOT() + 'data/posts.json', content: utf8b64(postsJson()) }, ...extraFiles];
      if (withMeta) files.push({ path: SITE_ROOT() + 'data/tags.json', content: utf8b64(metaJson()) });
      try {
        await commitFiles(files, message);
        toast('保存しました ✓（みんなのページには1〜2分で反映されます）', false, 4500);
        return true;
      } catch (e) {
        console.error(e, e.body);
        toast(e.status === 401 ? '保存できませんでした：鍵（トークン）が無効です。管理者に連絡してください。' : '保存できませんでした。通信を確認して、もう一度「保存する」を押してください。', true, 8000);
        return false;
      }
    };
    const p = saveChain.then(run);
    saveChain = p.catch(() => {});
    return p;
  }

  // ---------- login / edit mode ----------
  const STORE_KEY = 'kyosa-archive-auth';
  async function fetchAuthFile() {
    const r = await fetch(`data/auth.json?t=${Date.now()}`);
    if (!r.ok) return null;
    return r.json();
  }
  async function enterEdit(auth) {
    S.auth = auth;
    // pull the freshest data straight from the repo (the public page can lag a minute behind)
    try {
      const [p, m] = await Promise.all([
        gh(`/contents/${SITE_ROOT()}data/posts.json?ref=${auth.branch}`, { accept: 'application/vnd.github.raw+json', raw: true }),
        gh(`/contents/${SITE_ROOT()}data/tags.json?ref=${auth.branch}`, { accept: 'application/vnd.github.raw+json', raw: true }),
      ]);
      setData(JSON.parse(p), JSON.parse(m));
    } catch (e) {
      if (e.status === 401) { forget(); toast('ログイン情報が古くなっています。もう一度パスワードを入れてください。', true, 6000); S.auth = null; return; }
      console.warn('could not refresh from repo, using public copy', e);
    }
    S.edit = true;
    document.body.classList.add('editing');
    $('#editBar').hidden = false;
    $('#editBtn').hidden = true;
    render();
  }
  function forget() { sessionStorage.removeItem(STORE_KEY); localStorage.removeItem(STORE_KEY); }
  function exitEdit() {
    forget();
    endSel();
    S.edit = false; S.auth = null; S.filter = 'all';
    $$('#editFilter button').forEach((b) => b.classList.toggle('on', b.dataset.f === 'all'));
    $('#editBar').hidden = true; $('#editBtn').hidden = false;
    document.body.classList.remove('editing');
    render();
  }
  $('#editBtn').addEventListener('click', async () => {
    $('#loginMsg').textContent = '';
    $('#loginPw').value = '';
    $('#login').showModal();
    $('#loginPw').focus();
  });
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#loginMsg');
    msg.textContent = '確認中…';
    const enc = await fetchAuthFile().catch(() => null);
    if (!enc) { msg.textContent = 'まだ初期設定がされていません（管理者に連絡してください）。'; return; }
    try {
      const token = await decryptToken(enc, $('#loginPw').value);
      const auth = { token, repo: enc.repo, branch: enc.branch || 'main', root: enc.root || '' };
      const store = $('#loginRemember').checked ? localStorage : sessionStorage;
      store.setItem(STORE_KEY, JSON.stringify(auth));
      $('#login').close();
      await enterEdit(auth);
      if (S.edit) toast('編集モードになりました。！要確認 から見ていくのがおすすめです。', false, 5000);
    } catch {
      msg.textContent = 'パスワードがちがいます。';
    }
  });
  $('#logoutBtn').addEventListener('click', exitEdit);
  $('#helpBtn').addEventListener('click', () => $('#help').showModal());
  $('#editFilter').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.filter = b.dataset.f;
    $$('#editFilter button').forEach((x) => x.classList.toggle('on', x === b));
    render();
  });

  // ---------- setup (admin) ----------
  $('#openSetup').addEventListener('click', (e) => {
    e.preventDefault();
    $('#login').close();
    const m = location.hostname.match(/^([^.]+)\.github\.io$/);
    const seg = location.pathname.split('/').filter(Boolean)[0];
    if (m && !$('#suRepo').value) $('#suRepo').value = `${m[1]}/${seg || m[1] + '.github.io'}`;
    $('#setupMsg').textContent = '';
    $('#setup').showModal();
  });
  $('#setupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#setupMsg');
    const repo = $('#suRepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
    const branch = $('#suBranch').value.trim() || 'main';
    const token = $('#suToken').value.trim();
    const pw = $('#suPw').value;
    if (pw !== $('#suPw2').value) { msg.textContent = 'パスワードが一致しません。'; return; }
    msg.textContent = '確認中…';
    S.auth = { token, repo, branch, root: '' };
    try {
      const info = await gh('');
      if (!info.permissions || !info.permissions.push) throw Object.assign(new Error('no push'), { status: 403 });
      // site files may live at the repo root or in /docs
      try { await gh(`/contents/data/posts.json?ref=${branch}`); } catch { S.auth.root = 'docs/'; await gh(`/contents/docs/data/posts.json?ref=${branch}`); }
      const enc = { v: 1, repo, branch, root: S.auth.root, ...(await encryptToken(token, pw)) };
      await commitFiles([{ path: S.auth.root + 'data/auth.json', content: utf8b64(JSON.stringify(enc, null, 1) + '\n') }], '編集用パスワードを設定');
      msg.textContent = '';
      $('#setup').close();
      $('#suToken').value = $('#suPw').value = $('#suPw2').value = '';
      toast('設定しました。1〜2分後から、このパスワードで編集できます。', false, 7000);
      S.auth = null;
    } catch (err) {
      console.error(err, err.body);
      S.auth = null;
      msg.textContent = err.status === 401 ? 'トークンが正しくありません。' : err.status === 404 ? 'リポジトリが見つかりません（名前とトークンの権限を確認）。' : err.status === 403 ? 'このトークンには書き込み権限（Contents: Read and write）がありません。' : '失敗しました：' + err.message;
    }
  });

  // ---------- post editor ----------
  let ed = null; // {post, isNew, tags:[], files:[]}
  function allTags() {
    const set = new Set();
    S.posts.forEach((p) => p.tags.forEach((t) => set.add(t)));
    S.meta.categories.forEach((c) => c.tags.forEach((t) => set.add(t)));
    return [...set];
  }
  function openEditor(post) {
    const isNew = !post;
    const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    post = post || { id: 'new-' + Date.now(), date: now, text: '', url: '', images: [], tags: [], confidence: 'sure', note: '', hidden: false };
    ed = { post, isNew, tags: post.tags.slice(), files: [] };
    $('#edTitle').textContent = isNew ? '新しい投稿を追加' : '投稿を編集';
    $('#edFileWrap').hidden = !isNew;
    $('#edFiles').value = '';
    $('#edImages').innerHTML = post.images.map((im) => `<img src="${esc(im.thumb)}" alt="">`).join('');
    $('#edNote').value = post.note || '';
    $('#edDate').value = post.date;
    $('#edText').value = post.text || '';
    $('#edUrl').value = post.url || '';
    $('#edHidden').checked = !!post.hidden;
    $$('input[name=conf]').forEach((r) => { r.checked = r.value === (isNew ? 'sure' : post.confidence === 'check' ? 'check' : 'sure'); });
    $('#edDelete').hidden = isNew;
    $('.more', $('#editor')).open = isNew;
    $('#allTagsList').innerHTML = allTags().map((t) => `<option value="${esc(t)}">`).join('');
    renderEdTags();
    $('#viewer').open && $('#viewer').close();
    $('#editor').showModal();
    $('#editor').scrollTop = 0;
  }
  function renderEdTags() {
    $('#edTags').innerHTML = ed.tags.length ? ed.tags.map((t, i) => `<button type="button" class="chip x" data-rm="${i}" title="外す">#${esc(t)}</button>`).join('') : '<span class="tiny">まだタグがありません</span>';
    // quick-toggle chips: categories + tags used 2+ times
    const counts = new Map();
    S.posts.forEach((p) => p.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
    const groups = S.meta.categories.map((c) => [c.name, c.tags.slice()]);
    const known = new Set(groups.flatMap(([, ts]) => ts));
    const extra = [...counts].filter(([t, n]) => !known.has(t) && n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([t]) => t);
    if (extra.length) groups.push(['その他（よく使う）', extra]);
    $('#edQuick').innerHTML = groups.map(([name, ts]) => `<h4>${esc(name)}</h4><div class="chips">${ts.map((t) => `<button type="button" class="chip${ed.tags.includes(t) ? ' on' : ''}" data-qt="${esc(t)}">${esc(t)}</button>`).join('')}</div>`).join('');
  }
  function addTags(raw) {
    raw.split(/[\s　,、]+/).map(cleanTag).filter(Boolean).forEach((t) => { if (!ed.tags.includes(t)) ed.tags.push(t); });
    renderEdTags();
  }
  $('#edTags').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { ed.tags.splice(+b.dataset.rm, 1); renderEdTags(); } });
  $('#edQuick').addEventListener('click', (e) => {
    const b = e.target.closest('[data-qt]'); if (!b) return;
    const t = b.dataset.qt, i = ed.tags.indexOf(t);
    i >= 0 ? ed.tags.splice(i, 1) : ed.tags.push(t);
    b.classList.toggle('on', i < 0);
    $('#edTags').innerHTML = ed.tags.map((x, k) => `<button type="button" class="chip x" data-rm="${k}" title="外す">#${esc(x)}</button>`).join('') || '<span class="tiny">まだタグがありません</span>';
  });
  $('#edTagAdd').addEventListener('click', () => { addTags($('#edTagInput').value); $('#edTagInput').value = ''; });
  $('#edTagInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addTags(e.target.value); e.target.value = ''; } });
  $('#edFiles').addEventListener('change', (e) => {
    ed.files = [...e.target.files];
    $('#edImages').innerHTML = ed.files.map((f) => `<img src="${URL.createObjectURL(f)}" alt="">`).join('');
  });
  $('#editor').addEventListener('cancel', (e) => { if (!confirm('保存せずに閉じますか？')) e.preventDefault(); });

  async function resizeTo(file, maxW, maxH, type, quality) {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, maxW / bmp.width, maxH / bmp.height);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, type, quality));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { b64: btoa(bin), w: c.width, h: c.height, ext: blob.type === 'image/webp' ? 'webp' : 'jpg' };
  }

  $('#editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pendingTag = $('#edTagInput').value.trim();
    if (pendingTag) { addTags(pendingTag); $('#edTagInput').value = ''; }
    const p = ed.post;
    const extra = [];
    if (ed.isNew) {
      if (!ed.files.length) { toast('画像を選んでください', true); return; }
      const m = ($('#edUrl').value || '').match(/status\/(\d+)/);
      p.id = m ? m[1] : 'manual-' + Date.now();
      if (S.posts.some((x) => x.id === p.id)) { toast('この投稿はもう登録されています', true); return; }
      $('#edSave').disabled = true;
      toast('画像を準備中…', false, 0);
      try {
        p.images = [];
        for (let i = 0; i < ed.files.length; i++) {
          const base = `${p.id}_${i + 1}`;
          const full = await resizeTo(ed.files[i], 2000, 2000, 'image/jpeg', 0.85);
          const thumb = await resizeTo(ed.files[i], 480, 1400, 'image/webp', 0.78);
          const fp = `img/full/${base}.jpg`, tp = `img/thumb/${base}.${thumb.ext}`;
          extra.push({ path: SITE_ROOT() + fp, content: full.b64 }, { path: SITE_ROOT() + tp, content: thumb.b64 });
          p.images.push({ full: fp, thumb: tp, w: full.w, h: full.h });
        }
      } catch (err) { console.error(err); toast('画像を読み込めませんでした', true); $('#edSave').disabled = false; return; }
    }
    p.tags = ed.tags.slice();
    p.confidence = ($('input[name=conf]:checked') || {}).value || 'sure';
    p.note = $('#edNote').value.trim();
    p.date = $('#edDate').value || p.date;
    p.text = $('#edText').value.trim();
    const url = $('#edUrl').value.trim();
    p.url = /^https:\/\//.test(url) ? url : '';
    p.hidden = $('#edHidden').checked;
    if (ed.isNew) S.posts.push(p);
    index(p);
    $('#edSave').disabled = false;
    $('#editor').close();
    render();
    await save(ed.isNew ? `投稿を追加 ${p.date.slice(0, 10)}` : `投稿を編集 ${p.date.slice(0, 10)}`, extra);
  });
  $('#edDelete').addEventListener('click', async () => {
    const p = ed.post;
    if (!confirm('この投稿を削除しますか？（元に戻せません）\n関係ない画像なら「サイトに表示しない」の方が安全です。')) return;
    S.posts = S.posts.filter((x) => x !== p);
    $('#editor').close();
    render();
    const files = p.images.flatMap((im) => [im.full, im.thumb, im.video].filter(Boolean).map((f) => ({ path: SITE_ROOT() + f, delete: true })));
    await save(`投稿を削除 ${p.date.slice(0, 10)}`, files);
  });
  $('#vEditBtn').addEventListener('click', () => openEditor(S.list[S.viewIdx]));
  $('#newPostBtn').addEventListener('click', () => openEditor(null));

  // ---------- choose several posts → hide / show / delete together ----------
  function updSelBar() {
    if (!S.sel) return;
    const n = S.sel.size;
    $('#selCount').textContent = `${n}件 選択中`;
    ['#selHideBtn', '#selShowBtn', '#selDelBtn', '#selNoneBtn'].forEach((id) => { $(id).disabled = !n; });
  }
  function startSel() {
    S.sel = new Set();
    $('#selBar').hidden = false;
    document.body.classList.add('selecting');
    $('#selModeBtn').classList.add('primary');
    updSelBar(); renderTimeline();
    toast('投稿をタップして選んでください', false, 3000);
  }
  function endSel() {
    if (!S.sel) return;
    S.sel = null;
    $('#selBar').hidden = true;
    document.body.classList.remove('selecting');
    $('#selModeBtn').classList.remove('primary');
    renderTimeline();
  }
  function toggleSel(el) {
    const p = S.list[+el.dataset.i]; if (!p) return;
    const on = !S.sel.has(p.id);
    on ? S.sel.add(p.id) : S.sel.delete(p.id);
    el.classList.toggle('is-sel', on);
    const box = $('.selbox', el); if (box) box.textContent = on ? '✓' : '';
    updSelBar();
  }
  const selPosts = () => S.posts.filter((p) => S.sel.has(p.id));
  $('#selModeBtn').addEventListener('click', () => (S.sel ? endSel() : startSel()));
  $('#selDoneBtn').addEventListener('click', endSel);
  $('#selAllBtn').addEventListener('click', () => { S.list.forEach((p) => S.sel.add(p.id)); updSelBar(); renderTimeline(); });
  $('#selNoneBtn').addEventListener('click', () => { S.sel.clear(); updSelBar(); renderTimeline(); });
  async function setHiddenSel(hide) {
    const ps = selPosts().filter((p) => !!p.hidden !== hide);
    if (!ps.length) { toast(hide ? '選んだ投稿はもう非表示です' : '選んだ投稿はもう表示されています'); return; }
    ps.forEach((p) => { p.hidden = hide; });
    endSel(); render();
    await save(`${ps.length}件の投稿を${hide ? '非表示に' : '表示に戻'}しました`);
  }
  $('#selHideBtn').addEventListener('click', () => setHiddenSel(true));
  $('#selShowBtn').addEventListener('click', () => setHiddenSel(false));
  $('#selDelBtn').addEventListener('click', async () => {
    const ps = selPosts(); if (!ps.length) return;
    if (!confirm(`${ps.length}件の投稿を削除しますか？（元に戻せません）\n迷ったら「非表示にする」の方が安全です。`)) return;
    const gone = new Set(ps);
    S.posts = S.posts.filter((x) => !gone.has(x));
    const files = ps.flatMap((p) => p.images.flatMap((im) => [im.full, im.thumb, im.video].filter(Boolean)
      .map((f) => ({ path: SITE_ROOT() + f, delete: true }))));
    endSel(); render();
    await save(`${ps.length}件の投稿を削除`, files);
  });

  // ---------- tag manager ----------
  function renderTagMgr() {
    const f = norm($('#tmFilter').value);
    const counts = new Map();
    S.posts.forEach((p) => p.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
    const cats = S.meta.categories.map((c) => c.name).concat('その他');
    const rows = [...counts].filter(([t]) => !f || norm(t).includes(f)).sort((a, b) => cats.indexOf(catOf(a[0])) - cats.indexOf(catOf(b[0])) || b[1] - a[1]);
    $('#tmList').innerHTML = rows.map(([t, n]) => `<div class="tm-row" data-t="${esc(t)}">
      <span>${esc(t)} <span class="n">${n}件</span></span>
      <select data-cat aria-label="分類">${cats.map((c) => `<option${c === catOf(t) ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
      <button type="button" class="btn small" data-ren>名前変更</button>
      <button type="button" class="btn small danger" data-del>削除</button></div>`).join('');
  }
  $('#tagMgrBtn').addEventListener('click', () => { $('#tmFilter').value = ''; renderTagMgr(); $('#tagMgr').showModal(); });
  $('#tmFilter').addEventListener('input', renderTagMgr);
  $('#tmList').addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-cat]'); if (!sel) return;
    const t = sel.closest('.tm-row').dataset.t;
    S.meta.categories.forEach((c) => { c.tags = c.tags.filter((x) => x !== t); });
    const target = S.meta.categories.find((c) => c.name === sel.value);
    if (target) target.tags.push(t);
    S.meta = { ...S.meta, categories: S.meta.categories.slice() };
    render();
    await save(`タグ「${t}」の分類を変更`, [], true);
  });
  $('#tmList').addEventListener('click', async (e) => {
    const row = e.target.closest('.tm-row'); if (!row) return;
    const t = row.dataset.t;
    if (e.target.closest('[data-ren]')) {
      const nn = cleanTag(prompt(`「${t}」の新しい名前（すでにあるタグ名にすると、まとめられます）`, t) || '');
      if (!nn || nn === t) return;
      S.posts.forEach((p) => { if (p.tags.includes(t)) { p.tags = [...new Set(p.tags.map((x) => (x === t ? nn : x)))]; index(p); } });
      S.meta.categories.forEach((c) => { c.tags = [...new Set(c.tags.map((x) => (x === t ? nn : x)))]; });
      if (S.meta.aliases[t]) { S.meta.aliases[nn] = [...new Set([...(S.meta.aliases[nn] || []), ...S.meta.aliases[t], t])]; delete S.meta.aliases[t]; }
      S.meta = { ...S.meta, categories: S.meta.categories.slice() };
      if (S.tags.delete(t)) S.tags.add(nn);
      renderTagMgr(); render();
      await save(`タグ「${t}」→「${nn}」`, [], true);
    } else if (e.target.closest('[data-del]')) {
      if (!confirm(`タグ「${t}」をすべての投稿から外しますか？`)) return;
      S.posts.forEach((p) => { if (p.tags.includes(t)) { p.tags = p.tags.filter((x) => x !== t); index(p); } });
      S.tags.delete(t);
      renderTagMgr(); render();
      await save(`タグ「${t}」を削除`);
    }
  });

  // ---------- boot ----------
  (async () => {
    try { await loadPublic(); } catch (e) { console.error(e); $('#timeline').innerHTML = '<p class="empty">読み込みに失敗しました。ページを再読み込みしてください。</p>'; return; }
    render();
    const saved = sessionStorage.getItem(STORE_KEY) || localStorage.getItem(STORE_KEY);
    if (saved) { try { await enterEdit(JSON.parse(saved)); } catch { forget(); } }
  })();
})();
