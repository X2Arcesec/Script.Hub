const $ = s => document.querySelector(s), app = $('#app'), modal = $('#modal');
const C = window.CONFIG, ready = window.supabase && !C.SUPABASE_URL.includes('YOUR-');
const db = ready ? supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
const DEF = 'assets/default-cover.png', KEY = 'scripthub_verified', MAX = 500000;
const COLS = 'id,game_name,script_name,description,image_path,file_ext,created_at';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const img = p => p ? db.storage.from('covers').getPublicUrl(p).data.publicUrl : DEF;
let toastT, verified = false, view = 0;
try { verified = localStorage.getItem(KEY) === '1'; } catch {}

function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3000);
}
function ok({ data, error }) { if (error) throw error; return data; }

const steps = [
  { name: 'YouTube', text: 'Subscribe to our YouTube Channel', btn: 'Subscribe Now', url: 'https://youtube.com/@x2_arcesec?si=HsCsl0LNFlavlaIF',
    logo: '<svg width="64" viewBox="0 0 24 17" role="img" aria-label="YouTube"><rect width="24" height="17" rx="4" fill="#f00"/><path d="M10 5l6 3.5-6 3.5z" fill="#fff"/></svg>' },
  { name: 'Discord', text: 'Join our Discord Community', btn: 'Join Discord', url: 'https://discord.gg/Rv9uCmeGmS',
    logo: '<svg width="64" viewBox="0 0 24 24" role="img" aria-label="Discord"><path fill="#5865F2" d="M19.5 5.3A17 17 0 0015.4 4l-.5 1a15 15 0 00-5.8 0l-.5-1a17 17 0 00-4.1 1.3C1.9 9.200 1.200 13 1.500 16.700a17 17 0 005 2.500l1.100-1.800-1.700-.800.400-.300c3.600 1.700 7.800 1.700 11.400 0l.400.300-1.700.800 1.100 1.800a17 17 0 005-2.500c.400-4.300-.700-8-3-11.400zM8.500 14.400c-1 0-1.800-.900-1.800-2s.800-2 1.800-2 1.800.900 1.800 2-.800 2-1.800 2zm7 0c-1 0-1.800-.900-1.800-2s.8-2 1.800-2 1.800.9 1.800 2-.8 2-1.800 2z"/></svg>' }
];
const done = [false, false];

function verify() {
  app.innerHTML = `<div class="narrow"><h1>Complete 2 steps to enter</h1>${steps.map((s, i) => `
    <section class="card">${s.logo}<p>${s.text}</p><button class="btn" id="s${i}">${s.btn}</button><p class="mute" id="t${i}" aria-live="polite"></p></section>`).join('')}
    <button class="btn main" id="go" hidden>Continue</button></div>`;
  const finish = i => {
    done[i] = true; const t = $('#t' + i);
    if (t) { t.textContent = 'Step Completed'; $('#s' + i).disabled = true; $('#go').hidden = !done.every(Boolean); }
  };
  steps.forEach((s, i) => {
    if (done[i]) finish(i);
    $('#s' + i).onclick = e => {
      window.open(s.url, '_blank', 'noopener');
      e.target.disabled = true;
      const end = Date.now() + 10000;
      const tick = () => {
        const left = Math.ceil((end - Date.now()) / 1000);
        if (left <= 0) return finish(i);
        const t = $('#t' + i); if (t) t.textContent = `${left} seconds remaining`;
        setTimeout(tick, 250);
      };
      tick();
    };
  });
  $('#go').onclick = () => { verified = true; try { localStorage.setItem(KEY, '1'); } catch {} route(); };
}

function filter(list, q) {
  q = q.trim().toLowerCase();
  return list.filter(s => [s.game_name, s.script_name, s.description].some(v => (v || '').toLowerCase().includes(q)));
}
const card = (s, owner) => `<article class="card"><a href="#script/${s.id}"><img src="${esc(img(s.image_path))}" alt="" loading="lazy"></a><div class="body">
  <h3>${esc(s.game_name)}</h3><p>${esc(s.script_name)}</p><p class="mute clamp">${esc(s.description)}</p>
  ${owner ? `<div class="row"><button class="btn" data-edit="${s.id}">Edit</button><button class="btn" data-del="${s.id}">Delete</button></div>` : `<a class="btn main" href="#script/${s.id}">View Script</a>`}</div></article>`;

async function listing(owner, v) {
  const list = ok(await db.from('scripts').select(COLS).order('created_at', { ascending: false }));
  if (v !== view) return;
  app.innerHTML = `<h1>${owner ? 'Owner Dashboard' : 'Script Library'}</h1><div class="row">
    <input id="q" type="search" placeholder="Search game, script or description" aria-label="Search">
    ${owner ? '<button class="btn main" id="up">Upload</button><button class="btn" id="out">Sign out</button>' : ''}</div><div class="grid" id="grid"></div>`;
  const draw = () => {
    const found = filter(list, $('#q').value);
    $('#grid').innerHTML = found.map(s => card(s, owner)).join('') || `<p class="mute">${list.length ? 'No scripts match your search. Try another word.' : 'No scripts published yet.'}</p>`;
  };
  $('#q').oninput = draw; draw();
  if (!owner) return;
  $('#up').onclick = () => form();
  $('#out').onclick = async () => { await db.auth.signOut(); route(); };
  $('#grid').onclick = async e => {
    const { edit, del } = e.target.dataset, s = list.find(x => x.id === (edit || del));
    if (!s) return;
    try {
      if (edit) form(ok(await db.from('scripts').select('*').eq('id', s.id).single()));
      else if (confirm(`Delete "${s.script_name}"?`)) {
        ok(await db.from('scripts').delete().eq('id', s.id).select().single());
        if (s.image_path) ok(await db.storage.from('covers').remove([s.image_path]));
        toast('Deleted'); route();
      }
    } catch (err) { toast(err.message); }
  };
}

async function detail(id, v) {
  const s = ok(await db.from('scripts').select(COLS).eq('id', id).single());
  if (v !== view) return;
  app.innerHTML = `<div class="detail"><a class="btn" href="#">Back</a><img class="cover" src="${esc(img(s.image_path))}" alt="${esc(s.game_name)}">
    <h1>${esc(s.game_name)}</h1><h3>${esc(s.script_name)}</h3><p class="mute" style="white-space:pre-wrap">${esc(s.description)}</p>
    <div class="row"><button class="btn main" id="get">Get Script</button></div><div id="code"></div></div>`;
  $('#get').onclick = async e => {
    const button = e.target; button.disabled = true;
    try {
      const { content } = ok(await db.from('scripts').select('content').eq('id', id).single());
      if (v !== view) return;
      $('#code').innerHTML = `<div class="row"><button class="btn main" id="copy">Copy Script</button>${['lua', 'luau', 'txt'].map(x => `<button class="btn" data-ext="${x}">Download .${x}</button>`).join('')}</div><pre><code></code></pre>`;
      $('#code code').textContent = content;
      $('#copy').onclick = () => navigator.clipboard.writeText(content).then(() => toast('Copied'), () => toast('Copy failed. Select the text and copy it.'));
      $('#code').onclick = ev => {
        const ext = ev.target.dataset.ext; if (!ext) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
        a.download = (s.script_name.replace(/[\\/:*?"<>|]+/g, '_') || 'script') + '.' + ext;
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      };
    } catch (err) { button.disabled = false; toast(err.message); }
  };
}

function form(s) {
  modal.innerHTML = `<form><h1>${s ? 'Edit script' : 'Upload script'}</h1>
    <label>Game Name<input name="game_name" required maxlength="100"></label>
    <label>Script Name<input name="script_name" required maxlength="100"></label>
    <label>Description<textarea name="description" rows="3" maxlength="2000"></textarea></label>
    <label>Game Image (max 5 MB)<input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>
    <label>Script File (.lua / .luau / .txt)<input name="file" type="file"></label>
    <label>Or paste script<textarea name="content" rows="7" spellcheck="false"></textarea></label>
    <div class="row"><button class="btn main" id="pub">${s ? 'Save changes' : 'Publish'}</button><button class="btn" type="button" id="cancel">Cancel</button></div></form>`;
  const f = modal.querySelector('form'), el = f.elements;
  if (s) for (const k of ['game_name', 'script_name', 'description', 'content']) el[k].value = s[k] || '';
  $('#cancel').onclick = () => modal.close();
  el.file.onchange = async () => {
    const file = el.file.files[0]; if (!file) return;
    if (!/\.(lua|luau|txt)$/i.test(file.name) || file.size > MAX) { el.file.value = ''; return toast('Use .lua, .luau or .txt up to 500 KB'); }
    el.content.value = await file.text();
  };
  f.onsubmit = async e => {
    e.preventDefault(); $('#pub').disabled = true;
    let added;
    try {
      const row = { game_name: el.game_name.value.trim(), script_name: el.script_name.value.trim(), description: el.description.value.trim(), content: el.content.value,
        file_ext: el.file.files[0]?.name.split('.').pop().toLowerCase() || s?.file_ext || 'lua' };
      if (!row.game_name || !row.script_name || !row.content.trim()) throw new Error('Enter game name, script name and a script');
      if (new Blob([row.content]).size > MAX) throw new Error('Script is larger than 500 KB');
      const pic = el.image.files[0];
      if (pic) {
        added = crypto.randomUUID() + '.' + pic.type.split('/')[1];
        ok(await db.storage.from('covers').upload(added, pic));
        row.image_path = added;
      }
      const q = s ? db.from('scripts').update(row).eq('id', s.id) : db.from('scripts').insert(row);
      ok(await q.select('id').single());
      if (added && s?.image_path) await db.storage.from('covers').remove([s.image_path]);
      modal.close(); toast(s ? 'Changes saved' : 'Upload successful'); route();
    } catch (err) {
      if (added) await db.storage.from('covers').remove([added]);
      toast(err.message); $('#pub').disabled = false;
    }
  };
  modal.showModal();
}

async function owner(v) {
  const { data: { session } } = await db.auth.getSession();
  const allowed = session && ok(await db.rpc('is_owner'));
  if (v !== view) return;
  if (allowed) return listing(true, v);
  app.innerHTML = `<form class="narrow" id="login"><h1>Owner sign in</h1>${session ? '<p>This account is not an owner.</p><button type="button" class="btn" id="out">Sign out</button>' : `
    <div class="row"><input name="email" type="email" placeholder="Email" required></div><div class="row"><input name="password" type="password" placeholder="Password" required></div><button class="btn main">Sign in</button>`}</form>`;
  if (session) $('#out').onclick = async () => { await db.auth.signOut(); route(); };
  else $('#login').onsubmit = async e => {
    e.preventDefault(); const el = e.target.elements;
    const { error } = await db.auth.signInWithPassword({ email: el.email.value, password: el.password.value });
    error ? toast(error.message) : route();
  };
}

async function route() {
  const v = ++view, [page, id] = location.hash.slice(1).split('/');
  if (modal.open) modal.close();
  if (page !== 'owner' && !verified) return verify();
  if (!db) return app.innerHTML = '<h1>Setup needed</h1><p>Add your Supabase URL and anon key in config.js. If you already did, check your connection and reload.</p>';
  app.innerHTML = '<p class="mute">Loading…</p>';
  try {
    await (page === 'owner' ? owner(v) : page === 'script' ? detail(id, v) : listing(false, v));
  } catch (err) {
    if (v === view) app.innerHTML = `<p>Could not load: ${esc(err.message)}</p><a class="btn" href="#">Back to library</a>`;
  }
}
addEventListener('hashchange', route);
route();
