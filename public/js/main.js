import { createFog } from './fog.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Sans GSAP, on s'arrête : le script de secours de index.html affiche la page sans animation.
if (!window.gsap || !window.ScrollTrigger) throw new Error('GSAP indisponible');
gsap.registerPlugin(ScrollTrigger);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ==========================================================================
   Défilement fluide
   ========================================================================== */
let lenis = null;
if (!reduced && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
const scrollToEl = (el) => {
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
};

/* ==========================================================================
   Découpage du texte
   ========================================================================== */
function splitChars(el) {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  return [...text].map((ch) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = ch === ' ' ? ' ' : ch;
    el.appendChild(s);
    return s;
  });
}

// Découpe en mots en gardant <em> et <br>. mask=true : chaque mot dans un masque (révélation par le bas).
function splitWords(el, mask = true) {
  const out = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span');
          w.className = 'w';
          if (mask) {
            const inner = document.createElement('span');
            inner.textContent = part;
            w.appendChild(inner);
            out.push(inner);
          } else {
            w.textContent = part;
            out.push(w);
          }
          frag.appendChild(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        walk(n);
      }
    });
  };
  walk(el);
  return out;
}

const heroWords = splitWords($('.hero__title'));
const manifestoWords = splitWords($('[data-words]'), false);
const splitTitles = $$('[data-split]').map((el) => ({ el, words: splitWords(el) }));
const footerChars = splitChars($('.footer__word'));

/* ==========================================================================
   Couronne 3D + buée
   ========================================================================== */
// La couronne (three.js depuis le CDN) se charge en parallèle : le preloader ne l'attend jamais plus de 4 s.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let crown = null;
let introDone = false;
const crownReady = import('./crown.js')
  .then(({ createCrown }) => {
    crown = createCrown($('#crown'), { reduced });
    if (introDone) { crown.setAssembly(1); crown.toHero(0); } // arrivée tardive : directement à sa place
    else crown.setAssembly(progress.p / 100);
  })
  .catch((err) => {
    console.warn('[couronne] 3D indisponible, la page continue sans.', err);
    $('#crown')?.remove();
  });
const hero = $('#hero');
const fog = createFog($('#fog'), { reduced });

window.addEventListener('pointermove', (e) => {
  crown?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { crown?.resize(); fog.resize(); }, 120);
});

/* ==========================================================================
   Preloader
   ========================================================================== */
const loader = $('#loader');
const blade = $('#blade');
const countEl = $('#loaderCount');
const barEl = $('.loader__bar i');
const loaderChars = $$('.loader__word').flatMap(splitChars);
const progress = { p: 0 };

function renderProgress() {
  const v = Math.round(progress.p);
  countEl.textContent = String(v).padStart(3, '0');
  barEl.style.transform = `scaleX(${progress.p / 100})`;
  crown?.setAssembly(progress.p / 100);
}

const fontsReady = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]);
const pageReady = Promise.race([
  new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true }))),
  wait(4000),
]);

async function runLoader() {
  window.__kknStarted = true;
  await fontsReady;
  window.scrollTo(0, 0);
  $('.loader__inner').style.opacity = 1;
  if (reduced) { progress.p = 100; renderProgress(); return; }

  const tl = gsap.timeline();
  tl.from(loaderChars, { yPercent: 115, rotate: 6, duration: 1.3, ease: 'expo.out', stagger: 0.035 }, 0)
    .from('.loader__meta > *', { opacity: 0, y: 14, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, 0.15)
    .to(progress, { p: 86, duration: 2.5, ease: 'power2.inOut', onUpdate: renderProgress }, 0.1);

  await Promise.all([tl.then(), pageReady, Promise.race([crownReady, wait(4000)])]);
  await gsap.to(progress, { p: 100, duration: 0.6, ease: 'power3.out', onUpdate: renderProgress }).then();
}

// La raclette essuie le preloader en diagonale, de gauche à droite.
function paintWipe(p) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const skew = 0.2;
  const top = p * (1 + skew) * W;
  const bottom = top - skew * W;
  loader.style.clipPath = `polygon(${top}px 0, 100% 0, 100% 100%, ${bottom}px 100%)`;
  blade.style.transform = `translate(${(top + bottom) / 2}px, -50%) rotate(${Math.atan2(skew * W, H)}rad)`;
}

function heroIntro() {
  const tl = gsap.timeline();
  tl.from(heroWords, { yPercent: 118, rotate: 5, duration: 1.5, ease: 'expo.out', stagger: 0.07 }, 0)
    .from(['.hero .eyebrow', '.hero__lead', '.hero__ctas > *', '.hero__trust li'], { y: 26, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: 0.07 }, 0.25)
    .from('.nav > *', { y: -24, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.08 }, 0.2)
    .from(['.hero__scroll', '.hero__hint'], { opacity: 0, y: 12, duration: 1, ease: 'power3.out', stagger: 0.1 }, 1.2);
  return tl;
}

function finishLoading() {
  window.scrollTo(0, 0);
  document.body.classList.remove('is-loading');
  loader.remove();
  blade.remove();
  lenis?.start();
  ScrollTrigger.refresh();
}

function exitLoader() {
  introDone = true;
  if (reduced) {
    finishLoading();
    crown?.toHero(0);
    fog.appear();
    return;
  }
  const wipe = { p: 0 };
  const tl = gsap.timeline();
  tl.to('.loader__meta > *', { opacity: 0, y: -16, duration: 0.5, ease: 'power2.in', stagger: 0.04 }, 0);
  if (crown) tl.add(crown.glint(), 0).add(crown.toHero(1.7), 0.45);
  tl.set(blade, { opacity: 1 }, 0.4)
    .to(wipe, { p: 1, duration: 1.5, ease: 'power3.inOut', onUpdate: () => paintWipe(wipe.p) }, 0.4)
    .add(heroIntro(), 1.2)
    .add(finishLoading, 1.95)
    .add(() => fog.appear(), 2.1)
    .add(() => fog.demo(), 4.3);
}

await runLoader();
exitLoader();

/* ==========================================================================
   Navigation, menu, ancres
   ========================================================================== */
const nav = $('#nav');
const mbar = $('#mbar');
let menuOpen = false;
let contactVisible = false;

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    const y = self.scroll();
    nav.classList.toggle('is-scrolled', y > 40);
    nav.classList.toggle('is-hidden', self.direction === 1 && y > 500 && !menuOpen);
    mbar.classList.toggle('is-on', y > window.innerHeight * 0.75 && !contactVisible && !menuOpen);
  },
});
ScrollTrigger.create({
  trigger: '#contact',
  start: 'top 80%',
  end: 'bottom top',
  onToggle(self) { contactVisible = self.isActive; mbar.classList.toggle('is-on', !self.isActive && window.scrollY > window.innerHeight * 0.75); },
});

const burger = $('.nav__burger');
function toggleMenu(force) {
  menuOpen = typeof force === 'boolean' ? force : !menuOpen;
  document.body.classList.toggle('menu-open', menuOpen);
  burger.setAttribute('aria-expanded', String(menuOpen));
  burger.setAttribute('aria-label', menuOpen ? 'Fermer le menu' : 'Ouvrir le menu');
  if (menuOpen) {
    lenis?.stop();
    nav.classList.remove('is-hidden');
    mbar.classList.remove('is-on');
    gsap.fromTo('.menu__links span', { yPercent: 110 }, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.06, delay: 0.25 });
    gsap.fromTo('.menu__foot a', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, delay: 0.5 });
  } else {
    lenis?.start();
  }
}
burger.addEventListener('click', () => toggleMenu());
nav.addEventListener('focusin', () => nav.classList.remove('is-hidden')); // navigation au clavier
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) toggleMenu(false); });

$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = id.length > 1 ? $(id) : null;
    if (!target) return;
    e.preventDefault();
    if (menuOpen) toggleMenu(false);
    scrollToEl(target);
  });
});

/* ==========================================================================
   Hero au défilement
   ========================================================================== */
ScrollTrigger.create({
  trigger: hero,
  start: 'top top',
  end: 'bottom top',
  scrub: true,
  onUpdate: (self) => crown?.setScroll(self.progress),
});
ScrollTrigger.create({
  trigger: hero,
  start: 'top bottom',
  end: 'bottom top',
  onToggle: (self) => { crown?.setActive(self.isActive); fog.setActive(self.isActive); },
});
if (!reduced) {
  gsap.to('.hero__content', { yPercent: -14, opacity: 0.15, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
}

/* ==========================================================================
   Révélations génériques
   ========================================================================== */
if (!reduced) {
  splitTitles.forEach(({ el, words }) => {
    gsap.from(words, { yPercent: 115, rotate: 4, duration: 1.3, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });
  $$('[data-reveal]').forEach((el) => {
    gsap.from(el, { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });
}

/* ---------- Bandeau : vitesse liée au défilement ---------- */
const row = $('.marquee__row');
row.innerHTML += row.innerHTML;
if (!reduced) {
  const loop = gsap.to(row, { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
  const skewTo = gsap.quickTo(row, 'skewX', { duration: 0.6, ease: 'power3' });
  ScrollTrigger.create({
    onUpdate(self) {
      const v = self.getVelocity();
      gsap.to(loop, { timeScale: 1 + Math.min(Math.abs(v) / 250, 6), duration: 0.2, overwrite: true });
      gsap.to(loop, { timeScale: 1, duration: 1.4, delay: 0.25, ease: 'power2.out' });
      skewTo(gsap.utils.clamp(-8, 8, v / -220));
    },
  });
}

/* ---------- Manifeste : les mots s'allument ---------- */
gsap.fromTo(manifestoWords, { opacity: 0.13 }, {
  opacity: 1, ease: 'none', stagger: 0.1,
  scrollTrigger: { trigger: '.manifesto__text', start: 'top 80%', end: 'bottom 55%', scrub: true },
});
gsap.to('.badge > svg:first-child', { rotate: 360, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: true } });

/* ---------- Services : défilement horizontal épinglé (desktop) ---------- */
const mm = gsap.matchMedia();
const track = $('.services__track');
const cards = $$('.card', track);
const progressBar = $('.services__progress i');

mm.add('(min-width: 900px)', () => {
  const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
  const tween = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: '.services',
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: 0.8,
      invalidateOnRefresh: true,
      onUpdate: (self) => { progressBar.style.transform = `scaleX(${self.progress})`; },
    },
  });
  cards.forEach((card) => ScrollTrigger.create({ trigger: card, containerAnimation: tween, start: 'left 92%', onEnter: () => card.classList.add('is-in') }));

  // Au clavier : amener la carte qui reçoit le focus à l'écran en faisant défiler la page, pas la piste.
  const section = $('.services');
  const onFocus = (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    section.scrollLeft = 0;
    const st = tween.scrollTrigger;
    const ratio = Math.min(1, Math.max(0, (card.offsetLeft - window.innerWidth * 0.1) / (distance() || 1)));
    const y = st.start + ratio * (st.end - st.start);
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    window.scrollTo(0, y);
  };
  const lockX = () => { if (section.scrollLeft) section.scrollLeft = 0; };
  track.addEventListener('focusin', onFocus);
  section.addEventListener('scroll', lockX);
  if (!reduced) {
    gsap.from(cards.slice(0, 3), { y: 80, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '.services', start: 'top 70%', once: true } });
  }
  return () => { track.removeEventListener('focusin', onFocus); section.removeEventListener('scroll', lockX); };
});
mm.add('(max-width: 899px)', () => {
  cards.forEach((card) => ScrollTrigger.create({ trigger: card, start: 'top 85%', onEnter: () => card.classList.add('is-in') }));
});

/* ---------- Engagements : cartes empilées ---------- */
const stack = $$('.stack__card');
stack.forEach((card, i) => {
  if (i === stack.length - 1) return;
  const next = stack[i + 1];
  gsap.to(card, {
    scale: 1 - (stack.length - 1 - i) * 0.045,
    '--dim': 0.35,
    ease: 'none',
    scrollTrigger: {
      trigger: next,
      start: 'top bottom',
      end: () => `top ${parseFloat(getComputedStyle(next).top) || 0}px`,
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
});

/* ---------- Méthode : la ligne se trace ---------- */
const steps = $('.method__steps');
gsap.fromTo(steps, { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: steps, start: 'top 75%', end: 'bottom 60%', scrub: true } });
$$('.step').forEach((step) => {
  ScrollTrigger.create({ trigger: step, start: 'top 72%', onEnter: () => step.classList.add('is-on'), onLeaveBack: () => step.classList.remove('is-on') });
});

/* ---------- Footer : le grand mot monte ---------- */
if (!reduced) {
  gsap.from(footerChars, { yPercent: 100, ease: 'none', stagger: 0.05, scrollTrigger: { trigger: '.footer', start: 'top 70%', end: 'bottom bottom', scrub: true } });
}

/* ==========================================================================
   FAQ
   ========================================================================== */
$$('.faq__q').forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq__item');
    const open = item.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
    setTimeout(() => ScrollTrigger.refresh(), 650);
  });
});

/* ==========================================================================
   Formulaire → e-mail pré-rempli
   ========================================================================== */
const form = $('#form');
const formCard = $('.form-card');
const errorEl = $('.form__error');

$$('[data-pick]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = $(`.chips input[value="${btn.dataset.pick}"]`);
    if (input) {
      input.checked = true;
      const chip = input.nextElementSibling;
      chip.classList.remove('is-pulse');
      setTimeout(() => chip.classList.add('is-pulse'), 1400);
    }
    scrollToEl($('#contact'));
  });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const name = String(data.get('name') || '').trim();
  const phone = String(data.get('phone') || '').trim();
  const email = String(data.get('email') || '').trim();
  const message = String(data.get('message') || '').trim();
  const services = data.getAll('services');

  if (!name || (!phone && !email)) {
    errorEl.textContent = 'Indiquez votre nom et au moins un moyen de vous recontacter (téléphone ou e-mail).';
    errorEl.hidden = false;
    return;
  }
  errorEl.hidden = true;

  const lines = [
    `Nom : ${name}`,
    `Profil : ${data.get('type')}`,
    phone && `Téléphone : ${phone}`,
    email && `E-mail : ${email}`,
    services.length && `Services : ${services.join(', ')}`,
    message && `\n${message}`,
  ].filter(Boolean);
  const subject = `Demande de devis — ${name}`;
  window.location.href = `mailto:kayelisknet@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;

  $('.form__done-name').textContent = ` ${name.split(' ')[0]}`;
  formCard.classList.add('is-sent');
  form.inert = true;
  setTimeout(() => $('.form__done h3').focus({ preventScroll: true }), 300);
});
$('#formReset').addEventListener('click', () => {
  form.reset();
  form.inert = false;
  formCard.classList.remove('is-sent');
  $('#f-name').focus({ preventScroll: true });
});

/* ==========================================================================
   Micro-interactions (souris uniquement)
   ========================================================================== */
if (finePointer && !reduced) {
  // Boutons magnétiques
  $$('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.28);
      yTo((e.clientY - r.top - r.height / 2) * 0.4);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  // Cartes : inclinaison 3D + halo qui suit la souris
  cards.forEach((card) => {
    const rx = gsap.quickTo(card, 'rotateX', { duration: 0.7, ease: 'power3' });
    const ry = gsap.quickTo(card, 'rotateY', { duration: 0.7, ease: 'power3' });
    gsap.set(card, { transformPerspective: 900 });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${px * 100}%`);
      card.style.setProperty('--my', `${py * 100}%`);
      ry((px - 0.5) * 9);
      rx(-(py - 0.5) * 9);
    });
    card.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });

  // Curseur
  document.documentElement.classList.add('has-cursor');
  const cursor = $('.cursor');
  const label = $('.cursor__label');
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.45, ease: 'power3' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.45, ease: 'power3' });
  window.addEventListener('pointermove', (e) => {
    cx(e.clientX);
    cy(e.clientY);
    const target = e.target instanceof Element ? e.target.closest('a, button, label, input, textarea, [data-cursor]') : null;
    const text = target?.dataset.cursor || '';
    const heroRect = hero.getBoundingClientRect();
    const inHero = !target && e.clientY < heroRect.bottom;
    cursor.classList.toggle('is-hover', !!target && !text);
    cursor.classList.toggle('is-label', !!text);
    cursor.classList.toggle('is-wipe', inHero);
    if (text) label.textContent = text;
  }, { passive: true });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
}
