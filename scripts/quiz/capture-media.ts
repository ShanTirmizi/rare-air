// Records the README's screenshots and gameplay GIFs: drives headless Chrome against
// the local dev server (npm run dev), saves PNGs, and turns screen recordings into
// GIFs with ffmpeg. Output: docs/media/.
//
//   npx tsx scripts/quiz/capture-media.ts [http://localhost:5190]
import puppeteer, { type Page } from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:5190';
const OUT = 'docs/media';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--mute-audio', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });

async function open(width: number, height: number, theme: 'dark' | 'light', mobile = false): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  // A clean player each time: no history, no seen prompts, sound off.
  await page.evaluateOnNewDocument((t: string) => {
    localStorage.clear();
    localStorage.setItem('rare-air:climb', t);
    localStorage.setItem('rare-air:settings', JSON.stringify({ muted: true, tier: 'mixed' }));
  }, theme);
  // Keep these answers out of the players' counts.
  await page.setRequestInterception(true);
  page.on('request', r => (/convex\.cloud/.test(r.url()) ? r.abort() : r.continue()));
  await page.goto(`${BASE}/quiz/`, { waitUntil: 'networkidle0' });
  await sleep(5200); // the intro: title, camera glide, route
  return page;
}

const play = (page: Page, ids: string[]) => page.evaluate((x: string[]) => (window as any).rareAir.play(x), ids);
async function answer(page: Page, text: string, delay = 85) {
  await page.click('#answer');
  await page.type('#answer', text, { delay });
  await sleep(250);
  await page.keyboard.press('Enter');
}
async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('saved', `${OUT}/${name}.png`);
}

/** Record a clip, then make a small, smooth GIF of it. */
async function gif(page: Page, name: string, act: () => Promise<void>, width = 760) {
  const webm = `${OUT}/${name}.webm`;
  if (existsSync(webm)) rmSync(webm);
  const rec = await page.screencast({ path: webm as `${string}.webm` });
  await act();
  await rec.stop();
  // Ordered dithering and a 128-colour palette keep the sky's gradients small.
  const filter = `fps=12,scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-vf', filter, '-loop', '0', `${OUT}/${name}.gif`]);
  rmSync(webm);
  console.log('saved', `${OUT}/${name}.gif`);
}

// ---------------------------------------------------------------- desktop, dark
{
  const page = await open(1440, 900, 'dark');
  await shot(page, 'home');
  await play(page, ['mp-lm-london', 'nbr-de', 'place-mountain-8000', 'place-cities-in-us-ohio', 'forest-amazon', 'mc-screen-eurovision-winners', 'mp-football-england']);
  await sleep(1200);
  await page.type('#answer', 'Battersea Power Statio', { delay: 0 });
  await sleep(300);
  await shot(page, 'prompt');
  await page.$eval('#answer', el => { (el as HTMLInputElement).value = ''; });
  await gif(page, 'climb', async () => {
    await answer(page, 'Battersea Power Station');
    await sleep(4200);
    await page.keyboard.press('Enter');
    await sleep(1500);
    await answer(page, 'Luxembrug');
    await sleep(4200);
  });
  await shot(page, 'result');
  await page.keyboard.press('Enter');
  await sleep(1200);
  // A spelling slip that asks "Did you mean…?"
  await gif(page, 'spelling', async () => {
    await answer(page, 'Kanchenjunga', 70);
    await sleep(3200);
    await page.keyboard.press('Enter');
    await sleep(1300);
    await answer(page, 'Clevland', 90);
    await sleep(3600);
  });
  // Finish the run for the summit report.
  for (const a of ['Brazil', 'Azerbaijan', 'Craven Cottage']) {
    await page.keyboard.press('Enter');
    await sleep(1200);
    await answer(page, a, 0);
    await sleep(2600);
  }
  await page.keyboard.press('Enter');
  await gif(page, 'summit', async () => { await sleep(4200); });
  await shot(page, 'summit');
  await page.close();
}

// ---------------------------------------------------------------- light, and a phone
{
  const page = await open(1440, 900, 'light');
  await shot(page, 'home-light');
  await page.close();
}
{
  const page = await open(390, 844, 'dark', true);
  await shot(page, 'phone-home');
  await play(page, ['place-mountain-8000', 'nbr-de']);
  await sleep(1200);
  await gif(page, 'phone', async () => {
    await answer(page, 'Lhotse', 110);
    await sleep(4000);
  }, 340);
  await shot(page, 'phone-result');
  await page.close();
}

await browser.close();
