(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const TAU = Math.PI * 2;
  const SPRAY = ['#e9e5dc', '#e63946', '#d7ff45', '#9b9790', '#f26b2c'];
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------- элементы ---------- */
  const intro = $('#intro');
  const card = $('#card');
  const openBtn = $('#openBtn');
  const scratchWrap = $('#scratchWrap');
  const canvas = $('#scratch');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const scratchBar = $('#scratchBar');
  const scratchCount = $('#scratchCount');
  const scratchHint = $('#scratchHint');
  const scratchReplay = $('#scratchReplay');
  const reasonCount = $('#reasonCount');
  const reasonsDone = $('#reasonsDone');
  const nameHit = $('#nameHit');
  const heroEgg = $('#heroEgg');
  const couponBtn = $('#couponBtn');
  const couponText = $('#couponText');

  const trailCv = $('#trailCanvas');
  const tctx = trailCv ? trailCv.getContext('2d') : null;
  const brush = $('#brush');
  const confetti = $('#confetti');
  const cctx = confetti ? confetti.getContext('2d') : null;

  let revealed = false;
  let scratchInit = null;

  /* ---------- фон: надписи и живые пятна ---------- */
  const WALL_WORDS = { index: 'ПОЛИНА', gifts: 'ПОДАРКИ', tree: '2027', letter: 'ПИСЬМО', wish: 'ЖЕЛАНИЕ', final: 'ФИНАЛ' };
  (function decorateWall() {
    const wall = $('.wall');
    if (!wall) return;
    const word = WALL_WORDS[document.body.dataset.page] || '';
    if (word) {
      const a = document.createElement('span');
      a.className = 'wall-word w1';
      a.textContent = word;
      a.setAttribute('aria-hidden', 'true');
      const b = document.createElement('span');
      b.className = 'wall-word w2';
      b.textContent = '12 · 12';
      b.setAttribute('aria-hidden', 'true');
      wall.append(a, b);
    }
    const ambient = document.createElement('div');
    ambient.className = 'ambient';
    ambient.setAttribute('aria-hidden', 'true');
    ambient.innerHTML = '<i></i><i></i><i></i>';
    wall.append(ambient);

    const deco = document.createElement('div');
    deco.className = 'bg-deco';
    deco.setAttribute('aria-hidden', 'true');
    const pageWord = WALL_WORDS[document.body.dataset.page] || 'POLINA';
    const items = [
      { c: 'bg-splat', s: 'left:2%;top:20%;--s:150px;--c:var(--red)' },
      { c: 'bg-splat', s: 'right:3%;top:36%;--s:120px;--c:var(--acid)' },
      { c: 'bg-splat', s: 'left:7%;bottom:10%;--s:96px;--c:var(--orange)' },
      { c: 'bg-ring', s: 'right:8%;top:10%;--s:94px;--c:var(--acid)' },
      { c: 'bg-ring', s: 'left:11%;bottom:26%;--s:62px;--c:var(--red)' },
      { c: 'bg-star', t: '✦', s: 'left:3%;top:52%;font-size:74px;transform:rotate(-14deg)' },
      { c: 'bg-star red', t: '✕', s: 'right:4%;top:62%;font-size:58px;transform:rotate(11deg)' },
      { c: 'bg-star orange', t: '✷', s: 'right:12%;top:28%;font-size:44px;transform:rotate(-6deg)' },
      { c: 'bg-arrow', t: '↗', s: 'left:6%;top:72%;font-size:52px;transform:rotate(-8deg)' },
      { c: 'bg-arrow', t: '↙', s: 'right:6%;top:48%;font-size:46px;transform:rotate(7deg)' },
      { c: 'bg-tag acid', t: '12 / 12', s: 'left:2%;top:8%;transform:rotate(-7deg)' },
      { c: 'bg-tag red', t: 'сделано с любовью', s: 'right:2%;bottom:7%;transform:rotate(5deg)' },
      { c: 'bg-tag dark', t: 'сделано на коленке', s: 'left:9%;bottom:4%;transform:rotate(-3deg)' },
      { c: 'bg-tape', s: 'left:0;top:36%;--w:150px;transform:rotate(-11deg)' },
      { c: 'bg-tape', s: 'right:0;bottom:28%;--w:130px;transform:rotate(9deg)' },
      { c: 'bg-word', t: pageWord, s: 'left:50%;top:5%;--fs:120px;transform:translateX(-50%) rotate(-4deg)' }
    ];
    items.forEach((item) => {
      const el = document.createElement('i');
      el.className = item.c;
      if (item.t) el.textContent = item.t;
      el.style.cssText = item.s;
      deco.append(el);
    });
    wall.append(deco);

    if (document.body.dataset.page === 'index') {
      const posters = [
        ['12.12', 'p-red', '4%', '14%', '-8deg'],
        ['POLINA', 'p-outline', '70%', '52%', '6deg'],
        ['МОТЯ', 'p-acid', '7%', '76%', '-4deg']
      ];
      posters.forEach(([text, cls, left, top, rot]) => {
        const p = document.createElement('span');
        p.className = 'wall-poster ' + cls;
        p.textContent = text;
        p.style.left = left;
        p.style.top = top;
        p.style.setProperty('--r', rot);
        p.setAttribute('aria-hidden', 'true');
        wall.append(p);
      });
    }
  })();

  /* ---------- canvas ---------- */
  function sizeCanvas(cv, context) {
    if (!cv || !context) return;
    cv.width = Math.round(window.innerWidth * DPR);
    cv.height = Math.round(window.innerHeight * DPR);
    context.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  sizeCanvas(trailCv, tctx);
  sizeCanvas(confetti, cctx);

  /* ---------- частицы ---------- */
  const spray = [];
  const bits = [];
  let looping = false;

  function ensureLoop() {
    if (looping || reduced) return;
    looping = true;
    requestAnimationFrame(frame);
  }

  function frame() {
    if (tctx) {
      tctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = spray.length - 1; i >= 0; i--) {
        const p = spray[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += .014;
        p.life--;
        tctx.globalAlpha = Math.min(1, p.life / 24);
        tctx.fillStyle = p.color;
        tctx.fillRect(p.x, p.y, p.size, p.size);
        if (p.life <= 0) spray.splice(i, 1);
      }
      tctx.globalAlpha = 1;
    }
    if (cctx) {
      cctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = bits.length - 1; i >= 0; i--) {
        const p = bits[i];
        p.vy += .34;
        p.vx *= .99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life--;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate(p.rot);
        cctx.globalAlpha = Math.min(1, p.life / 40);
        cctx.fillStyle = p.color;
        if (p.shape === 'star') {
          cctx.beginPath();
          for (let k=0;k<10;k++){ const a=(Math.PI/5)*k - Math.PI/2; const r=k%2===0?p.size*0.55:p.size*0.22; cctx.lineTo(Math.cos(a)*r,Math.sin(a)*r); }
          cctx.closePath(); cctx.fill();
        } else if (p.shape === 'spark') {
          cctx.fillRect(-p.size*0.5, -1, p.size, 2.2); cctx.fillRect(-1, -p.size*0.5, 2.2, p.size);
        } else if (p.shape === 'sticker') {
          cctx.beginPath(); cctx.arc(0,0,p.size*0.35,0,Math.PI*2); cctx.fill();
          cctx.strokeStyle = 'rgba(0,0,0,.35)'; cctx.lineWidth = 1; cctx.stroke();
        } else {
          cctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        cctx.restore();
        if (p.life <= 0 || p.y > window.innerHeight + 40) bits.splice(i, 1);
      }
      cctx.globalAlpha = 1;
    }
    if (spray.length || bits.length) requestAnimationFrame(frame);
    else looping = false;
  }

  function emit(x, y, count, power) {
    if (!tctx || reduced) return;
    const n = Math.max(1, Math.round(count * 0.45));
    for (let i = 0; i < n; i++) {
      spray.push({
        x: x + (Math.random() - .5) * 5,
        y: y + (Math.random() - .5) * 5,
        vx: (Math.random() - .5) * power * 0.7,
        vy: (Math.random() - .5) * power * 0.7 - .04,
        size: 0.8 + Math.random() * 1.8,
        life: 18 + Math.random() * 16,
        color: SPRAY[Math.floor(Math.random() * SPRAY.length)]
      });
    }
    ensureLoop();
  }

  function burst(count = 90, origin) {
    if (!cctx) return;
    const rect = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
    const ox = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const oy = rect ? rect.top + rect.height / 2 : window.innerHeight * .4;
    const shapes = ['star','spark','rect','sticker'];
    for (let i = 0; i < count; i++) {
      bits.push({
        x: ox + (Math.random() - .5) * 100,
        y: oy + (Math.random() - .5) * 50,
        vx: (Math.random() - .5) * 14,
        vy: -Math.random() * 12 - 3,
        size: 5 + Math.random() * 9,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - .5) * .28,
        color: SPRAY[Math.floor(Math.random() * SPRAY.length)],
        shape: shapes[Math.floor(Math.random()*shapes.length)],
        life: 100 + Math.random() * 60
      });
    }
    ensureLoop();
  }

  /* ---------- появление блоков ---------- */
  function setupReveal() {
    document.body.classList.add('reveal-ready');
    const all = $$('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      all.forEach((el) => el.classList.add('shown'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('shown');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: .08 });
    all.forEach((el) => io.observe(el));

    // страховка от резких прыжков скролла и full-page скриншотов
    let ticking = false;
    const showVisible = () => {
      all.forEach((el) => {
        if (el.classList.contains('shown')) return;
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * .92 && r.bottom > 0) {
          el.classList.add('shown');
          io.unobserve(el);
        }
      });
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        showVisible();
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    showVisible();

    // последняя страховка: через пару секунд показываем всё, чтобы текст не мог остаться скрытым
    setTimeout(() => {
      all.forEach((el) => {
        el.classList.add('shown');
        io.unobserve(el);
      });
    }, 2600);
  }
  if (!card) setupReveal();

  /* ---------- открытие открытки ---------- */
  if (openBtn) {
    openBtn.addEventListener('click', () => {
      if (intro.classList.contains('starting')) return;
      intro.classList.add('starting');
      burst(90, openBtn);
      setTimeout(() => {
        intro.classList.add('gone');
        setTimeout(() => {
          intro.hidden = true;
          card.hidden = false;
          if (scratchInit) scratchInit();
          setupReveal();
          card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 360);
      }, 420);
    });
  }

  /* загрузка в интро */
  const loadPct = $('.intro-load-pct');
  const loadFill = $('.intro-load-bar i');
  if (loadPct && loadFill) {
    let v = 0;
    const t = setInterval(() => {
      v = Math.min(100, v + 3 + Math.random() * 9);
      loadPct.textContent = Math.floor(v) + '%';
      loadFill.style.width = v + '%';
      if (v >= 100) clearInterval(t);
    }, 110);
  }

  /* ---------- стираемый слой ---------- */
  let drawing = false;
  let lastScratch = null;

  function paintLayer(w, h) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#2b2b2e');
    grad.addColorStop(.55, '#19191b');
    grad.addColorStop(1, '#111113');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * .055})`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 2, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.05)';
    ctx.lineWidth = 2;
    for (let x = -h; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-.035);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(233,229,220,.14)';
    ctx.font = `400 ${Math.min(78, w * .12)}px "Rubik Spray Paint", sans-serif`;
    ctx.fillText('ПОТРИ', 0, Math.min(24, h * .06));
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(233,229,220,.38)';
    ctx.font = '600 14px "Rubik", sans-serif';
    ctx.fillText('П О Т Р И   З Д Е С Ь', w / 2, h / 2 + Math.min(58, h * .18));
  }

  function initScratch() {
    if (!scratchWrap || !canvas || !ctx) return;
    const rect = scratchWrap.getBoundingClientRect();
    canvas.width = Math.round(rect.width * DPR);
    canvas.height = Math.round(rect.height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    paintLayer(rect.width, rect.height);
    revealed = false;
    lastScratch = null;
    moveCount = 0;
    canvas.classList.remove('revealed');
    scratchWrap.classList.remove('done');
    scratchBar.style.width = '0%';
    scratchCount.textContent = '0%';
    scratchHint.textContent = '← потри здесь →';
    scratchReplay.hidden = true;
  }
  scratchInit = initScratch;

  function erase(x, y) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(x, y, 30 + Math.random() * 6, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function scratchAt(e) {
    if (!drawing || revealed || !canvas) return;
    if (e.cancelable) e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (lastScratch) {
      const dx = p.x - lastScratch.x;
      const dy = p.y - lastScratch.y;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 14));
      for (let i = 1; i <= steps; i++) {
        erase(lastScratch.x + dx * i / steps, lastScratch.y + dy * i / steps);
      }
    } else {
      erase(p.x, p.y);
    }
    lastScratch = p;
    moveCount++;
    if (moveCount % 6 === 0) checkProgress();
  }

  let moveCount = 0;
  function checkProgress() {
    if (!canvas || !ctx) return;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0;
    let total = 0;
    for (let i = 3; i < data.length; i += 160) {
      total++;
      if (data[i] < 20) clear++;
    }
    const pct = Math.min(100, Math.round((clear / total) * 100));
    scratchBar.style.width = pct + '%';
    scratchCount.textContent = pct + '%';
    if (pct > 12 && pct < 50) scratchHint.textContent = 'ещё немного...';
    if (pct >= 50) reveal();
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    canvas.classList.add('revealed');
    scratchWrap.classList.add('done');
    scratchBar.style.width = '100%';
    scratchCount.textContent = 'готово';
    scratchReplay.hidden = false;
    burst(26, scratchWrap);
  }

  if (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      drawing = true;
      lastScratch = null;
      if (e.cancelable) e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* синтетические события */ }
      scratchAt(e);
    });
    canvas.addEventListener('pointermove', scratchAt);
    canvas.addEventListener('pointerup', () => { drawing = false; lastScratch = null; checkProgress(); });
    canvas.addEventListener('pointercancel', () => { drawing = false; lastScratch = null; checkProgress(); });
    scratchReplay.addEventListener('click', initScratch);
  }

  /* ---------- пожелания ---------- */
  /* ---------- причины/комплименты (стикеры-открывашки) ---------- */
  (function initReasons(){
    const stickers = $$('.reason-sticker');
    if (!stickers.length) return;
    let opened = 0;
    const update = () => { if (reasonCount) reasonCount.textContent = opened + ' / 6'; };
    update();
    stickers.forEach((btn) => {
      const text = btn.dataset.reason || '';
      const target = $('.rs-text', btn);
      if (target) target.textContent = text;
      btn.addEventListener('click', () => {
        if (btn.classList.contains('open')) return;
        btn.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        opened++;
        update();
        burst(18, btn);
        if (opened === 6 && reasonsDone) {
          reasonsDone.hidden = false;
          burst(70, reasonsDone);
        }
      });
    });
  })();

  /* ---------- модальные окна ---------- */
  let modal = null;
  let lastFocus = null;

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('dialog');
    modal.className = 'gift-modal';
    modal.innerHTML = '<div class="modal-inner"><button class="modal-close" type="button" aria-label="Закрыть">✕</button><span class="modal-tag"></span><h2 class="modal-title"></h2><div class="modal-content"></div><div class="modal-actions"></div></div>';
    document.body.append(modal);
    modal.querySelector('.modal-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    modal.addEventListener('cancel', () => { document.body.classList.remove('modal-open'); });
    modal.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus({ preventScroll: true });
      }
    });
    return modal;
  }

  function closeModal() {
    if (!modal || !modal.open) return;
    modal.close();
    document.body.classList.remove('modal-open');
  }

  function openModal(opts = {}) {
    const d = ensureModal();
    lastFocus = document.activeElement;
    const tag = d.querySelector('.modal-tag');
    const title = d.querySelector('.modal-title');
    const content = d.querySelector('.modal-content');
    const actions = d.querySelector('.modal-actions');

    tag.textContent = opts.tag || '';
    tag.hidden = !opts.tag;
    title.textContent = opts.title || '';
    title.hidden = !opts.title;
    content.innerHTML = '';
    actions.innerHTML = '';

    if (opts.node) content.append(opts.node);
    if (opts.text) {
      const p = document.createElement('p');
      p.className = 'modal-text';
      p.textContent = opts.text;
      content.append(p);
    }

    (opts.actions || []).forEach((action) => {
      const el = action.href ? document.createElement('a') : document.createElement('button');
      if (action.href) el.href = action.href;
      else el.type = 'button';
      el.className = 'page-btn' + (action.dark ? ' dark' : '');
      el.textContent = action.label;
      if (action.onClick) el.addEventListener('click', action.onClick);
      actions.append(el);
    });
    actions.hidden = !actions.children.length;

    document.body.classList.add('modal-open');
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
    d.querySelector('.modal-close').focus({ preventScroll: true });
  }

  function openPaperModal(paper, tag, scene) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-paper';
    Array.from(paper.childNodes).forEach((node) => wrap.append(node.cloneNode(true)));
    wrap.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));

    const coupon = wrap.querySelector('.coupon');
    const couponText = wrap.querySelector('.coupon-text');
    if (coupon && couponText) {
      coupon.addEventListener('click', () => {
        couponText.hidden = false;
        coupon.textContent = 'сбылось ✕';
        burst(90, coupon);
      });
    }

    const pageScene = ({'letter':'letter','wish':'wish','final':'final'})[document.body.dataset.page] || 'letter';
    openModal({ tag, node: wrap, scene: scene || pageScene });
  }

  /* ---------- конверты ---------- */
  $$('.envelope').forEach((envelope) => {
    envelope.addEventListener('click', () => {
      if (envelope.classList.contains('open')) return;
      envelope.classList.add('open');
      const box = envelope.parentElement;
      const reveal = box ? $('.gift-reveal', box) : null;
      const paper = box ? $('.paper', box) : null;
      if (reveal) setTimeout(() => { reveal.hidden = false; }, 520);
      const r = envelope.getBoundingClientRect();
      emit(r.left + r.width / 2, r.top + r.height / 2, 30, 3.2);
      burst(36, envelope);

      const tag = document.body.dataset.page === 'gifts' ? 'подарок' : ($('.kicker') ? $('.kicker').textContent : 'письмо');
      if (paper) {
        setTimeout(() => openPaperModal(paper, tag), 700);
      } else {
        const link = reveal ? $('a.page-btn', reveal) : null;
        const name = box && $('.gift-name', box) ? $('.gift-name', box).textContent : 'письмо';
        const story = envelope.dataset.story || 'Внутри кое-что тёплое. Открывай дальше.';
        const label = link ? (link.textContent || 'открыть').trim() : 'открыть';
        setTimeout(() => openModal({
          tag,
          title: name,
          text: story,
          actions: link ? [{ label, href: link.getAttribute('href') }] : []
        }), 720);
      }
    });
  });

  /* ---------- купон ---------- */
  if (couponBtn && couponText) {
    couponBtn.addEventListener('click', () => {
      couponText.hidden = false;
      couponBtn.textContent = 'сбылось ✕';
      burst(80, couponBtn);
    });
  }

  /* ---------- пасхалка ---------- */
  let taps = 0;
  if (nameHit) {
    nameHit.addEventListener('click', () => {
      nameHit.classList.remove('tap');
      void nameHit.offsetWidth;
      nameHit.classList.add('tap');
      taps++;
      if (taps === 3) {
        taps = 0;
        heroEgg.hidden = false;
        document.body.classList.add('tagged');
        burst(90, nameHit);
        setTimeout(() => document.body.classList.remove('tagged'), 6000);
      }
    });
  }

  /* ---------- 6 миниподарков (3 скретча + 3 стикера) ---------- */
  const MINI = [
    { kind:'scratch', mark:'★', icon:"<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M24 3l4.6 14.4L43 22l-14.4 4.6L24 41l-4.6-14.4L5 22l14.4-4.6z\" fill=\"#d7ff45\" stroke=\"#0c0c0c\" stroke-width=\"2.6\" stroke-linejoin=\"round\"/><path d=\"M38 5v8M34 9h8\" stroke=\"#e63946\" stroke-width=\"2.8\" stroke-linecap=\"round\"/><circle cx=\"9\" cy=\"39\" r=\"3.2\" fill=\"#e63946\" stroke=\"#0c0c0c\" stroke-width=\"2\"/><circle cx=\"41\" cy=\"38\" r=\"2.2\" fill=\"#f26b2c\" stroke=\"#0c0c0c\" stroke-width=\"1.6\"/></svg>", title:'искры', type:'скретч', text:'Ты умеешь делать день ярче одним смс добрым утром.', sticker:'✦' },
    { kind:'sticker', mark:'❤', icon:"<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M24 41C10 31 4 24 4 16 4 9 9 5 14 5c4 0 7.4 2.2 10 5.4C26.6 7.2 30 5 34 5c5 0 10 4 10 11 0 8-6 15-20 25z\" fill=\"#e63946\" stroke=\"#0c0c0c\" stroke-width=\"2.7\" stroke-linejoin=\"round\"/><path d=\"M12 15c1-3 3-4.6 5.5-5\" stroke=\"#fff\" stroke-width=\"2.6\" stroke-linecap=\"round\" opacity=\".7\"/><circle cx=\"35\" cy=\"35\" r=\"2.4\" fill=\"#d7ff45\" stroke=\"#0c0c0c\" stroke-width=\"1.8\"/></svg>", title:'тепло', type:'стикер', text:'Пусть рядом будет больше людей, с которыми спокойно и легко.' },
    { kind:'scratch', mark:'☀', icon:"<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M24 2v6M24 40v6M2 24h6M40 24h6M8 8l4.5 4.5M35.5 35.5L40 40M40 8l-4.5 4.5M12.5 35.5L8 40\" stroke=\"#d7ff45\" stroke-width=\"3.2\" stroke-linecap=\"round\"/><circle cx=\"24\" cy=\"24\" r=\"12\" fill=\"#f26b2c\" stroke=\"#0c0c0c\" stroke-width=\"2.7\"/><circle cx=\"20\" cy=\"21\" r=\"2.4\" fill=\"#f3f0e7\"/><path d=\"M18 29q6 4 12 0\" stroke=\"#0c0c0c\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"/></svg>", title:'свет', type:'скретч', text:'Ты реально свет в конце туннеля.', sticker:'☻' },
    { kind:'sticker', mark:'✿', icon:"<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\" focusable=\"false\"><g stroke=\"#0c0c0c\" stroke-width=\"2.4\"><circle cx=\"24\" cy=\"10\" r=\"7.6\" fill=\"#f3f0e7\"/><circle cx=\"38\" cy=\"24\" r=\"7.6\" fill=\"#f3f0e7\"/><circle cx=\"24\" cy=\"38\" r=\"7.6\" fill=\"#f3f0e7\"/><circle cx=\"10\" cy=\"24\" r=\"7.6\" fill=\"#f3f0e7\"/><circle cx=\"34\" cy=\"14\" r=\"6.6\" fill=\"#e63946\"/><circle cx=\"14\" cy=\"34\" r=\"6.6\" fill=\"#e63946\"/></g><circle cx=\"24\" cy=\"24\" r=\"8\" fill=\"#d7ff45\" stroke=\"#0c0c0c\" stroke-width=\"2.4\"/><circle cx=\"21\" cy=\"22\" r=\"1.8\" fill=\"#0c0c0c\"/><circle cx=\"27\" cy=\"22\" r=\"1.8\" fill=\"#0c0c0c\"/><path d=\"M21 27q3 2.4 6 0\" stroke=\"#0c0c0c\" stroke-width=\"1.8\" fill=\"none\" stroke-linecap=\"round\"/></svg>", title:'улыбка', type:'стикер', text:'Пусть поводов улыбаться будет больше, чем причин сомневаться.' },
    { kind:'scratch', mark:'⚡', icon:"<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M28 3L11 26h9l-3 19 19-26h-9z\" fill=\"#d7ff45\" stroke=\"#0c0c0c\" stroke-width=\"2.7\" stroke-linejoin=\"round\"/><path d=\"M26 9L15 24\" stroke=\"#fff\" stroke-width=\"2.4\" stroke-linecap=\"round\" opacity=\".6\"/><circle cx=\"39\" cy=\"9\" r=\"2.4\" fill=\"#e63946\" stroke=\"#0c0c0c\" stroke-width=\"1.6\"/></svg>", title:'драйв', type:'скретч', text:'В тебе есть то, что другим только снится.', sticker:'★' },
    { kind:'sticker', mark:'✦', icon:"<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M24 24c-2 6-5 11-8 18\" stroke=\"#0c0c0c\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M24 24c-2 6-5 11-8 18\" stroke=\"#d7ff45\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/><g stroke=\"#0c0c0c\" stroke-width=\"2.5\"><path d=\"M24 22c-9-9-9-17-2-17 5 0 6 7 2 17z\" fill=\"#e63946\"/><path d=\"M26 24c9-9 17-9 17-2 0 5-7 6-17 2z\" fill=\"#d7ff45\"/><path d=\"M24 26c9 9 9 17 2 17-5 0-6-7-2-17z\" fill=\"#e63946\"/><path d=\"M22 24c-9 9-17 9-17 2 0-5 7-6 17-2z\" fill=\"#d7ff45\"/></g><circle cx=\"24\" cy=\"24\" r=\"3\" fill=\"#f3f0e7\" stroke=\"#0c0c0c\" stroke-width=\"1.8\"/></svg>", title:'удача', type:'стикер', text:'Пусть нужные вещи складываются вовремя, а хорошие — неожиданно.' }
  ];
  const ACCENTS = ['#d7ff45', '#e63946', '#f26b2c', '#e9e5dc', '#d7ff45', '#e63946'];

  function renderMini() {
    const grid = $('#miniGrid');
    if (!grid) return;
    let opened = 0;
    const total = MINI.length;
    const counter = $('#miniCount');
    const bar = $('#miniBar');
    const bonusBox = $('#miniBonus');
    const sync = () => {
      if (counter) counter.textContent = opened + ' / ' + total;
      if (bar) bar.style.width = (opened / total * 100) + '%';
      if (opened === total && bonusBox) { bonusBox.hidden = false; burst(120, bonusBox); }
    };
    if (counter) counter.textContent = '0 / ' + total;

    MINI.forEach((gift, i) => {
      const item = document.createElement('article');
      item.className = 'mini-card mini-' + gift.kind;
      item.dataset.v = String(i + 1);

      const env = document.createElement('button');
      env.type = 'button';
      env.className = 'mini-envelope kind-' + gift.kind;
      env.style.setProperty('--a', ACCENTS[i % ACCENTS.length]);
      env.setAttribute('aria-label', 'Открыть вкладыш ' + pad(i + 1) + ': ' + gift.title);
      env.innerHTML = '<span class="mini-flap"></span><span class="mini-face"><b>' + pad(i + 1) + '</b><i class="mini-art">' + (gift.icon || gift.mark) + '</i><small class="mini-kind">' + gift.type + '</small></span>';

      const slip = document.createElement('div');
      slip.className = 'mini-slip slip-' + gift.kind;
      slip.hidden = true;

      if (gift.kind === 'sticker') {
        slip.innerHTML = '<span class="mini-slip-tag">' + pad(i + 1) + ' · ' + gift.type + '</span>'
          + '<div class="sticker-reveal"><span class="sticker-big" aria-hidden="true">' + (gift.icon || gift.mark) + '</span><p>' + gift.text + '</p></div>'
          + '<span class="mini-sign">— Мотя</span>';
      } else {
        slip.innerHTML = '<span class="mini-slip-tag">' + pad(i + 1) + ' · ' + gift.type + '</span>'
          + '<div class="mini-scratch" data-scratched="0"><div class="mini-scratch-under"><span class="mini-sticker-pop">' + (gift.icon || gift.sticker) + '</span><p>' + gift.text + '</p></div>'
          + '<div class="mini-scratch-cover"><span>потри здесь</span></div></div>'
          + '<span class="mini-sign">— Мотя</span>';
      }

      let counted = false;
      const countOnce = () => { if (counted) return; counted = true; opened++; sync(); };

      env.addEventListener('click', () => {
        if (env.disabled) return;
        env.classList.add('open');
        env.disabled = true;
        slip.hidden = false;
        const r = env.getBoundingClientRect();
        emit(r.left + r.width / 2, r.top + r.height / 2, 26, 3);
        burst(gift.kind === 'sticker' ? 34 : 18, env);
        if (gift.kind === 'sticker') countOnce();
      });

      if (gift.kind === 'scratch') {
        const cover = slip.querySelector('.mini-scratch-cover');
        const box = slip.querySelector('.mini-scratch');
        let scratches = 0;
        const revealScratch = () => {
          if (!box || box.dataset.scratched === '1') return;
          scratches++;
          cover.style.opacity = String(Math.max(0, 1 - scratches / 6));
          cover.style.transform = 'translate(' + (scratches*2) + 'px,' + (-scratches*1.5) + 'px) rotate(' + (scratches*2) + 'deg)';
          if (scratches >= 6) {
            box.dataset.scratched = '1';
            cover.style.display = 'none';
            box.classList.add('revealed');
            burst(30, box);
            countOnce();
          }
        };
        cover.addEventListener('pointerdown', (e) => { e.preventDefault(); revealScratch(); });
        cover.addEventListener('pointermove', (e) => { if (e.buttons) revealScratch(); });
        cover.addEventListener('click', (e) => { e.preventDefault(); revealScratch(); });
      }

      item.append(env, slip);
      grid.append(item);
    });
  }
  renderMini();

  /* ---------- ёлка ---------- */
  const TREE = [
    { mark: '✦', title: 'снег', text: 'Пусть этот снег оставит тебя там, где тепло.' },
    { mark: '●', title: 'огоньки', text: 'Пусть в жизни всегда будет свет — и не только гирлянд.' },
    { mark: '✕', title: 'музыка', text: 'Пусть будет плейлист на любое настроение. Типа гуфа.' },
    { mark: '▲', title: 'дорога', text: 'Хорошего тебе пути. Он уже есть, главное его найти.' },
    { mark: '♪', title: 'смех', text: 'Пусть будет больше смешного — в том самом хорошем смысле.' },
    { mark: '★', title: 'звезда', text: 'Пусть будет время просто выдохнуть. Без чувства вины.' },
    { mark: '☾', title: 'сон', text: 'Чтобы хватала сна, а не только движа.' },
    { mark: '✚', title: 'сила', text: 'Пусть самые хорошие идеи реально вырастут. .' },
    { mark: '◆', title: 'шанс', text: 'Огромного тебе роста в твои 20 годиков.' },
    { mark: '✿', title: 'дом', text: 'Пусть всегда будет место, где тебя ждут и рады.' },
    { mark: '➜', title: 'движ', text: 'Пусть хватает сил на все планы и энергии на мелочи.' },
    { mark: '✷', title: 'новый год', text: 'С новым годом, Полинчик. ✦' }
  ];

  const PRESENTS = [
    { tag: 'под ёлкой · 01', title: 'Секретный микс', text: 'Тут спрятан маленький сюрприз. Открывай, когда будет настроение.', href: 'game-memory.html', cta: 'открыть сюрприз ↗' },
    { tag: 'под ёлкой · 02', title: 'Лови момент', text: 'Этот подарок не любит ждать. Поймай его.', href: 'game-catch.html', cta: 'открыть сюрприз ↗' },
    { tag: 'под ёлкой · 03', title: 'Собери это', text: 'Кажется, внутри что-то рассыпалось. Соберёшь?', href: 'game-heart.html', cta: 'открыть сюрприз ↗' }
  ];

  const TREE_KEY = 'polina_tree_v1';
  const loadTree = () => { try { return JSON.parse(localStorage.getItem(TREE_KEY) || '[]'); } catch { return []; } };
  const saveTree = (arr) => { try { localStorage.setItem(TREE_KEY, JSON.stringify(arr)); } catch {} };

  function setupTree() {
    const tree = $('#tree');
    if (!tree) return;
    const count = $('#treeCount');
    const slip = $('#treeSlip');
    const empty = $('#treeEmpty');
    const done = $('#treeDone');
    const dots = $('#treeDots');
    const resetBtn = $('#treeReset');
    const ornaments = $$('.ornament', tree);
    const bulbs = $$('.bulb', tree);
    let foundSet = new Set(loadTree().map(Number).filter(n => n>=1 && n<=12));

    const applyFound = (idx, silent) => {
      const btn = ornaments[idx-1];
      const data = TREE[idx-1];
      if (!btn || !data) return;
      btn.classList.add('found');
      btn.disabled = true;
      if (bulbs[idx - 1]) bulbs[idx - 1].classList.add('lit');
      if (dots && dots.children[idx - 1]) dots.children[idx - 1].classList.add('on');
      if (!silent && slip) {
        slip.querySelector('.ts-tag').textContent = pad(idx) + ' · ' + data.title;
        slip.querySelector('p').textContent = data.text;
        slip.hidden = false;
      }
    };

    const sync = (celebrate) => {
      const found = foundSet.size;
      if (count) count.textContent = found + ' / 12';
      if (empty) empty.hidden = found > 0;
      if (found === 12) {
        tree.classList.add('full');
        document.body.classList.add('tree-full');
        if (done) done.hidden = false;
        if (celebrate) { burst(220, tree); setTimeout(() => burst(120, tree), 450); }
      } else {
        tree.classList.remove('full');
        document.body.classList.remove('tree-full');
        if (done) done.hidden = true;
      }
    };

    // restore
    foundSet.forEach((idx) => applyFound(idx, true));
    if (foundSet.size > 0 && slip) {
      const last = Math.max(...[...foundSet]);
      const data = TREE[last-1];
      slip.querySelector('.ts-tag').textContent = pad(last) + ' · ' + data.title;
      slip.querySelector('p').textContent = data.text;
      slip.hidden = false;
    }
    sync(false);

    ornaments.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.i);
        if (foundSet.has(idx)) return;
        foundSet.add(idx);
        saveTree([...foundSet]);
        applyFound(idx, false);
        if (empty) empty.hidden = true;
        const r = btn.getBoundingClientRect();
        emit(r.left + r.width / 2, r.top + r.height / 2, 28, 3);
        burst(18, btn);
        sync(true);
      });
    });

    $$('.present').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = PRESENTS[Number(btn.dataset.present)];
        if (!item) return;
        const r = btn.getBoundingClientRect();
        emit(r.left + r.width / 2, r.top + r.height / 2, 24, 3);
        burst(34, btn);
        openModal({
          tag: item.tag,
          title: item.title,
          text: item.text,
          actions: item.href ? [{ label: item.cta || 'открыть ↗', href: item.href }] : []
        });
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (!confirm('Сбросить прогресс ёлки?')) return;
        foundSet = new Set();
        saveTree([]);
        ornaments.forEach((btn, i) => {
          btn.classList.remove('found');
          btn.disabled = false;
          if (bulbs[i]) bulbs[i].classList.remove('lit');
          if (dots && dots.children[i]) dots.children[i].classList.remove('on');
        });
        if (slip) slip.hidden = true;
        sync(false);
      });
    }
  }
  setupTree();

  /* ---------- share ---------- */
  function initShare(){
    const btns = $$('#shareBtn, #shareBtnFoot, .share-btn');
    if (!btns.length) return;
    const shareData = {
      title: document.title || 'Для Полины',
      text: 'Открытка для Полины ✕',
      url: window.location.href
    };
    const fallbackCopy = async (btn) => {
      const label = $('span', btn) || (btn.childElementCount === 0 ? btn : null);
      const flash = (msg) => {
        if (!label) return;
        const old = label.textContent;
        label.textContent = msg;
        setTimeout(() => { label.textContent = old; }, 1800);
      };
      try {
        await navigator.clipboard.writeText(shareData.url);
        flash('скопировано ✓');
      } catch (_) {
        flash('не получилось');
      }
    };
    btns.forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (navigator.share) {
          try { await navigator.share(shareData); return; } catch (_) { /* cancelled */ }
        }
        fallbackCopy(btn);
      });
    });
  }
  initShare();

  /* ---------- resize ---------- */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      sizeCanvas(trailCv, tctx);
      sizeCanvas(confetti, cctx);
      if (card && !card.hidden && !revealed) initScratch();
    }, 160);
  });
  window.burst = burst;
  window.emit = emit;
})();
