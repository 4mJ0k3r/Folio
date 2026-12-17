import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from '@playwright/test';
import { fresh, longProfile } from './fixtures/make-pdf.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = process.env.FOLIO_TEST_URL || 'http://localhost:3000';
const capabilities = await fetch(base + '/api/capabilities', { signal: AbortSignal.timeout(5000) });
assert.equal(capabilities.status, 200, 'Start the Folio app before running the browser suite.');
assert.equal((await capabilities.json()).aiAvailable, false, 'Disable the live AI provider for browser QA. The consent test simulates capability discovery.');
const evidence = process.env.FOLIO_SCREENSHOTS
  ? path.resolve(process.env.FOLIO_SCREENSHOTS) : undefined;
const tmp = await mkdtemp(path.join(os.tmpdir(), 'folio-browser-'));
const engine = { chromium, firefox, webkit }[process.env.FOLIO_BROWSER || 'chromium'];
assert(engine, 'FOLIO_BROWSER must be chromium, firefox or webkit');
const browser = await engine.launch({
  executablePath: process.env.FOLIO_CHROMIUM_PATH,
  ...(engine === chromium ? { args: ['--no-sandbox'] } : {}),
});
let failures = 0;
const statuses = [];
const show = (page, text) => page.getByText(text, { exact: false }).first().waitFor({ state: 'visible' });
const frame = (page) => page.frameLocator('iframe[title]');
const portfolio = (page, name) => frame(page).getByRole('heading', { level: 1, name }).waitFor();
const choose = (page) => page.getByRole('button', {name: /^choose (?:another )?pdf$/i}).first();
const browse = (page) => show(page, /Your resume,/);
const requests = (page, check = () => true) => {
  const result = [];
  page.on('request', request => {
    if (check(request)) result.push(request);
  });
  return result;
};
async function ready(page) {
  await page.goto(base, { waitUntil: 'networkidle' });
  await browse(page);
}
async function upload(page, input) {
  const inputLoc = page.locator('input[type=file]');
  await inputLoc.setInputFiles(input);
}
const example = (file) => path.join(root, 'examples', file);
const payload = (name, buffer, mimeType = 'application/pdf') => ({ name, mimeType, buffer });
async function startOver(page) {
  await page.getByRole('button', { name: /^start over$/i }).click();
  await page.getByRole('button', { name: /clear and start over/i }).click();
}
async function screenshot(page, name, fullPage = false) {
  if (!evidence) return;
  await mkdir(evidence, { recursive: true });
  for (const doc of page.frames()) {
    await doc.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {});
  }
  await page.screenshot({ path: path.join(evidence, name + '.png'), animations: 'disabled', fullPage });
}
async function assertNoXOverflow(locator) {
  const dimensions = await locator.evaluate(el => ({
    w: el.documentElement?.clientWidth || el.clientWidth,
    s: el.documentElement?.scrollWidth || el.scrollWidth,
  }));
  assert(dimensions.s <= dimensions.w + 1, `Horizontal overflow: ${JSON.stringify(dimensions)}`);
}
async function run(label, test, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
    reducedMotion: 'reduce',
    ...options,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(6500);
  try {
    await test(page, context);
    assert.deepEqual(errors, [], 'uncaught browser errors');
    console.log('PASS', label);
    statuses.push({ label, status: 'pass' });
  } catch (error) {
    failures++;
    console.error('FAIL', label, '\n ', error.stack ?? error.message);
    statuses.push({ label, status: 'fail', error: String(error.message).split('\n')[0] });
  } finally {
    await context.close();
  }
}
try {
  await run('T01a/T02a/T07b: live Mira → Start over → Ravi → refresh, desktop evidence', async (page) => {
    // Outputs must derive from the posted PDF, not from injected data.
    await ready(page);
    assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1);
    assert.equal(await page.getByRole('switch', { name: /AI/i }).count(), 0);
    await screenshot(page, 'desktop-upload', true);
    const calls = requests(page, req => req.method() === 'POST' && req.url().endsWith('/api/portfolio'));
    await upload(page, example('mira.pdf'));
    await portfolio(page, 'Mira Sen');
    for (const section of [/projects/i, /experience/i, /skills/i, /education/i, /certifications/i]) {
      assert(await frame(page).getByRole('heading', { level: 2, name: section }).count());
    }
    const iframe = page.locator('iframe[title]');
    assert.match(await iframe.getAttribute('title'), /portfolio/i);
    const sandbox = await iframe.getAttribute('sandbox');
    assert(sandbox !== null && !/allow-same-origin|allow-scripts|allow-top-navigation|allow-forms/.test(sandbox));
    await screenshot(page, 'desktop-portfolio');
    await frame(page).getByRole('link', { name: /^projects$/i }).first().click();
    const previewFrame = page.frames().find(f => f !== page.mainFrame());
    assert(previewFrame);
    await previewFrame.waitForFunction(() => location.hash === '#projects' && document.querySelector('h1')?.textContent?.includes('Mira Sen'));
    assert.equal(await frame(page).getByRole('heading', { level: 1, name: 'Mira Sen' }).count(), 1);
    await screenshot(page, 'desktop-portfolio-projects');
    await startOver(page);
    await browse(page);
    await upload(page, example('ravi.pdf'));
    await portfolio(page, 'Ravi Das');
    assert.equal(calls.length, 2);
    assert.equal(await frame(page).getByRole('heading', { name: /Contact|Education|Projects|Experience/i }).count(), 0);
    assert.equal(await frame(page).getByText('Python', { exact: true }).count(), 1);
    assert.equal(await frame(page).getByText('Mira Sen').count(), 0);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    await screenshot(page, 'desktop-sparse');
    await page.reload({ waitUntil: 'networkidle' });
    await browse(page);
    assert.equal(await page.locator('iframe').count(), 0);
  });

  await run('T01b: closing file chooser leaves ready; dropping two PDFs sends no request', async (page) => {
    await ready(page);
    const calls = requests(page, req => req.method() === 'POST');
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), choose(page).click()]);
    await picker.setFiles([]);
    await browse(page);
    assert.equal(calls.length, 0);
    const dropzone = choose(page).locator('..');
    const dt = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['%PDF-1.7'], 'one.pdf', { type:'application/pdf' }));
      transfer.items.add(new File(['%PDF-1.7'], 'two.pdf', { type:'application/pdf' }));
      return transfer;
    });
    await dropzone.dispatchEvent('drop', { dataTransfer: dt });
    await show(page, /one (non.empty )?PDF|only one|one file/i);
    assert.equal(calls.length, 0);
  });

  await run('T04b/T06a: error recovery and mobile screenshots on the same live app', async (page) => {
    await ready(page);
    await assertNoXOverflow(page.locator('html'));
    await screenshot(page, 'mobile-upload', true);
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/portfolio') && r.request().method() === 'POST'),
      upload(page, payload('broken.pdf', Buffer.from('%PDF-1.7\ncorrupt'))),
    ]);
    assert.equal(response.status(), 422);
    await page.getByRole('alert').waitFor();
    await show(page, /export a fresh|couldn.t read|couldn.t open/i);
    await screenshot(page, 'mobile-error', true);
    await upload(page, example('mira.pdf'));
    await portfolio(page, 'Mira Sen');
    await assertNoXOverflow(page.locator('html'));
    await assertNoXOverflow(frame(page).locator('html'));
    await screenshot(page, 'mobile-portfolio');
    await frame(page).getByRole('link', { name: /^projects$/i }).first().click();
    await page.frames().find(f => f !== page.mainFrame()).waitForFunction(() => location.hash === '#projects' && document.querySelector('h1')?.textContent?.includes('Mira Sen'));
    await screenshot(page, 'mobile-portfolio-projects');
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await run('T01c/T06a/T06b: long names and links, required widths, keyboard focus and CSS 200% zoom', async (page) => {
    await ready(page);
    await page.keyboard.press('Tab');
    assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), 'BODY');
    await upload(page, payload('unseen.pdf', longProfile()));
    const name = /Araminta Josephine Alexandria Magdalena.Winterbourne Park/i;
    await portfolio(page, name);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await assertNoXOverflow(page.locator('html'));
      await assertNoXOverflow(frame(page).locator('html'));
      await portfolio(page, name);
    }
    await page.locator('html').evaluate(el => { el.style.zoom = '2'; });
    assert(await page.getByRole('button', { name: /download html/i }).isVisible());
    await assertNoXOverflow(page.locator('html'));
    await frame(page).locator('html').evaluate(el => { el.style.zoom = '2'; });
    await assertNoXOverflow(frame(page).locator('html'));
  });

  await run('T07a: cancel an in-flight PDF and reject a stale final result', async (page) => {
    await ready(page);
    let release;
    const latch = new Promise(resolve => { release = resolve; });
    let first = true;
    await page.route('**/api/portfolio', async (route) => {
      if (!first) return route.continue();
      first = false;
      await latch;
      await route.continue().catch(() => {});
    });
    await upload(page, example('mira.pdf'));
    await page.getByRole('button', { name: /^cancel$/i }).click();
    await upload(page, example('ravi.pdf'));
    await portfolio(page, 'Ravi Das');
    release();
    await page.waitForTimeout(400);
    await portfolio(page, 'Ravi Das');
    assert.equal(await frame(page).getByText('Mira Sen').count(), 0);
  });

  await run('T07c: dropped connection produces explicit retry then fresh successful result', async (page) => {
    await ready(page);
    let attempts = 0;
    await page.route('**/api/portfolio', (route) => {
      attempts++;
      return attempts === 1 ? route.abort('failed') : route.continue();
    });
    await upload(page, payload('unseen.pdf', fresh()));
    await page.getByRole('alert').waitFor();
    await show(page, /connection|try again|couldn.t build/i);
    assert.equal(attempts, 1);
    await page.getByRole('button', { name: /^retry$|^try again$/i }).click();
    await portfolio(page, 'Nora Vale');
    assert.equal(attempts, 2);
  });

  await run('T08a/T08b: real sample API, byte-exact export, no scripts or remote requests offline', async (page) => {
    await ready(page);
    const rendered = page.waitForResponse(r => r.url().endsWith('/api/render') && r.request().postDataJSON().options.template === 'minimal');
    const [live] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/portfolio') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /try a sample/i }).or(page.getByRole('link', { name: /try a sample/i })).first().click(),
    ]);
    assert.equal(live.status(), 200);
    const liveResult = await live.json();
    assert.equal(liveResult.meta.mode, 'standard');
    await portfolio(page, 'Mira Sen');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /download html/i }).click()]);
    assert.equal(download.suggestedFilename(), 'folio-minimal.html');
    const target = path.join(tmp, 'portfolio.html');
    await download.saveAs(target);
    assert.equal(await readFile(target, 'utf8'), await (await rendered).text());
    const pristine = await browser.newContext({ offline: true, javaScriptEnabled: false, viewport: { width: 1440, height: 1000 } });
    try {
      const offline = await pristine.newPage();
      const remote = requests(offline, request => /^https?:/i.test(request.url()));
      await offline.goto(pathToFileURL(target).href);
      await offline.getByRole('heading', { name: 'Mira Sen' }).waitFor();
      const project = offline.getByRole('link', { name: /^projects$/i }).first();
      await project.click();
      assert.equal(new URL(offline.url()).hash, '#projects');
      assert.equal(await offline.getByRole('button', { name: /download html|start over/i }).count(), 0);
      assert.equal(remote.length, 0);
      await offline.evaluate(() => scrollTo(0, 0));
      await screenshot(offline, 'desktop-export', true);
    } finally {
      await pristine.close();
    }
  });
  await run('T09a: AI UI disclosure closes with Escape, applies to one upload only, and shows fallback', async (page) => {
    await page.route('**/api/capabilities', route => route.fulfill({ json: {
      aiAvailable: true, providerLabel: 'Synthetic QA provider', maxBytes: 5242880, maxPages: 10,
    } }));
    await ready(page);
    const toggle = page.getByRole('switch', { name: /AI.assisted parsing/i });
    await toggle.click();
    const disclosure = page.getByRole('dialog', { name: /use ai for this resume/i });
    await disclosure.getByText('Synthetic QA provider').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await toggle.getAttribute('aria-checked'), 'false');
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'switch');
    await toggle.click();
    await disclosure.getByRole('button', { name: /^use ai$/i }).click();
    assert.equal(await toggle.getAttribute('aria-checked'), 'true');
    const sent = requests(page, request => request.method() === 'POST' && request.url().includes('/api/portfolio'));
    await upload(page, example('mira.pdf'));
    await portfolio(page, 'Mira Sen');
    await show(page, /AI was unavailable/);
    await startOver(page);
    assert.equal(await toggle.getAttribute('aria-checked'), 'false');
    await upload(page, example('ravi.pdf'));
    await portfolio(page, 'Ravi Das');
    assert.equal(sent.length, 2);
    assert.match(sent[0].postData(), /name="ai"\r\n\r\ntrue/);
    assert.match(sent[1].postData(), /name="ai"\r\n\r\nfalse/);
  });
  await run('Motion polish: one-shot entrances, pointer spotlight, and reduced-motion opt-out', async (page, context) => {
    await ready(page);
    const heading = page.locator('.f-hero-intro h1');
    assert.equal(await heading.evaluate(el => getComputedStyle(el).animationName), 'f-land-enter');
    const zone = page.locator('.drop-area');
    const canHover = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
    if (canHover) {
      await zone.hover({ position: { x: 34, y: 38 } });
      const first = await zone.evaluate(el => el.style.getPropertyValue('--spot-x'));
      await zone.hover({ position: { x: 108, y: 45 } });
      const second = await zone.evaluate(el => el.style.getPropertyValue('--spot-x'));
      assert.ok(first && second && first !== second, 'spotlight follows the pointer');
    }
    await upload(page, example('mira.pdf'));
    await portfolio(page, 'Mira Sen');
    await page.getByRole('button',{name:/^Creative Bold/}).click();
    await frame(page).locator('.creative-art span').waitFor();
    assert.equal(await frame(page).locator('.creative-art span').evaluate(el => getComputedStyle(el).animationName), 'poster-in');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await frame(page).locator('.creative-art span').evaluate(el => getComputedStyle(el).animationName), 'none');
    const reduced = await context.newPage();
    await reduced.emulateMedia({ reducedMotion: 'reduce' });
    await ready(reduced);
    assert.equal(await reduced.locator('.f-hero-intro h1').evaluate(el => getComputedStyle(el).animationName), 'none');
    await reduced.close();
  }, { reducedMotion: 'no-preference' });
  await run('Studio: five distinct layouts, editable controls, retained draft and exact private export', async (page) => {
    await ready(page);
    await page.locator('#faq summary').first().click();
    assert.equal(await page.locator('#faq details[open]').count(),1);
    const posts = requests(page, r => r.method()==='POST' && r.url().endsWith('/api/portfolio'));
    await page.getByRole('button',{name:/try a sample/i}).first().click();
    await portfolio(page,'Mira Sen');
    for(const name of ['Minimal','Developer','Creative','Professional','Bento']){
      await page.getByRole('button',{name:new RegExp('^'+name+' ')}).click();
      await frame(page).locator('body[data-template="'+name.toLowerCase()+'"]').waitFor();
      await portfolio(page,'Mira Sen');
      await screenshot(page,'studio-'+name.toLowerCase());
    }
    assert.equal(posts.length,1,'template switches never upload again');
    await page.getByRole('button',{name:/customize portfolio/i}).click();
    await page.getByText('Name & introduction',{exact:true}).click();
    await page.getByRole('textbox',{name:'Name',exact:true}).fill('Mira Sen Edited');
    await portfolio(page,'Mira Sen Edited');
    await page.getByText('Contact & privacy',{exact:true}).click();
    await page.getByRole('checkbox',{name:'Hide email address'}).check();
    await page.getByRole('checkbox',{name:'Show Skills'}).uncheck();
    await page.getByRole('button',{name:'Move Experience up'}).click();
    await page.getByRole('button',{name:'Move Experience up'}).click();
    await page.getByRole('button',{name:'Mobile',exact:true}).click();
    await frame(page).locator('body[data-template=bento]').waitFor();
    assert.ok(await page.locator('iframe').evaluate(el=>el.clientWidth<=390));
    await page.getByRole('button',{name:'Open full-screen preview'}).click();
    await page.getByRole('dialog',{name:'Full-screen portfolio preview'}).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog',{name:'Full-screen portfolio preview'}).waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Back to Folio home'}).click();
    await page.getByRole('button',{name:'Resume editing'}).click();
    await portfolio(page,'Mira Sen Edited');
    assert.match(await frame(page).locator('main').innerText(),/Mira Sen Edited/);
    const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download HTML'}).click()]);
    const bytes=await readFile(await file.path(),'utf8');
    assert.match(bytes,/data-template="bento"/);
    assert.doesNotMatch(bytes,/mailto:|id="skills"/);
    assert.ok(bytes.indexOf('id="experience"') < bytes.indexOf('id="projects"'));
    await screenshot(page,'studio-customized');
    await page.setViewportSize({width:768,height:1000});
    await assertNoXOverflow(page.locator('html'));
    await screenshot(page,'studio-tablet');
  });
} finally {
  await browser.close();
  await rm(tmp, { recursive: true, force: true });
}
console.log(JSON.stringify({ browser: process.env.FOLIO_BROWSER || 'chromium', statuses, passed: statuses.length - failures, failed: failures }, null, 2));
process.exitCode = failures ? 1 : 0;
