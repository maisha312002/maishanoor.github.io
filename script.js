{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Papers: filter, and light the matching brain slice ---------- */
{
  const buttons = $$('.filters button'), rows = $$('#papers li');
  const light = i => { rows.forEach((r, k) => r.classList.toggle('on', k === i)); Stage.focus(i); };
  const nearest = () => {
    const mid = innerHeight * .42; let best = 0, gap = 1e9;
    rows.forEach((r, i) => { if (r.hidden) return; const b = r.getBoundingClientRect(), d = Math.abs((b.top + b.bottom) / 2 - mid); if (d < gap) { gap = d; best = i; } });
    light(best);
  };
  const show = f => {
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
    rows.forEach(r => r.hidden = f !== 'all' && r.dataset.s !== f);
    nearest();
  };
  buttons.forEach(b => b.onclick = () => show(b.dataset.f));
  rows.forEach((r, i) => r.addEventListener('mouseenter', () => light(i)));
  addEventListener('scroll', nearest, { passive: true });
  nearest();
}

/* ---------- Projects: turn each card by its distance from the center ---------- */
{
  const rail = $('#rail'), cards = $$('.project'); let front = -1;
  const turn = () => {
    const c = rail.scrollLeft + rail.clientWidth / 2; let best = 0, gap = 1e9;
    cards.forEach((el, i) => {
      const d = (el.offsetLeft - rail.offsetLeft + el.offsetWidth / 2 - c) / el.offsetWidth;
      el.style.setProperty('--d', still ? 0 : Math.max(-1.4, Math.min(1.4, d)).toFixed(3));
      el.style.zIndex = 10 - Math.round(Math.abs(d) * 3);
      if (Math.abs(d) < gap) { gap = Math.abs(d); best = i; }
    });
    if (best !== front) { front = best; cards.forEach((el, i) => el.classList.toggle('play', i === best)); }
    $('#prev').disabled = best === 0; $('#next').disabled = best === cards.length - 1;
  };
  const go = i => { const el = cards[Math.max(0, Math.min(cards.length - 1, i))]; rail.scrollTo({ left: el.offsetLeft - rail.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' }); };
  rail.addEventListener('scroll', turn, { passive: true }); addEventListener('resize', turn);
  $('#prev').onclick = () => go(front - 1); $('#next').onclick = () => go(front + 1);
  rail.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(front + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(front - 1); } });
  cards.forEach((el, i) => { el.addEventListener('focusin', () => go(i)); el.addEventListener('click', e => { if (i !== front && !e.target.closest('a')) go(i); }); });
  turn();
}

/* ---------- Portrait tilts toward the pointer ---------- */
if (!still) $$('.tilt').forEach(el => {
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    el.style.setProperty('--ry', `${(e.clientX / innerWidth - .5) * 34}deg`); el.style.setProperty('--rx', `${(.5 - e.clientY / innerHeight) * 22}deg`);
  }, { passive: true });
});

/* ---------- Award staircase ---------- */
{
  const terms = $('.terms'); [...terms.children].forEach((li, i) => li.style.setProperty('--i', i));
  const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); terms.classList.add('grow'); } }, { threshold: .3 }); io.observe(terms);
}

/* ---------- Current section in the menu ---------- */
{
  const links = $$('.links a');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['home', 'about', 'research', 'projects', 'experience', 'skills', 'awards', 'contact'].forEach(id => io.observe(document.getElementById(id)));
}

/* ---------- Pause motion, copy email ---------- */
{
  const b = $('#motion'); let off = false;
  if (still) b.hidden = true;
  b.onclick = () => { off = !off; Stage.pause(off); b.textContent = off ? 'Play motion' : 'Pause motion'; };
}
$('#copy').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('noormaisha158@gmail.com'); b.textContent = 'Copied'; }
  catch { b.textContent = 'Select the address to copy it'; }
  setTimeout(() => b.textContent = 'Copy email', 2500);
};
}
