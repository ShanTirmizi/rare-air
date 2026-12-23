// The home screen's motion: one orchestrated intro, a demo card that plays the game
// on its own, and sections that settle in as you scroll. Smooth scrolling via Lenis.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

/** Split the title into letters inside masks, once. */
function splitTitle() {
  const el = document.querySelector<HTMLElement>('.title');
  if (!el || el.dataset.split) return;
  const text = el.textContent ?? '';
  el.dataset.split = '1';
  el.setAttribute('aria-label', text);
  const words = text.split(' ');
  el.replaceChildren(...words.flatMap((word, i) => {
    const w = document.createElement('span');
    w.className = 'word';
    w.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const m = document.createElement('span');
      m.className = 'mask';
      const c = document.createElement('span');
      c.className = 'ch';
      c.textContent = ch;
      m.append(c);
      w.append(m);
    }
    // The space sits between the word boxes, so it survives.
    return i < words.length - 1 ? [w, document.createTextNode(' ')] : [w];
  }));
}

/** The first thing anyone sees. Resolves when it has settled. */
export function introHome(reduced: boolean): Promise<void> {
  splitTitle();
  if (!reduced) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  if (reduced) return Promise.resolve();
  return new Promise(resolve => {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => resolve() });
    tl.from('.title .ch', { yPercent: 115, rotate: 8, duration: 1.4, stagger: 0.06 }, 0.15)
      .from('.lede', { y: 22, autoAlpha: 0, duration: 1.2 }, 0.55)
      // The button has its own CSS transition on transform, so say where it ends up:
      // read off the page, the end point comes back as the start point.
      .fromTo('.today .go, .today-meta, .modes', { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1, stagger: 0.1, clearProps: 'transform' }, 0.75)
      .from('.demo', { y: 36, autoAlpha: 0, scale: 0.97, duration: 1.3 }, 1.0)
      .from('.scroll-cue', { autoAlpha: 0, duration: 1 }, 1.6)
      .from('.bar', { autoAlpha: 0, y: -8, duration: 1 }, 0.3);
  });
}

// ---------------------------------------------------------------- the demo card

const EXAMPLES = [
  { prompt: 'Name a country that borders Germany', answer: 'Luxembourg', band: 'Summit', m: '+1,000 m', cls: 'l4', said: 'About 2 in 100 people say that' },
  { prompt: 'Name a US state that borders South Dakota', answer: 'North Dakota', band: 'Foothills', m: '+100 m', cls: 'l0', said: 'Half of everyone says that' },
  { prompt: 'Name a mountain over 8,000 metres', answer: 'Lhotse', band: 'Death Zone', m: '+750 m', cls: 'l3', said: 'About 6 in 100 people say that' },
  { prompt: 'Name a city in Ohio', answer: 'Dayton', band: 'Snowline', m: '+500 m', cls: 'l2', said: 'About 4 in 100 people say that' },
];

let demo: gsap.core.Timeline | null = null;

export function startDemo() {
  const card = document.querySelector<HTMLElement>('.demo');
  if (!card || demo) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    fill(card, EXAMPLES[0], EXAMPLES[0].answer, true);
    return;
  }
  const tl = gsap.timeline({ repeat: -1 });
  for (const ex of EXAMPLES) {
    const typed = { n: 0 };
    tl.call(() => fill(card, ex, '', false))
      .fromTo(card.querySelector('.demo-q'), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' })
      .to(typed, {
        n: ex.answer.length, duration: ex.answer.length * 0.075, ease: 'none', delay: 0.5,
        onUpdate: () => { card.querySelector('.demo-typed')!.textContent = ex.answer.slice(0, Math.round(typed.n)); },
      })
      .call(() => card.classList.add('sent'), [], '+=0.35')
      .fromTo(card.querySelector('.demo-stamp'), { autoAlpha: 0, scale: 1.6, rotate: -9 }, { autoAlpha: 1, scale: 1, rotate: -3, duration: 0.55, ease: 'back.out(2.4)' }, '+=0.1')
      .fromTo(card.querySelector('.demo-said'), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4 }, '-=0.2')
      .to(card.querySelectorAll('.demo-q, .demo-stamp, .demo-said'), { autoAlpha: 0, duration: 0.35, delay: 2.2 });
  }
  demo = tl;
  // Don't burn cycles when nobody can see it.
  document.addEventListener('visibilitychange', () => (document.hidden ? demo?.pause() : demo?.resume()));
}

export function stopDemo() {
  demo?.pause();
}
export function resumeDemo() {
  demo?.resume();
}

function fill(card: HTMLElement, ex: (typeof EXAMPLES)[number], typed: string, done: boolean) {
  card.classList.toggle('sent', done);
  card.querySelector('.demo-prompt')!.textContent = ex.prompt;
  card.querySelector('.demo-typed')!.textContent = typed;
  const stamp = card.querySelector<HTMLElement>('.demo-stamp')!;
  stamp.className = `demo-stamp ${ex.cls}`;
  stamp.querySelector('b')!.textContent = ex.band;
  stamp.querySelector('span')!.textContent = ex.m;
  card.querySelector('.demo-said')!.textContent = ex.said;
}

// ---------------------------------------------------------------- scroll reveals

let revealed = false;
export function revealOnScroll(reduced: boolean) {
  if (revealed || reduced) return;
  revealed = true;
  gsap.utils.toArray<HTMLElement>('.bandstrip .band').forEach((el, i) => {
    gsap.from(el, { scrollTrigger: { trigger: '.bandstrip', start: 'top 85%' }, y: 30, autoAlpha: 0, duration: 1, ease: 'expo.out', delay: i * 0.07 });
  });
  gsap.from('.bandstrip .fill', { scrollTrigger: { trigger: '.bandstrip', start: 'top 80%' }, scaleY: 0, transformOrigin: 'bottom', duration: 1.4, ease: 'expo.out', stagger: 0.08 });
  gsap.from('.pack', { scrollTrigger: { trigger: '.pack-grid', start: 'top 88%' }, y: 24, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.04 });
  gsap.from('.side > *', { scrollTrigger: { trigger: '.side', start: 'top 88%' }, y: 24, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: 0.1 });
}

export function scrollTop() {
  lenis?.scrollTo(0, { immediate: true });
}
