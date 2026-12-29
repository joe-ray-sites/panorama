/* A split-flap board. Each cell turns through the digits in between, as a real one does:
   quickly while it is far behind the date, with a slower last turn once it catches up.
   Cells: four digits, era, dash, four digits, era. Empty cells fold away. */
import { era } from './tldates.js';
const KIND = 'nnnneedNNNNEE', ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', dig = c => c >= '0' && c <= '9';
export function board(el, reduce) {
  el.innerHTML = [...KIND].map(k => `<span class="fc k-${k} off">${'<i class="ht"><u></u></i><i class="hb"><u></u></i><i class="ft"><u></u></i><i class="fb"><u></u></i>'}</span>`).join('');
  const cells = [...el.children].map(e => { const [t, b, ft, fb] = e.children, u = [t, b, ft, fb].map(x => x.firstChild); return { e, ft, fb, u, cur: '', to: '', nx: null, p: 0, d: 0, mid: 0 }; });
  let raf = 0, last = 0, calm = true, key = '';
  const put = (c, ch) => { c.cur = ch; c.nx = null; c.u.forEach(u => u.textContent = ch); c.ft.style.visibility = c.fb.style.visibility = 'hidden'; };
  const gap = c => { if (!dig(c.cur) || !dig(c.to)) return 1; const d = (c.to - c.cur + 10) % 10; return d > 5 ? d - 10 : d; };
  function turn(c) {
    let nx = c.to, n = 1;
    if (dig(c.cur) && dig(c.to)) { const g = gap(c); n = Math.abs(g); nx = String((+c.cur + Math.sign(g) + 10) % 10); }
    else if (c.mid > 0) { c.mid--; n = 2; nx = ABC[Math.random() * 26 | 0]; }
    c.nx = nx; c.p = 0; c.d = n > 2 ? 46 : n > 1 ? 72 : calm ? 190 : 92;
    c.u[0].textContent = nx; c.u[3].textContent = nx; c.u[1].textContent = c.u[2].textContent = c.cur;
  }
  function frame(now) {
    raf = 0; const dt = last ? Math.min(60, now - last) : 16; last = now; let busy = false;
    for (const c of cells) {
      if (c.nx === null) { if (c.cur === c.to) continue; turn(c); }
      busy = true; c.p += dt / c.d;
      if (c.p >= 1) { put(c, c.nx); if (c.cur === c.to && !c.cur) c.e.classList.add('off'); continue; }
      const top = c.p < .5; c.ft.style.visibility = top ? 'visible' : 'hidden'; c.fb.style.visibility = top ? 'hidden' : 'visible';
      if (top) c.ft.style.transform = `rotateX(${-180 * c.p}deg)`; else c.fb.style.transform = `rotateX(${180 * (1 - c.p)}deg)`;
    }
    if (busy) raf = requestAnimationFrame(frame); else last = 0;
  }
  function show(s, word, still) {
    calm = still; const k = s.join('|'); if (k === key) return; key = k; el.classList.toggle('word', word);
    cells.forEach((c, i) => {
      const ch = s[i] || ''; if (c.to === ch) return; c.to = ch; c.mid = ch && !dig(ch) && c.cur !== ch && KIND[i] !== 'd' ? 1 + (i % 3) : 0;
      if (ch) c.e.classList.remove('off'); if (reduce()) { put(c, ch); c.e.classList.toggle('off', !ch); }
    });
    if (!reduce() && !raf) raf = requestAnimationFrame(frame);
  }
  const four = y => String(Math.abs(y)).padStart(4, ' ').split('').map(c => c.trim());
  return {
    year(y) { y = Math.round(y) || -1; show([...four(y), '', '', '', '', '', '', '', ...era(y)], false, false); },
    date([, a, b, w]) {
      if (w) { const s = [...w].map(c => c === ' ' ? '\u00a0' : c); show(s, true, true); return; }
      const two = b && era(a) !== era(b);
      show([...four(a), ...(two ? era(a) : ['', '']), ...(b ? ['–', ...four(b)] : ['', '', '', '', '']), ...era(b || a)], false, true);
    }
  };
}
