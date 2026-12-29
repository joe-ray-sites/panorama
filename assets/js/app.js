(function () {
'use strict';
const D = window.PANO, M = D.media, doc = document.documentElement, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const mem = {}, store = {
  get(k, d) { try { const v = localStorage.getItem('panorama_' + k); return v === null ? (k in mem ? mem[k] : d) : v; } catch (e) { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('panorama_' + k, v); } catch (e) {} },
  json(k, d) { try { return JSON.parse(store.get(k, 'null')) || d; } catch (e) { return d; } }
};
const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = n => D.s[n - 1], mins = s => `${Math.round(s / 60)} min`, clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const still = matchMedia('(prefers-reduced-motion: reduce)');
const pdfUrl = f => M + 'media-resources/' + f, GUIDE = pdfUrl('df9012ba4742471fa384dce5e9f317d3_panorama_small_group_study_fall2014_8.5x11_revjuly2015.pdf');

/* ---------- video: one player at a time, opened in place ---------- */
const videoRow = (id, title, sub, cls) => `<div class="vbox"><button type="button" class="mrow ${cls || ''}" data-video="${id}" data-title="${esc(title)}"><span class="thumb"><img src="assets/thumb/${id}.webp" alt="" loading="lazy" width="640" height="360"></span><span><span class="m-t">${title}</span><span class="m-s">${sub}</span></span></button></div>`;
function closeVideos() { $$('.video').forEach(v => { const b = v.closest('.vbox'); v.nextElementSibling && v.nextElementSibling.remove(); v.remove(); if (b) $('[data-video]', b).hidden = false; }); }
function openVideo(btn) {
  closeVideos(); audio.pause();
  const id = btn.dataset.video, box = btn.closest('.vbox');
  btn.insertAdjacentHTML('afterend', `<div class="video"><iframe src="https://player.vimeo.com/video/${id}?dnt=1&autoplay=1&title=0&byline=0&portrait=0" title="${esc(btn.dataset.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div><a class="vlink" href="https://vimeo.com/${id}" target="_blank" rel="noopener">Watch on Vimeo</a>`);
  if (!btn.classList.contains('dv-h')) btn.hidden = true; $('iframe', box).focus({ preventScroll: true });
}

/* ---------- study ---------- */
let cur = +store.get('session', 0) || 0, loadedN = null, loading = 0;
const done = new Set(store.json('done', []));
function buildThread() {
  $('#thread').innerHTML = `<button type="button" data-s="0"><span>Intro</span></button>` + D.s.map(s => `<button type="button" data-s="${s.n}" aria-label="Session ${s.n}, ${esc(s.t)}"><span>${s.n}</span></button>`).join('');
  $('#thread').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) go('study/' + b.dataset.s); });
}
function markThread() {
  $$('#thread [data-s]').forEach(b => { const n = +b.dataset.s; b.classList.toggle('done', done.has(n)); if (n === cur) { b.setAttribute('aria-current', 'true'); const t = $('#thread'); t.scrollLeft = b.offsetLeft - t.clientWidth / 2 + b.offsetWidth / 2; } else b.removeAttribute('aria-current'); });
}
const opener = (n, eyebrow, title, sub) => `<header class="opener" data-n="${n || ''}"><p>${eyebrow}</p><h1>${title}</h1>${sub ? `<p class="sc2">${sub}</p>` : ''}</header>`;
function studyShell(n) {
  if (!n) return opener('', 'A broad overview of the Scriptures', 'Panorama of the Bible', '') + `<div class="media">` +
    videoRow('305854432', 'Robert Cupp interview', 'Video, 10 min') +
    `<a class="mrow ic" href="${pdfUrl('1f28b15d7ce644bbaa03e1e8c1fa011f_Panorama_2026.pdf')}" target="_blank" rel="noopener">${icon('pdf')}<span><span class="m-t">Entire book</span><span class="m-s">PDF from Fellowship</span></span></a>` +
    `<a class="mrow ic" href="${pdfUrl('b62b2c0c73e3488e9fa21dd10e8aa136_Panorama_Timeline.pdf')}" target="_blank" rel="noopener">${icon('time')}<span><span class="m-t">Panorama Timeline</span><span class="m-s">PDF from Fellowship</span></span></a>` +
    `<button type="button" class="mrow ic" data-page="1">${icon('page')}<span><span class="m-t">Workbook pages</span><span class="m-s">The printed book, pages 1 to 182</span></span></button></div>`;
  const s = S(n);
  return opener(n, `Session ${n}`, esc(s.t), '') + `<div class="media">` + videoRow(s.cv, 'Watch the class', `Robert Cupp, ${mins(s.cs)}`) +
    `<button type="button" class="mrow ic" data-play="${n}">${icon('listen')}<span><span class="m-t">Listen to the class</span><span class="m-s">Audio, ${mins(s.al)}, with a transcript</span></span></button>` +
    `<button type="button" class="mrow ic" data-go="timeline/${n}">${icon('time')}<span><span class="m-t">See it on the timeline</span><span class="m-s">Movement ${n} of 12</span></span></button>` +
    `<button type="button" class="mrow ic" data-go="community/${n}">${icon('dev')}<span><span class="m-t">Small group video</span><span class="m-s">${mins(s.gs)}, with readings for the week</span></span></button>` +
    `<button type="button" class="mrow ic" data-page="${s.a}">${icon('page')}<span><span class="m-t">Workbook pages</span><span class="m-s">Pages ${s.a} to ${s.b}, as printed</span></span></button>` +
    `<a class="mrow ic" href="${pdfUrl(s.pdf)}" target="_blank" rel="noopener">${icon('pdf')}<span><span class="m-t">Movement ${n} curriculum</span><span class="m-s">PDF from Fellowship</span></span></a></div>` +
    `<details class="toc"><summary>On this page${icon('next')}</summary><ol>${s.toc.map(t => `<li><a href="#study/${n}/${t[0]}"><span>${esc(t[1])}</span>${esc(t[2])}</a></li>`).join('')}</ol></details>`;
}
const fills = store.json('fill', {});
async function openStudy(n, anchor) {
  if (loadedN !== n) {
    closeVideos(); cur = n; store.set('session', n); markThread(); const tk = ++loading, body = $('#studyBody');
    body.classList.remove('has-notes'); body.innerHTML = studyShell(n) + `<div class="book" aria-busy="true"><p>Loading the session…</p></div>`; loadedN = n; if (!anchor) scrollTo(0, 0);
    let h; try { const r = await fetch(`content/s${String(n).padStart(2, '0')}.html?v=${window.V}`); if (!r.ok) throw 0; h = await r.text(); } catch (e) { if (tk === loading) { $('.book', body).innerHTML = `<p>This session didn’t load. Check your connection, then try again.</p><button class="btn" type="button" data-retry>Try again</button>`; loadedN = null; } return; }
    if (tk !== loading) return;
    const bk = $('.book', body); bk.innerHTML = h; bk.removeAttribute('aria-busy'); body.classList.toggle('has-notes', !!$('.note', bk)); figEdges(bk);
    $$('.fill', bk).forEach((f, i) => { const t = document.createElement('textarea'), k = f.dataset.fill; t.value = fills[k] || ''; t.placeholder = f.dataset.n ? f.dataset.n : 'Write here'; t.setAttribute('aria-label', 'Your notes' + (f.dataset.n ? ', number ' + f.dataset.n.replace('.', '') : '')); t.addEventListener('input', () => { fills[k] = t.value; store.set('fill', JSON.stringify(fills)); }); f.append(t); });
    body.insertAdjacentHTML('beforeend', `<nav class="pn" aria-label="Sessions">${n > 0 ? `<button type="button" data-go="study/${n - 1}"><small>${n > 1 ? 'Session ' + (n - 1) : 'Before you begin'}</small><b>${n > 1 ? esc(S(n - 1).t) : 'Introduction'}</b></button>` : ''}${n < 12 ? `<button type="button" data-go="study/${n + 1}"><small>Session ${n + 1}</small><b>${esc(S(n + 1).t)}</b></button>` : ''}</nav>`);
    heads = $$('h2[id]', bk);
  } else markThread();
  if (anchor) { const el = document.getElementById(anchor); if (el) { el.scrollIntoView(); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2100); } }
}
let heads = [], tick = 0;
addEventListener('scroll', () => { if (tick || tab !== 'study' || !loadedN) return; tick = setTimeout(() => { tick = 0; if (tab !== 'study' || !loadedN) return;
  let h = null; for (const x of heads) { if (x.getBoundingClientRect().top < innerHeight * .4) h = x; else break; }
  if (h) store.set('place', JSON.stringify({ n: loadedN, id: h.id }));
  const p = $('.pn', $('#studyBody')); if (p && p.getBoundingClientRect().top < innerHeight && !done.has(loadedN)) { done.add(loadedN); store.set('done', JSON.stringify([...done])); markThread(); } }, 250); }, { passive: true });
function drawResume() {
  const p = store.json('place', null), el = $('#resume'); if (!p || !S(p.n)) { el.innerHTML = ''; return; }
  const t = S(p.n).toc.find(x => x[0] === p.id); el.innerHTML = `<button type="button" data-go="study/${p.n}/${t ? p.id : ''}"><span><small>Continue session ${p.n}, ${esc(S(p.n).t)}</small><b>${t ? esc(t[2]) : 'Open the session'}</b></span></button>`;
}

/* ---------- community ---------- */
function buildCommunity() {
  const caps = s => s;
  $('#devBody').innerHTML = `<header class="phead"><p class="eyebrow">Small group</p><h1>Community</h1><p>Study teaches each movement. Community helps your group talk about it and live it. There is one short video for each movement, a passage to read together, and five days of readings to carry through the week.</p></header>
  <ol class="how"><li><span><b>Start in Study.</b> Read the session, or watch or listen to the class, before your group meets.</span></li><li><span><b>Watch together.</b> Play the small group video for the same movement and read its passage aloud. Most run about 15 minutes.</span></li><li><span><b>Talk it over.</b> Discussion questions for every session are in Fellowship’s <a href="${GUIDE}" target="_blank" rel="noopener">Small Group Bible Study</a> (PDF).</span></li><li><span><b>Keep going at home.</b> Follow the Day 1 to Day 5 readings until you meet again.</span></li></ol>
  <h2 class="rule">Videos</h2>
  <section class="dv vbox" id="dv-0"><button type="button" class="dv-h" data-video="303782160" data-title="Small group introduction"><span class="thumb"><img src="assets/thumb/303782160.webp" alt="" loading="lazy" width="640" height="360"></span><span><span class="n">Start here, 7 min</span><h2>Introduction</h2></span></button></section>` +
  D.s.map(s => `<section class="dv" id="dv-${s.n}"><div class="vbox"><button type="button" class="dv-h" data-video="${s.gv}" data-title="Small group session ${s.n}, ${esc(s.t)}"><span class="thumb"><img src="assets/thumb/${s.gv}.webp" alt="" loading="lazy" width="640" height="360"></span><span><span class="n">Session ${s.n}, ${mins(s.gs)}</span><h2>${esc(caps(s.gt))}</h2><span class="r">${esc(s.gr)}</span></span></button></div>
  <details><summary>Readings for the week${icon('next')}</summary><ul class="days">${s.days.map(d => `<li><b>${d[0]}</b><span>${esc(d[1])}</span></li>`).join('')}</ul></details>
  <div class="acts"><button type="button" class="btn soft" data-go="study/${s.n}">Open the study</button></div></section>`).join('') +
  `<p class="src" style="margin-top:22px">Passages and daily readings come from the Panorama Small Group Bible Study, &copy; 2014 Fellowship Bible Church of Northwest Arkansas. The guide has the discussion questions for each session.</p><a class="btn wide" href="${GUIDE}" target="_blank" rel="noopener">Open the small group guide</a>`;
}

/* ---------- listen + player ---------- */
const audio = new Audio(); audio.preload = 'metadata'; let track = 0, wantAt = 0, dragging = false; const at = store.json('audio', {}), RATES = [.8, 1, 1.25, 1.5, 1.75, 2];
function buildListen() {
  $('#listenBody').innerHTML = `<header class="phead"><p class="eyebrow">Class audio</p><h1>Listen</h1><p>All twelve classes, taught by Robert Cupp. Your place is kept on this device. To read along, start a class and tap ${icon('words')} on the player.</p></header><div id="tracks">` + D.s.map(s => `<div class="trk" data-t="${s.n}"><button type="button" class="pp" data-play="${s.n}" aria-label="Play session ${s.n}, ${esc(s.t)}">${icon('play')}</button><button type="button" class="t" data-play="${s.n}"><span class="m-t">${s.n}. ${esc(s.t)}</span><span class="m-s"></span><span class="bar"><i></i></span></button><button type="button" class="open" data-watch="${s.n}">Watch</button></div>`).join('') + `</div>`;
  drawTracks();
}
function drawTracks() { D.s.forEach(s => { const el = $(`.trk[data-t="${s.n}"]`); if (!el) return; const p = at[s.n] || 0, on = track === s.n, playing = on && !audio.paused; el.classList.toggle('on', on); $('.pp', el).innerHTML = icon(playing ? 'pause' : 'play'); $('.pp', el).setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ` session ${s.n}, ${s.t}`); $('.m-s', el).textContent = p > 20 && p < s.al - 30 ? `${mins(s.al - p)} left` : p ? (p >= s.al - 30 ? 'Finished' : mins(s.al)) : mins(s.al); $('.bar', el).hidden = p < 20; $('.bar i', el).style.width = Math.min(100, p / s.al * 100) + '%'; }); }
const note = t => { $('#plNote').textContent = t || ''; sizePlayer(); };
function sizePlayer() { const p = $('#player'); doc.style.setProperty('--plh', p.hidden ? '0px' : p.offsetHeight + 'px'); }
function load(n, play) {
  if (track !== n) { save(); track = n; const s = S(n); audio.src = M + 'media-resources-audio/' + s.mp3; wantAt = at[n] && at[n] < s.al - 30 ? at[n] : 0; audio.playbackRate = +store.get('rate', 1); $('#plTitle b').textContent = s.t; $('#plTitle small').textContent = `Session ${n}`; note(''); if (W.open) wdLoad();
    if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: `${n}. ${s.t}`, artist: 'Robert Cupp', album: 'Panorama of the Bible', artwork: [{ src: 'assets/icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) {} }
  $('#player').hidden = false; document.body.classList.add('playing'); if (play) { closeVideos(); audio.play().catch(() => {}); } sizePlayer(); drawPlayer(); drawTracks();
}
function save() { if (track && audio.currentTime > 5) { at[track] = Math.round(audio.currentTime); store.set('audio', JSON.stringify(at)); } }
const canSeek = () => { try { return audio.readyState >= 1 && audio.seekable.length && audio.seekable.end(audio.seekable.length - 1) > 1; } catch (e) { return false; } };
function seek(t) { t = Math.max(0, Math.min((audio.duration || S(track).al) - 1, t)); if (audio.readyState < 1) { wantAt = t; return; } if (!canSeek()) { note('This browser can’t skip around in these recordings. Safari can, and so can the class video.'); return; } audio.currentTime = t; wdFollow(); }
function drawPlayer() { const dur = audio.duration && isFinite(audio.duration) ? audio.duration : (track ? S(track).al : 0), t = audio.currentTime || 0; if (!dragging) { $('#plNow').textContent = clock(t || wantAt); $('#plSeek').value = dur ? (t || wantAt) / dur * 1000 : 0; } $('#plDur').textContent = clock(dur); $('#plSeek').setAttribute('aria-valuetext', `${clock(t)} of ${clock(dur)}`); $('#plPlay').innerHTML = icon(audio.paused ? 'play' : 'pause'); $('#plPlay').setAttribute('aria-label', audio.paused ? 'Play' : 'Pause'); const r = +store.get('rate', 1); $('#plRate span').textContent = r + '×'; $('#plRate').setAttribute('aria-label', `Playback speed, ${r} times`); }
audio.addEventListener('loadedmetadata', () => { audio.playbackRate = +store.get('rate', 1); if (wantAt) { if (canSeek()) audio.currentTime = wantAt; else note('This browser can’t resume partway, so the class starts from the beginning.'); wantAt = 0; } drawPlayer(); });
['play', 'pause'].forEach(e => audio.addEventListener(e, () => { if (e === 'pause') save(); drawPlayer(); drawTracks(); }));
let last = 0; audio.addEventListener('timeupdate', () => { drawPlayer(); if (Math.abs(audio.currentTime - last) > 5) { last = audio.currentTime; save(); if (tab === 'listen') drawTracks(); } });
audio.addEventListener('play', () => wdFollow()); audio.addEventListener('seeked', () => wdSync(true));
audio.addEventListener('ended', () => { at[track] = S(track).al; store.set('audio', JSON.stringify(at)); drawTracks(); drawPlayer(); });
audio.addEventListener('error', () => { if (track) { note('The recording didn’t load. Check your connection, then tap play again.'); track && (wantAt = at[track] || 0); drawPlayer(); } });
const toggle = () => { if (audio.error) { const n = track; track = 0; load(n, true); } else if (audio.paused) { closeVideos(); note(''); audio.play().catch(() => {}); } else audio.pause(); };
$('#plPlay').onclick = toggle; $('#plBack').onclick = () => seek(audio.currentTime - 30); $('#plFwd').onclick = () => seek(audio.currentTime + 30); $('#plTitle').onclick = () => { wdHide(); go('study/' + track); };
/* speed: a button that opens a list */
{ const b = $('#plRate'), ul = $('#speedList'), box = $('#speed'); let at = 0;
  ul.innerHTML = RATES.map((r, i) => `<li role="option" id="sp${i}" data-r="${r}"><span>${r}×${r === 1 ? ' <small>Normal</small>' : ''}</span>${icon('check')}</li>`).join(''); const li = $$('li', ul);
  const mark = i => { at = (i + li.length) % li.length; li.forEach((l, j) => l.classList.toggle('at', j === at)); ul.setAttribute('aria-activedescendant', 'sp' + at); };
  const show = (on, back) => { if (on === !ul.hidden) return; ul.hidden = !on; b.setAttribute('aria-expanded', on); if (on) { const r = +store.get('rate', 1); li.forEach(l => l.setAttribute('aria-selected', +l.dataset.r === r)); mark(Math.max(0, RATES.indexOf(r))); ul.focus({ preventScroll: true }); } else if (back) b.focus({ preventScroll: true }); };
  const pick = r => { store.set('rate', r); audio.playbackRate = r; drawPlayer(); show(false, true); };
  b.onclick = () => show(ul.hidden); b.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); show(true); } };
  ul.onclick = e => { const l = e.target.closest('li'); if (l) pick(+l.dataset.r); };
  ul.onkeydown = e => { const k = e.key; if (k === 'ArrowDown') mark(at + 1); else if (k === 'ArrowUp') mark(at - 1); else if (k === 'Home') mark(0); else if (k === 'End') mark(li.length - 1); else if (k === 'Enter' || k === ' ') pick(RATES[at]); else if (k === 'Escape') { e.stopPropagation(); show(false, true); } else if (k === 'Tab') { show(false); return; } else return; e.preventDefault(); };
  box.addEventListener('focusout', e => { if (e.relatedTarget && !box.contains(e.relatedTarget)) show(false); }); document.addEventListener('pointerdown', e => { if (!ul.hidden && !box.contains(e.target)) show(false); }); }
$('#plClose').onclick = () => { wdClose(); audio.pause(); save(); $('#player').hidden = true; document.body.classList.remove('playing'); track = 0; audio.removeAttribute('src'); audio.load(); sizePlayer(); drawTracks(); };
$('#plSeek').addEventListener('input', e => { dragging = true; $('#plNow').textContent = clock(e.target.value / 1000 * (audio.duration || S(track).al)); });
$('#plSeek').addEventListener('change', e => { dragging = false; seek(e.target.value / 1000 * (audio.duration || S(track).al)); drawPlayer(); });
if ('mediaSession' in navigator) [['play', () => audio.play()], ['pause', () => audio.pause()], ['seekbackward', () => seek(audio.currentTime - 30)], ['seekforward', () => seek(audio.currentTime + 30)], ['previoustrack', () => track > 1 && load(track - 1, true)], ['nexttrack', () => track < 12 && load(track + 1, true)]].forEach(([a, f]) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} });
addEventListener('pagehide', save); addEventListener('resize', sizePlayer);

/* ---------- transcript: the words light up as they are spoken; the page moves once a section ----------
   assets/words/NN.json is made by tools/transcripts.py. Only the section being read is split into words. */
const W = { open: false, n: 0, d: null, st: null, first: null, cur: -1, lit: -1, follow: true, key: '', raf: 0, tw: 0, auto: 0, from: null }, wS = $('#wdS'), wP = $('#wdP');
const wdNow = () => audio.readyState ? wantAt || audio.currentTime : wantAt, wdPs = () => wP.getElementsByClassName('wp');
function wdOpen() { if (W.open || !track) return; W.open = true; W.from = document.activeElement; $('#words').hidden = false; doc.classList.add('words-on'); history.pushState({ wd: 1 }, ''); wdButton(); W.follow = true; wdLoad(); wdLoop(); wS.focus({ preventScroll: true }); }
function wdHide() { if (!W.open) return; W.open = false; cancelAnimationFrame(W.raf); cancelAnimationFrame(W.tw); W.raf = 0; $('#words').hidden = true; doc.classList.remove('words-on'); wdButton(); if (!$('#player').hidden) $('#plWords').focus({ preventScroll: true }); }
const wdClose = () => { if (!W.open) return; const back = history.state && history.state.wd; wdHide(); if (back) history.back(); };
function wdButton() { const b = $('#plWords'); b.setAttribute('aria-pressed', W.open); b.setAttribute('aria-label', W.open ? 'Hide the transcript' : 'Show the transcript'); }
async function wdLoad() {
  const n = track; $('#wdN').textContent = `Session ${n} transcript`; $('#wdT').textContent = S(n).t; if (W.n === n && W.d) { W.key = ''; wdSync(true); return; }
  W.n = n; W.d = null; W.cur = W.lit = -1; W.key = ''; $('#wdF').hidden = true; wS.scrollTop = 0; wP.innerHTML = '<p class="wd-m">Loading the transcript…</p>';
  let d; try { const r = await fetch(`assets/words/${String(n).padStart(2, '0')}.json?v=${window.V}`); if (!r.ok) throw 0; d = await r.json(); } catch (e) { if (W.n === n) { W.n = 0; wP.innerHTML = '<p class="wd-m">The transcript didn’t load. Check your connection.</p><p class="wd-m"><button type="button" class="btn" data-wdretry>Try again</button></p>'; } return; }
  if (W.n !== n) return; let a = 0, k = 0; W.st = d.t.map(x => (a += x) / 100); W.first = d.p.map(p => { const f = k; k += p.split(' ').length; return f; }); W.first.push(k); W.d = d;
  wP.innerHTML = `<p class="wd-i">${audio.readyState && !canSeek() ? '' : 'Tap any word to listen from there. '}This transcript was made by computer and then proofread, so if a word looks wrong, trust the recording.</p>` + d.p.map(p => `<p class="wp">${esc(p)}</p>`).join('') + `<p class="wd-e">End of session ${n}</p>`; wdSync(true);
}
function wdSplit(i, on) { const p = wdPs()[i]; if (!p) return; if (on && !p.firstElementChild) p.innerHTML = W.d.p[i].split(' ').map(w => `<span>${esc(w)}</span>`).join(' '); else if (!on && p.firstElementChild) p.textContent = W.d.p[i]; return p; }
function wdFind(a, t) { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const m = lo + hi >> 1; if (a[m] <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
function wdSync(jump) {
  if (!W.open || !W.d) return; const w = wdFind(W.st, wdNow() + .06), i = w < 0 ? -1 : Math.min(W.d.p.length - 1, wdFind(W.first, w));
  if (i !== W.cur) { if (W.cur >= 0) { wdPs()[W.cur].classList.remove('on'); wdSplit(W.cur, false); } W.cur = i; W.lit = -1; if (i >= 0) wdSplit(i, true).classList.add('on'); }
  if (i >= 0) { const c = wdPs()[i].children, k = w - W.first[i]; if (k > W.lit) for (let j = W.lit + 1; j <= k; j++) c[j].className = 'on'; else for (let j = W.lit; j > k; j--) c[j].className = ''; W.lit = k; }
  if (W.follow) wdScroll(jump); else $('#wdF').hidden = false;
}
function wdScroll(jump) {
  const H = wS.clientHeight, T = 26, V = H - T - 56, p = wdPs()[W.cur]; let y = 0, key = 'top';
  if (p) { const top = p.offsetTop, h = p.offsetHeight; if (h <= V - 30) { y = top + h / 2 - T - V / 2; key = 'p' + W.cur; } else { const c = p.children[Math.max(0, W.lit)], step = Math.max(120, V - 80); y = top - T - 10; while (c && c.offsetTop + 44 > y + T + V) y += step; key = W.cur + ':' + Math.round(y); } }
  y = Math.max(0, Math.min(Math.round(y), wS.scrollHeight - H)); if (!jump && key === W.key) return; W.key = key; cancelAnimationFrame(W.tw); const from = wS.scrollTop, dy = y - from, put = v => { W.auto = Date.now(); wS.scrollTop = v; };
  if (jump || still.matches || Math.abs(dy) < 2) { put(y); return; } let t0 = 0; const ms = Math.min(950, 520 + Math.abs(dy) * .35), step = t => { t0 = t0 || t; const q = Math.min(1, (t - t0) / ms), e = q < .5 ? 4 * q * q * q : 1 - Math.pow(2 - 2 * q, 3) / 2; put(from + dy * e); if (q < 1) W.tw = requestAnimationFrame(step); }; W.tw = requestAnimationFrame(step);
}
function wdLoop() { cancelAnimationFrame(W.raf); const f = () => { if (!W.open) return; wdSync(); if (!audio.paused) W.raf = requestAnimationFrame(f); }; W.raf = requestAnimationFrame(f); }
function wdFollow() { if (!W.open) return; W.follow = true; W.key = ''; $('#wdF').hidden = true; wdLoop(); }
function wdLeave() { if (!W.open || !W.follow || !W.d) return; W.follow = false; cancelAnimationFrame(W.tw); $('#wdF').hidden = false; }
wP.addEventListener('click', e => {
  if (e.target.closest('[data-wdretry]')) { wdLoad(); return; } const p = e.target.closest('.wp'); if (!p || String(getSelection())) return;
  const i = [...wdPs()].indexOf(p); wdSplit(i, true); const s = e.target.closest('span') || document.elementFromPoint(e.clientX, e.clientY).closest('.wp > span'), k = s ? [...p.children].indexOf(s) : 0; if (i !== W.cur) wdSplit(i, false);
  if (audio.readyState && !canSeek()) { seek(0); return; } seek(Math.max(0, W.st[W.first[i] + k] - .05)); wdSync(); if (audio.paused) toggle();
});
wS.addEventListener('wheel', wdLeave, { passive: true }); wS.addEventListener('touchmove', wdLeave, { passive: true }); wS.addEventListener('scroll', () => { if (Date.now() - W.auto > 250) wdLeave(); }, { passive: true });
$('#plWords').onclick = () => W.open ? wdClose() : wdOpen(); $('#wdX').onclick = wdClose; $('#wdF').onclick = wdFollow;
{ const ro = new ResizeObserver(() => { if (W.open && W.follow) { W.auto = Date.now(); W.key = ''; wdSync(true); } }); ro.observe(wS); ro.observe(wP); } document.addEventListener('visibilitychange', () => { if (!document.hidden && W.open) { W.key = ''; wdSync(true); wdLoop(); } });

/* charts wider than the screen scroll sideways; the edge fades while there is more to see */
const figMore = f => f.classList.toggle('more', f.scrollWidth - f.clientWidth - f.scrollLeft > 6);
function figEdges(b) { $$('.fig', b).forEach(f => { f.addEventListener('scroll', () => figMore(f), { passive: true }); const i = $('img', f); if (i && !i.complete) i.addEventListener('load', () => figMore(f), { once: true }); figMore(f); }); }
addEventListener('resize', () => $$('#studyBody .fig').forEach(figMore));

/* ---------- viewer: workbook pages and charts, with pinch, pan and wheel ---------- */
const vw = { page: 0, k: 1, x: 0, y: 0, min: 1, pts: new Map() }, vI = $('#vwI'), vS = $('#vwS'); let opener0 = null;
function vwPut() { const W = vS.clientWidth, H = vS.clientHeight, w = vI.naturalWidth * vw.k, h = vI.naturalHeight * vw.k; vw.x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, vw.x)); vw.y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, vw.y)); vI.style.transform = `translate(${vw.x}px,${vw.y}px) scale(${vw.k})`; }
function vwFit() { if (!vI.naturalWidth || $('#viewer').hidden) return; const W = vS.clientWidth, H = vS.clientHeight; vw.min = Math.min(W / vI.naturalWidth, H / vI.naturalHeight, 1.6); vw.k = vw.page ? vw.min : Math.min(vw.min, 1.2); vw.min = Math.min(vw.min, vw.k); vw.x = vw.y = 0; vwPut(); vI.style.visibility = ''; }
function vwZoom(f, cx, cy) { const k = Math.max(vw.min, Math.min(4, vw.k * f)), r = k / vw.k; vw.x = cx - (cx - vw.x) * r; vw.y = cy - (cy - vw.y) * r; vw.k = k; vwPut(); }
function vwShow(o) {
  const v = $('#viewer'), was = !v.hidden; if (!was) { opener0 = document.activeElement; history.pushState({ vw: 1 }, ''); } v.hidden = false; document.body.style.overflow = 'hidden'; vw.page = o.page || 0; v.classList.toggle('fig-on', !o.page); vI.style.visibility = 'hidden';
  $('#vwT').textContent = o.page ? `Workbook page ${o.page}` : 'Chart'; v.setAttribute('aria-label', $('#vwT').textContent); $('#vwP').hidden = !o.page || o.page < 2; $('#vwN').hidden = !o.page || o.page > 181; vI.alt = o.alt || (o.page ? `Workbook page ${o.page}` : ''); vI.src = o.page ? `assets/page/${String(o.page).padStart(3, '0')}.webp` : `assets/fig/${o.fig}`; if (vI.complete) vwFit(); if (!was) $('#vwX').focus();
  if (o.page && o.page < 182) new Image().src = `assets/page/${String(o.page + 1).padStart(3, '0')}.webp`;
}
function vwHide() { if ($('#viewer').hidden) return; $('#viewer').hidden = true; document.body.style.overflow = ''; vw.pts.clear(); if (opener0 && opener0.isConnected) opener0.focus({ preventScroll: true }); }
const vwClose = () => { if (history.state && history.state.vw) history.back(); else vwHide(); };
vI.onload = vwFit; vI.onerror = () => { $('#vwT').textContent = 'This page didn’t load. Check your connection.'; };
$('#vwX').onclick = vwClose; $('#vwP').onclick = () => vwShow({ page: vw.page - 1 }); $('#vwN').onclick = () => vwShow({ page: vw.page + 1 });
{ let lastTap = 0, sx = 0, sy = 0, moved = 0;
  vS.addEventListener('pointerdown', e => { try { vS.setPointerCapture(e.pointerId); } catch (x) {} vw.pts.set(e.pointerId, [e.offsetX, e.offsetY]); const r = vS.getBoundingClientRect(); vw.pts.set(e.pointerId, [e.clientX - r.left, e.clientY - r.top]); if (vw.pts.size === 1) { sx = e.clientX; sy = e.clientY; moved = 0; } });
  vS.addEventListener('pointermove', e => { const o = vw.pts.get(e.pointerId); if (!o) return; const r = vS.getBoundingClientRect(), n = [e.clientX - r.left, e.clientY - r.top]; moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy));
    if (vw.pts.size === 1) { vw.x += n[0] - o[0]; vw.y += n[1] - o[1]; vwPut(); } else { const q = [...vw.pts.entries()].find(p => p[0] !== e.pointerId)[1]; const d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(n[0] - q[0], n[1] - q[1]); vw.x += (n[0] - o[0]) / 2; vw.y += (n[1] - o[1]) / 2; if (d0 > 4) vwZoom(d1 / d0, (n[0] + q[0]) / 2, (n[1] + q[1]) / 2); moved = 99; } vw.pts.set(e.pointerId, n); });
  const up = e => { if (!vw.pts.delete(e.pointerId) || e.type !== 'pointerup') return; const r = vS.getBoundingClientRect(), dx = e.clientX - sx; if (!vw.pts.size && moved < 8) { const t = Date.now(); if (t - lastTap < 320) { vwZoom(vw.k > vw.min * 1.5 ? vw.min / vw.k : 2.5, e.clientX - r.left, e.clientY - r.top); lastTap = 0; } else lastTap = t; } else if (vw.page && !vw.pts.size && moved < 90000 && Math.abs(dx) > 70 && vw.k <= vw.min * 1.02 && moved !== 99) { const p = vw.page + (dx < 0 ? 1 : -1); if (p > 0 && p < 183) vwShow({ page: p }); } };
  vS.addEventListener('pointerup', up); vS.addEventListener('pointercancel', up);
  vS.addEventListener('wheel', e => { e.preventDefault(); const r = vS.getBoundingClientRect(); if (e.ctrlKey || e.metaKey || !vw.page || vw.k <= vw.min * 1.01) vwZoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .002)), e.clientX - r.left, e.clientY - r.top); else { vw.x -= e.deltaX; vw.y -= e.deltaY; vwPut(); } }, { passive: false });
  addEventListener('resize', vwFit); }

/* ---------- sheets, theme, text size, install ---------- */
let sheetFrom = null, installEvt = null;
function openSheet(id) { closeSheets(); sheetFrom = document.activeElement; $('#scrim').hidden = false; $(id).hidden = false; $(id + ' [data-close]').focus(); if (id === '#menu') $('#menuBtn').setAttribute('aria-expanded', 'true'); }
function closeSheets() { if ($('#scrim').hidden) return; $('#scrim').hidden = true; $$('.sheet').forEach(s => s.hidden = true); $('#menuBtn').setAttribute('aria-expanded', 'false'); if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true }); }
const dark = matchMedia('(prefers-color-scheme: dark)');
function theme(p) { if (p) store.set('theme', p); p = p || store.get('theme', 'auto'); doc.dataset.pref = p; const t = p === 'auto' ? (dark.matches ? 'dark' : 'light') : p, ch = doc.dataset.theme !== t; doc.dataset.theme = t; $$('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeSet === p)); $('meta[name=theme-color]').content = t === 'dark' ? '#151A13' : '#F3EDE5'; if (ch && TL) TL.theme(); }
dark.addEventListener('change', () => theme());
function size(d) { const v = Math.max(.88, Math.min(1.5, Math.round((+store.get('fs', 1) + d * .08) * 100) / 100)), a = $('#studyBody'), h = heads.find(x => x.getBoundingClientRect().top > 60), y = h && h.getBoundingClientRect().top; store.set('fs', v); doc.style.setProperty('--fs', v); if (tab === 'study' && h) scrollBy({ top: h.getBoundingClientRect().top - y, behavior: 'instant' }); $$('[data-fs]').forEach(b => b.disabled = (b.dataset.fs > 0 ? v >= 1.5 : v <= .88)); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; closeSheets(); });
if (doc.classList.contains('is-app')) $$('[data-install]').forEach(b => b.hidden = true);
async function install() {
  if (installEvt) { const e = installEvt; installEvt = null; closeSheets(); e.prompt(); return; }
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), mac = /Macintosh/.test(ua) && !ios, saf = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
  const steps = ios ? ['Tap the Share button in your browser.', 'Choose Add to Home Screen.', 'Tap Add.'] : mac && saf ? ['Open the File menu in Safari.', 'Choose Add to Dock.', 'Click Add.'] : /Android/.test(ua) ? ['Open your browser’s menu.', 'Tap Install app or Add to Home screen.', 'Tap Install.'] : ['Look for the install icon in the address bar, or open the browser menu.', 'Choose Install Panorama of the Bible.', 'Confirm with Install.'];
  $('#installBody').innerHTML = `<p>It opens full screen like any other app, and the workbook works offline. Video and audio still need a connection.</p><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>`; openSheet('#install');
}

/* ---------- routes ---------- */
let tab = '', TL = null, tlLoading = null; const pos = {};
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
async function openTimeline(arg) {
  if (!TL) { try { tlLoading = tlLoading || import(`./timeline.js?v=${window.V}`); const m = await tlLoading; if (!TL) TL = m.create({ root: $('#tl'), store, go, icon, esc, still, sessions: D.s }); window.TL = TL; } catch (e) { tlLoading = null; console.error(e); $('#tlHint').textContent = 'The timeline didn’t load. Check your connection and open this tab again.'; return; } }
  if (tab !== 'timeline') return; TL.show(arg);
}
function route() {
  const p = decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean); let v = p[0] || 'home'; vwHide(); wdHide(); closeSheets();
  if (v === 'page') { const n = Math.max(1, Math.min(182, +p[1] || 1)), s = D.s.find(x => n >= x.a && n <= x.b); history.replaceState(null, '', '#study/' + (s ? s.n : 0)); route(); vwShow({ page: n }); return; }
  if (v === 'devotion') { v = 'community'; history.replaceState(null, '', '#' + [v, ...p.slice(1)].join('/')); } /* the tab's old name, still in shared links */
  if (!['home', 'timeline', 'study', 'community', 'listen'].includes(v)) v = 'home';
  const key = tab + (tab === 'study' ? loadedN : ''); if (tab) pos[key] = scrollY;
  const changed = v !== tab; if (changed) { if (tab === 'timeline' && TL) TL.hide(); closeVideos(); }
  tab = v; document.body.dataset.tab = v; $$('.view').forEach(x => x.hidden = x.dataset.view !== v);
  $$('#nav [data-go]').forEach(b => b.dataset.go === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const names = { home: 'Panorama of the Bible', timeline: 'Timeline', study: 'Study', community: 'Community', listen: 'Listen' }; document.title = v === 'home' ? names.home : `${names[v]} | Panorama of the Bible`;
  let y = changed ? pos[v] || 0 : null;
  if (v === 'home') { drawResume(); y = 0; }
  if (v === 'study') { const n = p[1] === undefined ? cur : Math.max(0, Math.min(12, +p[1] || 0)); if (n) document.title = `${S(n).t} | Panorama of the Bible`; const same = n === loadedN; openStudy(n, p[2]); y = p[2] ? null : same && changed ? pos['study' + n] || 0 : same && !changed ? null : 0; }
  if (v === 'timeline') openTimeline(p[1]);
  if (v === 'community' && p[1]) { const el = $('#dv-' + (+p[1])); if (el) { y = null; el.scrollIntoView(); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2100); } }
  if (v === 'listen') drawTracks();
  if (y !== null) scrollTo({ top: y, behavior: 'instant' }); sizePlayer();
}
addEventListener('hashchange', route); addEventListener('popstate', () => { if (!(history.state && history.state.vw)) vwHide(); if (!(history.state && history.state.wd)) wdHide(); });
document.addEventListener('click', e => {
  const t = e.target.closest('button,a,[data-close]'); if (!t) return; const d = t.dataset;
  if (d.page) { e.preventDefault(); vwShow({ page: +d.page }); }
  else if (d.zoom) vwShow({ fig: d.zoom, alt: $('img', t).alt });
  else if (d.video) { if (t.nextElementSibling && t.nextElementSibling.matches('.video')) closeVideos(); else openVideo(t); }
  else if (d.play) { const n = +d.play; if (track === n && !$('#player').hidden) toggle(); else load(n, true); }
  else if (d.watch) { go('study/' + d.watch); setTimeout(() => { const b = $('#studyBody [data-video]'); if (b) openVideo(b); }, 60); }
  else if (d.go) go(d.go);
  else if (d.fs) size(+d.fs); else if (d.themeSet) theme(d.themeSet);
  else if ('close' in d) closeSheets(); else if ('install' in d) install(); else if ('retry' in d) route();
  else if ('splash' in d) { closeSheets(); splash(true); } else if (t.id === 'menuBtn') openSheet('#menu');
  else if (t.matches('.toc a')) { const h = t.getAttribute('href').slice(1); if (location.hash.slice(1) === h) { e.preventDefault(); route(); } }
});
$('#scrim').onclick = closeSheets;
addEventListener('keydown', e => {
  const f = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
  if (e.key === 'Escape') { if (!$('#viewer').hidden) vwClose(); else if (!$('#scrim').hidden) closeSheets(); else wdClose(); return; }
  if (!$('#viewer').hidden) { if (e.key === 'ArrowRight' && vw.page && vw.page < 182) vwShow({ page: vw.page + 1 }); if (e.key === 'ArrowLeft' && vw.page > 1) vwShow({ page: vw.page - 1 }); if (e.key === '+' || e.key === '=') vwZoom(1.3, vS.clientWidth / 2, vS.clientHeight / 2); if (e.key === '-') vwZoom(1 / 1.3, vS.clientWidth / 2, vS.clientHeight / 2);
    if (e.key === 'Tab') { const b = $$('#viewer button:not([hidden])'), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } return; }
  if (e.key === 'Tab' && !$('#scrim').hidden) { const b = $$('.sheet:not([hidden]) button:not([hidden]),.sheet:not([hidden]) a'), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); return; }
  if (!f && e.key === '[' && !e.metaKey && !e.ctrlKey) { const off = doc.classList.toggle('rail-off'); store.set('rail', off ? 0 : 1); }
});

/* ---------- opening ---------- */
async function splash(replay) {
  const el = $('#splash'), cv = $('#splashCanvas'), tt = $('.sp-title'); let fx = null, raf = 0, over = false, t0 = 0;
  store.set('splash', new Date().toDateString()); doc.classList.remove('splash-out'); doc.classList.add('splashing'); tt.style.opacity = 0; cv.classList.remove('on');
  const place = c => { doc.style.setProperty('--spf', Math.min(c.r * .19, 52) + 'px'); tt.style.top = (c.y - c.r * (c.r < 160 ? .74 : .56)) + 'px'; };
  const end = () => { if (over) return; over = true; clearTimeout(fail); doc.classList.add('splash-out'); setTimeout(() => { cancelAnimationFrame(raf); if (fx) { fx.dispose(); const n = cv.cloneNode(); cv.replaceWith(n); n.classList.remove('on'); } doc.classList.remove('splashing', 'splash-out'); }, 720); };
  const fail = setTimeout(end, 18000); el.onclick = end;
  const title = k => { tt.style.opacity = k; tt.style.transform = `translateY(${(1 - k) * 10}px)`; };
  try {
    const m = await import(`./splash.js?v=${window.V}`); if (over) return;
    const dark = doc.dataset.theme === 'dark', land = await Promise.race([m.load({ dark }), new Promise((_, no) => setTimeout(no, 6000))]); if (over) return;
    fx = m.create(cv, land, { dark, rest: still.matches }); place(fx.circle());
    addEventListener('resize', () => { if (!over) { fx.resize(); place(fx.circle()); } });
    if (still.matches) { await Promise.race([fx.ready.catch(() => {}), new Promise(r => setTimeout(r, 2500))]); await 0; fx.renderAt(m.DURATION); cv.classList.add('on'); title(1); setTimeout(end, 1500); return; }
    fx.renderAt(0); cv.classList.add('on'); await new Promise(r => setTimeout(r, 120));
    let lastT = 0, t = 0, n = 0, slow = 0; const frame = now => { if (!t0) { t0 = now; lastT = now; } if (++n > 8) { slow = now - lastT > 30 ? slow + 1 : Math.max(0, slow - .5); if (slow > 9) { slow = 0; fx.lighten(); } } t += Math.min(.12, (now - lastT) / 1000); lastT = now; fx.renderAt(Math.min(t, m.DURATION)); title(Math.max(0, Math.min(1, (t - m.TITLE) / 1.1))); if (t < m.DURATION + .5) raf = requestAnimationFrame(frame); else end(); }; raf = requestAnimationFrame(frame);
  } catch (e) { const r = Math.min(innerWidth * .44, innerHeight * .36, 330); place({ x: innerWidth / 2, y: innerHeight * .46, r }); title(1); setTimeout(end, 1300); }
}

buildThread(); buildCommunity(); buildListen(); theme(); size(0); route();
if (doc.classList.contains('splashing')) splash();
if ('serviceWorker' in navigator && (location.protocol === 'https:')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
