// Moss Snake online features: sharing, player names and the shared leaderboard.
// Leaderboard settings: paste your Supabase project URL and publishable (or "anon public") key here.
// Both are meant to be public. Never put the secret / service_role key in this file.
const SUPABASE_URL = 'https://uigrsssnolkdxzcdluun.supabase.co';
const SUPABASE_KEY = 'sb_publishable_riJj_RTUENYG5V0tKGY68Q_fzjld8qX';

(() => {
  const APP_URL = 'https://shahyd505-commits.github.io/moss-snake/';
  const online = Boolean(SUPABASE_URL && SUPABASE_KEY);
  const $ = id => document.getElementById(id);

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  const pauseGame = () => window.MossGame?.pause();

  function openDialog(d) {
    pauseGame();
    if (!d.open) d.showModal();
  }

  // ---------- Share ----------
  const shareDlg = $('shareDlg');
  $('shareBtn').addEventListener('click', () => {
    $('shareStatus').textContent = '';
    $('nativeShare').hidden = !navigator.share;
    openDialog(shareDlg);
  });
  $('shareClose').addEventListener('click', () => shareDlg.close());
  $('copyLink').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(APP_URL);
      $('shareStatus').textContent = 'Link copied.';
    } catch (e) {
      const r = document.createRange(); r.selectNodeContents($('shareUrl'));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      $('shareStatus').textContent = 'Link selected. Copy it from your menu.';
    }
  });
  $('nativeShare').addEventListener('click', async () => {
    try {
      await navigator.share({ title: 'Moss Snake', text: 'Play Moss Snake with me and try to beat my score!', url: APP_URL });
    } catch (e) { /* closed the share sheet */ }
  });

  if (!online) return;

  // ---------- Supabase REST ----------
  async function api(path, body) {
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
    if (SUPABASE_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + SUPABASE_KEY;
    const opts = body === undefined ? { headers, cache: 'no-store' } : { method: 'POST', headers, body: JSON.stringify(body) };
    const res = await fetch(SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, opts);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error((data && data.message) || res.statusText);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  let player = store.get('moss-player'); // { id, secret, name }
  document.querySelectorAll('.online-only').forEach(el => { el.hidden = false; });

  function showPlayer() {
    $('playerName').textContent = player ? player.name : 'no name yet';
    $('changeName').hidden = Boolean(player);
  }

  // ---------- Name picking ----------
  const nameDlg = $('nameDlg');
  const nameInput = $('nameInput');
  const nameHint = $('nameHint');
  const nameSave = $('nameSave');
  const NAME_RE = /^[A-Za-z0-9 _.-]+$/;
  const clean = s => s.trim().replace(/\s+/g, ' ');
  let checkTimer = 0, checkSeq = 0;

  function setHint(text, kind) {
    nameHint.textContent = text;
    nameHint.dataset.kind = kind || '';
  }

  function validate(name) {
    if (name.length < 2) return 'Use at least 2 characters.';
    if (name.length > 16) return 'Use 16 characters or fewer.';
    if (!NAME_RE.test(name)) return 'Use only letters, numbers, spaces, _ . or -';
    return '';
  }

  nameDlg.addEventListener('cancel', e => e.preventDefault()); // a name is required to join

  nameInput.addEventListener('input', () => {
    const name = clean(nameInput.value);
    clearTimeout(checkTimer);
    const problem = validate(name);
    nameSave.disabled = Boolean(problem);
    if (!name) return setHint('2 to 16 characters: letters, numbers, spaces, _ . -');
    if (problem) return setHint(problem, 'bad');
    setHint('Checking…');
    const seq = ++checkSeq;
    checkTimer = setTimeout(async () => {
      try {
        const free = await api('rpc/name_available', { p_name: name });
        if (seq !== checkSeq) return;
        nameSave.disabled = !free;
        setHint(free ? `“${name}” is available.` : `“${name}” is taken. Try another.`, free ? 'good' : 'bad');
      } catch (e) {
        if (seq === checkSeq) setHint('Can’t check right now. You can still try to claim it.');
      }
    }, 350);
  });

  $('nameForm').addEventListener('submit', async e => {
    e.preventDefault();
    const name = clean(nameInput.value);
    const problem = validate(name);
    if (problem) return setHint(problem, 'bad');
    nameSave.disabled = true;
    setHint('Claiming…');
    try {
      const res = await api('rpc/claim_name', { p_name: name });
      player = { id: res.id, secret: res.secret, name: res.name };
      store.set('moss-player', player);
      showPlayer();
      nameDlg.close();
      flushPending();
    } catch (err) {
      nameSave.disabled = false;
      if (/name_taken/.test(err.message)) setHint(`“${name}” was just taken. Try another.`, 'bad');
      else if (/invalid_name/.test(err.message)) setHint('Use only letters, numbers, spaces, _ . or -', 'bad');
      else {
        setHint('Couldn’t reach the leaderboard. Check your connection and try again.', 'bad');
        $('nameLater').hidden = false;
      }
    }
  });

  $('nameLater').addEventListener('click', () => nameDlg.close());
  $('changeName').addEventListener('click', askName);

  function askName() {
    nameInput.value = '';
    nameSave.disabled = true;
    $('nameLater').hidden = true;
    setHint('2 to 16 characters: letters, numbers, spaces, _ . -');
    openDialog(nameDlg);
    setTimeout(() => nameInput.focus(), 50);
  }

  // ---------- Scores ----------
  // A best score that couldn't be sent (offline) is kept and retried later.
  async function flushPending() {
    const pending = store.get('moss-pending');
    if (!player || !pending) return null;
    try {
      const res = await api('rpc/submit_score', { p_id: player.id, p_secret: player.secret, p_score: pending });
      store.del('moss-pending');
      return res;
    } catch (err) {
      if (/unknown_player/.test(err.message)) { player = null; store.del('moss-player'); showPlayer(); askName(); }
      return null;
    }
  }

  window.MossOnline = {
    async runEnded(score) {
      if (score <= 0) return;
      const pending = store.get('moss-pending') || 0;
      if (score > pending) store.set('moss-pending', score);
      if (!player) return;
      const res = await flushPending();
      const ov = $('ovText');
      if (res && !$('overlay').hidden) {
        ov.textContent += ` You’re #${res.rank} on the leaderboard.`;
      }
    }
  };

  // ---------- Leaderboard ----------
  const lbDlg = $('lbDlg');
  $('lbBtn').addEventListener('click', openLeaderboard);
  $('lbClose').addEventListener('click', () => lbDlg.close());

  function row(rank, name, best, mine) {
    const li = document.createElement('li');
    if (mine) li.className = 'me';
    const r = document.createElement('span'); r.className = 'rank'; r.textContent = rank;
    const n = document.createElement('span'); n.className = 'who'; n.textContent = name;
    const b = document.createElement('span'); b.className = 'pts'; b.textContent = best;
    li.append(r, n, b);
    return li;
  }

  async function openLeaderboard() {
    openDialog(lbDlg);
    const list = $('lbList');
    list.replaceChildren();
    $('lbMe').replaceChildren();
    $('lbStatus').textContent = 'Loading…';
    await flushPending();
    try {
      const top = await api('leaderboard?select=name,best&order=best.desc,updated_at.asc&limit=20');
      $('lbStatus').textContent = top.length ? '' : 'No scores yet. Be the first!';
      let rank = 0, prevBest = null, shown = false;
      top.forEach((p, i) => {
        if (p.best !== prevBest) { rank = i + 1; prevBest = p.best; }
        const mine = player && p.name.toLowerCase() === player.name.toLowerCase();
        if (mine) shown = true;
        list.append(row(rank, p.name, p.best, mine));
      });
      if (player && !shown) {
        const me = await api('rpc/player_rank', { p_id: player.id });
        if (me && me.best > 0) $('lbMe').append(row(me.rank, me.name, me.best, true));
        else if (me) $('lbStatus').textContent = (top.length ? '' : 'No scores yet. ') + 'Finish a run to get on the board.';
      }
      if (!player) $('lbStatus').textContent += ' Pick a name to get on the board.';
    } catch (e) {
      $('lbStatus').textContent = 'Couldn’t load the leaderboard. Check your connection and try again.';
    }
  }

  // ---------- Start ----------
  showPlayer();
  if (!player) askName();
  else flushPending();
  window.addEventListener('online', flushPending);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) flushPending(); });
})();
