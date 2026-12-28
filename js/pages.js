/* Páginas dos destinos: a fotografia do topo muda devagar e umas bolinhas pequenas dizem quantas há e qual se está a ver.
   A primeira fica sempre por baixo; as outras só se descarregam depois de a página abrir e entram por cima, já prontas.
   Quem pede menos movimento no computador muda só com as bolinhas; sem JavaScript vê-se a primeira. */
(() => {
  const box = document.querySelector('[data-slides]'), all = box ? [...box.querySelectorAll('.hero__photo')] : [];
  if (all.length < 2) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), STAY = 6000, FADE = 1600;
  let cur = 0, z = 1, timer = 0, sweep = 0, seen = true, turn = 0;
  const ready = i => { const m = all[i]; if (m.dataset.src) { if (m.dataset.srcset) m.srcset = m.dataset.srcset; m.src = m.dataset.src; delete m.dataset.src; } else if (m.complete && !m.naturalWidth) m.src = m.src; /* falhou da última vez: pede-se outra vez */ return Promise.race([m.decode().then(() => true, () => false), new Promise(no => setTimeout(() => no(false), 12000))]); };
  const dots = document.createElement('div');
  dots.className = 'hero__dots'; dots.setAttribute('role', 'group'); dots.setAttribute('aria-label', 'Photos');
  const marks = all.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Photo ${i + 1} of ${all.length}: ${m.alt}`); b.addEventListener('click', () => go(i)); dots.append(b); return b; });
  const mark = () => marks.forEach((b, i) => i === cur ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  const level = i => i ? +all[i].style.zIndex || 0 : 0;
  async function go(i) {
    const mine = ++turn; let from = cur; clearTimeout(timer);
    if (i !== cur) {
      const ok = await ready(i);
      if (mine !== turn) return; // entretanto escolheu-se outra
      from = i; // se esta fotografia não abrir, a seguir tenta-se a que vem depois dela: o slider nunca fica preso
      if (ok) {
        clearTimeout(sweep); cur = i; mark();
        if (i && !all[i].classList.contains('is-on')) { all[i].style.zIndex = ++z; all[i].classList.add('is-on'); }
        else all.forEach((m, k) => { if (k && level(k) > level(i)) m.classList.remove('is-on'); }); // já está por baixo: saem as de cima
        sweep = setTimeout(() => all.forEach((m, k) => { if (k && k !== cur) m.classList.remove('is-on'); }), FADE);
      }
    }
    plan(from);
  }
  const plan = (from = cur) => { clearTimeout(timer); if (calm.matches) return; let n = (from + 1) % all.length; if (n === cur) n = (n + 1) % all.length; if (seen && !document.hidden) ready(n); timer = setTimeout(() => seen && !document.hidden ? go(n) : plan(from), STAY); };
  const start = () => setTimeout(() => {
    box.after(dots); mark(); plan();
    new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }).observe(box);
  }, 1200);
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
})();

/* Páginas dos destinos: escolher o sítio, nas fotografias ou nas setas. A fotografia escolhida abre e o texto dela aparece por baixo.
   No telemóvel, em pé ou deitado, os sítios ficam uns a seguir aos outros, sem cliques. */
(() => {
  const sec = document.querySelector('.tour'), list = sec && sec.querySelector('.tour__list'); if (!list) return;
  const make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
  const stops = [...list.children], bar = make('div', 'tour__bar'), foot = make('div', 'tour__foot'), arrows = make('div', 'tour__arrows model__nav'), small = matchMedia('(max-width: 699px), (pointer: coarse) and (max-height: 500px)');
  let now = 0;
  bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', sec.dataset.label || 'Places');
  const tabs = stops.map((li, i) => {
    const b = make('button', ''), m = li.querySelector('.tour__photo img').cloneNode(), s = make('span', '');
    b.type = 'button'; b.id = `place-tab-${i}`; li.id = `place-${i}`; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', li.id);
    m.alt = ''; if (li.dataset.focus) m.style.setProperty('--f', li.dataset.focus);
    s.textContent = li.dataset.name; b.append(m, s); b.addEventListener('click', () => pick(i)); bar.append(b); return b;
  });
  const pick = i => {
    now = Math.max(0, Math.min(tabs.length - 1, i));
    stops.forEach((s, k) => s.classList.toggle('is-now', k === now));
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === now); t.tabIndex = k === now ? 0 : -1; });
    ends.forEach((b, k) => b.setAttribute('aria-disabled', now === (k ? tabs.length - 1 : 0))); // no primeiro e no último sítio, a seta desse lado fica desativada
  };
  const ends = [[-1, 'Previous place', 'M15 5l-7 7 7 7'], [1, 'Next place', 'M9 5l7 7-7 7']].map(([d, label, path]) => {
    const b = make('button', 'model__arrow'); b.type = 'button'; b.dataset.step = d; b.setAttribute('aria-label', label);
    b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
    b.addEventListener('click', () => pick(now + d)); arrows.append(b); return b;
  });
  bar.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(now + d); tabs[now].focus(); } });
  list.before(bar, foot); foot.append(list, arrows);
  // a largura da fotografia aberta, para a imagem não mudar de tamanho enquanto abre e fecha
  const size = () => { const c = getComputedStyle(bar), k = +c.getPropertyValue('--grow'), n = tabs.length - 1; bar.style.setProperty('--open', `${Math.ceil((bar.clientWidth - n * (parseFloat(c.columnGap) || 0)) * k / (n + k))}px`); };
  const set = () => {
    const on = !small.matches; sec.classList.toggle('is-pick', on);
    on ? list.setAttribute('role', 'presentation') : list.removeAttribute('role');
    stops.forEach((s, i) => { if (on) { s.setAttribute('role', 'tabpanel'); s.setAttribute('aria-labelledby', tabs[i].id); } else { s.removeAttribute('role'); s.removeAttribute('aria-labelledby'); } });
    size();
  };
  small.addEventListener('change', set); addEventListener('resize', size); pick(0); set();
})();
