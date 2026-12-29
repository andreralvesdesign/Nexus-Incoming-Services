/* Nexus Incoming Services: homepage
   Sem bibliotecas externas. Tudo o que mexe respeita o "reduzir movimento". */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // na internet os endereços não levam .html (/about-us). Aberto a partir da pasta, com duplo clique, o computador precisa dele: aqui volta a pô-lo
  if (location.protocol === 'file:') document.querySelectorAll('a[href]').forEach(a => { const h = a.getAttribute('href'), m = h.match(/^(\.\/|[\w-]+)(#.*)?$/); if (m) a.setAttribute('href', (m[1] === './' ? 'index' : m[1]) + '.html' + (m[2] || '')); });

  /* ---------- quem faz scroll é a página, como em qualquer site ----------
     Já foi o body, dentro de uma caixa: em ecrãs normais (100% e 125%) o Chrome passava a fazer esse scroll na linha principal, ao ritmo do código. Não voltar a isso */
  let pos = scrollY; // posição da página, lida uma só vez por fotograma: perguntá-la a meio obrigava o browser a refazer contas
  addEventListener('scroll', () => { pos = scrollY; }, { passive: true });

  /* trabalho pesado só com a página parada: há quanto tempo não há scroll */
  let moved = 0; ['scroll', 'wheel'].forEach(n => addEventListener(n, () => { moved = performance.now(); }, { passive: true }));
  const halt = () => performance.now() - moved > 100; // a página parou agora mesmo: já se pode responder ao rato
  const still = () => performance.now() - moved > 220, rest = async () => { do await new Promise(ok => setTimeout(ok, 60)); while (!still()); };
  const idle = async ms => { while (performance.now() - moved < ms) await new Promise(ok => setTimeout(ok, 80)); }; // parada a sério, e não só entre dois gestos

  /* a abertura primeiro: enquanto o título e a barra entram, nada mais se prepara. Depois (ou assim que a pessoa mexe na página) o resto
     fica pronto uma coisa de cada vez: menu, fotografias dos serviços, globo e filme seguinte */
  let opened; const calmDown = new Promise(ok => { opened = ok; });
  // cada uma espera que a página esteja mesmo parada e o menu fechado, demore o que demorar. Já houve aqui um máximo de 4 s: quem não parava de fazer scroll apanhava com o trabalho a meio
  const quiet = async () => { do { await new Promise(ok => setTimeout(ok, 60)); await idle(320); } while (document.querySelector('.header.is-open')); };
  let queue = calmDown; const inTurn = job => { queue = queue.then(quiet).then(job).catch(() => {}); return queue; };

  /* ---------- títulos: partir em linhas para a máscara ---------- */
  const splitLines = el => {
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    const spans = words.map(w => {
      const s = document.createElement('span');
      s.textContent = w + ' ';
      s.style.display = 'inline-block';
      el.appendChild(s);
      return s;
    });
    const lines = [];
    let top = null;
    spans.forEach(s => {
      const t = s.offsetTop;
      if (t !== top) { lines.push([]); top = t; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.textContent = '';
    lines.forEach(l => {
      const line = document.createElement('span');
      line.className = 'split-line';
      const inner = document.createElement('span');
      inner.textContent = l.join('').trim();
      line.appendChild(inner);
      el.appendChild(line);
    });
    el.setAttribute('aria-label', words.join(' '));
  };
  const splitAll = () => document.querySelectorAll('[data-split]').forEach(el => {
    if (!el.dataset.text) el.dataset.text = el.textContent.trim();
    el.textContent = el.dataset.text;
    splitLines(el);
  });

  /* ---------- frase do About us: palavra a palavra ---------- */
  const statement = document.querySelector('[data-words]');
  if (statement) {
    const words = statement.textContent.trim().split(/\s+/);
    statement.setAttribute('aria-label', statement.textContent.trim());
    statement.innerHTML = words.map(w => `<span class="w${/link|people|experiences/i.test(w) ? ' w--accent' : ''}" aria-hidden="true">${w}</span>`).join(' ');
  }

  if (!reduce) {
    splitAll();
    let lastW = innerWidth;
    addEventListener('resize', () => {
      if (Math.abs(innerWidth - lastW) < 40) return;
      lastW = innerWidth;
      splitAll();
    });
  }

  /* ao voltar atrás ou recarregar, o browser volta sozinho ao sítio onde se estava */
  const back = fine && ['back_forward', 'reload'].includes(performance.getEntriesByType('navigation')[0]?.type);

  /* ---------- Home e logótipo na própria homepage: sobe ao topo, sem recarregar e sem deixar nada no endereço ---------- */
  if (document.querySelector('.hero__video')) {
    const clean = () => { try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) { /* aberto a partir da pasta: segue */ } };
    if (location.hash === '#top') clean();
    document.addEventListener('click', e => {
      const a = e.target.closest('a[data-home]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); clean();
    });
  }

  /* ---------- ao abrir ---------- */
  let isLoaded = false, sayLoaded; const calmLoad = new Promise(ok => { sayLoaded = ok; });
  const loaded = () => requestAnimationFrame(() => {
    if (isLoaded) return; isLoaded = true; sayLoaded(); setTimeout(opened, 2000);
    root.classList.add('is-loaded');
    document.querySelector('.hero__title')?.classList.add('is-in');
  });
  if (document.readyState === 'complete') loaded(); else addEventListener('load', loaded);
  setTimeout(loaded, 1800);

  /* páginas interiores: a fotografia do topo só entra depois de estar pronta, para nunca aparecer aos bocados */
  const topPhoto = document.querySelector('.hero__photo');
  if (topPhoto) Promise.race([topPhoto.decode().catch(() => {}), new Promise(ok => setTimeout(ok, 1800))]).then(() => topPhoto.classList.add('is-on'));

  /* ---------- menu suspenso ---------- */
  const header = document.querySelector('[data-header]');
  const heroEl = document.querySelector('[data-hero]');
  /* ao entrar no site a barra nasce ao centro e abre para os dois lados (site.css, "abertura da barra") */
  /* logótipo, idioma, Contact us e botão do telemóvel vão presos às pontas da pílula: enquanto ela abre ou fecha mede-se a largura real,
     fotograma a fotograma, e eles andam o mesmo que a ponta e aparecem no caminho. A viagem é curta, para não passarem por cima das opções. */
  const bar = header.querySelector('.header__bar');
  /* no computador, ao esconder-se com o scroll a barra fecha para o centro, em pílula, e ao voltar abre dali. São duas metades que deslizam uma para a outra
     (.header__skin em site.css), só com transform: a placa gráfica faz tudo sozinha, sem medir nada a meio do scroll. No telemóvel fica como estava */
  const slides = fine; header.classList.toggle('is-slide', slides);
  let skinT = 0, isSet = !slides; // isSet: a abertura da barra ao entrar no site já acabou
  if (slides) {
    const skin = document.createElement('div'); skin.className = 'header__skin'; skin.setAttribute('aria-hidden', 'true'); skin.innerHTML = '<span><i></i></span><span><i></i></span>'; bar.prepend(skin);
    new ResizeObserver(() => { const r = bar.getBoundingClientRect(), d = devicePixelRatio || 1, k = [1, 2, 3, 4, 5, 10].find(n => Math.abs(n * d - Math.round(n * d)) < .01) || 1; // o meio fica num pixel certo do ecrã: senão via-se uma linha fina na sombra, onde as metades se tocam
      header.style.setProperty('--mid', Math.round((r.left + r.width / 2) / k) * k - r.left + 'px'); header.style.setProperty('--half', r.width / 2 - 38 + 'px'); }).observe(bar);
    let was = false;
    new MutationObserver(() => {
      const now = header.classList.contains('is-hidden'); if (now === was) return; was = now; clearTimeout(skinT); skinT = 0;
      if (now) header.classList.add('is-pill'); else skinT = setTimeout(() => { skinT = 0; header.classList.remove('is-pill'); }, reduce ? 0 : 760);
    }).observe(header, { attributes: true, attributeFilter: ['class'] });
  }
  let wideRaf = 0;
  const edgeRoom = () => {
    const box = q => { const el = header.querySelector(q); return el && el.offsetWidth ? el : null; };
    const at = el => { let x = 0; for (let n = el; n && n !== bar; n = n.offsetParent) x += n.offsetLeft; return x; };
    const logo = box('.header__logo'), lang = box('.lang'), links = [...header.querySelectorAll('.header__nav > :is(a, .header__drop)')].filter(l => l.offsetWidth);
    if (!links.length || !lang) return Math.max(24, (at(box('.header__toggle')) - at(logo) - logo.offsetWidth) / 2);
    const last = links[links.length - 1];
    return Math.max(24, Math.min(300, at(links[0]) - at(logo) - logo.offsetWidth - 14, at(lang) - at(last) - last.offsetWidth - 14));
  };
  const checkBar = () => {
    wideRaf = 0;
    const closed = !header.classList.contains('is-ready') || (!slides && header.classList.contains('is-hidden'));
    const width = parseFloat(getComputedStyle(bar, '::before').width), gone = Math.max(0, (bar.offsetWidth - width) / 2), room = edgeRoom();
    if (!closed && gone < .5) { header.style.removeProperty('--edge-x'); header.style.removeProperty('--edge-o'); if (slides) { watchBar.disconnect(); if (!isSet) { isSet = true; header.classList.add('is-set'); queueMicrotask(() => settle()); } } return; } // no computador, depois de aberta já não há nada a medir
    header.style.setProperty('--edge-x', Math.min(gone, room).toFixed(1) + 'px');
    header.style.setProperty('--edge-o', Math.max(0, Math.min(1, (room - gone) / (room * .8))).toFixed(3));
    if (!closed || gone < room) wideRaf = requestAnimationFrame(checkBar);
  };
  let wasClass = header.className; // só quando muda mesmo: voltar a pôr uma classe que já lá está também dava sinal
  const watchBar = new MutationObserver(() => { if (header.className === wasClass) return; wasClass = header.className; cancelAnimationFrame(wideRaf); checkBar(); }); watchBar.observe(header, { attributes: true, attributeFilter: ['class'] });
  /* só na homepage: nas páginas interiores a barra já vem aberta no HTML (is-ready, posto por docs/montar-paginas.py) */
  if (header.classList.contains('is-ready')) checkBar();
  else if (reduce) header.classList.add('is-ready');
  else Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(ok => setTimeout(ok, 500))]).then(() => new Promise(ok => {
    /* espera que a página esteja livre (4 fotogramas seguidos sem atrasos, 1,5 s no máximo), para não se perder o início */
    const t0 = performance.now(); let last = t0, calm = 0;
    const wait = () => { const t = performance.now(); calm = t - last < 40 ? calm + 1 : 0; last = t; calm >= 4 || t - t0 > 1500 ? ok() : requestAnimationFrame(wait); };
    requestAnimationFrame(wait);
  })).then(() => requestAnimationFrame(() => {
    header.classList.add('is-ready');
  }));
  const toggle = document.querySelector('.header__toggle');
  const menu = document.getElementById('menu');
  /* cada botão com seta (Services, Destinations) tem a sua janela */
  const megas = [...header.querySelectorAll('.header__drop')].map(drop => ({ drop, mega: document.getElementById(drop.getAttribute('aria-controls')) }));
  const nav = header.querySelector('.header__nav');
  let lastY = scrollY, upFrom = scrollY, megaOpen = null, menuOpen = false;

  /* a barra e as janelas (Services, Destinations, idioma) andam à vez. As janelas têm o recorte da barra inteira: se a barra encolher ou crescer
     com uma janela à vista, vê-se essa forma recortada. Por isso, com o scroll a meio:
     - a barra só se esconde (e o vidro só muda de cor) depois de a janela acabar de fechar;
     - a janela só abre quando a barra já está inteira. */
  let megaP = 0, langP = 0, langOpen = false, wantHide = false, barRaf = 0;
  const busy = () => !isSet || !!megaOpen || megaP > 0 || langOpen || langP > 0;
  const barFull = () => {
    if (!header.classList.contains('is-ready') || header.classList.contains('is-hidden')) return false;
    if (slides && isSet) return !header.classList.contains('is-pill');
    const c = getComputedStyle(bar, '::before');
    return bar.offsetWidth - parseFloat(c.width) < 4 && (c.transform === 'none' || parseFloat(c.transform.slice(7)) > .99);
  };
  const dropWait = () => { cancelAnimationFrame(barRaf); barRaf = 0; };
  const whenBar = fn => {
    dropWait();
    const look = () => { barRaf = 0; if (header.classList.contains('is-hidden')) return; if (barFull()) fn(); else barRaf = requestAnimationFrame(look); };
    look();
  };
  /* medidas do topo: tiram-se ao abrir e quando o tamanho muda, nunca a meio do scroll */
  const titleEl = document.querySelector('.hero__title'); let heroH = 0, headH = 0, titleY = null;
  const measure = () => { headH = header.offsetHeight; heroH = heroEl ? heroEl.offsetHeight : 0; titleY = titleEl ? titleEl.getBoundingClientRect().top + scrollY : null; };
  measure(); { const ro = new ResizeObserver(measure); [heroEl, titleEl, header].forEach(e => e && ro.observe(e)); } addEventListener('load', measure); document.fonts?.ready.then(measure);
  const setTop = (el, c, on) => { if (el.classList.contains(c) !== on) el.classList.toggle(c, on); };
  const paintTop = () => setTop(header, 'is-top', pos < (heroEl ? heroH - headH : 0));
  /* chamado quando uma janela acaba de fechar: aplica o que o scroll pediu entretanto */
  const settle = () => {
    if (busy()) return;
    paintTop();
    if (wantHide && !menuOpen && !header.contains(document.activeElement)) header.classList.add('is-hidden');
    wantHide = false;
  };


  const onScroll = () => {
    const y = pos;
    if (!busy()) paintTop();
    /* ponto em que o menu se esconde: um pouco antes de o título do topo chegar aos elementos do menu */
    const nearTitle = titleY !== null ? titleY - y < headH + 60 : y > 40;
    const down = y > lastY + 4, up = y < lastY - 4;
    /* a barra só volta depois de subir a sério: 70% do ecrã (500 px no mínimo). Um scroll pequeno para cima não a chama */
    const back = Math.max(500, innerHeight * .7);
    if (down || y > upFrom) upFrom = y;
    if (!megaOpen && !menuOpen && !header.contains(document.activeElement)) {
      /* esconde-se ao descer antes de chegar ao título; volta ao subir o valor de back ou quando o título volta a ficar longe */
      if (down && nearTitle) { wantHide = true; setLang(false); settle(); }
      else {
        if (up) wantHide = false;
        if ((up && upFrom - y >= back) || !nearTitle) { wantHide = false; if (header.classList.contains('is-hidden')) header.classList.remove('is-hidden'); } // tirar uma classe que não está lá também contava como mudança e media a barra a cada fotograma
      }
    }
    if (Math.abs(y - lastY) > 4) lastY = y;
    if (megaOpen && Math.abs(y - openedAt) > 120) setMega(null);
  };
  addEventListener('scroll', onScroll, { passive: true });

  /* ---------- bolinha para voltar ao topo ----------
     Aparece depois de se descer um ecrã e meio e sai perto do topo. Fica por baixo do menu e do escurecimento das janelas (z-index em site.css) */
  const toTop = document.createElement('button');
  toTop.type = 'button'; toTop.className = 'to-top'; toTop.setAttribute('aria-label', 'Back to the top');
  toTop.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19.500v-15M5.500 11 12 4.500l6.500 6.500"/></svg>';
  toTop.addEventListener('click', e => {
    scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (!e.detail) header.querySelector('a').focus({ preventScroll: true }); // com o teclado, continua-se a partir da barra
  });
  document.body.append(toTop);
  const foot = document.querySelector('.footer');
  const showTop = () => {
    setTop(toTop, 'is-in', pos > innerHeight * 1.5);
  };
  if (foot) new IntersectionObserver(es => setTop(toTop, 'on-dark', es[es.length - 1].isIntersecting), { rootMargin: '0px 0px -50px 0px' }).observe(foot); // o rodapé já passou o meio da bolinha
  addEventListener('scroll', showTop, { passive: true }); addEventListener('resize', showTop); showTop();
  header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

  /* ---------- links para as secções da homepage: a secção para centrada no ecrã ----------
     O browser faz o scroll; aqui só se lhe diz onde parar (scroll-margin-top). Conta com o menu só se ele estiver à vista no fim: a descer esconde-se.
     Secção mais baixa do que o ecrã: centra-se inteira. Mais alta: centra-se o conteúdo, sem deixar ver a secção de cima. Se nem o conteúdo couber, começa no título */
  const places = [['services', '.wrap', '.wrap'], ['destinations', 'h2', '.model__panel', '.places'], ['team', '.wrap', '.wrap']]
    .map(([id, a, b, c]) => { const el = document.getElementById(id); return el && { el, a: el.querySelector(a), get b() { const m = el.querySelector(b); return c && !m.offsetHeight ? el.querySelector(c) : m; } }; }).filter(p => p && p.a && p.b);
  const pageTop = el => { let y = 0; for (; el && el !== document.body; el = el.offsetParent) y += el.offsetTop; return y; }; // sem contar com as animações de entrada
  const aim = (p, from) => {
    const vh = innerHeight, top = pageTop(p.el), tall = p.el.offsetHeight, a = pageTop(p.a), h = pageTop(p.b) + p.b.offsetHeight - a;
    const at = bar => {
      const room = vh - bar;
      if (tall <= room) return top - bar - (room - tall < 80 ? 0 : (room - tall) / 2); // por pouco, encosta: não fica uma tira da secção de cima à vista
      const y = h + 20 <= room ? a - bar - (room - h) / 2 : a - bar - (h > room * 1.2 ? 40 : 12);
      return tall >= vh ? Math.max(top, Math.min(top + tall - vh, y)) : y;
    };
    const bar = header.getBoundingClientRect().height || 96, back = Math.max(500, vh * .7);
    const y0 = at(0), shown = header.classList.contains('is-hidden') ? upFrom - y0 >= back : y0 <= from + 4;
    const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    p.el.style.scrollMarginTop = Math.round(top - at(shown ? bar : 0) - pad) + 'px';
  };
  const aimAll = () => places.forEach(p => aim(p, scrollY));
  if (places.length) {
    document.addEventListener('click', e => { const l = e.target.closest('a[href^="#"]'), p = l && places.find(p => '#' + p.el.id === l.hash); if (p) aim(p, scrollY); }, { capture: true });
    aimAll(); addEventListener('resize', aimAll);
    // quem chega de outra página (index.html#services): acerta quando as letras e as medidas já são as finais
    const asked = places.find(p => '#' + p.el.id === location.hash);
    if (asked && !back) Promise.all([document.fonts.ready, new Promise(ok => { if (document.readyState === 'complete') ok(); else addEventListener('load', ok, { once: true }); })]).then(() => {
      if (Math.abs(asked.el.getBoundingClientRect().top) > innerHeight) return; // a pessoa já saiu dali
      aim(asked, 0); asked.el.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  /* janelas Services e Destinations: abrem ao passar o rato (computador) ou ao clicar */
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.setAttribute('aria-hidden', 'true');
  header.after(scrim);
  let openedAt = 0;
  const ptr = { x: -1, y: -1 };
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { passive: true });
  /* movimento das janelas Services e Destinations: cada uma é uma folha que desliza de trás da barra, num movimento só de transform (site.css), que a placa
     gráfica faz sozinha. Antes o tamanho e o recorte eram refeitos aqui a cada fotograma e, com o filme por trás, a abertura vinha aos solavancos */
  let megaW = 0, megaH = 0, megaT = 0;
  megas.forEach(m => { const shell = m.mega.querySelector('.mega__shell'), stage = document.createElement('div'); stage.className = 'mega__stage'; shell.before(stage); stage.append(shell); m.shell = shell; });
  const bez = (x1, y1, x2, y2) => u => { let t = u; const f = (a, b, q) => 3 * a * q * (1 - q) ** 2 + 3 * b * q * q * (1 - q) + q ** 3; let lo = 0, hi = 1; for (let n = 0; n < 24; n++) { if (f(x1, x2, t) < u) lo = t; else hi = t; t = (lo + hi) / 2; } return f(y1, y2, t); };
  const easeOpen = bez(.22, 1, .36, 1), easeShut = bez(.5, 0, .3, 1);
  const mover = (draw, shut) => {
    let p = 0, v = 0, raf = 0;
    return to => {
      cancelAnimationFrame(raf); raf = 0;
      const from = p, ease = to ? easeOpen : easeShut, T = (to ? 700 : 460) * Math.max(.5, Math.abs(to - from)), push = v * T; let t0 = 0, last = 0;
      const end = () => { p = to; v = 0; draw(p); if (!to) shut(); };
      if (reduce) { end(); return; }
      const step = now => {
        if (!t0) { t0 = now - 7; last = t0; }
        const u = Math.min(1, (now - t0) / T), was = p;
        if (u >= 1) { raf = 0; end(); return; }
        p = Math.min(1, Math.max(0, from + (to - from) * ease(u) + push * u * (1 - u) ** 2));
        if (now > last) v = (p - was) / (now - last); last = now;
        draw(p); raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
  };
  const shutMega = () => { megas.forEach(m => { m.mega.hidden = true; }); megaP = 0; settle(); };
  /* as duas janelas com a mesma altura, para a moldura ficar quieta ao passar de uma para a outra */
  const evenMegas = () => {
    const inner = megas.map(m => m.mega.querySelector('.mega__inner')), was = megas.map(m => m.mega.hidden);
    megas.forEach((m, i) => { m.mega.hidden = false; inner[i].style.width = m.mega.clientWidth - 2 + 'px'; }); /* largura fixa: a moldura encolhe sem mexer no conteúdo */
    inner.forEach(el => { el.style.minHeight = ''; });
    const h = Math.max(...inner.map(el => el.offsetHeight));
    inner.forEach(el => { el.style.minHeight = h + 'px'; });
    megas.forEach(m => { m.mega.style.height = h + 2 + 'px'; });
    megaW = megas[0].mega.clientWidth; megaH = h;
    megas.forEach((m, i) => { m.mega.hidden = was[i]; });
  };
  /* as fotografias das janelas carregam e ficam prontas logo a seguir à entrada no site, uma a uma, para a primeira abertura não travar */
  const readyMegas = async () => { for (const img of header.querySelectorAll('.mega img')) { img.loading = 'eager'; await idle(200); try { await img.decode(); } catch (e) { /* sem imagem: segue */ } } };
  let warmT = 0;
  const endWarm = () => {
    if (!warmT) return;
    clearTimeout(warmT); warmT = 0;
    scrim.classList.remove('is-warm');
    megas.forEach(m => { m.mega.classList.remove('is-warm', 'is-open'); m.mega.hidden = true; });
  };
  if (matchMedia('(min-width: 1101px)').matches) inTurn(() => {
    if (megaOpen) return readyMegas();
    evenMegas();
    megas.forEach(m => { m.mega.hidden = false; });
    void header.offsetWidth;
    scrim.classList.add('is-warm');
    megas.forEach(m => m.mega.classList.add('is-warm', 'is-open'));
    /* só um instante, sem vidro e com a página parada; ao primeiro gesto saem logo. Já ficaram 2 s com o vidro ligado: mesmo sem se verem, desfocavam a página
       em cada fotograma e o scroll ficava lento em todas as páginas (28/12) */
    warmT = setTimeout(endWarm, 350); ['wheel', 'scroll', 'touchstart', 'keydown'].forEach(n => addEventListener(n, endWarm, { once: true, passive: true }));
    return readyMegas();
  });
  const setMega = to => {
    to = to || null;
    dropWait();
    if (to === megaOpen) return;
    if (to && !megaP && !barFull()) { whenBar(() => setMega(to)); return; }
    endWarm();
    const from = megaOpen;
    megaOpen = to;
    megas.forEach(m => m.drop.setAttribute('aria-expanded', String(m === to)));
    header.classList.toggle('is-open', !!to);
    if (to) {
      openedAt = scrollY;
      if (!megaH || Math.abs(header.querySelector('.header__bar').clientWidth - megaW) > 4) evenMegas(); // as medidas já vêm de trás: medir ao abrir atrasava o primeiro fotograma
      /* só uma janela de cada vez: a outra sai logo, mesmo que ainda estivesse a fechar, e esta continua do ponto em que a moldura estava */
      clearTimeout(megaT); const other = megas.find(m => m !== to), at = !other.mega.hidden && getComputedStyle(other.shell).transform, shell = to.shell;
      other.mega.classList.remove('is-open'); other.mega.hidden = true;
      to.mega.hidden = false;
      if (at) { shell.style.transition = 'none'; shell.style.transform = at; shell.style.opacity = 1; }
      void to.mega.offsetWidth;
      if (at) shell.style.transition = shell.style.transform = shell.style.opacity = '';
      to.mega.classList.add('is-open');
      megaP = 1;
    } else {
      from.mega.classList.remove('is-open');
      clearTimeout(megaT); megaT = setTimeout(shutMega, reduce ? 0 : 480);
    }
    scrim.classList.toggle('is-on', !!to);
    placePill();
  };
  addEventListener('resize', () => { if (megaOpen) evenMegas(); else megaH = 0; }); document.fonts?.ready.then(() => { if (!megaOpen) megaH = 0; });
  let hoverT = 0;
  /* o rato no espaço entre a barra e a janela não fecha a janela (fica aberta enquanto estiver nesse corredor) */
  const inMegaGap = () => {
    if (!megaOpen || ptr.x < 0) return false;
    const d = megaOpen.drop.getBoundingClientRect(), m = megaOpen.mega.getBoundingClientRect();
    return ptr.x >= m.left && ptr.x <= m.right && ptr.y >= d.top && ptr.y <= m.top + 2;
  };
  const leave = () => { clearTimeout(hoverT); hoverT = setTimeout(function chk() { if (inMegaGap()) { hoverT = setTimeout(chk, 120); return; } setMega(null); }, 260); };
  megas.forEach(m => {
    const { drop, mega } = m;
    drop.addEventListener('click', () => { clearTimeout(hoverT); setMega(megaOpen === m ? null : m); });
    if (fine) {
      drop.addEventListener('mouseenter', () => { clearTimeout(hoverT); hoverT = setTimeout(() => setMega(m), 120); });
      drop.addEventListener('mouseleave', leave);
      mega.addEventListener('mouseenter', () => clearTimeout(hoverT));
      mega.addEventListener('mouseleave', leave);
    }
    /* teclado: com a janela aberta, o Tab entra nela e depois segue para a opção seguinte */
    const links = [...mega.querySelectorAll('a')];
    const after = drop.nextElementSibling || header.querySelector('.header__logo');
    drop.addEventListener('keydown', e => {
      if (e.key === 'Tab' && !e.shiftKey && megaOpen === m) { e.preventDefault(); links[0].focus(); }
    });
    mega.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const i = links.indexOf(document.activeElement);
      if (e.shiftKey && i === 0) { e.preventDefault(); drop.focus(); }
      else if (!e.shiftKey && i === links.length - 1) { e.preventDefault(); setMega(null); after.focus(); }
    });
    mega.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a) return;
      setMega(null);
      /* um serviço: a página desce até ele e abre-o */
      const btn = a.dataset.service && document.getElementById(a.dataset.service);
      if (btn) { e.preventDefault(); btn.focus({ preventScroll: true }); btn.closest('.svc__item').dispatchEvent(new Event('svc-go')); }
    });
  });
  /* os serviços do rodapé fazem o mesmo que os do menu */
  document.querySelectorAll('.footer [data-service]').forEach(a => a.addEventListener('click', e => { const btn = document.getElementById(a.dataset.service); if (btn) { e.preventDefault(); btn.focus({ preventScroll: true }); btn.closest('.svc__item').dispatchEvent(new Event('svc-go')); } }));
  if (fine) nav.querySelectorAll('a').forEach(a => a.addEventListener('mouseenter', () => { clearTimeout(hoverT); setMega(null); }));
  document.addEventListener('click', e => { if (megaOpen && !header.contains(e.target)) setMega(null); });
  header.addEventListener('focusout', e => { if (megaOpen && !header.contains(e.relatedTarget)) setMega(null); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (megaOpen) { const d = megaOpen.drop; setMega(null); d.focus(); }
    if (menuOpen) { setMenu(false); toggle.focus(); }
  });

  /* idioma: por agora só mostra as opções; a tradução liga-se no fim do projeto */
  const langWrap = header.querySelector('[data-lang-menu]');
  const langBtn = langWrap.querySelector('.lang__btn');
  const langList = langWrap.querySelector('.lang__list');
  /* a janela do idioma sai de trás da barra e volta para lá, com o mesmo movimento das outras duas */
  const runLang = mover(p => { langP = p; langList.style.setProperty('--lp', p); }, () => { langList.hidden = true; settle(); });
  const measureLang = () => {
    const b = header.querySelector('.header__bar').getBoundingClientRect(), w = langWrap.getBoundingClientRect();
    langList.style.height = ''; langList.classList.add('is-measured'); const h = langList.offsetHeight; langList.classList.remove('is-measured');
    langList.style.setProperty('--lb', b.height + 'px'); langList.style.setProperty('--lh', h + 'px'); langList.style.setProperty('--lg', (w.top + langList.offsetTop - b.bottom) + 'px');
  };
  const setLang = open => {
    dropWait();
    if (open === langOpen) return;
    if (open && !langP && !barFull()) { whenBar(() => setLang(true)); return; }
    langOpen = open;
    langBtn.setAttribute('aria-expanded', String(open));
    if (open) { setMega(null); langList.hidden = false; measureLang(); langList.classList.add('is-open'); runLang(1); }
    else { langList.classList.remove('is-open'); pillTo(null); runLang(0); }
  };
  langBtn.addEventListener('click', () => setLang(!langOpen));
  /* uma cápsula clara desliza para o idioma sob o rato e volta ao idioma atual */
  const langPill = document.createElement('li');
  langPill.className = 'lang__pill'; langPill.setAttribute('aria-hidden', 'true');
  langList.prepend(langPill);
  /* como nas opções de cima: a pastilha só aparece debaixo do rato; ao entrar aparece já no sítio e depois desliza */
  const pillTo = (b, instant) => {
    if (!b) { langPill.classList.remove('is-on'); langList.querySelectorAll('button').forEach(x => x.classList.remove('is-pill')); return; }
    if (!langPill.classList.contains('is-on')) instant = true;
    langPill.classList.toggle('is-instant', !!instant);
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => langPill.classList.remove('is-instant')));
    langPill.classList.add('is-on');
    langPill.style.transform = 'translateY(' + (b.parentElement.offsetTop - langList.clientHeight + parseFloat(getComputedStyle(langList).paddingBottom) - 4) + 'px)' /* contado a partir do fundo, que é onde o conteúdo está preso */;
    langPill.style.height = b.offsetHeight + 'px';
    langList.querySelectorAll('button').forEach(x => x.classList.toggle('is-pill', x === b));
  };
  const langCur = () => langList.querySelector('[aria-current="true"]');
  if (fine) langList.querySelectorAll('button').forEach(b => b.addEventListener('mouseenter', () => pillTo(b)));
  langList.addEventListener('mouseleave', () => pillTo(null));
  langBtn.addEventListener('click', () => pillTo(null));
  langWrap.addEventListener('mouseenter', () => { if (!langList.matches(':hover')) pillTo(null); });
  
  /* abre também ao passar o rato, como na Delta */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let langT = 0;
    langWrap.addEventListener('mouseenter', () => { clearTimeout(langT); setLang(true); });
    /* o mesmo no idioma: o espaço entre o botão e a janela não a fecha */
    const inLangGap = () => {
      if (!langOpen || ptr.x < 0) return false;
      const b = langBtn.getBoundingClientRect(), l = langList.getBoundingClientRect();
      return ptr.x >= Math.min(b.left, l.left) && ptr.x <= Math.max(b.right, l.right) && ptr.y >= b.top && ptr.y <= l.top + 2;
    };
    langWrap.addEventListener('mouseleave', () => { clearTimeout(langT); langT = setTimeout(function chk() { if (inLangGap()) { langT = setTimeout(chk, 120); return; } setLang(false); }, 220); });
  }
  langList.addEventListener('click', e => { if (e.target.closest('button')) { setLang(false); langBtn.focus(); } });
  document.addEventListener('click', e => { if (langOpen && !langWrap.contains(e.target)) setLang(false); });
  langWrap.addEventListener('focusout', e => { if (langOpen && !langWrap.contains(e.relatedTarget)) setLang(false); });
  langWrap.addEventListener('keydown', e => { if (e.key === 'Escape' && langOpen) { e.stopPropagation(); setLang(false); langBtn.focus(); } });

  /* hora em Lagoa (hora de Portugal), atualizada a cada minuto */
  const clocks = [...document.querySelectorAll('[data-clock]')];
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Lisbon' });
  const tick = () => {
    const now = new Date(), t = fmt.format(now);
    clocks.forEach(el => { el.textContent = t; el.setAttribute('datetime', t); });
    setTimeout(tick, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
  };
  tick();


  /* secção atual: o link do menu fica magenta e sublinhado */
  const sectionLinks = [...header.querySelectorAll('[data-section]')];
  let current = sectionLinks.find(l => l.dataset.section === document.body.dataset.section) || sectionLinks[0]; // nas páginas interiores vem do <body data-section>
  /* linha do menu: desliza para a opção por baixo do rato e volta à secção atual (ou a Destinations com o painel aberto) */
  const line = document.createElement('span');
  line.className = 'nav-line'; line.setAttribute('aria-hidden', 'true');
  nav.appendChild(line);
  let hoverEl = null;
  const moveLine = (el, instant) => {
    if (!el || !el.offsetWidth) return;
    /* como na Delta: uma cápsula clara por trás da opção sob o rato; aparece no sítio e depois desliza entre opções */
    /* entre as duas cápsulas não desliza por cima do logo: aparece logo no outro lado */
    const otherSide = line._el && line._el.parentElement !== el.parentElement;
    line._el = el;
    line.classList.toggle('is-instant', !!instant || otherSide || (!!hoverEl && !line.classList.contains('is-on')));
    /* na barra branca a linha rosa fica só da largura do texto e do ícone, sem as margens da opção */
    const cs = getComputedStyle(el), pl = header.classList.contains('header--clear') ? 0 : parseFloat(cs.paddingLeft) || 0, pr = header.classList.contains('header--clear') ? 0 : parseFloat(cs.paddingRight) || 0;
    line.style.width = (el.offsetWidth - pl - pr) + 'px';
    line.style.transform = 'translateX(' + (el.offsetLeft + pl) + 'px)';
    line.classList.toggle('is-on', !!hoverEl);
  };
  /* barra flutuante: a linha rosa fica sempre na secção atual e o hover é uma pastilha branca com relevo, como no idioma;
     aparece no sítio da primeira opção e depois desliza entre opções */
  const floatBar = header.classList.contains('header--float');
  const chip = document.createElement('span');
  chip.className = 'nav-chip'; chip.setAttribute('aria-hidden', 'true');
  nav.prepend(chip);
  const moveChip = el => {
    if (!el || !el.offsetWidth) { chip.classList.remove('is-on'); return; }
    const wasOn = chip.classList.contains('is-on');
    chip.classList.toggle('is-instant', !wasOn);
    const pl = parseFloat(getComputedStyle(el).paddingLeft) || 0, inset = Math.max(0, pl - 14);
    chip.style.width = (el.offsetWidth - inset * 2) + 'px';
    chip.style.transform = 'translateX(' + (el.offsetLeft + inset) + 'px)';
    chip.classList.add('is-on');
    if (!wasOn) requestAnimationFrame(() => requestAnimationFrame(() => chip.classList.remove('is-instant')));
  };
  const placePill = instant => {
    if (floatBar) { moveLine(current, instant); moveChip(hoverEl || (megaOpen ? megaOpen.drop : null)); return; }
    moveLine(hoverEl || (megaOpen ? megaOpen.drop : current), instant);
  };
  /* só com rato: num ecrã de toque o browser inventa um "mouseenter" ao tocar e a pastilha ficava presa */
  if (fine) [...nav.querySelectorAll(':scope > a, .header__drop')].forEach(el => el.addEventListener('mouseenter', () => { hoverEl = el; placePill(); }));
  nav.querySelectorAll('.header__logo').forEach(el => el.addEventListener('mouseenter', () => { hoverEl = null; placePill(); }));
  nav.addEventListener('mouseleave', () => { hoverEl = null; placePill(); });
  requestAnimationFrame(() => moveLine(current, true));
  addEventListener('resize', () => placePill(true));
  if (document.fonts) document.fonts.ready.then(() => moveLine(current, true));
  const setCurrent = id => {
    const el = sectionLinks.find(l => l.dataset.section === id);
    if (!el || el === current) return;
    current = el;
    sectionLinks.forEach(l => { l.classList.toggle('is-current', l === el); if (l.tagName === 'A') l === el ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'); });
    placePill();
  };
  const watch = { top: 'top', services: 'services', destinations: 'destinations', about: 'about', team: 'about' };
  const secIO = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) setCurrent(watch[e.target.id]);
  }), { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(watch).forEach(id => { const el = document.getElementById(id); if (el) secIO.observe(el); });

  /* menu do telemóvel */
  const setMenu = open => {
    menuOpen = open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu');
    header.classList.toggle('is-menu', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { header.classList.remove('is-hidden'); menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); menu.querySelector('.menu__nav').focus({ preventScroll: true }); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menuOpen) menu.hidden = true; }, 350); }
  };
  toggle.addEventListener('click', () => setMenu(!menuOpen));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  /* Services e Destinations abrem a sua lista ali mesmo, uma de cada vez; na página de um serviço ou de um país, a lista dele já vem aberta */
  const groups = [...menu.querySelectorAll('.menu__group')];
  const openGroup = g => groups.forEach(q => { const on = q === g; q.classList.toggle('is-open', on); q.querySelector('.menu__drop').setAttribute('aria-expanded', on); q.querySelector('.menu__sub').inert = !on; });
  groups.forEach(g => g.querySelector('.menu__drop').addEventListener('click', () => openGroup(g.classList.contains('is-open') ? null : g)));
  openGroup(groups.find(g => g.querySelector('[aria-current]')));
  matchMedia('(min-width: 1101px)').addEventListener('change', e => { if (e.matches) setMenu(false); else setMega(null); placePill(); });
  pos = scrollY; onScroll();

  /* scroll: sempre o do browser, com rato ou touchpad. Já houve aqui um deslize próprio para a roda: bastava o site escutar a roda com
     passive: false para o Chrome ter de esperar pela página em cada movimento, e nos portáteis ela andava aos solavancos. Não voltar a pôr */

  /* ---------- aparecer ao fazer scroll ---------- */
  document.querySelectorAll('[data-reveal-group]').forEach(g => {
    g.querySelectorAll('[data-reveal]').forEach((el, i) => el.style.setProperty('--i', i));
  });
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); e.target.inAt = performance.now(); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
  document.querySelectorAll('[data-reveal], [data-reveal-photo], [data-split]:not(.hero__title)').forEach(el => io.observe(el));
  /* fotografias prontas antes de lá se chegar: com a página aberta, as que faltam descarregam em fundo, por ordem, três de cada vez.
     Na homepage só depois da abertura (ou do primeiro scroll). Com a poupança de dados ligada, fica como o browser quiser */
  (document.getElementById('services') ? calmDown : calmLoad).then(() => {
    if (navigator.connection?.saveData) return;
    const go = () => {
      const left = [...document.querySelectorAll('main img[loading="lazy"], .footer img[loading="lazy"]')].filter(i => fine ? i.offsetWidth : !i.closest('.svc-pic'));
      const next = () => { const i = left.shift(); if (!i) return; i.loading = 'eager'; if (i.complete) return next(); i.addEventListener('load', next, { once: true }); i.addEventListener('error', next, { once: true }); };
      next(); next(); next();
    };
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  });
  /* our team: a entrada começa quando os retratos já se veem bem e as três fotografias estão prontas */
  const equipa = document.querySelector('.team__grid');
  if (equipa) {
    const abrir = () => equipa.classList.add('is-open');
    new IntersectionObserver((es, o) => { if (!es.some(e => e.isIntersecting)) return; o.disconnect();
      Promise.race([Promise.all([...equipa.querySelectorAll('img')].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 1200))]).then(abrir);
    }, { threshold: .35 }).observe(equipa);
    /* hover: quem manda é a posição do rato numa grelha fixa (três zonas iguais), não os cartões, que se mexem: assim nunca troca sozinho.
       Cada cartão segue uma mola sem ressalto: se for interrompida, continua de onde está e à velocidade a que ia */
    const gente = [...equipa.querySelectorAll('.person')], MAIS = 1.17, n = gente.length;
    const g = gente.map(() => 1), v = gente.map(() => 0); let on = -1, mouse = -1, foco = -1, raf = 0, ant = 0, w = 0, gap = 0, solto = true;
    const pinta = () => {
      const tot = w * n, soma = g.reduce((a, b) => a + b, 0), e = tot * (MAIS / (MAIS + n - 1) - 1 / n) / 2; let x = 0;
      gente.forEach((p, i) => { const q = tot * g[i] / soma, meio = x + q / 2 - (w * i + w / 2); x += q;
        p.style.setProperty('--mx', meio.toFixed(2) + 'px'); p.style.setProperty('--cx', Math.max(0, e - (q - w) / 2).toFixed(2) + 'px'); p.style.setProperty('--e', e.toFixed(2) + 'px'); });
    };
    const passo = t => {
      const dt = Math.min(.034, (t - ant) / 1000 || .007), k = 11; ant = t; let mexe = false;
      g.forEach((_, i) => { const alvo = i === on ? MAIS : 1, d = g[i] - alvo, c = v[i] + k * d, f = Math.exp(-k * dt);
        g[i] = alvo + (d + c * dt) * f; v[i] = (v[i] - k * c * dt) * f;
        if (reduce || (Math.abs(g[i] - alvo) < .0002 && Math.abs(v[i]) < .002)) { g[i] = alvo; v[i] = 0; } else mexe = true; });
      pinta(); raf = mexe ? requestAnimationFrame(passo) : 0;
    };
    const escolhe = () => {
      const i = solto ? -1 : mouse >= 0 ? mouse : foco; if (i === on) return; on = i;
      gente.forEach((p, k) => p.classList.toggle('is-on', k === on));
      if (!raf) { ant = performance.now(); raf = requestAnimationFrame(passo); }
    };
    const mede = () => {
      solto = !matchMedia('(hover: hover) and (pointer: fine) and (min-width: 820px)').matches; w = gente[0].offsetWidth; gap = parseFloat(getComputedStyle(equipa).columnGap) || 0;
      if (solto) { on = mouse = -1; cancelAnimationFrame(raf); raf = 0; g.fill(1); v.fill(0); gente.forEach(p => { p.classList.remove('is-on'); ['--mx', '--cx', '--e'].forEach(q => p.style.removeProperty(q)); }); } else pinta();
    };
    new ResizeObserver(mede).observe(equipa);
    const zona = ev => { if (ev.pointerType === 'touch') return; const r = equipa.getBoundingClientRect(); mouse = Math.max(0, Math.min(n - 1, Math.floor((ev.clientX - r.left + gap / 2) / (w + gap)))); escolhe(); };
    equipa.addEventListener('pointerenter', zona); equipa.addEventListener('pointermove', zona, { passive: true });
    equipa.addEventListener('pointerleave', () => { mouse = -1; escolhe(); });
    /* com o teclado também abre; um clique no email não deixa o cartão preso */
    equipa.addEventListener('focusin', ev => { foco = ev.target.matches(':focus-visible') ? gente.indexOf(ev.target.closest('.person')) : -1; escolhe(); });
    equipa.addEventListener('focusout', () => { foco = -1; escolhe(); });
  }

  /* ---------- serviços: um aberto de cada vez, a fotografia acompanha ---------- */
  document.querySelectorAll('[data-svc]').forEach(svc => {
    const items = [...svc.querySelectorAll('.svc__item')];
    const pics = [...svc.closest('section').querySelectorAll('.svc-pic')];
    let shown = pics[0], z = 1, open = 0, hoverT;
    // a nova fotografia aparece por cima da anterior, em fade
    const showPic = i => {
      const p = pics[i];
      if (!p || p === shown) return;
      if (reduce) { pics.forEach(q => q.classList.toggle('is-shown', q === p)); shown = p; return; }
      p.classList.add('no-t'); p.classList.remove('is-shown');
      void p.offsetWidth;
      p.style.zIndex = ++z;
      p.classList.remove('no-t'); p.classList.add('is-shown');
      shown = p;
    };
    // ao abrir, a página desliza com calma até a fotografia ficar inteira e ao centro do ecrã, com o serviço aberto à vista (no telemóvel, sem fotografia, é o serviço que fica ao centro).
    // o destino é recalculado a cada fotograma (o serviço anterior está a fechar ao mesmo tempo), por isso não há saltos.
    let glideRaf = 0;
    const stopGlide = () => { cancelAnimationFrame(glideRaf); glideRaf = 0; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(ev => addEventListener(ev, stopGlide, { passive: true }));
    const centre = k => {
      stopGlide();
      const it = items[k], foto = tall.length && photo.offsetHeight;
      if (!it && !foto) return; // a fechar, sem fotografia (telemóvel): a página não mexe
      const h = foto ? 0 : it.querySelector('.svc__btn').offsetHeight + it.querySelector('.svc__inner').scrollHeight;
      const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 88;
      const goal = (hdr, top = it.getBoundingClientRect().top + scrollY) => { const room = innerHeight - hdr;
        return h < room - 48 ? top - hdr - (room - h) / 2 : top - hdr - 24; };
      const from = scrollY;
      let hdr, end = null;
      // onde o serviço começa quando os de cima acabarem de fechar
      let a = svc.getBoundingClientRect().top + scrollY;
      for (let j = 0; j < k; j++) a += items[j].offsetHeight - items[j].querySelector('.svc__panel').offsetHeight;
      // o menu conta se estiver à vista e a página não for descer (a descer esconde-se), ou se esta subida for grande que chegue para ele voltar (onScroll)
      const menuEm = y => header.classList.contains('is-hidden') ? (upFrom - y >= Math.max(500, innerHeight * .7) ? bar : 0) : y > from + 4 ? 0 : bar;
      if (foto) {
        // com fotografia o destino é um só, calculado já com tudo aberto e a fotografia no seu lugar
        const P = photo.offsetHeight, top = list.getBoundingClientRect().top + scrollY + (parseFloat(photo.style.getPropertyValue('--y')) || 0);
        const b = it ? a + it.querySelector('.svc__btn').offsetHeight + tall[k] : 0, air = 20;
        const at = q => {
          let y = top + P / 2 - q - (innerHeight - q) / 2;
          if (it) { const lo = b + air - innerHeight, hi = a - air - q; y = lo > hi ? hi : Math.max(lo, Math.min(hi, y)); }
          // em janelas baixas a fotografia inteira passa à frente da folga do serviço
          if (P <= innerHeight - q) y = Math.max(top + P - innerHeight, Math.min(top - q, y));
          return Math.round(y);
        };
        hdr = menuEm(at(0)); end = at(hdr);
        // a fechar só mexe se a fotografia, de volta ao cimo, ficasse cortada; e as duas andam ao mesmo tempo, para ela não sair do sítio no ecrã
        if (!it) { if (top - from >= hdr && top + P - from <= innerHeight) return; photo.style.setProperty('--yt', '1.1s'); }
        if (Math.abs(end - from) < 8) return;
      } else {
        hdr = menuEm(goal(0, a));
        if (Math.abs(goal(hdr, a) - from) < 60 && Math.abs(goal(hdr) - from) < 60) return; // já está bem à vista, e continua a estar quando os de cima fecharem: não mexe
      }
      const dest = () => end ?? goal(hdr);
      if (reduce) { scrollTo({ top: dest(), behavior: 'auto' }); return; }
      const t0 = performance.now(), D = 1100;
      const ease = p => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
      const step = now => {
        const p = Math.min(1, (now - t0) / D);
        const max = root.scrollHeight - innerHeight;
        scrollTo({ top: Math.max(0, Math.min(max, from + (dest() - from) * ease(p))), behavior: 'instant' });
        glideRaf = p < 1 ? requestAnimationFrame(step) : 0;
      };
      glideRaf = requestAnimationFrame(step);
    };
    // cada serviço aberto tem o seu lugar para a fotografia: do cimo da lista (o primeiro) ao fundo (o último), em partes iguais. Tudo fechado: em cima.
    // conta com a altura que a lista vai ter no fim, porque nesta altura os painéis ainda estão a abrir e a fechar
    const photo = svc.closest('section').querySelector('.services__photo'), list = svc.parentElement;
    // altura de cada serviço já aberto, medida numa cópia: aberto tem margens de 20 px dos lados (site.css) e o texto pode ganhar uma linha
    let tall = [];
    const medir = () => {
      if (photo && photo.offsetHeight) tall = items.map(it => {
        const box = it.querySelector('.svc__panel'), c = box.firstElementChild.cloneNode(true);
        c.style.cssText = `position:absolute;visibility:hidden;transition:none;box-sizing:border-box;padding-inline:20px;width:${box.offsetWidth}px`;
        box.append(c); const h = c.offsetHeight; c.remove(); return h;
      });
      lugar();
    };
    const lugar = () => {
      if (!photo) return;
      let end = list.offsetHeight;
      items.forEach((it, k) => { end -= it.querySelector('.svc__panel').offsetHeight; if (k === open) end += tall[k] || 0; });
      const room = Math.max(0, end - photo.offsetHeight);
      photo.style.setProperty('--yt', open < 0 ? '.6s' : '1.1s');
      photo.style.setProperty('--y', (open < 0 || !photo.offsetHeight ? 0 : Math.round(room * open / (items.length - 1))) + 'px');
    };
    new ResizeObserver(medir).observe(photo || svc); document.fonts.ready.then(medir);
    const setOpen = i => {
      items.forEach((it, k) => {
        const on = k === i;
        if (!on && it.classList.contains('is-open')) it.classList.add('was-open'); /* para a linha sair da esquerda para a direita */
        it.classList.toggle('is-open', on);
        it.querySelector('.svc__btn').setAttribute('aria-expanded', on);
        it.querySelector('.svc__panel').inert = !on;
      });
      open = i; lugar();
      if (i >= 0) showPic(i);
    };
    let vistoT = -1, parado = null; // onde estava o rato no clique: a lista mexe-se por baixo dele e isso não conta como passar por cima
    items.forEach((it, k) => {
      it.querySelector('.svc__btn').addEventListener('click', e => {
        clearTimeout(hoverT); parado = [e.clientX, e.clientY];
        const opening = open !== k;
        setOpen(opening ? k : -1);
        centre(opening ? k : -1);
      });
      it.addEventListener('svc-go', () => { setOpen(k); centre(k); }); // vem da janela Services do menu
      // com o rato: passar por cima de um serviço mostra a fotografia dele
      const espreita = e => {
        if (e.pointerType !== 'mouse') return;
        if (!halt()) { vistoT = -1; clearTimeout(hoverT); return; } // é a página que passa por baixo do rato: as fotografias não trocam a meio do scroll
        if (e.type === 'pointermove' && !parado && vistoT === k) return;
        if (parado && Math.hypot(e.clientX - parado[0], e.clientY - parado[1]) < 4) return;
        parado = null; vistoT = k;
        clearTimeout(hoverT); hoverT = setTimeout(() => showPic(k), 90);
      };
      it.addEventListener('pointerenter', espreita);
      it.addEventListener('pointermove', espreita, { passive: true });
    });
    svc.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverT); vistoT = -1;
      if (open >= 0) hoverT = setTimeout(() => showPic(open), 90);
    });
    setOpen(-1); // ao entrar no site está tudo fechado
    // exceto quando se vem de outra página à procura de um serviço (index.html#svc-b2)
    const asked = items.findIndex(it => '#' + it.querySelector('.svc__btn').id === location.hash);
    if (asked >= 0 && !back) calmLoad.then(() => { document.activeElement?.blur(); /* o browser foca o serviço e desenhava-lhe um contorno */ setOpen(asked); centre(asked); });
    // as fotografias escondidas carregam quando a secção se aproxima, para estarem prontas ao primeiro clique
    // as fotografias ficam prontas logo depois de a página abrir, uma a uma e com ela parada: a descodificar a meio do primeiro scroll faziam-no travar
    if (fine) {
      const warm = async () => { for (const p of pics) { if (p !== pics[0]) await rest(); const i = p.querySelector('img'); i.loading = 'eager'; try { await i.decode(); } catch (e) { /* sem imagem: segue */ } } };
      inTurn(warm);
    }
    const pre = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { pics.forEach(p => p.querySelector('img').loading = 'eager'); pre.disconnect(); } }, { rootMargin: '800px 0px' });
    if (!fine && pics[0] && pics[0].offsetWidth) pre.observe(svc); // no telemóvel estas fotografias não aparecem: não se descarregam
  });

  /* ---------- fotografias: movimento suave dentro da moldura ---------- */
  const para = [...document.querySelectorAll('[data-parallax]')];
  const words = statement ? [...statement.querySelectorAll('.w')] : [];
  let ticking = false;
  const frame = () => {
    ticking = false;
    const vh = innerHeight;
    para.forEach(img => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); // -1 .. 1
      img.style.transform = `translate3d(0, ${(-p * 5).toFixed(2)}%, 0) scale(1.12)`;
    });
    if (words.length) {
      const r = statement.getBoundingClientRect();
      const start = vh * 0.85, end = vh * 0.35;
      const t = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height * 0.5)));
      const n = Math.round(t * words.length);
      words.forEach((w, i) => w.classList.toggle('is-lit', i < n));
    }
  };
  /* números: aparecem já no valor final, um a um. Com o scroll rápido esperam pelo último serviço, para nada aparecer antes do que está por cima */
  if (!reduce) {
    const lastItem = document.querySelector('.services .svc__item:last-child');
    const figIO = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => {
      figIO.unobserve(e.target);
      const now = performance.now(), listIn = lastItem?.inAt ?? (lastItem?.getBoundingClientRect().bottom > 0 ? now : -900); // o aviso dos números pode chegar antes do da lista
      e.target.style.setProperty('--w', (Math.max(0, listIn + 900 - now) + i * 110).toFixed() + 'ms'); e.target.classList.add('is-in');
    }), { threshold: .4 });
    document.querySelectorAll('.figure').forEach(f => figIO.observe(f));
  }
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  if (!para.length && !words.length) { /* nada a fazer nesta página */ }
  else if (!reduce) { addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); frame(); }
  else words.forEach(w => w.classList.add('is-lit'));

  /* ---------- 1. vídeos do topo: um filme por país, uns a seguir aos outros; em baixo, o sítio e uma linha por filme ---------- */
  const hero = document.querySelector('[data-hero]');
  const videos = hero ? [...hero.querySelectorAll('.hero__video')] : [];
  if (videos.length) { // só na homepage
  const dots = [...hero.querySelectorAll('.hero__clip')];
  const placeEl = hero.querySelector('[data-place]');
  const places = { algarve: 'Algarve, Portugal', madrid: 'Madrid, Spain', palma: 'Palma, Mallorca', marrakech: 'Marrakech, Morocco', porto: 'Porto, Portugal', lisboa: 'Lisbon, Portugal', sevilha: 'Seville, Spain', casablanca: 'Casablanca, Morocco' };
  const small = matchMedia('(max-width: 899px) and (orientation: portrait)');
  // três versões de cada filme: telemóvel, Full HD e 2560 (só em computadores com ecrã grande ou muito nítido, e com boa internet)
  const net = navigator.connection, precise = matchMedia('(hover: hover) and (pointer: fine)');
  let lite = !!net && (net.saveData || (!!net.effectiveType && net.effectiveType !== '4g'));
  const sharpest = () => !lite && !small.matches && precise.matches && innerWidth * (devicePixelRatio || 1) > 2100;
  const srcFor = v => `video/${v.dataset.name}-${small.matches ? '608' : sharpest() ? '2560' : '1920'}.mp4?v=21`;
  const posterFor = v => `video/${v.dataset.name}-${small.matches ? '608' : '1920'}.webp?v=20`;
  // cada filme só pede a sua imagem quando está para entrar (as oito de uma vez, ao abrir, faziam a entrada aos solavancos); a do primeiro vem no index.html

  // velocidade real da internet, em Mb/s, medida na imagem parada do primeiro filme (o valor que o Chrome anuncia é só uma estimativa)
  const speed = () => { const e = performance.getEntriesByName(new URL(posterFor(videos[0]), document.baseURI).href)[0]; return !e ? 0 : e.encodedBodySize ? e.encodedBodySize * 8 / Math.max(1, e.responseEnd - e.responseStart) / 1000 : 99; };

  let cur = 0, stalls = 0, paused = reduce, raf = 0, heroVisible = true;
  const load = v => { if (!v.dataset.loaded || v.error) { if (v !== videos[0] || !v.poster) v.poster = posterFor(v); v.src = srcFor(v); v.dataset.loaded = '1'; v.load(); } };

  // a linha do filme que está a passar enche a roxo; as dos filmes já vistos ficam cheias
  const fill = () => {
    const v = videos[cur], t = v.duration ? Math.min(1, v.currentTime / v.duration) : 0;
    dots.forEach((d, i) => d.style.setProperty('--p', i === cur ? t : 0));
  };
  const progress = () => { fill(); raf = requestAnimationFrame(progress); };



  // o sítio do filme que está a passar
  const mark = () => { if (placeEl) placeEl.textContent = places[videos[cur].dataset.name]; };

  // trocar de filme: o novo aparece por cima do antigo, devagar
  const show = n => {
    const prev = cur;
    cur = (n + videos.length) % videos.length;
    if (prev === cur) return;
    const v = videos[cur];
    dots.forEach((d, i) => { d.classList.toggle('is-on', i === cur); i === cur ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'); });
    load(v);
    videos.forEach((x, i) => x.classList.toggle('is-on', i === cur));
    mark();
    try { v.currentTime = 0; } catch (e) {}
    if (!paused && heroVisible) v.play().catch(() => {});
    setTimeout(() => videos.forEach((x, i) => { if (i !== cur) x.pause(); }), 1300);
    fill();
    load(videos[(cur + 1) % videos.length]);
  };
  const stop = () => { paused = true; videos[cur].pause(); cancelAnimationFrame(raf); };

  const whole = v => { const b = v.buffered; return !!b.length && b.end(b.length - 1) > v.duration - .2; }; // já descarregou até ao fim
  // internet lenta: daqui para a frente tudo em Full HD, incluindo o filme seguinte se ainda não estiver pronto
  const slow = () => {
    if (lite) return;
    lite = true;
    const v = videos[(cur + 1) % videos.length];
    if (v.dataset.loaded && !whole(v) && /-2560/.test(v.src)) { delete v.dataset.loaded; load(v); }
  };

  // que filme vem a seguir: o próximo; se esse falhou, outro que já esteja descarregado; se não houver, repete-se o atual
  const next = () => {
    const n = (cur + 1) % videos.length;
    if (!videos[n].error) return n;
    for (let k = 2; k < videos.length; k++) { const j = (cur + k) % videos.length, v = videos[j]; if (!v.error && v.readyState > 1 && whole(v)) return j; }
    return cur;
  };
  const play = v => v.play().catch(e => { if (e.name === 'NotAllowedError') still = 0; }); // o telemóvel não deixa (poupança de energia): espera-se, sem descarregar outra vez
  // vigia, de 2 em 2 segundos: se o filme à vista parou (internet que falhou, pausa do sistema, computador que adormeceu), volta a andar
  let seen = '', still = 0;
  const watch = () => {
    if (paused || !heroVisible || document.hidden) { still = 0; return; }
    const v = videos[cur], b = v.buffered, now = [cur, v.currentTime, b.length ? b.end(b.length - 1) : 0].join();
    if (now !== seen && !v.error) { seen = now; still = 0; if (v.paused && !v.ended) play(v); return; }
    seen = now; still++;
    if (v.error || still > 9) { const n = v.error ? next() : (cur + 1) % videos.length; still = 0; if (n !== cur) return show(n); load(v); play(v); }
    else if (v.ended) { const n = next(); if (n !== cur) return show(n); again(v); }
    else { if (still === 5) { delete v.dataset.loaded; load(v); } play(v); }
  };
  const again = v => { load(videos[(cur + 1) % videos.length]); try { v.currentTime = 0; } catch (e) {} play(v); };

  // o filme seguinte entra em fade antes de o atual acabar, para nenhum ficar parado
  const FADE = 1.4;
  videos.forEach((v, i) => {
    // o filme parou à espera da internet (uma vez mais de meio segundo, ou três vezes): os seguintes vêm em Full HD
    v.addEventListener('waiting', () => {
      const at = v.currentTime;
      if (i !== cur || at < .2 || whole(v)) return;
      if (++stalls > 2) slow();
      setTimeout(() => { if (i === cur && !v.paused && v.readyState < 3 && v.currentTime - at < .1) slow(); }, 500);
    });
    v.addEventListener('timeupdate', () => { if (i === cur && v.duration && v.currentTime >= v.duration - FADE) { const n = next(); if (n !== cur) show(n); } });
    v.addEventListener('ended', () => { if (i !== cur) return; const n = next(); n === cur ? again(v) : show(n); });
  });
  dots.forEach((d, i) => d.addEventListener('click', () => show(i)));

  mark();

  if (reduce) stop();
  else {
    const start = () => {
      load(videos[cur]);
      if (!paused && heroVisible) videos[cur].play().catch(() => {});
      inTurn(() => { if (cur === 0) load(videos[1]); });
    };
    if (dots.length) raf = requestAnimationFrame(progress);
    setInterval(watch, 2000);
    // só os ecrãs grandes esperam pela imagem parada (no máximo 1,5 s) para medir a internet antes de escolher o filme
    if (sharpest()) {
      let done = false;
      const im = new Image(), go = () => { if (done) return; done = true; if (speed() < 6) lite = true; start(); };
      im.onload = im.onerror = go; setTimeout(go, 1500); im.src = posterFor(videos[0]);
    } else start();
  }
  new IntersectionObserver(([e]) => {
    heroVisible = e.isIntersecting;
    if (paused) return;
    if (heroVisible) { videos[cur].play().catch(() => {}); } else videos[cur].pause();
  }, { threshold: 0.05 }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (document.hidden) videos[cur].pause(); else if (!paused && heroVisible) videos[cur].play().catch(() => {}); });
  small.addEventListener('change', () => videos.forEach(v => { if (v.poster) v.poster = posterFor(v); if (v.dataset.loaded) { delete v.dataset.loaded; if (v.classList.contains('is-on') || v === videos[(cur + 1) % videos.length]) load(v); if (v.classList.contains('is-on') && !paused) v.play().catch(() => {}); } }));
  }

  /* ---------- 3. destinos: globo em 3D ---------- */
  /* só no computador (rato e mais de 1100 px). No telemóvel, no tablet e em ecrãs de toque fica a lista simples de países: nada disto corre nem se descarrega */
  const model = document.querySelector('[data-model]'), simple = matchMedia('(max-width: 1100px), (hover: none), (pointer: coarse)');
  const globe = () => {
    const stage = model.querySelector('.model__stage'), names = [...model.querySelectorAll('.model__name')], texts = [...model.querySelectorAll('.model__text')], back = model.querySelector('.model__back'), lead = model.querySelector('.model__lead'), says = [...lead.children];
    const keys = ['portugal', 'spain', 'morocco', 'mallorca'];
    const Y = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;
    const VIEWS = ['', 'portugal', 'spain', 'mallorca', 'morocco'];
    const EDGE = {
      portugal: [-8.88, 41.81, -9.49, 38.81, -8.96, 37.08, -7.94, 37, -7.45, 37.21, -7, 38.09, -6.25, 41.54, -6.59, 41.92, -8.26, 42.12, -8.74, 41.96],
      spain: [-.81, 37.6, 3.18, 41.89, 3.16, 42.4, -1.82, 43.36, -3.58, 43.5, -5.82, 43.64, -7.67, 43.75, -8.91, 43.31, -9.2, 42.9, -7.44, 37.27, -6.06, 36.22, -5.55, 36.03, -2.15, 36.75],
      mallorca: [2.37, 39.55, 2.93, 39.16, 3.25, 39.39, 3.44, 39.65, 3.46, 39.74, 3.17, 39.96, 2.94, 39.92, 2.7, 39.82, 2.38, 39.62],
      morocco: [-9.24, 32.59, -12.97, 27.9, -8.79, 27.67, -5.54, 29.54, -1.27, 32.11, -1.82, 34.75, -2.26, 35.09, -2.99, 35.34, -5.43, 35.9, -5.92, 35.77]
    };
    // pontos ligeiramente afastados uns dos outros para as fotografias caberem; última posição: fotografia do pin (sem ela, é um pin pequeno)
    const CITY = {
      Lisbon: ['portugal', -9.2, 38.78, '', 'lisbon'], Porto: ['portugal', -8.5, 41.1, '', 'porto'], 'Douro Valley': ['portugal', -7.15, 40.85, 'b', 'douro'], 'Fátima': ['portugal', -7.95, 39.4, 'b', 'fatima'], Algarve: ['portugal', -8.15, 37.42, 'b', 'algarve'],
      'Santiago de Compostela': ['spain', -8.54, 42.88, 'sc', 'santiago'], Madrid: ['spain', -3.5, 40.55, '', 'madrid'], Barcelona: ['spain', 1.55, 41.45, 'l', 'barcelona'], Seville: ['spain', -5.9, 37.45, 'b', 'seville'], 'Córdoba': ['spain', -4.4, 38.85, 'b co', 'cordoba'], Granada: ['spain', -2.75, 37.35, 'b', 'granada'],
      Palma: ['mallorca', 2.69, 39.6, '', 'palma'], 'Sóller': ['mallorca', 2.9, 39.75, '', 'soller'],
      Tangier: ['morocco', -5.8, 35.1, '', 'tangier'], Chefchaouen: ['morocco', -3.3, 34.55, 'b', 'chefchaouen'], Fez: ['morocco', -2.55, 32.65, 'b', 'fez'], Meknes: ['morocco', -5.1, 32.2, 'b', 'meknes'], Rabat: ['morocco', -7, 33.5, '', 'rabat'], Casablanca: ['morocco', -8.5, 32, '', 'casablanca'], Marrakech: ['morocco', -6.9, 30, '', 'marrakech']
    };
    // no telemóvel o mapa é pequeno: em Marrocos os pins afastam-se mais
    const SPREAD = { Portugal: [-12.3, 40.2], Tangier: [-6, 35], Chefchaouen: [-3.6, 34.5], Fez: [-3.7, 32.9], Meknes: [-4.9, 32.6], Rabat: [-7.1, 33.6], Casablanca: [-8.8, 32.2], Marrakech: [-7.9, 30.3], Madrid: [-3.2, 40.6], Porto: [-8.5, 41.45], 'Douro Valley': [-7.15, 40.6], 'Fátima': [-7.75, 39.35], Lisbon: [-9.2, 38.65], Algarve: [-8.15, 37.64], Seville: [-5.75, 37.35], 'Córdoba': [-4.1, 39.05], Granada: [-2.1, 37.95] };
    const LABEL = { portugal: ['Portugal', -11, 40.35], spain: ['Spain\u00a0Mainland', -3.5, 40.2], mallorca: ['Mallorca', 3.1, 38.55], morocco: ['Morocco', -6, 32.3] };
    stage.innerHTML = '<canvas aria-hidden="true"></canvas>' + Object.keys(LABEL).map(k => `<div class="tag tag--c" data-k="${k}"><span>${LABEL[k][0]}</span></div>`).join('') + Object.keys(CITY).map(n => `<div class="tag ${CITY[n][3]}" data-k="${CITY[n][0]}" data-c="1"><i class="pin${CITY[n][4] ? ' pin--photo' : ''}"><b>${CITY[n][4] ? `<img src="img/pin-${CITY[n][4]}-288.webp" alt="" loading="lazy">` : ''}</b></i><span>${n}</span></div>`).join('');
    /* o globo parado é uma imagem, posta logo ao abrir a página: está sempre lá e não pesa no scroll. O 3D só toma o lugar dela quando a pessoa passa o rato
       num país ou o abre. Cada imagem é o próprio globo desenhado para uma forma de janela (docs/imagens-do-globo.mjs); usa-se a mais parecida, e o 3D parte
       exatamente da mesma vista: [longitude, latitude, graus por raio, x e y do ponto virado para a frente] e [esquerda, cima, largura, altura], tudo em raios a contar do centro */
    const LOOKS = [
      [[-4.02371, 38.45401, 29.81061, -0.39994, -0.21827], [-1.00411, -0.79096, 1.28244, 1.13523]],
      [[-3.86268, 38.45039, 29.79955, -0.4771, -0.21827], [-1.00437, -0.79096, 1.07826, 1.13523]],
      [[-3.85102, 38.45012, 29.79873, -0.49827, -0.21827], [-1.00437, -0.79096, 1.01265, 1.13523]],
      [[-3.90303, 38.48914, 33.41606, -0.55854, -0.21827], [-1.00437, -0.79096, 0.90206, 1.13523]],
      [[-3.86743, 38.45825, 30.4669, -0.52654, -0.21827], [-1.00437, -0.79096, 0.96711, 1.13523]],
      [[-3.96204, 38.45264, 29.80643, -0.42978, -0.21827], [-1.00437, -0.79096, 1.21203, 1.13523]],
      [[-3.93807, 38.4521, 29.80479, -0.44564, -0.21827], [-1.0038, -0.79096, 1.11271, 1.13523]],
      [[-4.10092, 38.4557, 29.81574, -0.36104, -0.21827], [-1.00327, -0.79096, 1.36523, 1.13523]],
      [[-3.89089, 38.45103, 29.80152, -0.46346, -0.21827], [-1.00437, -0.79096, 1.12508, 1.13523]],
      [[-4.06214, 38.56889, 44.96965, -0.63714, -0.21827], [-1.00437, -0.79096, 0.74137, 1.13523]],
      [[-4.01506, 38.54901, 41.34555, -0.61706, -0.21827], [-1.00437, -0.79096, 0.78154, 1.13523]],
      [[-3.9725, 38.52882, 38.249, -0.59697, -0.21827], [-1.00437, -0.79096, 0.8217, 1.13523]],
      [[-3.93584, 38.50916, 35.67728, -0.57775, -0.21827], [-1.00437, -0.79096, 0.86189, 1.13523]],
      [[-3.87806, 38.471, 31.61842, -0.54096, -0.21827], [-1.00437, -0.79096, 0.93853, 1.13523]],
      [[-4.00064, 38.4535, 29.80905, -0.41159, -0.21827], [-1.00372, -0.79096, 1.25369, 1.13523]],
      [[-4.20303, 38.50865, 32.42144, -0.33619, -0.2022], [-1.00303, -0.73715, 1.41839, 1.06049]],
      [[-4.27225, 38.56577, 36.31246, -0.33619, -0.18198], [-1.00273, -0.66944, 1.41808, 0.96644]],
      [[-4.31357, 38.59734, 39.20954, -0.33619, -0.16929], [-1.00254, -0.62692, 1.41789, 0.90739]]
    ];
    const look = new Image(); look.className = 'model__look'; look.alt = ''; look.decoding = 'async'; stage.prepend(look);
    const cv = stage.querySelector('canvas'), tags = [...stage.querySelectorAll('.tag')];
    tags.forEach(t => { const a = t.dataset.c ? CITY[t.textContent].slice(1, 3) : LABEL[t.dataset.k].slice(1); const z = SPREAD[t.textContent] || a; t.p = [a[0], Y(a[1])]; t.q = [z[0], Y(z[1])]; });
    // a ligação à placa gráfica só se faz com o globo à vista e a página parada (start). Sem pedir a placa mais forte: nos portáteis com duas, acordar a segunda prende a página
    let gl = null;

    const VS = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
    const FS = `#version 300 es
precision highp float;
uniform sampler2D uLand, uPlaces;
uniform vec3 uDisc, uE, uN, uF, uMap; uniform float uSpan, uRise, uIsles; uniform vec4 uOn, uInk, uGrid, uBox; uniform int uSteps;
out vec4 o;
const vec4 BOX = vec4(-34., ${Y(17.5).toFixed(5)}, 60., 60.);
const float K = 12. / 42.6667 * 2.;
const float CV = .74; // a curva visível do globo fica antes do limite da esfera, para os países não aparecerem esmagados na borda
const vec3 SUN = normalize(vec3(-.6, .42, .68));
vec2 uv(vec2 p) { vec2 q = (p - BOX.xy) / BOX.zw; return vec2(q.x, 1. - q.y); }
// distância à costa de cada destino, em graus (positiva por dentro)
vec4 places(vec2 p, float land) {
  vec3 t = (texture(uPlaces, uv(p)).rgb - .5) * K;
  // entre Portugal e Espanha não há terra de mais ninguém: o que sobra na foz do Guadiana e do Minho vai para o país mais próximo
  if (min(t.x, t.y) > -.2) { float f = (t.x - t.y) * .5; t.xy = max(t.xy, min(vec2(land), vec2(f, -f))); }
  float m = min(land, min(min(p.x - 2.2, 3.6 - p.x), min(p.y - ${Y(39.23).toFixed(4)}, ${Y(40.05).toFixed(4)} - p.y)));
  // sul de Marrocos: as fronteiras são retas verdadeiras; aqui ganham uma curva muito leve e cantos redondos
  float low = 1. - smoothstep(${Y(28.6).toFixed(4)}, ${Y(29.3).toFixed(4)}, p.y); if (low > 0.) t.z = mix(t.z, (texture(uPlaces, uv(p + vec2(.16 * sin((p.y - ${Y(27.85).toFixed(4)}) * 2.3 + .3), 0.))).b - .5) * K, low);
  float cut = p.y - ${Y(27.85).toFixed(4)} - .13 * sin((p.x + 13.2) * 1.25) - .035 * sin(p.x * 3.1 + 1.), m2 = max(.45 - abs(t.z - cut), 0.) / .45; t.z = min(t.z, cut) - m2 * m2 * .1125;
  return vec4(t, m);
}
float hMax;
vec4 plates(vec2 p) {
  float land = (texture(uLand, uv(p)).r - .5) * K;
  vec4 d = places(p, land), g = smoothstep(0., 1., clamp(d / (uSpan * .0048), 0., 1.)); return uRise * (1. - (1. - g) * (1. - g)) * (uSpan * .036 * uOn);
}
float height(vec2 p) { vec4 g = plates(p); return max(max(g.x, g.y), max(g.z, g.w)); }
// do globo (direção a partir do centro) para o mapa: projeção conforme, os países mantêm a forma
vec2 chart(vec3 q) { return uMap.xy + uMap.z * 2. * vec2(dot(q, uE), dot(q, uN)) / max(1. + dot(q, uF), .05); }
// meridianos e paralelos verdadeiros da esfera que se vê (projeção ortográfica, com o polo norte inclinado para quem olha): acompanham sempre a borda
const float TILT = .11;
float grid(vec2 s) {
  vec2 a = s / CV; float z = sqrt(max(1. - dot(a, a), 1e-4)), y = a.y * cos(TILT) + z * sin(TILT), x = z * cos(TILT) - a.y * sin(TILT);
  vec2 b = vec2(atan(a.x, x), asin(clamp(y, -1., 1.))) * 57.29578, g = uGrid.xy + b * uGrid.zw, d = abs(fract(g / 10. + .5) - .5) * 10.;
  vec2 px = d / max(vec2(length(vec2(dFdx(g.x), dFdy(g.x))), length(vec2(dFdx(g.y), dFdy(g.y)))), 1e-5);
  float hw = max(uDisc.z * uSpan / uMap.z * .00085, .6); vec2 l = 1. - smoothstep(hw - .5, hw + .6, px);
  l.x *= (1. - smoothstep(70., 78., abs(b.x))) * (1. - smoothstep(78., 86., b.y)); // perto da borda e do polo os meridianos juntavam-se: apagam-se inteiros
  return max(l.x, l.y);
}
void main() {
  vec2 s = (gl_FragCoord.xy - uDisc.xy) / uDisc.z; float r = length(s), k = uMap.z, lines = grid(s);
  vec3 back = vec3(.969, .973, .973);
  float on = max(max(uOn.x, uOn.y), max(uOn.z, uOn.w));
  hMax = uRise * uSpan * (.0004 + .045 * on);
  float T = 1. + hMax / k;
  if (r >= CV + 2. / uDisc.z) { o = vec4(back, 1.); return; }
  // o raio entra pela altura máxima dos países e desce até à superfície do globo
  float z0 = sqrt(T * T - r * r), z1 = sqrt(1. - r * r), b = z1;
  // as contas da altura e da sombra só se fazem à volta do país levantado (uBox); no resto do globo o chão é liso
  vec2 pa = chart(normalize(vec3(s, z0))), pb = chart(vec3(s, z1)); bool near = on > .01 && all(greaterThan(max(pa, pb), uBox.xy)) && all(lessThan(min(pa, pb), uBox.zw));
  if (near) {
    float a = z0, z = z0, N = float(uSteps);
    for (int i = 1; i <= uSteps; i++) { z = mix(z0, z1, float(i) / N); vec3 q = vec3(s, z); float l = length(q); if ((l - 1.) * k < height(chart(q / l))) break; a = z; }
    b = z; for (int i = 0; i < 6; i++) { float m = (a + b) * .5; vec3 q = vec3(s, m); float l = length(q); if ((l - 1.) * k < height(chart(q / l))) b = m; else a = m; }
  }
  vec3 g = vec3(s, b); g /= length(g); vec2 p = chart(g);
  vec4 pl = near ? plates(p) : vec4(0.); // uma só vez: a cor da parede compara-se com este mesmo valor
  float e = uSpan * .0011, h = max(max(pl.x, pl.y), max(pl.z, pl.w)), w = uSpan * .0014 / pow((1. + dot(g, uF)) * .5, 1.) / max(g.z, .22);
  vec3 n = vec3(0., 0., 1.); if (near) n = normalize(vec3(height(p - vec2(e, 0.)) - height(p + vec2(e, 0.)), height(p - vec2(0., e)) - height(p + vec2(0., e)), 2. * e));
  float land = (texture(uLand, uv(p)).r - .5) * K; vec4 d = places(p, land);
  vec4 in4 = smoothstep(-w * .7, -w * .1, d); float dest = max(max(in4.x, in4.y), max(in4.z, in4.w)), onL = smoothstep(-w, w, land);
  // sombra suave: caminha-se até ao sol e mede-se quão perto a maquete passa do raio
  float sh = 1., L = (hMax - h) / SUN.z;
  if (near && max(max(d.x, d.y), max(d.z, d.w)) > -uSpan * .12) for (int i = 1, N = uSteps + uSteps / 4; i <= N; i++) { float t = L * float(i) / float(N); vec3 q = vec3(p, h + uSpan * .0004) + SUN * t; sh = min(sh, .5 + (q.z - height(q.xy)) / (t * .5 + uSpan * .0008)); }
  sh = smoothstep(0., 1., clamp(sh, 0., 1.));
  // cores lisas: mar, vizinhos claros, destinos a rosa; com um país em foco, os outros ficam mais claros
  // a Madeira nunca aparece cortada pela curva
  float isl = p.x < -14. && p.y > ${Y(31.5).toFixed(4)} && p.y < ${Y(41).toFixed(4)} ? uIsles * (1. - smoothstep(.962, .976, r / CV)) : 1.; onL *= isl;
  // o volume do globo: na borda o mar tem o cinzento de base e vai clareando até ao centro, como numa esfera; a terra é branca, para se ler sempre
  float q = min(r / CV, 1.), edge = .5 * (1. - sqrt(1. - q * q * .97)) / .827 + .5 * q * q;
  vec3 sea = mix(vec3(.926, .947, .960), vec3(.872, .906, .929), edge);
  sea = mix(sea, vec3(1.), .5 * lines); vec3 ground = vec3(1.) - vec3(.074, .066, .060) * edge * edge;
  vec3 col = mix(sea, ground, onL);
  // um rosa por país, todos escuros o suficiente para texto branco: Portugal, Marrocos, Espanha (o da marca) e Maiorca, do mais fundo ao mais vivo
  vec4 only = in4; only.x *= smoothstep(-w * .5, w * .5, d.x); only.y *= 1. - only.x; only.z *= 1. - max(only.x, only.y); only /= max(dot(only, vec4(1.)), .001);
  // as paredes do país levantado são todas da cor dele, sem dentes junto à fronteira
  float up = smoothstep(.0004, .0016, h / uSpan) * step(.01, on); if (near) only = mix(only, step(vec4(h - 1e-6), pl) / max(dot(step(vec4(h - 1e-6), pl), vec4(1.)), 1.), up); dest = max(dest, up);
  dest *= isl;
  vec3 tone = only.x * vec3(.510, .075, .325) + only.y * vec3(.824, .220, .549) + only.z * vec3(.773, .125, .482) + only.w * vec3(.639, .098, .400); // os mesmos quatro rosas da lista (site.css)
  col = mix(col, mix(mix(vec3(.988, .990, .992), mix(tone, vec3(.773, .125, .482), .6), .36), tone, dot(only, uInk)), dest);
  float lit = clamp(dot(n, SUN) / SUN.z, 0., 1.1); col *= mix(1., lit, .2 * dest);
  col *= mix(vec3(.83, .84, .86), vec3(1.), max(sh, dest * (1. - n.z)));
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; // grão invisível, para o degradê não fazer riscas
  o = vec4(mix(back, col, clamp((CV - r) * uDisc.z + .5, 0., 1.)), 1.);
}`;
    let prog, U = {}, sdf = null, ready = false, able = false; // ready: já se consegue desenhar; able: já se pode mexer
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    // descodificar os mapas em segundo plano, em fatias: feito de uma vez parava a página um quarto de segundo, logo no primeiro scroll
    const frame = () => new Promise(ok => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });
    // entregar o mapa à placa gráfica pesa: faz-se numa pausa do scroll, a não ser que a secção já esteja à vista (aí é logo)
    const free3d = () => !document.querySelector('.header.is-open'); // com uma janela do menu aberta também não se prepara nada
    const pause = async () => { do await frame(); while (!(active || over ? halt() : still() && free3d())); }; // só com o scroll parado; com o rato já num país, sem mais demoras
    // primeiro tenta-se num processo à parte (worker), que não prende a página; se o browser não deixar, faz-se aqui, uma fatia por fotograma
    const apart = src => new Promise((ok, no) => {
      const code = `onmessage = async ({ data: src }) => { try { const opt = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, all = await createImageBitmap(await (await fetch(src)).blob(), opt), w = all.width, h = all.height, rows = Math.ceil(h / 16), parts = [];
        for (let y = 0; y < h; y += rows) parts.push([y, await createImageBitmap(all, 0, y, w, Math.min(rows, h - y), opt)]);
        const small = await createImageBitmap(all, { resizeWidth: 640, resizeHeight: 640, resizeQuality: 'low' }); all.close(); postMessage({ w, h, parts, small }, [small, ...parts.map(p => p[1])]); } catch (e) { postMessage(null); } }`;
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), k = new Worker(url), end = r => { clearTimeout(late); k.terminate(); URL.revokeObjectURL(url); r ? ok(r) : no(new Error('worker')); }, late = setTimeout(end, 6000);
      k.onmessage = e => end(e.data); k.onerror = e => { e.preventDefault(); end(); }; k.postMessage(src);
    });
    const slices = src => apart(src).catch(() => here(src));
    const here = async src => {
      // o browser abre os dados fora da linha principal; se não deixar, faz-se aqui aos bocadinhos
      const file = await fetch(src).then(r => r.blob()).catch(async () => { const raw = atob(src.slice(src.indexOf(',') + 1)), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) { b[i] = raw.charCodeAt(i); if (i % 60000 === 59999) await frame(); } return new Blob([b], { type: src.slice(5, src.indexOf(';')) }); });
      const opt = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, all = await createImageBitmap(file, opt), w = all.width, h = all.height, rows = Math.ceil(h / 16), parts = [];
      for (let y = 0; y < h; y += rows) { await frame(); parts.push([y, await createImageBitmap(all, 0, y, w, Math.min(rows, h - y), opt)]); } // uma fatia por fotograma: todas seguidas prendiam a página
      return { w, h, parts, all };
    };
    // os dados vêm dentro de um script: numa página isolada o browser não deixa o WebGL ler imagens de outro ficheiro
    const data = () => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/model-data.js?v=10'; s.onload = () => ok(window.NEXUS_MODEL); s.onerror = no; document.head.append(s); });
    // sem WebGL: as mesmas cinco vistas, já desenhadas em imagem
    let flat = null;
    const stills = () => {
      if (flat) return; calm = true; cv.remove(); look.remove(); gl = null;
      flat = ['', ...Object.keys(LABEL)].map(k => { const i = new Image(); i.className = 'model__still'; i.alt = ''; i.dataset.k = k; stage.prepend(i); return i; });
      ready = able = true; tiny = false; size(); paint();
    };
    const program = async src => {
      const P = gl.createProgram(), side = gl.getExtension('KHR_parallel_shader_compile'), made = [];
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, src]].forEach(([k, s]) => { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(P, h); made.push(h); });
      gl.bindAttribLocation(P, 0, 'a'); gl.linkProgram(P);
      // a placa gráfica compila à parte: só se pergunta o resultado quando estiver pronto (perguntar antes parava a página meio segundo)
      if (side) while (!gl.isContextLost() && !gl.getProgramParameter(P, side.COMPLETION_STATUS_KHR)) await new Promise(ok => setTimeout(ok, 30));
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(made.map(h => gl.getShaderInfoLog(h)).join(' ') + gl.getProgramInfoLog(P));
      return P;
    };
    // os mapas, à parte da placa gráfica: com eles o site já sabe em que país está o rato, mesmo antes de o 3D estar pronto
    let got = null; const fetched = () => got ||= (async () => {
      const d = await data(), maps = await Promise.all(['land', 'places'].map(k => slices(d[k]).catch(() => load(d[k]))));
      const c2 = document.createElement('canvas'); c2.width = c2.height = 640; const x = c2.getContext('2d', { willReadFrequently: true }); const own = maps[1], small = own.small || (own.parts ? await createImageBitmap(own.all, { resizeWidth: 640, resizeHeight: 640, resizeQuality: 'low' }) : own); await pause(); x.drawImage(small, 0, 0, 640, 640); sdf = x.getImageData(0, 0, 640, 640).data;
      return maps;
    })();
    const start = async () => {
      gl = cv.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) throw new Error('sem WebGL');
      const built = program(FS); built.catch(() => {}); // descarrega, descodifica e compila tudo ao mesmo tempo, fora da linha principal
      const maps = await fetched();
      prog = await built; await pause(); gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      for (const [i, im] of maps.entries()) {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(q => gl.texParameteri(gl.TEXTURE_2D, ...q));
        if (!im.parts) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); continue; }
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, im.w, im.h); // 4 canais: a placa gráfica recebe-os sem conversão
        for (const [y, part] of im.parts) { await pause(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, part); part.close(); }
      }
      ['uLand', 'uPlaces', 'uDisc', 'uE', 'uN', 'uF', 'uMap', 'uSpan', 'uRise', 'uIsles', 'uOn', 'uInk', 'uGrid', 'uBox', 'uSteps'].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
      gl.uniform1i(U.uLand, 0); gl.uniform1i(U.uPlaces, 1);
      await pause(); maps.forEach(m => m.all && m.all.close()); ready = tiny = true; size(); // primeiro numa imagem pequena, só para medir
    };

    const wide = matchMedia('(min-width: 900px)'), HI = .045, CV = .74;
    const AIM = {}, aim = k => [...AIM[k]];
    let calm = reduce, W = 0, H = 0, mid = [0, 0], cam = [0, 0, 1, 0, 0, 0, 0, 1], goal = [...cam], on = [0, 0, 0, 0], ink = [1, 1, 1, 1], rise = 1, riseTo = 1, active = '', raf = 0, last = 0, C = null;
    // o globo: cam = [longitude, latitude (Mercator), graus por raio, ponto do ecrã para onde essa posição está virada (x, y), centro do disco (x, y), raio]
    const setCam = () => {
      const [mx, my, k, ax, ay, cx, cy, r] = cam, R = r / CV; let fx = (ax - cx) / R, fy = (cy - ay) / R; const q = Math.min(1, .97 / Math.hypot(fx, fy)); fx *= q; fy *= q;
      const F = [fx, fy, Math.sqrt(1 - fx * fx - fy * fy)], m = Math.hypot(F[0], F[2]), E = [F[2] / m, 0, -F[0] / m], N = [F[1] * E[2] - F[2] * E[1], F[2] * E[0] - F[0] * E[2], F[0] * E[1] - F[1] * E[0]];
      C = { F, E, N, mx, my, k, cx, cy, R, span: k * H / R };
    };
    // a grelha da esfera visível fica presa ao sítio para onde o globo está virado e anda com ele: [longitude e latitude ao centro, graus do mapa por grau da esfera]
    const gridAt = () => {
      const D = Math.PI / 180, T = .11, la = Math.atan(Math.sinh(C.my * D)) / D; let x = C.F[0] / CV, y = C.F[1] / CV; const m = Math.min(1, .92 / Math.hypot(x, y)); x *= m; y *= m;
      const z = Math.sqrt(1 - x * x - y * y), lat = Math.asin(y * Math.cos(T) + z * Math.sin(T)), lon = Math.atan2(x, z * Math.cos(T) - y * Math.sin(T));
      const fx = C.k / C.F[2] * CV * Math.cos(lat) * Math.cos(lon) * D, fy = C.k * Math.cos(la * D) * CV * Math.cos(lat - T) * D;
      return [C.mx - lon / D * fx, la - lat / D * fy, fx, fy];
    };
    const project = (x, y, h) => { const u = (x - C.mx) / C.k, v = (y - C.my) / C.k, r = u * u + v * v, p = i => ((4 - r) * C.F[i] + 4 * (u * C.E[i] + v * C.N[i])) / (4 + r) * (1 + h / C.k); const a = p(0), b = p(1); return [C.cx + a * C.R, C.cy - b * C.R, p(2) > 0 && Math.hypot(a, b) < CV + 6 / C.R]; };
    const ground = (sx, sy) => { let a = (sx - C.cx) / C.R, b = (C.cy - sy) / C.R; const l = Math.hypot(a, b), q = l > .995 ? .995 / l : 1; a *= q; b *= q; const g = [a, b, Math.sqrt(1 - a * a - b * b)], d = v => g[0] * v[0] + g[1] * v[1] + g[2] * v[2], t = 2 * C.k / (1 + d(C.F)); return [C.mx + d(C.E) * t, C.my + d(C.N) * t]; };
    // enquadrar: roda e aproxima o globo até o contorno do país (ou dos quatro) encher a área livre
    const fit = () => {
      const open = model.classList.contains('has-on'); model.classList.remove('has-on'); // as medidas são sempre as do mapa inteiro
      const keep = cam, fixed = flat || model.hasAttribute('data-fixed'), left = stage.getBoundingClientRect().left;
      // a curva do globo passa sempre à direita da coluna do texto
      const X = fixed ? mid[0] - H * .52 : Math.max(W * .346, says[0].getBoundingClientRect().left + col - left + 4), big = fixed ? H * .985 : Math.max(H * .985, (W - X) * .7);
      // só a forma do globo se chega para a direita (os países ficam); em ecrãs estreitos menos, para o nome "Portugal" caber dentro
      // com um país aberto afasta-se cerca de metade, para a coluna da esquerda não ficar com tanto vazio ao lado
      const away = fixed ? 0 : Math.max(0, Math.min(W * .05, (W - 1100) * .13, (W / H - 1.48) * 250));
      // com o globo grande a curva fica mais direita: afasta-se o necessário para não tocar na frase de cima
      const L = lead.getBoundingClientRect(), edge = (R, c, dy = H * c - (L.bottom - stage.getBoundingClientRect().top)) => fixed ? X : Math.max(X, L.right - left + 20 - R + Math.sqrt(R * R - dy * dy));
      // as linhas e a fotografia nunca tocam na curva: se for preciso, só a forma do globo se chega para a direita
      const end = says[0].getBoundingClientRect().left + col + more - left, push = fixed ? 0 : Math.max(0, end + 24 - X - away); // em janelas estreitas os países acompanham a curva, para o nome "Portugal" caber dentro
      VIEWS.forEach(k => {
        // no telemóvel, Marrocos aberto mostra só o corpo do país: inteiro, os pins ficavam uns em cima dos outros
        const e = k === 'morocco' && !wide.matches ? [-9.3, 32.59, -9.6, 30.2, -6, 30.2, -1.27, 32.11, -1.82, 34.75, -5.43, 35.9, -5.92, 35.77] : k ? EDGE[k] : Object.values(EDGE).flat(), pts = e.flatMap((v, i) => i % 2 ? [] : [[v, Y(e[i + 1])]]);
        const grow = { portugal: 2.3, spain: 2, mallorca: 2.8, morocco: 2 }[k] || 1, R = !wide.matches ? Math.min(H * .475, W * .56) : big * grow, disc = !wide.matches ? [W / 2, H / 2, R] : [edge(R, k ? .62 : .72) + R + (fixed ? 0 : Math.max(away * (k ? .45 : 1), end + (k ? 36 : 24) - X)), H * (k ? .62 : .72), R];
        // área livre em píxeis: esquerda, cima, direita, baixo (com país aberto fica espaço em cima para os pins)
        const box = !wide.matches ? (k ? [34, 84, W - 34, H - 50] : [44, 60, W - 34, H - 56]) : [k ? Math.max(edge(R, .62) + R + 26 - Math.sqrt(R * R - (H * .4) ** 2), fixed ? 0 : lead.getBoundingClientRect().right - left + 48) : X + R * .1 + push * 2, k ? H * .16 : H * .08, fixed ? mid[0] + H * .5 : W - Math.max(48, W * .04), k ? H * .92 : H * .93];
        const mean = i => pts.reduce((t, p) => t + p[i], 0) / pts.length, bx = (box[0] + box[2]) / 2, by = (box[1] + box[3]) / 2, lat = pts.map(p => p[1]);
        cam = [mean(0), mean(1), (Math.max(...lat) - Math.min(...lat)) * 1.8 * R / CV / H, bx, by, ...disc];
        for (let n = 0; n < 30; n++) {
          setCam(); const q = pts.map(p => project(p[0], p[1], 0)), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
          const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
          const c = ground((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), o = ground(bx, by);
          cam[0] += c[0] - o[0]; cam[1] += c[1] - o[1]; cam[2] *= Math.max((b[2] - b[0]) / (box[2] - box[0]), (b[3] - b[1]) / (box[3] - box[1]));
        }
        // Espanha, Maiorca e (menos) o mapa inteiro ficam um pouco mais à direita, sem nunca encostar à borda do ecrã
        if (!fixed && wide.matches && (!k || k === 'spain' || k === 'mallorca')) { setCam(); cam[3] += Math.max(0, Math.min(W * (k ? .042 : .024), W - (k ? 28 : 64) - Math.max(...pts.map(p => project(p[0], p[1], 0)[0])))); }
        AIM[k] = cam;
      });
      if (!flat && LOOKS.length) {
        const [,,,,, cx, cy, r] = AIM[''], pts = Object.values(EDGE).flat(), at = c => { cam = c; setCam(); const o = []; for (let i = 0; i < pts.length; i += 2) o.push(project(pts[i], Y(pts[i + 1]), 0)); return o; }, best = at(AIM['']);
        let low = 1e9, pickd = 0, view;
        LOOKS.forEach(([v, b], i) => {
          const c = [v[0], v[1], v[2], cx + v[3] * r, cy + v[4] * r, cx, cy, r], gap = Math.max(...at(c).map((p, j) => Math.hypot(p[0] - best[j][0], p[1] - best[j][1])));
          const bare = Math.max(0, W - cx - (b[0] + b[2]) * r, H - cy - (b[1] + b[3]) * r, cy + b[1] * r); // parte do ecrã que a imagem não chega a tapar
          if (gap + bare * 5 < low) { low = gap + bare * 5; pickd = i; view = c; }
        });
        AIM[''] = view; const b = LOOKS[pickd][1], src = `img/globe-${pickd + 1}.webp?v=1`; if (look.getAttribute('src') !== src) look.src = src;
        look.style.cssText = `left:${(cx + b[0] * r).toFixed(2)}px;top:${(cy + b[1] * r).toFixed(2)}px;width:${(b[2] * r).toFixed(2)}px;height:${(b[3] * r).toFixed(2)}px`;
      }
      cam = keep; model.classList.toggle('has-on', open);
    };
    // a viagem do globo é um só movimento: posição, zoom e curvatura avançam juntos, arrancam e travam devagar.
    // Contas feitas no que se vê: [longitude, latitude, log dos graus visíveis em altura, ponto do ecrã (x, y), borda esquerda da curva, altura do centro, log do raio]
    const seen8 = c => [c[0], c[1], Math.log(c[2] * CV * H / c[7]), c[3], c[4], c[5] - c[7], c[6], Math.log(c[7])];
    const cam8 = v => { const r = Math.exp(v[7]); return [v[0], v[1], Math.exp(v[2]) * r / CV / H, v[3], v[4], v[5] + r, v[6], r]; };
    let trip = null, slowIn = true, closing = false;
    const travel = to => {
      const old = trip && trip.at, t0 = trip ? trip.t : 0, a = seen8(cam), z = seen8(to), w0 = Math.exp(a[2]), w1 = Math.exp(z[2]), dx = z[0] - a[0], dy = z[1] - a[1], d = Math.hypot(dx, dy), same = d < 1e-4 * Math.min(w0, w1);
      // caminho mais curto a olho entre dois pontos do mapa: afasta-se um pouco quando o destino está longe (van Wijk e Nuij)
      const b0 = same ? 0 : (w1 * w1 - w0 * w0 + d * d) / (2 * w0 * d), b1 = same ? 0 : (w1 * w1 - w0 * w0 - d * d) / (2 * w1 * d), r0 = -Math.asinh(b0), len = same ? Math.abs(Math.log(w1 / w0)) : -Math.asinh(b1) - r0;
      const T = slowIn ? 2.2 : Math.min(2.1, 1.2 + .28 * len); slowIn = false;
      const at = t => {
        if (t >= T) return [...z];
        const n = t / T, p = 1 - (1 - n) ** 4 * (1 + 4 * n), v = a.map((q, i) => q + (z[i] - q) * p), even = v[2];
        if (!same) { const g = len * p + r0, u = w0 / d * (Math.cosh(r0) * Math.tanh(g) - Math.sinh(r0)); v[0] = a[0] + u * dx; v[1] = a[1] + u * dy; v[2] = Math.log(w0 * Math.cosh(r0) / Math.cosh(g)); }
        // se o caminho se afasta, o globo encolhe com ele
        v[7] -= (v[2] - even) * .3 * (wide.matches ? 1 : 0);
        // mudar de destino a meio: a viagem antiga continua e a nova vai tomando o lugar dela, sem travar nem dar solavancos
        if (!old || t >= .7) return v; const m = t / .7, s = m * m * m * (m * (6 * m - 15) + 10), o = old(t0 + t); return v.map((q, i) => o[i] + (q - o[i]) * s);
      };
      trip = { t: 0, T, at, to: [...to] };
    };
    // ease: nitidez enquanto o globo mexe. Se a placa gráfica não acompanha o ecrã (beat: o ritmo dele), baixa aos poucos; parado volta a ficar nítido
    let ease = 1, slow = 0, beat = 1, fresh = true, ran = 0, fell = false, top = 1; // ran, fell: uma viagem inteira sem atrasos volta a subir a nitidez
    // a placa gráfica está atrasada? Deixa-se uma marca a seguir ao desenho: se três fotogramas depois ainda lá não chegou, o trabalho está a acumular-se
    let fence = null, age = 0;
    const behind = () => { if (!gl || flat) return false; if (fence) { age++; if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return age > 2; gl.deleteSync(fence); } fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); age = 0; return false; };
    let tiny = false;
    const sharp = still => {
      if (!gl) return;
      if (tiny) { if (cv.width !== 800) { cv.width = 800; cv.height = 500; gl.viewport(0, 0, 800, 500); } return; }
      const q = still ? Math.min(Math.max(1, devicePixelRatio || 1), Math.sqrt((top < 1 ? 1.8e6 : 3.4e6) / (W * H))) : Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (W * H))) * ease, w = Math.round(W * q), h = Math.round(H * q);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    };
    // retângulo do mapa, com folga para a sombra, onde há algum país levantado
    const ZONE = keys.map(k => { const e = EDGE[k], x = e.filter((v, i) => !(i % 2)), y = e.filter((v, i) => i % 2).map(Y); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; });
    const zone = () => { const m = 1 + C.span * .06, q = [1e3, 1e3, -1e3, -1e3]; on.forEach((v, i) => { if (v > .002) ZONE[i].forEach((z, j) => { q[j] = j < 2 ? Math.min(q[j], z - m) : Math.max(q[j], z + m); }); }); return q; };
    let shown = false, moving = false, clean = false, later = 0; // clean: a imagem nítida já está desenhada e nada mudou, não se repete
    // quanto custa um desenho neste computador? Mede-se uma vez, antes de se chegar ao globo, e a nitidez em movimento fica logo a que a placa gráfica aguenta
    const weigh = async () => {
      if (!gl || flat || !W) return;
      // n desenhos seguidos menos nenhum: sobra só o tempo da placa gráfica, sem a espera do próprio aviso
      const time = async n => { for (let i = 0; i < n; i++) draw(); gl.uniform1f(U.uRise, rise); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush(); do await new Promise(ok => setTimeout(ok, 1)); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < 400); gl.deleteSync(f); return performance.now() - t0; };
      const hurry = () => { if (!active && !over) return false; top = 1; ease = .7; tiny = false; sharp(false); draw(); return true; }; // já há um país à espera: mexe-se já, e a nitidez acerta-se pelo caminho
      if (hurry()) return; await time(1); if (hurry()) return; await pause(); if (hurry()) return; const none = Math.min(await time(1), await time(1), await time(1)), some = Math.min(await time(9), await time(9)), ms = Math.max(.1, some - none) / 8 / .4, full = W * H * Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (W * H))) ** 2 / 1e6;
      top = ease = Math.max(.5, Math.min(1, Math.sqrt(5 / (ms * full)))); // cerca de 5 ms por fotograma
      if (!active && !over) await pause(); tiny = false; sharp(true); draw(); clean = true; // e agora a imagem inteira, uma vez
    };
    const draw = () => {
      if (!W) return; setCam();
      if (flat) flat.forEach(i => { const s = `img/still-${wide.matches ? 'wide' : 'small'}-${i.dataset.k || 'all'}.webp?v=26`; if (i.getAttribute('src') !== s) i.src = s; i.classList.toggle('is-on', i.dataset.k === active); i.style.left = `${mid[0]}px`; });
      else if (ready) {
      const q = cv.height / H;
      gl.uniform3f(U.uDisc, C.cx * q, (H - C.cy) * q, C.R * q); gl.uniform3fv(U.uE, C.E); gl.uniform3fv(U.uN, C.N); gl.uniform3fv(U.uF, C.F); gl.uniform3f(U.uMap, C.mx, C.my, C.k);
      gl.uniform1f(U.uSpan, C.span); gl.uniform4fv(U.uGrid, gridAt()); gl.uniform1f(U.uRise, rise); gl.uniform1f(U.uIsles, wide.matches ? 1 : 0); gl.uniform4fv(U.uOn, on); gl.uniform4fv(U.uInk, ink);
      gl.uniform1i(U.uSteps, moving ? 16 : 32); gl.uniform4fv(U.uBox, zone());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      tags.forEach(t => { if (t.dataset.c && t.dataset.k !== active && on[keys.indexOf(t.dataset.k)] < .003) return; /* cidades de um país fechado: não se veem */ const [x, y, front] = project(...(wide.matches ? t.p : t.q), C.span * HI * on[keys.indexOf(t.dataset.k)] * rise); t.style.visibility = front ? '' : 'hidden'; const X = t.dataset.c ? x : Math.min(x, W - (wide.matches ? 64 : 42)); t.style.transform = `translate(${X.toFixed(1)}px, ${y.toFixed(1)}px)`;
        // nome de país: conta a palavra inteira e apaga-se antes de tocar na curva do globo
        if (!t.dataset.c) { const s = t.firstElementChild; t.w = t.w || s.offsetWidth / 2; const gap = C.R * CV - Math.hypot(Math.abs(X - C.cx) + t.w, Math.abs(y - C.cy) + 12); s.style.opacity = Math.max(0, Math.min(1, (gap - 6) / 18)).toFixed(3); }
      });
    };
    const tick = n => {
      // enquanto a página anda, o globo não desenha nada: era isto que mais travava o scroll nos portáteis. Continua de onde estava assim que ela para
      if (!halt()) { raf = 0; clearTimeout(later); later = setTimeout(wake, 60); return; }
      const dt = Math.min(.3, (n - last) / 1000); last = n; moving = false;
      const e = (v, to, sp, eps) => { const d = to - v; if (Math.abs(d) < eps) return to; moving = true; return v + d * (calm ? 1 : 1 - Math.exp(-dt * sp)); };
      if (!trip || goal.some((v, i) => Math.abs(v - trip.to[i]) > 1e-6)) { if (!trip && goal.every((v, i) => Math.abs(v - cam[i]) < 1e-6)) trip = null; else travel(goal); }
      if (trip) { if (calm) { cam = [...goal]; trip = null; } else { trip.t += Math.min(dt, .05); cam = cam8(trip.at(trip.t)); if (trip.t >= trip.T) { cam = [...goal]; trip = null; } else moving = true; } }
      if (!trip) closing = false;
      on = on.map((v, i) => e(v, keys[i] === (active || over) ? (active ? 1 : .55) : 0, keys[i] === (active || over) ? 5 : 7, .003)); ink = ink.map((v, i) => { const lit = !(active || over) || keys[i] === (active || over); return e(v, lit ? 1 : 0, lit ? 11 : 4.5, .003); }); rise = e(rise, riseTo, 1.8, .003);
      if (!fresh && dt > .004) { beat = Math.min(beat, dt); slow = dt > Math.max(.012, beat * 1.6) || behind() ? slow + 1 : Math.max(0, slow - .5); if (slow > 3 && ease > .5) { ease -= .15; slow = 0; fell = true; } } fresh = false;
      if (moving && !shown) { shown = true; model.classList.add('is-3d'); } // o 3D toma o lugar da imagem ao primeiro movimento, na mesma vista
      if (moving) clean = false; else if (clean) { raf = 0; return; } // nada mudou e a imagem nítida já lá está: não se repete
      // mudar o tamanho da imagem do globo prende a página um instante: a versão nítida só se faz com o scroll parado
      if (moving) { ran++; sharp(false); } else if (still()) { if (ran > 20) { if (!fell) ease = Math.min(top, ease + .15); ran = 0; fell = false; } sharp(true); clean = true; }
      draw(); raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf && able) { fresh = true; last = performance.now(); raf = requestAnimationFrame(tick); } };
    // a lista de países segue o comprimento da linha mais comprida da frase de cima (medida nas letras, não na caixa)
    // as linhas, os "+" e a fotografia passam um pouco para lá da frase (more), para o bloco não ficar quadrado
    let col = 0, more = 0;
    const line = () => {
      const r = document.createRange(); r.selectNodeContents(says[0]); const b = [...r.getClientRects()].filter(v => v.width);
      col = Math.max(...b.map(v => v.right)) - says[0].getBoundingClientRect().left; more = Math.max(14, Math.min(30, (innerWidth - 1000) * .045)); model.style.setProperty('--col', `${(col + more).toFixed(2)}px`);
    };
    let sized = '';
    const size = () => {
      W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return; line(); tags.forEach(t => { t.w = 0; });
      sharp(!raf); mid = wide.matches ? [flat ? Math.max(W * .67, says[0].getBoundingClientRect().left - stage.getBoundingClientRect().left + col + more + 22 + H * .52) : W * .67, H * .47] : [W * .5, H * .5]; fit();
      // ao mudar o tamanho o globo fica logo no sítio
      const g = aim(able ? active : ''); if (!able || (reduce && !raf)) cam = g; else if (sized !== `${W} ${H}`) { cam = g; trip = null; } sized = `${W} ${H}`;
      goal = able ? target() : [...cam]; draw(); clean = !raf;
    };
    let over = '', city = '';
    // para onde vai a câmara: o país escolhido, a cidade apontada no mapa, ou só uma aproximação ao nome sob o rato
    const target = () => {
      const g = aim(active);
      if (active && city && wide.matches && !flat) { const c = CITY[city]; g[0] += (c[1] - g[0]) * .05; g[1] += (Y(c[2]) - g[1]) * .05; }
      if (!active && over) { const o = aim(over); return g.map((v, i) => v + (o[i] - v) * .1); }
      return g;
    };
    const photo = model.querySelector('.model__photo'), COVER = { portugal: 'dest-portugal-2400', spain: 'dest-spain-2400', mallorca: 'dest-mallorca-2400', morocco: 'mega-morocco-720' };
    // as fotografias dos quatro países estão numa tira, pela ordem da lista; as setas só dizem à tira para onde ir
    const picture = (n, alt) => { const i = new Image(); i.alt = alt; i.dataset.n = n; i.src = `img/${n}.webp?v=1`; return i; };
    const ORDER = names.map(n => n.dataset.place), slides = ORDER.map(k => { const s = document.createElement('div'); s.className = 'model__slide'; s.dataset.k = k; return s; });
    const cover = k => { const s = slides[ORDER.indexOf(k)]; if (s.firstChild) return; const i = picture(COVER[k], LABEL[k][0]); s.prepend(i); i.decode().catch(() => {}).then(() => i.classList.add('is-in')); };
    // a tira tem velocidade própria: carregar depressa nas setas muda o destino sem travar nem recomeçar
    let pos = 0, vel = 0, near = 0, aimAt = 0, rolling = 0, rolled = 0;
    const lay = () => slides.forEach((s, i) => {
      const x = i - pos, seenNow = Math.abs(x) < .9995; s.style.visibility = seenNow ? '' : 'hidden'; s.style.transform = `translate3d(${(x * 100).toFixed(3)}%, 0, 0)`;
      if (!seenNow && s.dataset.n) { s.dataset.n = ''; s.querySelectorAll('.is-town').forEach(o => o.remove()); }
    });
    const roll = n => {
      let dt = Math.min(.05, (n - rolled) / 1000); rolled = n;
      for (; dt > 0; dt -= .004) { const h = Math.min(.004, dt); near += (aimAt - near) * (1 - Math.exp(-13 * h)); vel += (169 * (near - pos) - 26 * vel) * h; pos += vel * h; }
      const done = Math.abs(aimAt - pos) < .0004 && Math.abs(vel) < .004; if (done) { pos = near = aimAt; vel = 0; }
      lay(); rolling = done ? 0 : requestAnimationFrame(roll);
    };
    const slide = (k, jump) => { aimAt = ORDER.indexOf(k); if (jump || reduce) { cancelAnimationFrame(rolling); rolling = 0; pos = near = aimAt; vel = 0; lay(); } else if (!rolling) { rolled = performance.now(); rolling = requestAnimationFrame(roll); } };
    // ao apontar um pin, a fotografia dessa cidade aparece por cima da do país
    const show = () => {
      if (!active) return; const s = slides[ORDER.indexOf(active)], c = city && CITY[city][4], n = c ? `city-${c}-2000` : ''; if ((s.dataset.n || '') === n) return;
      s.dataset.n = n; const old = [...s.querySelectorAll('.is-town')], clear = () => setTimeout(() => old.forEach(o => o.remove()), 600);
      if (!n) { old.forEach(o => o.classList.remove('is-in')); clear(); return; }
      const i = picture(n, city); i.classList.add('is-town'); s.append(i);
      i.decode().catch(() => {}).then(() => { if (s.dataset.n !== n) { i.remove(); return; } i.classList.add('is-in'); clear(); });
    };
    const paint = () => {
      show(); model.classList.toggle('has-city', !!(active && city));
      const f = active || over; if (able) goal = target(); else if (f) begin(); // o 3D ainda não está pronto: apressa-se
      names.forEach(b => { const k = b.dataset.place; b.classList.toggle('is-on', k === active); b.classList.toggle('is-over', !active && k === over); b.setAttribute('aria-pressed', k === active); });
      model.classList.toggle('has-over', !active && !!over);
      tags.forEach(t => {
        const c = t.dataset.c; t.classList.toggle('is-in', c ? able && t.dataset.k === active : !(able && active)); t.classList.toggle('is-off', !c && !!f && t.dataset.k !== f);
        t.classList.toggle('is-city', !!c && t.textContent === city); t.classList.toggle('is-dim', !!c && !!city && t.textContent !== city);
      });
      wake();
    };
    const arrows = [...model.querySelectorAll('.model__arrow')], beside = b => names[names.findIndex(n => n.dataset.place === active) + +b.dataset.step];
    /* troca do lado esquerdo, com o mesmo gosto dos serviços: ao abrir, as linhas da lista recolhem e a fotografia desenrola;
       entre países tudo desliza para o lado da seta; ao fechar, a fotografia recolhe e as linhas voltam a desenhar-se */
    const panel = model.querySelector('.model__panel'), SOFT = 'cubic-bezier(.22, .8, .24, 1)', BOTH = 'cubic-bezier(.65, 0, .35, 1)';
    let acts = [], ghost = null;
    const act = (el, frames, duration, delay = 0, easing = SOFT, more) => { const a = el.animate(frames, { duration, delay, easing, fill: 'backwards', ...more }); acts.push(a); return a; };
    // um texto que muda de sentido a meio parte de onde está, em vez de saltar para o princípio
    const live = new WeakMap();
    const glide = (el, to, shift, delay = 0) => {
      const a = live.get(el); let now = null; if (a && a.playState !== 'idle') { const c = getComputedStyle(el); now = { opacity: c.opacity, transform: c.transform }; }
      const lit = now && +now.opacity > .02, b = to ? el.animate([lit ? now : { opacity: 0, transform: shift }, { opacity: 1, transform: 'none' }], { duration: 650, delay: lit ? 0 : delay, easing: SOFT, fill: 'backwards' })
        : el.animate([now || { opacity: 1, transform: 'none' }, { opacity: 0, transform: shift }], { duration: 260, easing: 'ease-in', fill: 'both' });
      live.set(el, b); if (a) a.cancel(); return lit;
    };
    const SHUT = { l: 'inset(0 100% 0 0)', r: 'inset(0 0 0 100%)', t: 'inset(0 0 100% 0 round 16px)', b: 'inset(100% 0 0 0 round 16px)' }, OPEN = 'inset(0 0 0 0)', FULL = 'inset(0 0 0 0 round 16px)';
    // cópia do painel que sai, por cima da página e fora da secção, para guardar o aspeto que tinha
    const leaveCopy = () => {
      const r = panel.getBoundingClientRect(), c = panel.cloneNode(true); ghost = document.createElement('div');
      ghost.className = `${model.className} model__ghost`; ghost.dataset.on = model.dataset.on || ''; ghost.style.cssText = `left:${r.left + scrollX}px;top:${r.top + scrollY}px;width:${r.width}px;--col:${r.width}px;--ph:${getComputedStyle(photo).height}`;
      c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); c.style.cssText = 'margin:0;width:100%'; ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
      // a frase também sai na cópia: com um país aberto ela muda de sítio, para baixo da fotografia
      const q = lead.getBoundingClientRect(), l = lead.cloneNode(true); l.removeAttribute('aria-live'); l.style.cssText = `position:absolute;margin:0;left:${q.left - r.left}px;top:${q.top - r.top}px;width:${q.width}px`;
      ghost.append(c, l); document.body.append(ghost); return c;
    };
    const swap = (k, was, d) => {
      const say = f => says.find(t => t.dataset.for === f), text = f => texts.find(t => t.dataset.for === f), move = (v, n) => d ? `translateX(${v * d * n}px)` : `translateY(${v * (k ? 1 : -1) * n * .5}px)`;
      // frase: a que sai anda para um lado, a que entra vem do outro, linha a linha; depois desenham-se os sublinhados
      const t0 = d ? 200 : k ? 880 : 240, lines = f => [...say(f).querySelectorAll('.ln')], hold = el => act(el, [{ opacity: 1, visibility: 'visible' }, { opacity: 1, visibility: 'visible' }], 260);
      if (d) { hold(say(was)); lines(was).forEach(l => glide(l, false, move(-1, 32))); }
      else act(ghost.querySelector('.model__lead .is-on'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: move(-1, 32) }], 260, 0, 'ease-in', { fill: 'both' });
      // ao abrir um país, o bloco por baixo da fotografia desenha-se da esquerda para a direita, como as linhas da lista
      const wipe = (el, delay) => { const a = live.get(el); if (a) { a.cancel(); live.delete(el); } act(el, [{ clipPath: 'inset(0 100% -6px 0)', transform: 'translateX(-28px)' }, { clipPath: 'inset(0 0 -6px 0)', transform: 'none' }], 850, delay, BOTH); };
      const kept = k && !d ? lines(k).map((l, i) => wipe(l, 580 + i * 130)) : lines(k).map((l, i) => glide(l, true, move(1, 48), t0 + i * 80));
      if (!kept[0]) say(k).querySelectorAll('strong').forEach((b, i) => act(b, [{ backgroundSize: '0 2px' }, { backgroundSize: '100% 2px' }], 700, t0 + 320 + i * 180));
      if (d) {
        hold(text(was)); glide(text(was).firstElementChild, false, move(-1, 32));
        glide(text(k).firstElementChild, true, move(1, 48), 340);
      } else if (k) {
        act(photo, [{ clipPath: SHUT.t }, { clipPath: FULL }], 800, 180, BOTH);
        act(model.querySelector('.model__info'), [{ clipPath: SHUT.l }, { clipPath: OPEN }], 700, 620, SOFT, { pseudoElement: '::after' });
        wipe(text(k).firstElementChild, 840);
        act(lead, [{ clipPath: SHUT.l }, { clipPath: OPEN }], 950, 960, BOTH, { pseudoElement: '::after' });
        arrows.forEach((b, i) => act(b, [{ opacity: 0, transform: 'translateX(44px) scale(.7)' }, { opacity: 1, transform: 'none' }], 800, 620 + (1 - i) * 110, BOTH));
      } else names.forEach((b, i) => {
        act(b.parentElement, [{ clipPath: SHUT.l }, { clipPath: OPEN }], 750, 200 + i * 90);
        act(b.querySelector('.model__label'), [{ transform: 'translateX(-24px)' }, { transform: 'none' }], 750, 200 + i * 90);
      });
    };
    let pinned = 0;
    const pins = () => { if (trip || !able || !active) { if (active) pinned = setTimeout(pins, 60); return; } model.classList.add('has-pins'); };
    const pick = k => {
      const was = active, change = k !== was, at = f => names.findIndex(n => n.dataset.place === f), d = change && k && was ? Math.sign(at(k) - at(was)) : 0;
      clearTimeout(off); closing = !k && !!was;
      let copy = null;
      if (change) {
        clearTimeout(pinned); model.classList.remove('has-pins'); if (k) pinned = setTimeout(pins, reduce ? 0 : 1500);
        if (!d) { acts.forEach(a => a.cancel()); acts = []; } if (ghost) { ghost.remove(); ghost = null; }
        if (!reduce && !d) copy = leaveCopy();
        if (k) { cover(k); ORDER.forEach(cover); if (!d) photo.replaceChildren(...slides); slide(k, !d); } else if (copy) copy.querySelector('.model__photo').replaceChildren(...slides);
      }
      active = k; over = city = '';
      if (change) {
        model.classList.toggle('has-on', !!k); if (k) { model.dataset.on = k; arrows.forEach(b => b.setAttribute('aria-disabled', !beside(b))); } [...texts, ...says].forEach(t => t.classList.toggle('is-on', t.dataset.for === k));
        // o nome clicado sai da lista: quem navega com o teclado continua no link do país
        if (k && names.includes(document.activeElement)) texts.find(t => t.dataset.for === k).firstElementChild.focus({ preventScroll: true });
      }
      paint();
      if (!change || reduce) return;
      swap(k, was, d);
      if (copy) {
        const g = ghost, stay = { fill: 'both' };
        if (k) [...copy.querySelectorAll('.model__names li:not(.model__all)')].forEach((li, i) => act(li, [{ clipPath: OPEN }, { clipPath: SHUT.r }], 420, i * 60, BOTH, stay));
        else {
          act(copy.querySelector('.model__photo'), [{ clipPath: FULL }, { clipPath: SHUT.b }], 560, 0, BOTH, stay);
          act(copy.querySelector('.model__info'), [{ clipPath: OPEN }, { clipPath: SHUT.r }], 400, 0, BOTH, { ...stay, pseudoElement: '::after' });
          act(g.querySelector('.model__lead'), [{ clipPath: OPEN }, { clipPath: SHUT.r }], 400, 0, BOTH, { ...stay, pseudoElement: '::after' });
          [...copy.querySelectorAll('.model__text, .model__city, .model__nav')].forEach(e => act(e, [{}, { opacity: 0 }], 200, 0, 'ease-out', stay));
        }
        setTimeout(() => { if (ghost === g) ghost = null; g.remove(); }, 750);
      }
    };
    // nos textos o realce sai assim que o rato sai, como nos Group Services; no globo espera um instante, para não piscar ao passar de um país para outro
    let gone = 0;
    const passing = e => e.type === 'pointerenter' ? !halt() : !halt() || (!e.movementX && !e.movementY); // é a página que passa por baixo do rato, não o rato que se mexe: o globo não reage
    const drift = k => { if (k || !over) hover(k); else if (!gone) gone = setTimeout(() => hover(''), 140); };
    const hover = k => { clearTimeout(gone); gone = 0; if (active || k === over || (closing && k)) return; // a afastar, os países não reagem ao rato: só quando o globo parar
      over = k; paint(); };
    // por baixo da fotografia, o nome da cidade apontada toma o lugar de "Discover"; entre dois pins não se volta ao país pelo meio
    const town = model.querySelector('.model__city'); let off = 0;
    const point = c => {
      clearTimeout(off); if (c === city) return;
      const set = () => { if (!active) return; city = c; if (c) { const same = town.textContent === c; town.textContent = c; if (!same && !reduce) town.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.22, .8, .2, 1)' }); } paint(); };
      if (c) set(); else off = setTimeout(set, 140);
    };
    names.forEach(b => {
      b.addEventListener('click', () => pick(b.dataset.place));
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !passing(e)) hover(b.dataset.place); });
      b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !passing(e)) hover(b.dataset.place); });
      b.addEventListener('pointerleave', () => hover(''));
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) hover(b.dataset.place); });
      b.addEventListener('blur', () => hover(''));
    });
    const leave = () => { const b = names.find(n => n.dataset.place === active); pick(''); if (b) b.focus({ preventScroll: true }); };
    back.addEventListener('click', leave);
    // setas: país anterior e seguinte, pela ordem da lista, sem dar a volta: no primeiro e no último país a seta dessa ponta fica desativada
    arrows.forEach(b => b.addEventListener('click', () => { const n = beside(b); if (n) pick(n.dataset.place); }));
    model.addEventListener('keydown', e => { if (e.key === 'Escape' && active) leave(); });
    tags.filter(t => t.dataset.c).forEach(t => { t.addEventListener('pointerenter', () => point(t.textContent)); t.addEventListener('pointerleave', () => point('')); });
    const hit = e => {
      if (!sdf || !C) return ''; const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, [x, y] = ground(sx, sy); if (Math.hypot(sx - C.cx, sy - C.cy) > C.R * CV) return '';
      if (x > 2.2 && x < 3.6 && y > Y(39.23) && y < Y(40.05)) return 'mallorca';
      const i = Math.floor((x + 34) / 60 * 640), j = Math.floor((1 - (y - Y(17.5)) / 60) * 640); if (i < 0 || j < 0 || i > 639 || j > 639) return '';
      const o = (j * 640 + i) * 4; return keys[[0, 1, 2].find(n => sdf[o + n] > 127)] || '';
    };
    // zona livre: tudo na secção menos textos (só as letras, não a caixa à volta), botões, links, pins e fotografias
    const free = e => {
      if (e.target.closest('a, button, .tag, .model__photo, .model__nav')) return false;
      return ![model.querySelector('.h2'), lead.querySelector('.is-on')].some(t => { const r = document.createRange(); r.selectNodeContents(t); return [...r.getClientRects()].some(b => e.clientX > b.left - 4 && e.clientX < b.right + 4 && e.clientY > b.top - 2 && e.clientY < b.bottom + 2); });
    };
    // no mapa, clicar num país aproxima; com um país aberto, clicar em qualquer zona livre da secção volta a mostrar os quatro
    let down = null;
    model.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    model.addEventListener('click', e => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; // arrastar para selecionar texto não conta
      if (active) { if (free(e)) pick(''); } else if (e.target === cv) { const k = hit(e); if (k) pick(k); }
    });
    // o globo só mexe com o rato em cima de um país ou de uma cidade; no resto da secção fica parado
    let again = 0; if (fine && !reduce) model.addEventListener('pointerleave', () => { clearTimeout(again); drift(''); });
    if (fine && !reduce) model.addEventListener('pointermove', e => {
      clearTimeout(again);
      if (passing(e)) { if (e.movementX || e.movementY) again = setTimeout(() => { if (halt()) pointed(e); }, 110); return; } // mexeu-se mesmo no fim do scroll: vê-se outra vez assim que a página para
      pointed(e);
    });
    const pointed = e => {
      const h = e.target === cv ? hit(e) : ''; model.style.cursor = active ? (free(e) ? 'zoom-out' : '') : h ? 'pointer' : ''; const n = e.target.closest('.model__name'); if (n) hover(n.dataset.place); else drift(h);
    };
    let begun = null; const begin = () => begun ||= start().then(weigh).catch(err => { if (gl) console.error(err); stills(); }).then(() => { able = true; cam = aim(''); paint(); });
    model.classList.add('is-live'); size(); paint();
    new ResizeObserver(size).observe(stage); document.fonts.ready.then(size);
    cv.addEventListener('webglcontextlost', stills); document.addEventListener('visibilitychange', () => { clean = false; if (shown && !document.hidden) wake(); });
    // o 3D prepara-se nas pausas: primeiro os mapas, depois a placa gráfica. Quem fica no topo já o encontra pronto; quem desce logo, tem-no assim que a página para em cima dele
    let inView = false; const ready3d = async () => { await idle(140); if (inView) begin(); };
    if (fine) calmDown.then(async () => { await idle(700); await fetched(); do { await new Promise(ok => setTimeout(ok, 150)); await idle(900); } while (!free3d() && !begun); begin(); /* a pausa é obrigatória: sem ela, com uma janela do menu aberta, a página bloqueava */ }).catch(() => {});
    new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; if (inView && !begun) ready3d(); if (shown && inView && !clean) wake(); }, { threshold: .3 }).observe(stage);
  };
  if (model) { if (!simple.matches) globe(); else simple.addEventListener('change', () => globe(), { once: true }); }
})();
