/* Archive views: fan chart, records, timeline, places, story, person panel, search.
   Everything is drawn from window.ARCHIVE (people, sources, places, leads, checked, summary, files). */
(() => {
const A = window.ARCHIVE, F = window.FAMILY, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const SK = Object.keys(F.sides), UI = F.ui || {};
const P = Object.fromEntries(A.people.map(p => [p.id, p])), SRC = Object.fromEntries(A.sources.map(s => [s.id, s]));
const PLACES = Object.assign({}, Object.fromEntries(Object.entries(F.places).map(([k, v]) => [k, v])), A.places);
const GR = ['Proven', 'Probable', 'Possible', 'Unresolved', 'Disproven'];
const grade = g => g ? `<span class="grade g-${esc(g)}" title="${esc(gradeHelp[g] || '')}">${esc(g)}</span>` : '';
const gradeHelp = {Proven: 'Read on the original record, and it fits everything else', Probable: 'Strong evidence, but not yet read on the original, or one step inferred',
  Possible: 'Fits, but other explanations remain', Unresolved: 'Conflicting or missing evidence', Disproven: 'Checked and ruled out'};

/* ---------- family graph ---------- */
const kids = {}, spouses = {};
for (const p of A.people) {
  const par = p.parents || {};
  for (const r of [par.father, par.mother]) if (r) (kids[r] ||= []).push(p.id);
  if (par.father && par.mother) { (spouses[par.father] ||= new Set()).add(par.mother); (spouses[par.mother] ||= new Set()).add(par.father); }
  for (const e of p.events || []) if (e.type === 'marriage') for (const w of e.with || []) if (P[w]) { (spouses[p.id] ||= new Set()).add(w); (spouses[w] ||= new Set()).add(p.id); }
}
const father = id => P[id]?.parents?.father, mother = id => P[id]?.parents?.mother;
const linkGrade = id => P[id]?.parents?.grade;
const weak = g => g === 'Possible' || g === 'Unresolved';
// Ahnentafel numbers from the root person: father 2n, mother 2n+1.
const AH = {}, AHN = {};
(function walk(id, n) { if (!id || !P[id] || AH[id]) return; AH[id] = n; AHN[n] = id; walk(father(id), 2 * n); walk(mother(id), 2 * n + 1); })(A.root, 1);
const genOf = n => Math.floor(Math.log2(n));
// Branch colour: grandparents' four lines.
function branch(id) {
  const n = AH[id];
  if (n === 1) return 'me';
  if (n) { let m = n; while (m > 7) m >>= 1; return m === 2 || m === 4 ? 'k' : m === 5 ? 'ks' : m === 3 || m === 6 ? 'n' : 'nb'; }
  const s = P[id]?.side; return s === SK[0] ? 'k' : s === SK[1] ? 'n' : 'me';
}
const ord = n => n === 1 ? '' : n === 2 ? '2nd ' : n === 3 ? '3rd ' : n + 'th ';
const word = (id, m, f, x) => P[id]?.sex === 'M' ? m : P[id]?.sex === 'F' ? f : x;
function upChain(id) { // ancestor id -> distance
  const d = new Map(), q = [[id, 0]];
  while (q.length) { const [x, k] = q.shift(); if (!x || d.has(x)) continue; d.set(x, k); q.push([father(x), k + 1], [mother(x), k + 1]); }
  return d;
}
const rootUp = upChain(A.root);
const relCache = {};
function rel(id) {
  if (id in relCache) return relCache[id];
  const p = P[id]; let r = '';
  if (id === A.root) r = 'You';
  else if (AH[id]) {
    const g = genOf(AH[id]);
    r = g === 1 ? word(id, 'Father', 'Mother', 'Parent') : g === 2 ? word(id, 'Grandfather', 'Grandmother', 'Grandparent')
      : `${g === 3 ? '' : ord(g - 2)}great-${word(id, 'grandfather', 'grandmother', 'grandparent')}`;
  } else {
    const up = upChain(id); let best = null;
    for (const [anc, b] of up) if (rootUp.has(anc)) { const a = rootUp.get(anc); if (!best || a + b < best[0] + best[1]) best = [a, b]; }
    if (best) {
      const [a, b] = best;
      if (b === 0) r = '';
      else if (a === 0) r = b === 1 ? word(id, 'Son', 'Daughter', 'Child') : b === 2 ? 'Grandchild' : 'Descendant';
      else if (a === 1 && b === 1) r = word(id, 'Brother', 'Sister', 'Sibling');
      else if (b === 1) r = (a === 2 ? '' : a === 3 ? 'Great-' : ord(a - 2) + 'great-') + word(id, a === 2 ? 'Uncle' : 'uncle', a === 2 ? 'Aunt' : 'aunt', a === 2 ? 'Aunt or uncle' : 'aunt or uncle');
      else if (a === 1) r = (b === 2 ? '' : b === 3 ? 'Grand-' : 'Great-grand-') + word(id, b === 2 ? 'Nephew' : 'nephew', b === 2 ? 'Niece' : 'niece', b === 2 ? 'Niece or nephew' : 'niece or nephew');
      else { const c = Math.min(a, b) - 1, rm = Math.abs(a - b); r = `${c === 1 ? 'First' : c === 2 ? 'Second' : c === 3 ? 'Third' : c + 'th'} cousin${rm ? (rm === 1 ? ' once removed' : rm === 2 ? ' twice removed' : ` ${rm}× removed`) : ''}`; }
      r = r.charAt(0).toUpperCase() + r.slice(1);
    }
    if (!r && spouses[id]) { const s = [...spouses[id]].find(x => x !== id && (AH[x] || rel(x) !== 'Not yet linked')); if (s) r = `${word(id, 'Husband', 'Wife', 'Spouse')} of ${name(s)}`; }
    if (!r && kids[id]) { const k = kids[id].find(x => AH[x] || rootUp.has(x)); if (k) r = `${word(id, 'Father', 'Mother', 'Parent')} of ${name(k)}`; }
    if (!r && p?.label) r = p.label.charAt(0).toUpperCase() + p.label.slice(1);
    if (!r) r = 'Not yet linked';
  }
  return relCache[id] = r;
}
const name = id => { const p = P[id]; return p ? [p.given, p.surname].filter(Boolean).join(' ') : ''; };
const initials = id => { const p = P[id]; return ((p?.given || '?')[0] + (p?.surname || '')[0 ] || '').toUpperCase().replace('UNDEFINED', ''); };
const yearOf = e => e && (e.date ? +e.date.slice(0, 4) : (String(e.dateText || '').match(/\d{4}/) || [])[0] | 0) || null;
const ev = (id, ...types) => (P[id]?.events || []).find(e => types.includes(e.type));
function lifeDates(id) {
  const p = P[id]; if (!p || p.living) return p?.living ? 'Living' : '';
  const b = yearOf(ev(id, 'birth', 'baptism')), d = yearOf(ev(id, 'death', 'burial'));
  return b || d ? `${b || '?'} – ${d || ''}`.trim() : '';
}
const pchip = id => P[id] ? `<button class="pc c-${branch(id)}" data-person="${esc(id)}"><i>${esc(initials(id))}</i>${esc(name(id))}</button>` : '';

/* ---------- encrypted images ---------- */
const imgCache = {};
async function fkey() {
  if (window.__FK) return window.__FK;
  const s = localStorage.getItem('familyPageKey'); if (!s) throw new Error('no key');
  return window.__FK = await crypto.subtle.importKey('raw', Uint8Array.from(atob(s), c => c.charCodeAt(0)), 'AES-GCM', true, ['decrypt']);
}
function img(rel, thumb) {
  const f = A.files[rel]; if (!f) return Promise.resolve(null);
  const path = thumb ? f.t : f.f;
  return imgCache[path] ||= (async () => {
    const buf = new Uint8Array(await (await fetch(path)).arrayBuffer());
    const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: buf.slice(0, 12)}, await fkey(), buf.slice(12));
    return URL.createObjectURL(new Blob([pt], {type: 'image/jpeg'}));
  })().catch(() => null);
}
const srcImg = s => s && (s.crop || s.image);
// Fill any element with data-img="rel" data-thumb once its picture is decrypted.
function hydrate(root = document) {
  root.querySelectorAll('[data-img]:not([data-done])').forEach(el => {
    el.dataset.done = 1;
    img(el.dataset.img, el.hasAttribute('data-thumb')).then(u => { if (!u) return; if (el.tagName === 'IMG') el.src = u; else el.style.backgroundImage = `url("${u}")`; });
  });
}

/* ---------- person panel ---------- */
let ppId = null, ppTab = 'story';
function openPerson(id, tab) {
  if (!P[id]) return; ppId = id; ppTab = tab || 'story';
  const p = P[id], pp = $('pp'), c = branch(id);
  pp.className = `pp open c-${c}`;
  const photo = p.photo ? ` data-img="${esc(p.photo)}" data-thumb` : '';
  pp.innerHTML = `<div class="phd"><div class="ini"${photo}>${p.photo ? '' : esc(initials(id))}</div>
    <div><div class="rel">${esc(rel(id))}</div><h2>${esc(name(id))}</h2><div class="dates">${esc(lifeDates(id))}${p.birthSurname && p.birthSurname !== p.surname ? ` · born ${esc(p.birthSurname)}` : ''}</div></div>
    <button class="btn" data-close aria-label="Close">✕</button></div>
    <div class="acts">${AH[id] || id === A.root ? `<button class="btn" data-showtree="${esc(id)}">Show in tree</button>` : ''}</div>
    <div class="pbody"><div class="tabs">${['story', 'family', 'sources', 'notes'].map(t => `<button data-pptab="${t}" class="${t === ppTab ? 'on' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div><div id="pptab"></div></div>`;
  renderPPTab(); hydrate(pp);
}
function personSources(id) {
  const ids = new Set();
  for (const e of P[id].events || []) (e.src || []).forEach(s => ids.add(s));
  (P[id].parents?.src || []).forEach(s => ids.add(s));
  for (const s of A.sources) if ((s.people || []).includes(id)) ids.add(s.id);
  return [...ids].map(s => SRC[s]).filter(Boolean).sort((a, b) => (a.year || 0) - (b.year || 0));
}
const srcBtn = s => `<button class="btn" data-src="${esc(s.id)}">${esc(s.kind || 'record')} ${esc(s.year || '')}${s.imageStatus === 'read' ? ' · scan' : ''}</button>`;
function renderPPTab() {
  const id = ppId, p = P[id], box = $('pptab'); let h = '';
  document.querySelectorAll('#pp [data-pptab]').forEach(b => b.classList.toggle('on', b.dataset.pptab === ppTab));
  if (p.living && ppTab !== 'family') {
    h = `<p class="sub" style="margin-top:6px">Living family: this archive keeps only names and relationships for living people.</p>`;
  } else if (ppTab === 'story') {
    const ss = personSources(id).filter(srcImg);
    h += p.story ? `<p>${esc(p.story)}</p>` : '<p class="sub">No story written yet.</p>';
    if (ss.length) h += `<div class="h4">Records</div><div class="thumbs">${ss.map(s => `<button data-src="${esc(s.id)}" data-img="${esc(srcImg(s))}" data-thumb title="${esc(s.title)}"></button>`).join('')}</div>`;
    const evs = (p.events || []).slice().sort((a, b) => (yearOf(a) || 0) - (yearOf(b) || 0));
    if (evs.length) h += `<div class="h4">Life events</div>` + evs.map(e => `<div class="lev"><b>${esc(cap(e.type))} · ${esc(e.dateText || e.date || '')}</b>
      <div>${esc(e.text || '')}${e.place && PLACES[e.place] ? ` <span class="sub">(${esc(PLACES[e.place].name)})</span>` : ''} ${grade(e.grade)}</div>
      ${e.why ? `<p class="why">${esc(e.why)}</p>` : ''}${(e.with || []).length ? `<div class="chipl">${e.with.map(pchip).join('')}</div>` : ''}
      <div class="srcl">${(e.src || []).map(s => SRC[s] ? srcBtn(SRC[s]) : '').join('')}</div></div>`).join('');
  } else if (ppTab === 'family') {
    const par = p.parents || {}, row = (t, ids) => ids.filter(x => P[x]).length ? `<div class="h4">${t}</div><div class="chipl">${ids.filter(x => P[x]).map(pchip).join('')}</div>` : '';
    h += row('Parents', [par.father, par.mother].filter(Boolean));
    if (par.father || par.mother) h += `<p class="why">${grade(par.grade)} ${esc(par.why || '')}</p>`;
    else if (!p.living) h += `<div class="h4">Parents</div><p class="sub">Unknown so far.</p>`;
    h += row('Spouses', [...(spouses[id] || [])]);
    h += row('Children', kids[id] || []);
    const sib = A.people.filter(q => q.id !== id && ((par.father && q.parents?.father === par.father) || (par.mother && q.parents?.mother === par.mother))).map(q => q.id);
    h += row('Brothers and sisters', sib);
  } else if (ppTab === 'sources') {
    const ss = personSources(id);
    h += ss.length ? ss.map(s => `<div class="lev" style="cursor:pointer" data-src="${esc(s.id)}"><b>${esc(s.title)}</b><span class="sub">${esc([s.archive, s.ref].filter(Boolean).join(' · '))}</span>
      <div style="margin-top:4px">${s.imageStatus === 'read' ? '<span class="grade g-scan">scan read</span>' : '<span class="grade g-index">index only</span>'}</div></div>`).join('') : '<p class="sub">No sources yet.</p>';
  } else {
    h += p.notes ? `<p>${esc(p.notes)}</p>` : '';
    if (p.parents?.why) h += `<div class="h4">Why we think the parents are right</div><p>${grade(p.parents.grade)} ${esc(p.parents.why)}</p>`;
    const ls = A.leads.filter(l => (l.people || []).includes(id));
    if (ls.length) h += `<div class="h4">Leads</div>` + ls.map(leadCard).join('');
    if (!h) h = '<p class="sub">No notes.</p>';
  }
  box.innerHTML = h; hydrate(box);
}
const leadCard = l => `<div class="leadc"><b>${esc(l.claim)} ${grade(l.grade)}</b><div class="sub">Caution: ${esc(l.caution)}</div><div style="margin-top:4px">What would settle it: ${esc(l.settle)}</div></div>`;
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const closePerson = () => { $('pp').classList.remove('open'); ppId = null; };

/* ---------- viewer ---------- */
let vList = [], vIdx = 0, vTab = 'about', vZ = null;
function openSource(id, list) {
  vList = list && list.includes(id) ? list : recordOrder(); vIdx = Math.max(0, vList.indexOf(id)); vTab = 'about';
  $('viewer').hidden = false; document.body.style.overflow = 'hidden'; drawViewer();
}
function recordOrder() { return A.sources.slice().sort((a, b) => (a.year || 0) - (b.year || 0)).map(s => s.id); }
function drawViewer() {
  const s = SRC[vList[vIdx]], V = $('viewer'), side = (s.people || []).map(branch)[0] || 'me', im = s.image || s.crop;
  V.className = `viewer c-${side}`;
  const related = A.sources.filter(o => o.id !== s.id && (o.people || []).some(x => (s.people || []).includes(x))).slice(0, 8);
  V.innerHTML = `<div class="vtop"><span class="cnt">${vIdx + 1} / ${vList.length}</span><span style="flex:1"></span>
      ${im ? '<button data-vz="-">−</button><button data-vz="+">+</button><button data-vz="0">Fit</button>' : ''}<button data-vclose aria-label="Close viewer">✕ Close</button></div>
    <div class="vimg" id="vimg">${im ? `<img id="vpic" alt="${esc(s.title)}" data-img="${esc(im)}">` : `<div class="noscan"><b>${s.imageStatus === 'no-scan-online' ? 'No scan online' : 'Index entry · scan not yet read'}</b>${esc(s.quote || s.summary || s.title)}<p style="font:13px Inter;color:#c9a9b0;margin:14px 0 0">${esc(s.archive || '')}${s.ref ? ' · ' + esc(s.ref) : ''}</p></div>`}
      ${vList.length > 1 ? '<button class="vnav p" data-vstep="-1" aria-label="Previous">‹</button><button class="vnav n" data-vstep="1" aria-label="Next">›</button>' : ''}</div>
    <div class="vcap"><b>${esc(s.title)}</b><small>${esc([s.dateText || s.date || s.year, s.archive, s.ref, s.imageNo ? 'image ' + s.imageNo : ''].filter(Boolean).join(' · '))}</small></div>
    <div class="vside"><div class="tabs"><button data-vtab="about" class="${vTab === 'about' ? 'on' : ''}">Summary</button><button data-vtab="tx" class="${vTab === 'tx' ? 'on' : ''}">Transcription and translation</button></div>
      ${vTab === 'about' ? `<p>${esc(s.summary || '')}</p>
        <div>${s.imageStatus === 'read' ? '<span class="grade g-scan">original scan read</span>' : s.imageStatus === 'no-scan-online' ? '<span class="grade g-index">no scan online</span>' : '<span class="grade g-index">index only so far</span>'}</div>
        ${(s.facts || []).length ? `<div class="h4">Key facts</div><ul class="facts">${s.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
        ${(s.people || []).length ? `<div class="h4">People</div><div class="chipl">${s.people.map(pchip).join('')}</div>` : ''}
        <div class="h4">Links</div><div class="chipl">${s.index_url ? `<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(s.index_url)}">Index entry ↗</a>` : ''}${s.image_url ? `<a class="btn" target="_blank" rel="noopener noreferrer" href="${esc(s.image_url)}">Scan at the archive ↗</a>` : ''}</div>
        ${related.length ? `<div class="h4">Related documents</div>${related.map(o => `<div class="lev" style="cursor:pointer" data-src="${esc(o.id)}"><b>${esc(o.title)}</b></div>`).join('')}` : ''}`
      : `${s.quote ? `<div class="h4">Key words as read</div><div class="quote">${marks(s.quote)}</div>` : ''}
        ${s.transcription ? `<div class="h4">Transcription</div><div class="tx">${marks(s.transcription)}</div>` : ''}
        ${s.translation ? `<div class="h4">Translation</div><div class="tx">${marks(s.translation)}</div>` : ''}
        ${!s.quote && !s.transcription ? '<p class="sub">No transcription yet: the original has not been read.</p>' : '<p class="sub" style="margin-top:10px"><mark class="unc">word</mark> uncertain reading · <mark class="ill">[…]</mark> illegible</p>'}`}</div>`;
  hydrate(V);
  const pic = $('vpic');
  if (pic) { vZ = {k: 1, x: 0, y: 0}; const fitNow = () => fitPic(); if (pic.complete && pic.naturalWidth) fitNow(); pic.onload = fitNow; panZoom($('vimg'), () => vZ, z => { vZ = z; applyPic(); }); }
}
const marks = t => esc(t).replace(/\[\?([^\]]*)\]/g, '<mark class="unc">$1</mark>').replace(/\[(…|\.\.\.)\]/g, '<mark class="ill">[…]</mark>');
function fitPic() { const pic = $('vpic'), box = $('vimg'); if (!pic || !pic.naturalWidth) return; const k = Math.min(box.clientWidth / pic.naturalWidth, box.clientHeight / pic.naturalHeight) * .96;
  vZ = {k, x: (box.clientWidth - pic.naturalWidth * k) / 2, y: (box.clientHeight - pic.naturalHeight * k) / 2}; applyPic(); }
function applyPic() { const pic = $('vpic'); if (pic) pic.style.transform = `translate(${vZ.x}px,${vZ.y}px) scale(${vZ.k})`; }
function zoomPic(f) { const b = $('vimg'); if (!b || !vZ) return; const cx = b.clientWidth / 2, cy = b.clientHeight / 2; vZ = {k: vZ.k * f, x: cx - (cx - vZ.x) * f, y: cy - (cy - vZ.y) * f}; applyPic(); }
const closeViewer = () => { $('viewer').hidden = true; document.body.style.overflow = ''; };
// Generic wheel/drag/pinch pan-zoom over an element; state is {k,x,y} in screen pixels.
function panZoom(el, get, set) {
  if (el._pz) return; el._pz = 1; const pts = new Map(); let last = null;
  el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(), z = get(), f = Math.exp(-e.deltaY * .0015), mx = e.clientX - r.left, my = e.clientY - r.top;
    set({k: z.k * f, x: mx - (mx - z.x) * f, y: my - (my - z.y) * f}); }, {passive: false});
  let start = null;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button,.pillrow,.fan-key')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); start = [e.clientX, e.clientY]; last = null; });
  el.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return;
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5 && !el.hasPointerCapture(e.pointerId)) { el.setPointerCapture(e.pointerId); el._moved = 1; }
    if (!el._moved && pts.size < 2) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]); const v = [...pts.values()], r = el.getBoundingClientRect(), z = get();
    const c = v.length > 1 ? [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2] : v[0], d = v.length > 1 ? Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]) : 0;
    if (last && last.n === v.length) { const f = d && last.d ? d / last.d : 1, mx = c[0] - r.left, my = c[1] - r.top;
      set({k: z.k * f, x: mx - (mx - z.x) * f + c[0] - last.c[0], y: my - (my - z.y) * f + c[1] - last.c[1]}); }
    last = {c, d, n: v.length}; });
  const up = e => { pts.delete(e.pointerId); last = null; if (!pts.size) { if (el._moved) el._movedAt = Date.now(); el._moved = 0; start = null; } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

/* ---------- fan chart ---------- */
let fanGen = 6, fanLeads = true, fanZ = null, fanHL = null;
const R0 = 74, RW = [0, 86, 86, 82, 112, 128, 128, 120, 110, 100, 100];
const rad = g => { let r = R0; for (let i = 1; i <= g; i++) r += RW[i] || 100; return r; };
function renderFan(arg) {
  if (arg) fanHL = arg;
  const maxG = Math.max(3, ...Object.values(AH).map(genOf)) + 1;
  main(`<div class="wrap arch-head"><h1>Fan chart</h1><p>You at the centre, each ring a generation further back: Dad’s side on the left, Mom’s on the right. Empty slots are ancestors not found yet. Hatched slots are leads, where the link isn’t proven.</p></div>
  <div class="fanbox" id="fanbox"><svg id="fan" role="img" aria-label="Half-circle fan chart of ancestors"></svg>
    <div class="fan-tl"><div class="pillrow"><small>Generations</small>${Array.from({length: Math.min(10, Math.max(maxG, 5)) - 2}, (_, i) => i + 3).map(g => `<button class="pill${g === fanGen ? ' on' : ''}" data-gen="${g}">${g}</button>`).join('')}</div>
      <div class="pillrow"><button class="pill${fanLeads ? ' on' : ''}" data-leads>Leads ${fanLeads ? 'on' : 'off'}</button></div></div>
    <div class="zoomp"><button data-fz="+" aria-label="Zoom in">+</button><button data-fz="-" aria-label="Zoom out">−</button><button data-fz="0" aria-label="Fit">⤢</button><button data-ffs aria-label="Full screen">⛶</button></div>
  </div>
    <div class="fan-key wrap">${[['red', 'k'], ['sand', 'ks'], ['pine', 'n'], ['blue', 'nb']].map(([c, k]) => `<span><i style="--c:var(--${c})"></i>${esc((UI.branches || {})[k] || k)}</span>`).join('')}<span><i class="h"></i>lead</span><span><i class="e"></i>not found yet</span></div>
  `);
  drawFan();
}
function drawFan() {
  const svg = $('fan'); if (!svg) return; const G = fanGen, Rmax = rad(G - 1);
  const pt = (r, a) => [r * Math.cos(a), -r * Math.sin(a)];
  let h = `<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#2d0f16"/><line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff38" stroke-width="3"/></pattern></defs><g id="fang">`;
  for (let g = 1; g < G; g++) {
    const r1 = rad(g - 1), r2 = rad(g), N = 2 ** g;
    for (let k = 0; k < N; k++) {
      const n = N + k, a1 = Math.PI - k / N * Math.PI, a2 = Math.PI - (k + 1) / N * Math.PI, id = AHN[n];
      // a link is a lead if this person's link to their child (n>>1) is weak
      const isLead = id && weak(linkGrade(AHN[n >> 1]));
      const show = id && (fanLeads || !isLead);
      const [x1, y1] = pt(r2, a1), [x2, y2] = pt(r2, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1);
      const d = `M${x1},${y1} A${r2},${r2} 0 0 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 0 0 ${x4},${y4} Z`;
      const c = show ? branch(id) : (n & 1 ? (genOf(n) >= 2 && ((n >> (genOf(n) - 2)) & 3) === 3 ? 'nb' : 'n') : 'k');
      const am = (a1 + a2) / 2, rm = (r1 + r2) / 2, [tx, ty] = pt(rm, am), arcLen = (a1 - a2) * rm, depth = r2 - r1;
      let txt = '';
      if (show) {
        const nm1 = P[id].given || '', nm2 = P[id].surname || '', dt = lifeDates(id) === 'Living' ? '' : lifeDates(id);
        if (g <= 3) { // text across the slot, upright
          const fs = Math.min(15, arcLen / Math.max(nm1.length, nm2.length, 6) * 1.5), rot = -(am * 180 / Math.PI - 90);
          txt = `<g transform="translate(${tx},${ty}) rotate(${rot})"><text class="nm" y="${-fs * .7}" font-size="${fs}">${esc(nm1)}</text><text class="nm" y="${fs * .5}" font-size="${fs * .9}">${esc(nm2)}</text>${dt ? `<text class="dt" y="${fs * 1.6}" font-size="${fs * .75}">${esc(dt)}</text>` : ''}</g>`;
        } else { // radial text
          let rot = -am * 180 / Math.PI; if (am > Math.PI / 2) rot += 180;
          const fs = Math.max(6, Math.min(13, arcLen / 2.6)), ln = Math.max(nm1.length + nm2.length, 8), fs2 = Math.min(fs, depth / ln * 1.9);
          txt = `<g transform="translate(${tx},${ty}) rotate(${rot})"><text class="nm" y="${dt ? -fs2 * .55 : 0}" font-size="${fs2}">${esc(nm1 + ' ' + nm2)}</text>${dt ? `<text class="dt" y="${fs2 * .75}" font-size="${fs2 * .8}">${esc(dt)}</text>` : ''}</g>`;
        }
      } else if (g <= 5 && arcLen > 30) {
        const lbl = (n & 1 ? 'Mother' : 'Father') + (id && isLead ? ' (lead hidden)' : '');
        let rot = g <= 3 ? -(am * 180 / Math.PI - 90) : -am * 180 / Math.PI + (am > Math.PI / 2 ? 180 : 0);
        txt = `<g transform="translate(${tx},${ty}) rotate(${rot})"><text font-size="${g <= 3 ? 12 : 10}" opacity=".7">${lbl}?</text></g>`;
      }
      h += `<g class="sl c-${c}${show ? (isLead ? ' lead' : '') : ' empty'}${show && id === fanHL ? ' hl' : ''}" ${show ? `data-person="${esc(id)}"` : ''}><path d="${d}"${show ? ' style="fill:var(--c)"' : ''}/>${txt}<title>${esc(show ? name(id) + ' · ' + rel(id) + (isLead ? ' · lead: ' + linkGrade(AHN[n >> 1]) : '') : 'Not found yet')}</title></g>`;
    }
  }
  h += `<g class="sl c-me" data-person="${esc(A.root)}"><path d="M${-R0},0 A${R0},${R0} 0 0 1 ${R0},0 Z" style="fill:#fff"/><text class="nm" y="-26" font-size="17">${esc(P[A.root].given)}</text><text y="-8" font-size="11">${esc(P[A.root].surname)}</text></g>`;
  for (let g = 1; g < G; g++) { const [x, y] = pt(rad(g) - 6, Math.PI); h += `<text class="gl" x="${x + 2}" y="14" text-anchor="start" font-size="11">${genLabel(g)}</text>`; }
  svg.innerHTML = h + '</g>';
  const box = $('fanbox');
  if (!fanZ) fanFit(); else applyFan();
  panZoom(box, () => fanZ, z => { fanZ = z; applyFan(); });
  if (fanHL && !fanZ.hlDone) { fanZ.hlDone = 1; focusFan(fanHL); }
}
const genLabel = g => ['', 'Parents', 'Grandparents', 'Great', '2nd great', '3rd great', '4th great', '5th great', '6th great', '7th great'][g] || `${g - 2}th great`;
function fanFit() { const b = $('fanbox'), R = rad(fanGen - 1) + 10, W = b.clientWidth, H = b.clientHeight, k = Math.min(W / (2 * R), (H - 60) / (R + 30));
  fanZ = {k, x: W / 2, y: H - 34}; applyFan(); }
function applyFan() { const g = $('fang'); if (g) g.setAttribute('transform', `translate(${fanZ.x},${fanZ.y}) scale(${fanZ.k})`); }
function zoomFan(f) { const b = $('fanbox'), cx = b.clientWidth / 2, cy = b.clientHeight / 2, from = {...fanZ}, to = {k: fanZ.k * f, x: cx - (cx - fanZ.x) * f, y: cy - (cy - fanZ.y) * f}; tween(from, to); }
function tween(from, to) { const t0 = performance.now(); const step = t => { const q = Math.min(1, (t - t0) / 350), e = 1 - (1 - q) ** 3;
  fanZ = {k: from.k * Math.pow(to.k / from.k, e), x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, hlDone: 1}; applyFan(); if (q < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
function focusFan(id) {
  const n = AH[id]; if (!n || n === 1) return;
  const g = genOf(n), N = 2 ** g, k = n - N, am = Math.PI - (k + .5) / N * Math.PI, rm = (rad(g - 1) + rad(g)) / 2;
  const b = $('fanbox'), zk = Math.max(fanZ.k, Math.min(3.2, 260 / (RW[g] || 100) * (g > 3 ? 1.4 : 1)));
  tween({...fanZ}, {k: zk, x: b.clientWidth / 2 - rm * Math.cos(am) * zk, y: b.clientHeight / 2 + rm * Math.sin(am) * zk});
}

/* ---------- records ---------- */
let recMode = 'gallery', recFilter = 'all';
function renderRecords() {
  const list = A.sources.slice().sort((a, b) => (a.year || 0) - (b.year || 0)).filter(s => recFilter === 'all' || (recFilter === 'scan' ? srcImg(s) : !srcImg(s)) || (recFilter === s.kind));
  const nScan = A.sources.filter(srcImg).length;
  main(`<div class="wrap arch-head"><h1>Records</h1><p>Every document behind the tree: ${A.sources.length} sources, ${nScan} with the original page saved. An index entry, its transcription and its scan count as one source. Open one for the summary, the people in it and a transcription.</p>
   <div class="recbar"><div class="pillrow">${[['all', 'All'], ['scan', 'With scan'], ['index', 'Index only']].map(([k, t]) => `<button class="pill${recFilter === k ? ' on' : ''}" data-rf="${k}">${t}</button>`).join('')}</div>
   <div class="pillrow"><button class="pill${recMode === 'gallery' ? ' on' : ''}" data-rm="gallery">Gallery</button><button class="pill${recMode === 'list' ? ' on' : ''}" data-rm="list">Index list</button></div></div>
   ${recMode === 'gallery' ? `<div class="gal">${list.map(s => `<button class="card c-${(s.people || []).map(branch)[0] || 'me'}" data-src="${esc(s.id)}" data-list>
      ${srcImg(s) ? `<div class="th" data-img="${esc(srcImg(s))}" data-thumb><span class="k grade g-scan">${esc(s.kind || '')}</span></div>` : `<div class="th paper"><span class="k grade g-index">${esc(s.kind || '')}</span>${esc((s.quote || s.summary || '').slice(0, 90))}${(s.quote || s.summary || '').length > 90 ? '…' : ''}</div>`}
      <div class="cap"><b>${esc(s.title)}</b><small>${esc([s.year, PLACES[s.place]?.name].filter(Boolean).join(' · '))}</small></div></button>`).join('')}</div>`
   : `<table class="reclist"><thead><tr><th>Year</th><th>Record</th><th>Archive and reference</th><th>Original</th></tr></thead><tbody>${list.map(s => `<tr data-src="${esc(s.id)}" data-list><td>${esc(s.year || '')}</td><td>${esc(s.title)}</td><td class="sub">${esc([s.archive, s.ref].filter(Boolean).join(' · '))}</td><td>${s.imageStatus === 'read' ? '<span class="grade g-scan">read</span>' : s.imageStatus === 'no-scan-online' ? '<span class="grade g-index">no scan online</span>' : '<span class="grade g-index">not yet</span>'}</td></tr>`).join('')}</tbody></table>`}
   ${A.checked.length ? `<details style="margin:26px 0 10px"><summary>What we searched, including what came up empty (${A.checked.length})</summary><ul class="chk">${A.checked.map(c => `<li><b>${esc(c.what)}</b>${c.years ? ', ' + esc(c.years) : ''}${c.pages ? ', ' + esc(c.pages) : ''}: ${esc(c.result)}</li>`).join('')}</ul></details>` : ''}
   ${A.leads.length ? `<details style="margin:10px 0 40px"><summary>Leads: unproven candidates (${A.leads.length})</summary>${A.leads.map(leadCard).join('')}</details>` : ''}</div>`);
  window._recList = list.map(s => s.id);
}

/* ---------- timeline ---------- */
let tlMode = 'stories';
function storyCards() {
  const out = [];
  for (const [side, s] of Object.entries(F.sides)) for (const c of s.chapters) {
    const y = (String(c.year).match(/\d{4}/) || [])[0]; if (!y) continue;
    const ppl = A.people.filter(p => !p.living && p.given && p.surname && c.text.includes(p.given.split(' ')[0]) && (c.text + (c.more || '')).includes(p.surname.slice(0, 6))).map(p => p.id);
    const src = ppl.flatMap(personSources).find(srcImg);
    out.push({y: +y, side: side === SK[0] ? 'k' : 'n', title: c.title, text: c.text, ppl, src, label: c.year});
  }
  return out;
}
function renderTimeline() {
  const items = tlMode === 'stories' ? storyCards() : A.people.filter(p => !p.living).flatMap(p => (p.events || []).filter(yearOf).map(e => ({y: yearOf(e), e, id: p.id})));
  items.sort((a, b) => a.y - b.y);
  const byY = new Map(); for (const it of items) { const k = tlMode === 'stories' ? it.y : Math.floor(it.y / 10) * 10; (byY.get(k) || byY.set(k, []).get(k)).push(it); }
  const verb = {birth: 'Born', baptism: 'Baptized', marriage: 'Married', death: 'Died', burial: 'Buried', residence: 'Living in', emigration: 'Emigrated', other: ''};
  main(`<div class="wrap arch-head"><h1>Timeline</h1><p>The family’s story in time order, from the oldest record to the move to America.</p>
    <div class="pillrow" style="margin-top:10px"><button class="pill${tlMode === 'stories' ? ' on' : ''}" data-tl="stories">Stories</button><button class="pill${tlMode === 'events' ? ' on' : ''}" data-tl="events">All events</button></div>
    <div class="tl">${[...byY].map(([y, its]) => `<div class="ty"><b>${tlMode === 'stories' ? y : y + 's'}</b><div class="tc">${its.map(it => tlMode === 'stories'
      ? `<div class="sc c-${it.side}"><div><div class="sub">${esc(it.label)}</div><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p><div class="chipl">${it.ppl.map(pchip).join('')}</div></div>${it.src ? `<div class="tn2" data-src="${esc(it.src.id)}" data-img="${esc(srcImg(it.src))}" data-thumb title="${esc(it.src.title)}"></div>` : ''}</div>`
      : `<div class="ev c-${branch(it.id)}"><span class="dot"></span><span><b>${esc(it.e.dateText || it.y)}</b> · ${esc(verb[it.e.type] ?? cap(it.e.type))} ${pchip(it.id)} ${esc(it.e.place && PLACES[it.e.place] ? 'in ' + PLACES[it.e.place].name : '')} ${grade(it.e.grade)} ${(it.e.src || []).slice(0, 1).map(s => SRC[s] ? `<button class="pill" data-src="${esc(s)}">source</button>` : '').join('')}</span></div>`).join('')}</div></div>`).join('')}</div></div>`);
}

/* ---------- places ---------- */
let pmap = null, pYear = [1600, 2026];
function placeEvents() {
  const out = [];
  for (const p of A.people) if (!p.living) for (const e of p.events || []) if (e.place && PLACES[e.place] && PLACES[e.place].lat) out.push({pl: e.place, y: yearOf(e), id: p.id, e});
  for (const s of A.sources) if (s.place && PLACES[s.place]) out.push({pl: s.place, y: s.year, src: s.id});
  return out;
}
function renderPlaces(arg) {
  main(`<div class="plw"><div id="pmap"></div><div class="pfilter noprint"><div class="sub">Show records from</div><b id="pyl"></b>
    <input type="range" id="py0" min="1600" max="2026" value="${pYear[0]}" aria-label="From year"><input type="range" id="py1" min="1600" max="2026" value="${pYear[1]}" aria-label="To year"></div><div class="ppanel" id="ppanel" hidden></div></div>`);
  pmap = L.map('pmap', {zoomControl: false, attributionControl: true, worldCopyJump: true}).setView([51.5, 12], 4);
  L.control.zoom({position: 'bottomright'}).addTo(pmap);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {maxZoom: 18, className: 'sat', attribution: 'Imagery © Esri, Maxar, Earthstar Geographics'}).addTo(pmap);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {maxZoom: 18, className: 'lbl'}).addTo(pmap);
  const yl = () => { $('pyl').textContent = `${pYear[0]} to ${pYear[1]}`; };
  for (const i of [0, 1]) $('py' + i).addEventListener('input', e => { pYear[i] = +e.target.value; if (pYear[0] > pYear[1]) pYear[1 - i] = pYear[i]; $('py0').value = pYear[0]; $('py1').value = pYear[1]; yl(); drawMarkers(); });
  yl(); drawMarkers(true); if (arg) openPlace(arg);
}
let cl = null;
function drawMarkers(fit) {
  if (cl) pmap.removeLayer(cl);
  cl = L.markerClusterGroup({showCoverageOnHover: false, maxClusterRadius: 46, iconCreateFunction: c => {
    const n = c.getAllChildMarkers().reduce((s, m) => s + m.options.n, 0); return L.divIcon({html: `<div class="mk cl">${n}</div>`, className: '', iconSize: [34, 34]}); }});
  const evs = placeEvents().filter(x => !x.y || (x.y >= pYear[0] && x.y <= pYear[1])), by = {};
  for (const x of evs) (by[x.pl] ||= []).push(x);
  // family places from the story maps too, so the map is never empty
  for (const [id, pl] of Object.entries(PLACES)) if (!by[id] && pl.lat && F.places[id]) by[id] = [];
  const pts = [];
  for (const [id, xs] of Object.entries(by)) {
    const pl = PLACES[id]; if (!pl.lat) continue;
    const sides = new Set(xs.map(x => x.id ? branch(x.id) : x.src ? (SRC[x.src].people || []).map(branch)[0] : null).filter(Boolean).map(b => b[0]));
    const cls = sides.size > 1 ? 'both' : sides.has('k') ? 'k' : '';
    const m = L.marker([pl.lat, pl.lon], {n: xs.length || 1, title: pl.name, icon: L.divIcon({html: `<div class="mk ${cls}">${xs.length || '·'}</div>`, className: '', iconSize: [34, 34]})});
    m.on('click', () => openPlace(id)); cl.addLayer(m); pts.push([pl.lat, pl.lon]);
  }
  pmap.addLayer(cl);
  if (fit && pts.length) pmap.fitBounds(pts.filter(p => p[1] > 0), {padding: [40, 40], maxZoom: 7});
}
function openPlace(id) {
  const pl = PLACES[id], box = $('ppanel'); if (!pl || !box) return;
  const xs = placeEvents().filter(x => x.pl === id), ys = xs.map(x => x.y).filter(Boolean), ppl = new Set(xs.filter(x => x.id).map(x => x.id));
  const imgs = new Set(xs.filter(x => x.src && srcImg(SRC[x.src])).map(x => x.src));
  for (const x of xs) if (x.id) for (const s of x.e.src || []) if (srcImg(SRC[s])) imgs.add(s);
  const rows = xs.filter(x => x.id).sort((a, b) => (a.y || 0) - (b.y || 0));
  box.hidden = false;
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:start"><div><div class="sub">${esc(pl.note || (pl.status === 'lead' ? 'a lead, not confirmed' : ''))}</div><h2>${esc(pl.name)}</h2>
    <div class="sub">${ys.length ? `${Math.min(...ys)} to ${Math.max(...ys)}` : 'No dated records yet'}</div></div><button class="btn" data-pclose aria-label="Close">✕</button></div>
    <div class="pcount"><div><b>${ppl.size}</b><span>people</span></div><div><b>${rows.length}</b><span>events</span></div><div><b>${imgs.size}</b><span>images</span></div></div>
    <input type="search" id="pq" placeholder="Search who was born, married or died here">
    <div id="pl-list" style="margin-top:10px"></div>`;
  const draw = q => { $('pl-list').innerHTML = rows.filter(x => !q || name(x.id).toLowerCase().includes(q)).map(x => `<div class="ev c-${branch(x.id)}"><span class="dot"></span><span><b>${esc(x.e.dateText || x.y || '')}</b> ${esc(cap(x.e.type))} · ${pchip(x.id)}</span></div>`).join('') || '<p class="sub">No one yet.</p>'; };
  draw(''); $('pq').addEventListener('input', e => draw(e.target.value.toLowerCase()));
}

/* ---------- story (book) ---------- */
function renderStory() {
  const S = A.summary || {}, secs = S.sections || [];
  const fn = [], fnIdx = {};
  const note = id => { if (!(id in fnIdx)) { fnIdx[id] = fn.length + 1; fn.push(id); } return fnIdx[id]; };
  const para = t => esc(t).replace(/\[\[([\w-]+)\]\]/g, (m, id) => SRC[id] ? `<sup><a href="#fn-${note(id)}" id="fr-${id}">${note(id)}</a></sup>` : '');
  const body = secs.map(s => `<section id="st-${esc(s.id)}" class="${s.side ? 'side-' + s.side[0] : ''}"><h2>${esc(s.title)}</h2>${(s.paras || []).map(p => {
      if (typeof p === 'string') return `<p>${para(p)}</p>`;
      const sr = SRC[p.src]; return sr && srcImg(sr) ? `<figure data-src="${esc(sr.id)}"><img alt="${esc(sr.title)}" data-img="${esc(srcImg(sr))}"><figcaption>${esc(p.caption || sr.title)}${sr.ref ? ` · ${esc(sr.ref)}` : ''}</figcaption></figure>` : '';
    }).join('')}</section>`).join('');
  main(`<div class="wrap arch-head noprint" style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap"><div><h1>The story</h1><p>The family history as one long read, with the records inline and every claim footnoted.</p></div><button class="btn" data-print>Download as PDF</button></div>
    <div class="book"><nav class="rail" id="rail">${secs.map(s => `<a href="#story/${esc(s.id)}" data-sec="${esc(s.id)}">${esc(s.title)}</a>`).join('')}</nav>
    <article class="paper"><h1>${esc(S.title || 'Our family')}</h1>${S.dek ? `<p class="dek">${esc(S.dek)}</p>` : ''}${body || '<p>The long-form story is written after each research round.</p>'}
    ${fn.length ? `<ol class="fn">${fn.map((id, i) => { const s = SRC[id]; return `<li id="fn-${i + 1}">${esc(s.title)}. ${esc([s.archive, s.ref].filter(Boolean).join(', '))}. ${s.imageStatus === 'read' ? 'Original scan read.' : s.imageStatus === 'no-scan-online' ? 'No scan online; index only.' : 'Index only.'}${s.index_url ? ` <a href="${esc(s.index_url)}" target="_blank" rel="noopener noreferrer">Index</a>` : ''}${s.image_url ? ` · <a href="${esc(s.image_url)}" target="_blank" rel="noopener noreferrer">Scan</a>` : ''}</li>`; }).join('')}</ol>` : ''}
    <p class="fn">Compiled ${esc(A.built)}. Living family members appear by name only.</p></article></div>`);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) document.querySelectorAll('#rail a').forEach(a => a.classList.toggle('on', 'st-' + a.dataset.sec === e.target.id)); }), {rootMargin: '-30% 0px -60% 0px'});
  document.querySelectorAll('.paper section').forEach(s => io.observe(s));
}

/* ---------- search ---------- */
let sSel = 0;
function openSearch() {
  const B = $('sbox'); B.hidden = false;
  B.innerHTML = `<div><input id="sq" type="search" placeholder="Search people, places, records…" autocomplete="off"><div class="sres" id="sres"></div></div>`;
  const q = $('sq'); q.focus(); q.addEventListener('input', () => { sSel = 0; drawSearch(); }); drawSearch();
}
function drawSearch() {
  const q = $('sq').value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  const nz = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
  const res = [];
  for (const p of A.people) if (!q || nz(name(p.id) + ' ' + (p.birthSurname || '')).includes(q)) res.push({t: 'p', id: p.id, l: name(p.id), s: rel(p.id) + (lifeDates(p.id) && !p.living ? ' · ' + lifeDates(p.id) : '')});
  for (const [id, pl] of Object.entries(PLACES)) if (q && nz(pl.name).includes(q)) res.push({t: 'pl', id, l: pl.name, s: 'Place'});
  for (const s of A.sources) if (q && nz(s.title + ' ' + (s.ref || '')).includes(q)) res.push({t: 's', id: s.id, l: s.title, s: 'Record · ' + (s.year || '')});
  window._sres = res.slice(0, 40);
  $('sres').innerHTML = window._sres.map((r, i) => `<button class="${i === sSel ? 'on' : ''}" data-sres="${i}">${r.t === 'p' ? `<span class="pc c-${branch(r.id)}" style="padding:0;border:0;background:none"><i>${esc(initials(r.id))}</i></span>` : r.t === 'pl' ? '📍' : '📄'} ${esc(r.l)}<small>${esc(r.s)}</small></button>`).join('') || '<p class="sub" style="padding:10px">Nothing found.</p>';
}
function pickSearch(i) {
  const r = (window._sres || [])[i]; if (!r) return; $('sbox').hidden = true;
  if (r.t === 'p') openPerson(r.id); else if (r.t === 's') openSource(r.id); else location.hash = 'places/' + r.id;
}

/* ---------- shell ---------- */
function main(html) { $('arch-main').innerHTML = html; hydrate($('arch-main')); }
const views = {fan: renderFan, records: renderRecords, timeline: renderTimeline, places: renderPlaces, story: renderStory};
window.ARCH = {views: Object.keys(views), render(v, arg) {
  $('nav3').innerHTML = window.navHtml(v); if (pmap && v !== 'places') { pmap.remove(); pmap = null; cl = null; }
  if (v === 'story' && arg) { if (!$('rail')) renderStory(); document.getElementById('st-' + arg)?.scrollIntoView({behavior: 'smooth'}); return; }
  if (v === 'fan' && arg && $('fan')) { fanHL = arg; fanZ.hlDone = 0; drawFan(); return; }
  views[v](arg);
}};

document.addEventListener('click', e => {
  const t = e.target.closest('[data-person],[data-src],[data-close],[data-showtree],[data-pptab],[data-vclose],[data-vstep],[data-vtab],[data-vz],[data-gen],[data-leads],[data-fz],[data-ffs],[data-rf],[data-rm],[data-tl],[data-pclose],[data-print],[data-search],[data-sres]');
  if (!t) { if ($('pp').classList.contains('open') && !e.target.closest('#pp') && !e.target.closest('#viewer') && !e.target.closest('.sl')) closePerson(); if (e.target.id === 'sbox') $('sbox').hidden = true; return; }
  const d = t.dataset;
  if (t.closest('#fanbox,#vimg') && Date.now() - (t.closest('#fanbox,#vimg')._movedAt || 0) < 300) return;
  if (d.person) openPerson(d.person);
  else if (d.src) openSource(d.src, d.list !== undefined ? window._recList : undefined);
  else if ('close' in d) closePerson();
  else if (d.showtree) { closePerson(); fanHL = d.showtree; if (fanZ) fanZ.hlDone = 0; location.hash = 'fan/' + d.showtree; if (location.hash === '#fan/' + d.showtree) ARCH.render('fan', d.showtree); }
  else if (d.pptab) { ppTab = d.pptab; renderPPTab(); }
  else if ('vclose' in d) closeViewer();
  else if (d.vstep) { vIdx = (vIdx + +d.vstep + vList.length) % vList.length; drawViewer(); }
  else if (d.vtab) { vTab = d.vtab; drawViewer(); }
  else if (d.vz) d.vz === '0' ? fitPic() : zoomPic(d.vz === '+' ? 1.4 : 1 / 1.4);
  else if (d.gen) { fanGen = +d.gen; fanZ = null; renderFan(); }
  else if ('leads' in d) { fanLeads = !fanLeads; const z = fanZ; renderFan(); fanZ = z; applyFan(); }
  else if (d.fz) d.fz === '0' ? (fanFit()) : zoomFan(d.fz === '+' ? 1.5 : 1 / 1.5);
  else if ('ffs' in d) { const b = $('fanbox'); document.fullscreenElement ? document.exitFullscreen() : b.requestFullscreen?.().then(() => setTimeout(fanFit, 150)); }
  else if (d.rf) { recFilter = d.rf; renderRecords(); }
  else if (d.rm) { recMode = d.rm; renderRecords(); }
  else if (d.tl) { tlMode = d.tl; renderTimeline(); }
  else if ('pclose' in d) $('ppanel').hidden = true;
  else if ('print' in d) print();
  else if ('search' in d) openSearch();
  else if (d.sres) pickSearch(+d.sres);
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
  if (!$('sbox').hidden) {
    if (e.key === 'Escape') $('sbox').hidden = true;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sSel = Math.max(0, Math.min((window._sres || []).length - 1, sSel + (e.key === 'ArrowDown' ? 1 : -1))); drawSearch(); }
    else if (e.key === 'Enter') pickSearch(sSel);
    return;
  }
  if (!$('viewer').hidden) { if (e.key === 'Escape') closeViewer(); else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { vIdx = (vIdx + (e.key === 'ArrowRight' ? 1 : -1) + vList.length) % vList.length; drawViewer(); } return; }
  if (e.key === 'Escape') closePerson();
});
addEventListener('resize', () => { if ($('fan') && !$('v-arch').hidden) fanFit(); });
// Clicks on the existing branch tree's names open the panel too when a person matches.
window.ARCH.openPerson = openPerson;
dispatchEvent(new Event('arch-ready'));
})();
