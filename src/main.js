import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
const SCRAMBLE_CHARS = '#%@=+*x:-.'; /* webfont-safe glyphs only */

const PROJECTS = [
  { name: 'chat_app', codename: 'PARTY LINE', desc: 'A Slack-grade realtime chat: channels, presence, and ActionCable doing the heavy lifting.' },
  { name: 'quote-editor', codename: 'HOT WIRE', desc: 'Quote editing on Rails 7 + Turbo Streams. Zero SPA weight, all of the speed.' },
  { name: 'twilio-auth', codename: 'VERIFIED CALLER', desc: 'SMS one-time codes before you can sign in. Trust, but verify.' },
  { name: 'discord-steam-library-bot', codename: 'SWITCHBOARD BOT', desc: 'Wires a Steam game library into Discord chat commands.' },
  { name: 'wes-bos-advanced-react', codename: 'LONG DISTANCE', desc: "Wes Bos's Advanced React course, built end to end: Next, Apollo, GraphQL & TypeScript e-commerce." },
  { name: 'favorite-flix', codename: 'PICTURE LINE', desc: 'Search the Movie Database, keep the ones worth rewatching.' },
];

/* == GEM (async chunk — content paints before Three.js arrives) ============ */
const gemMount = document.getElementById('gem-mount');
import('./gem.js')
  .then(({ createAsciiGem, mountFallback }) => {
    if (reduced) mountFallback(gemMount);
    else createAsciiGem(gemMount, { coarse });
  })
  .catch(() => {
    // chunk failed to load: the hero stays text-only rather than half-broken
    gemMount.style.display = 'none';
  });

/* == BOOT SEQUENCE =========================================================== */
function runBoot(onDone) {
  clearTimeout(window.__bootFailsafe); // JS arrived; the no-JS escape hatch stands down
  const boot = document.getElementById('boot');
  const lines = boot.querySelectorAll('.boot__line');
  const beam = boot.querySelector('.boot__beam');

  const tl = gsap.timeline({
    onComplete() {
      try { sessionStorage.setItem('steven-booted', '1'); } catch (e) {}
      document.documentElement.classList.remove('boot-pending');
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('wheel', skip);
      onDone();
    },
  });

  tl.to(lines, { opacity: 1, duration: 0.04, stagger: 0.16, ease: 'none' })
    .to({}, { duration: 0.55 }) // hold on "$ man steven"
    .to(beam, { scaleX: 1, duration: 0.3, ease: 'expo.inOut' })
    .to(boot, { opacity: 0, duration: 0.28, ease: 'power2.in' }, '+=0.05');

  function skip() { tl.progress(1); }
  window.addEventListener('keydown', skip);
  window.addEventListener('pointerdown', skip);
  window.addEventListener('wheel', skip, { passive: true });
}

/* == HERO ENTRANCE ============================================================ */
/* prepareHero() pre-sets the hidden from-states; called BEFORE the boot overlay
   fades so the hero never flashes fully-formed and then replays. */
let heroChars = null;

function prepareHero() {
  const word = document.querySelector('.hero__title-word');
  heroChars = word.textContent.split('').map((ch) => {
    const s = document.createElement('span');
    s.className = 'char';
    s.textContent = ch;
    return s;
  });
  word.textContent = '';
  heroChars.forEach((c) => word.appendChild(c));

  gsap.set('.masthead__rule:not(.masthead__rule--footer)', { scaleX: 0 });
  gsap.set('.masthead__row:not(.masthead__row--footer), .mannav', { opacity: 0 });
  gsap.set(heroChars, { yPercent: 115 });
  gsap.set('.hero__title-sec', { opacity: 0, scale: 1.6 });
  gsap.set('.hero__whatis', { opacity: 0 });
  gsap.set('.manblock .manhead, .hero__synopsis > span, .hero__meta', { opacity: 0, y: 8 });
  gsap.set('#gem-mount, .hero__scrollcue', { opacity: 0 });
}

function heroIntro() {
  const whatis = document.getElementById('hero-whatis');
  const whatisText = whatis.textContent.trim().replace(/\s+/g, ' ');

  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

  tl.to('.masthead__rule:not(.masthead__rule--footer)', { scaleX: 1, duration: 0.8, ease: 'expo.inOut' })
    .to('.masthead__row:not(.masthead__row--footer), .mannav', { opacity: 1, duration: 0.5, stagger: 0.1 }, '-=0.3')
    .to(heroChars, { yPercent: 0, duration: 0.9, stagger: 0.05 }, '-=0.35')
    .to('.hero__title-sec', { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(2)' }, '-=0.4')
    .set('.hero__whatis', { opacity: 1 }, '-=0.55')
    .to(whatis, { duration: 1.1, scrambleText: { text: whatisText, chars: SCRAMBLE_CHARS, speed: 0.6 } }, '<')
    .to('.manblock .manhead, .hero__synopsis > span, .hero__meta', { opacity: 1, y: 0, duration: 0.4, stagger: 0.05 }, '-=0.9')
    .to('#gem-mount', { keyframes: { opacity: [0, 1, 0.35, 1] }, duration: 0.7, ease: 'none' }, '-=1.1')
    .to('.hero__scrollcue', { opacity: 1, duration: 0.6 }, '-=0.2');
}

/* == TRUNK LINE + STATUS BAR ================================================== */
function initScrollChrome() {
  const pulse = document.getElementById('trunk-pulse');
  const pos = document.getElementById('status-pos');
  let lastPct = -1;

  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate(self) {
      const y = self.progress * (window.innerHeight - 30);
      pulse.style.transform = `translateY(${y}px)`;
      const pct = Math.round(self.progress * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        pos.textContent = pct >= 100 ? '(END)' : `${pct}%`; // like less(1)
      }
    },
  });

  // jack pings when a section heading crosses the viewport
  document.querySelectorAll('[data-jack]').forEach((head) => {
    ScrollTrigger.create({
      trigger: head,
      start: 'top 70%',
      onEnter: () => head.classList.add('is-lit'),
      onLeaveBack: () => head.classList.remove('is-lit'),
    });
  });
}

/* == SCROLL REVEALS =========================================================== */
function initReveals() {
  const els = gsap.utils.toArray('.reveal');
  if (reduced) {
    gsap.set(els, { opacity: 1, y: 0 });
    return;
  }
  ScrollTrigger.batch(els, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.75, stagger: 0.09, ease: 'power3.out' }),
  });
}

/* == REPO COUNTER ============================================================= */
function initCounter() {
  const el = document.getElementById('repo-counter');
  const target = parseInt(el.dataset.count, 10);
  if (reduced) { el.textContent = target; return; }
  const obj = { val: 0 };
  ScrollTrigger.create({
    trigger: el,
    start: 'top 85%',
    once: true,
    onEnter: () =>
      gsap.to(obj, {
        val: target,
        duration: 1.6,
        ease: 'power2.out',
        snap: { val: 1 },
        onUpdate: () => { el.textContent = obj.val; },
      }),
  });
}

/* == ENVIRONMENT GAUGES ======================================================= */
function initGauges() {
  const TOTAL = window.innerWidth < 380 ? 16 : 22;
  document.querySelectorAll('.gauge').forEach((gauge) => {
    const value = parseInt(gauge.dataset.value, 10);
    const max = parseInt(gauge.dataset.max, 10);
    const filled = Math.max(1, Math.round((value / max) * TOTAL));
    const fill = gauge.querySelector('.gauge__fill');
    const count = gauge.querySelector('.gauge__count');
    const countTarget = parseInt(count.textContent, 10);

    const rest = document.createElement('span');
    rest.className = 'gauge__rest';
    fill.after(rest);

    const render = (k) => {
      // webfont-safe glyphs: block chars aren't in Fragment Mono
      fill.textContent = '#'.repeat(k);
      rest.textContent = '·'.repeat(TOTAL - k);
    };

    if (reduced) { render(filled); return; }
    render(0);
    count.textContent = '0';

    const obj = { k: 0, c: 0 };
    ScrollTrigger.create({
      trigger: gauge,
      start: 'top 88%',
      once: true,
      onEnter: () =>
        gsap.to(obj, {
          k: filled,
          c: countTarget,
          duration: 1.1,
          ease: `steps(${filled})`, // character-by-character, never smooth
          onUpdate: () => {
            render(Math.round(obj.k));
            count.textContent = Math.round(obj.c);
          },
        }),
    });
  });
}

/* == VELOCITY TICKER ========================================================== */
function initTicker() {
  const inner = document.getElementById('ticker-inner');
  if (reduced) return;

  const loop = gsap.to(inner, { xPercent: -50, ease: 'none', duration: 36, repeat: -1 });
  const skewTo = gsap.quickTo(inner, 'skewX', { duration: 0.3, ease: 'power2.out' });
  const clampSkew = gsap.utils.clamp(-6, 6);
  const state = { ts: 1 };
  let settle;
  let skewRelease;

  // only animate while the ticker is actually on screen
  ScrollTrigger.create({
    trigger: '.ticker',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => (self.isActive ? loop.play() : loop.pause()),
  });

  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate(self) {
      const vel = self.getVelocity();
      const speed = 1 + Math.min(Math.abs(vel) / 350, 5);
      if (speed > state.ts) {
        state.ts = speed;
        loop.timeScale(state.ts);
      }
      skewTo(clampSkew(vel / 400));
      if (settle) settle.kill();
      settle = gsap.to(state, {
        ts: 1,
        duration: 1.5,
        ease: 'power2.out',
        onUpdate: () => loop.timeScale(state.ts),
      });
      if (skewRelease) skewRelease.kill();
      skewRelease = gsap.delayedCall(0.15, () => skewTo(0));
    },
  });
}

/* == BIN/ — PROJECT SELECTOR ================================================== */
function initBin() {
  const rows = gsap.utils.toArray('.bin-row');
  const codenameEl = document.getElementById('bin-codename');
  const descEl = document.getElementById('bin-desc');
  const manEl = document.getElementById('bin-man');
  const pagerEl = document.getElementById('bin-pager');
  let active = -1;

  // inline codename + description inside each row (shown on mobile via CSS)
  rows.forEach((row, i) => {
    const p = PROJECTS[i];
    const a = row.querySelector('a');
    const inline = document.createElement('span');
    inline.className = 'bin-row__desc-inline';
    inline.innerHTML = `<span class="bin-row__codename-inline">${p.codename}</span> — ${p.desc}`;
    a.appendChild(inline);
  });

  function setActive(i, scramble) {
    if (i === active) return;
    active = i;
    const p = PROJECTS[i];
    rows.forEach((row, j) => row.classList.toggle('is-active', j === i));

    const manLink = manEl.querySelector('a');
    manLink.href = `https://github.com/storrence88/${p.name}`;
    manLink.textContent = `$ man 1 ${p.name}`;

    if (scramble && !reduced) {
      gsap.to(codenameEl, { duration: 0.5, scrambleText: { text: p.codename, chars: SCRAMBLE_CHARS, speed: 0.9 } });
      gsap.fromTo(descEl, { opacity: 0.2 }, { opacity: 1, duration: 0.45, onStart: () => { descEl.textContent = p.desc; } });
    } else {
      codenameEl.textContent = p.codename;
      descEl.textContent = p.desc;
    }
  }

  setActive(0, false);

  const mm = gsap.matchMedia();

  mm.add('(min-width: 768px)', () => {
    if (reduced) {
      // no pin: rows highlight as they pass mid-viewport
      const triggers = rows.map((row, i) =>
        ScrollTrigger.create({ trigger: row, start: 'top 60%', end: 'bottom 60%', onEnter: () => setActive(i, false), onEnterBack: () => setActive(i, false) })
      );
      return () => triggers.forEach((t) => t.kill());
    }

    const st = ScrollTrigger.create({
      trigger: '#bin-stage',
      start: 'center 52%',
      end: '+=220%',
      pin: true,
      scrub: 0.5,
      snap: { snapTo: 1 / (rows.length - 1), duration: 0.3, ease: 'power1.inOut' },
      onUpdate(self) {
        setActive(Math.round(self.progress * (rows.length - 1)), true);
        pagerEl.textContent = `: ${Math.round(17 + self.progress * 83)}%`;
      },
    });
    return () => st.kill();
  });

  // hover steals the selection too (desktop, mouse only)
  if (!coarse) {
    rows.forEach((row, i) => {
      row.addEventListener('mouseenter', () => setActive(i, true));
    });
  }

  // keyboard focus drives the detail panel exactly like hover
  rows.forEach((row, i) => {
    row.addEventListener('focusin', () => setActive(i, false));
  });
}

/* == LOGOUT TYPING ============================================================ */
function initLogout() {
  const cmdEl = document.getElementById('logout-cmd');
  const byeEl = document.getElementById('logout-bye');
  const CMD = 'exit';
  const BYE = 'logout\nConnection to steven closed.';
  byeEl.style.whiteSpace = 'pre-line';

  if (reduced) {
    cmdEl.textContent = `$ ${CMD}`;
    byeEl.textContent = BYE;
    return;
  }

  ScrollTrigger.create({
    trigger: '#logout',
    start: 'top 92%',
    once: true,
    onEnter: () => {
      const tl = gsap.timeline();
      CMD.split('').forEach((ch, i) => {
        tl.to({}, { duration: 0.09 + Math.random() * 0.08, onComplete: () => { cmdEl.textContent += ch; } });
      });
      tl.to({}, { duration: 0.5 })
        .to({}, { duration: 0.01, onComplete: () => { byeEl.textContent = 'logout'; } })
        .to({}, { duration: 0.45, onComplete: () => { byeEl.textContent = BYE; } });
    },
  });
}

/* == GO ======================================================================= */
initScrollChrome();
initReveals();
initCounter();
initGauges();
initTicker();
initBin();
initLogout();

if (document.documentElement.classList.contains('boot-pending')) {
  prepareHero(); // hide the hero before the overlay lifts — no flash, no replay
  runBoot(heroIntro);
} else if (!reduced) {
  prepareHero();
  heroIntro();
}

// refresh after fonts settle so pin distances are exact
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
