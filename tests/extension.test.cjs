const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const { chromium } = require('playwright-core');

const site = 'https://ome.tv/';
const extension = resolve(__dirname, '../extension');
const fixture = readFileSync(resolve(__dirname, 'fixtures/desktop.html'), 'utf8');
let context;

before(async () => {
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1100, height: 850 },
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
  });
  await context.route('**/*', route => {
    if (route.request().isNavigationRequest() && route.request().url().startsWith(site)) {
      return route.fulfill({ contentType: 'text/html', body: fixture });
    }
    return route.abort();
  });
});

after(async () => { if (context) await context.close(); });

async function newPage(t, path = '') {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(site + path);
  await page.bringToFront();
  if (!path) await page.locator('.launcher').waitFor({ timeout: 4000 });
  return page;
}

function action(page, name) {
  return page.getByRole('button', { name, exact: true });
}

async function open(page) {
  await action(page, 'CountryGate').click();
  await page.getByRole('dialog').waitFor({ timeout: 3000 });
}

async function addCountry(page, code, country) {
  if (await action(page, 'Remove ' + country).count()) return;
  await page.getByLabel('Country name or code').fill(code);
  await action(page, 'Add').click();
  await action(page, 'Remove ' + country).waitFor({ timeout: 3000 });
}

async function arm(page) {
  await open(page);
  await addCountry(page, 'US', 'United States');
  await action(page, 'Resume').click();
  await action(page, 'Pause').waitFor({ timeout: 3000 });
  await action(page, 'Close dashboard').click();
}

async function setState(page, mode, country) {
  await page.evaluate(([state, code]) => window.fixture.state(state, code), [mode, country]);
}

async function viewText(page, id, text) {
  await page.locator('#' + id).filter({ hasText: text }).waitFor({ state: 'attached', timeout: 4500 });
  assert.equal(await page.locator('#' + id).textContent(), text);
}

function clicks(page) {
  return page.evaluate(() => window.fixture.clicks);
}

function noClicks() {
  return { start: 0, stop: 0, next: 0, manualNext: 0 };
}

test('starts paused and never clicks the stopped Start or Stop controls', async t => {
  const page = await newPage(t);
  await open(page);
  await viewText(page, 'cg-mode', 'Auto-skip paused');
  await viewText(page, 'cg-status', 'Waiting for you to start OmeTV');
  assert.equal(await action(page, 'Resume').isDisabled(), true);
  await action(page, 'Close dashboard').click();
  await arm(page);
  await wait(1100);
  assert.deepEqual(await clicks(page), noClicks());
});

test('keeps an allowed country and confirms a single click on localized Next', async t => {
  const page = await newPage(t);
  await arm(page);
  await setState(page, 'connected', 'US');
  await viewText(page, 'cg-kept', '1');
  await wait(850);
  assert.deepEqual(await clicks(page), noClicks());
  await setState(page, 'searching');
  await wait(30);
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-skipped', '1');
  await viewText(page, 'cg-seen', '2');
  await wait(850);
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 1 });

  if (process.env.COUNTRYGATE_PREVIEW) {
    await open(page);
    await page.getByText('Country breakdown', { exact: true }).click();
    await page.getByText('DOM inspector', { exact: true }).click();
    await page.screenshot({ path: process.env.COUNTRYGATE_PREVIEW });
  }
});

test('accepts a delayed country only after agreeing notice and flag are visible', async t => {
  const page = await newPage(t);
  await arm(page);
  await setState(page, 'connected', 'ZZ');
  await wait(1000);
  await viewText(page, 'cg-seen', '0');
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => window.fixture.country('BR', 'US'));
  await wait(1000);
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => window.fixture.country('BR'));
  await viewText(page, 'cg-skipped', '1');
});

test('a changing country or replacement notice cannot reclassify a locked match', async t => {
  const page = await newPage(t);
  await arm(page);
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-status', 'Next queued');
  await page.evaluate(() => window.fixture.country('MX'));
  await viewText(page, 'cg-status', 'Waiting for a verified match change');
  await setState(page, 'connected', 'BR');
  await wait(1050);
  assert.deepEqual(await clicks(page), noClicks());
  await viewText(page, 'cg-seen', '1');
});

test('blocks Start, disabled and duplicate Next, replaced controls, and covered targets', async t => {
  const page = await newPage(t);
  await arm(page);
  await page.evaluate(() => {
    window.fixture.state('connected', 'BR');
    const label = document.querySelector('.start-button .tr');
    label.dataset.tr = 'start';
    label.dataset.trId = '1232';
  });
  await viewText(page, 'cg-status', 'Waiting for a verified Next control');
  await wait(750);
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => {
    const primary = document.querySelector('.start-button');
    const label = primary.querySelector('.tr');
    label.dataset.tr = 'next';
    label.dataset.trId = '1235';
    primary.classList.add('disabled');
  });
  await wait(750);
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => {
    const primary = document.querySelector('.start-button');
    primary.classList.remove('disabled');
    const duplicate = primary.cloneNode(true);
    duplicate.id = 'duplicate';
    primary.after(duplicate);
  });
  await wait(750);
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => {
    document.querySelector('#duplicate').remove();
    const popup = document.createElement('div');
    popup.className = 'popup';
    document.querySelector('#roulette').append(popup);
  });
  await wait(750);
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => document.querySelector('.popup').remove());
  await viewText(page, 'cg-status', 'Next queued');
  await page.evaluate(() => {
    const primary = document.querySelector('.start-button');
    const replacement = primary.cloneNode(true);
    replacement.querySelector('.tr').removeAttribute('data-tr-id');
    primary.replaceWith(replacement);
  });
  await wait(800);
  assert.deepEqual(await clicks(page), noClicks());
});

test('a fake connection notice in an incoming chat row cannot trigger filtering', async t => {
  const page = await newPage(t);
  await arm(page);
  await page.evaluate(() => {
    window.fixture.state('connected', 'BR');
    const notice = document.querySelector('.connection-established-message');
    notice.classList.replace('system', 'in');
  });
  await viewText(page, 'cg-status', 'Waiting for a verified country');
  await wait(1050);
  assert.deepEqual(await clicks(page), noClicks());
});

test('does not click while the dashboard is open or after Pause', async t => {
  const page = await newPage(t);
  await arm(page);
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-status', 'Next queued');
  await open(page);
  await viewText(page, 'cg-status', 'Close the dashboard to continue');
  await wait(800);
  assert.deepEqual(await clicks(page), noClicks());
  await action(page, 'Pause').click();
  await viewText(page, 'cg-mode', 'Auto-skip paused');
  await action(page, 'Close dashboard').click();
  await wait(800);
  assert.deepEqual(await clicks(page), noClicks());
});

test('honors a trusted manual Next while an automatic click is queued', async t => {
  const page = await newPage(t);
  await arm(page);
  await page.evaluate(() => window.fixture.setAdvance(false));
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-status', 'Next queued');
  await page.locator('.start-button').click();
  await viewText(page, 'cg-status', 'Under manual control');
  await wait(1100);
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 1, manualNext: 1 });
  await viewText(page, 'cg-skipped', '0');
});

test('an unconfirmed click pauses and never retries that match after Resume', async t => {
  const page = await newPage(t);
  await arm(page);
  await page.evaluate(() => window.fixture.setAdvance(false));
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-status', 'Waiting for OmeTV to advance');
  await viewText(page, 'cg-mode', 'Auto-skip paused');
  assert.match(await page.locator('#cg-notice').textContent(), /without a confirmed search/);
  await open(page);
  await action(page, 'Resume').click();
  await action(page, 'Pause').waitFor({ timeout: 3000 });
  await action(page, 'Close dashboard').click();
  await wait(1000);
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 1 });
  await viewText(page, 'cg-skipped', '0');
});

test('recognizes successive same-country matches only with a searching boundary', async t => {
  const page = await newPage(t);
  await arm(page);
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-skipped', '1');
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-skipped', '2');
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 2 });
});

test('continues beyond ten confirmed skips as in 3.0.1', async t => {
  const page = await newPage(t);
  await arm(page);
  for (let index = 1; index <= 10; index++) {
    await setState(page, 'connected', 'BR');
    await viewText(page, 'cg-skipped', String(index));
  }
  await viewText(page, 'cg-mode', 'Auto-skip active');
  await setState(page, 'connected', 'BR');
  await viewText(page, 'cg-skipped', '11');
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 11 });
});

test('persists settings, shares allowlist changes across tabs, and resets tab activity', async t => {
  const page = await newPage(t);
  await arm(page);
  await open(page);
  await addCountry(page, 'GB', 'United Kingdom');
  await page.getByText('DOM inspector', { exact: true }).click();
  await page.getByLabel('Record session debug log').check();
  await page.reload();
  await open(page);
  await action(page, 'Remove United Kingdom').waitFor({ timeout: 3000 });
  await viewText(page, 'cg-mode', 'Auto-skip paused');
  await page.getByText('DOM inspector', { exact: true }).click();
  assert.equal(await page.getByLabel('Record session debug log').isChecked(), true);
  const secondPage = await newPage(t);
  await open(secondPage);
  await action(secondPage, 'Remove United Kingdom').click();
  await action(page, 'Remove United Kingdom').waitFor({ state: 'detached', timeout: 3000 });
});

test('Right Shift opens and closes the dashboard, and ignores chords and site inputs', async t => {
  const page = await newPage(t);
  await page.keyboard.press('ShiftLeft');
  assert.equal(await page.getByRole('dialog').count(), 0);
  await page.keyboard.press('ShiftRight+KeyA');
  assert.equal(await page.getByRole('dialog').count(), 0);
  await page.getByLabel('Site chat').focus();
  await page.keyboard.press('ShiftRight');
  assert.equal(await page.getByRole('dialog').count(), 0);
  await page.getByLabel('Site chat').blur();
  await page.keyboard.press('ShiftRight');
  await page.getByRole('dialog').waitFor({ timeout: 3000 });
  await page.keyboard.press('ShiftRight');
  await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 3000 });
});

test('stays off on other OmeTV paths', async t => {
  const page = await newPage(t, 'faq/');
  await page.keyboard.press('ShiftRight');
  await wait(300);
  assert.equal(await page.locator('.launcher').count(), 0);
});

test('saves skip delay across tabs and reloads, and Instant still verifies country', async t => {
  const page = await newPage(t);
  await open(page);
  const delay = page.getByRole('slider', { name: 'Skip delay' });
  await viewText(page, 'cg-delay-value', '650 ms');
  const secondPage = await newPage(t);
  await open(secondPage);
  await page.bringToFront();
  await delay.press('End');
  await viewText(secondPage, 'cg-delay-value', '3000 ms');
  await delay.press('ArrowLeft');
  await viewText(secondPage, 'cg-delay-value', '2950 ms');
  await delay.press('Home');
  await viewText(secondPage, 'cg-delay-value', 'Instant');

  await page.reload();
  await arm(page);
  assert.equal(await page.locator('#cg-delay').getAttribute('aria-valuetext'), 'Instant');
  await setState(page, 'connected', 'ZZ');
  await viewText(page, 'cg-status', 'Waiting for a verified country');
  await wait(350);
  assert.deepEqual(await clicks(page), noClicks());
  await page.evaluate(() => window.fixture.country('BR'));
  await viewText(page, 'cg-skipped', '1');
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 1 });
});

test('early decision overlaps delay, respects disabled Next and rechecks changed country', async t => {
  const page = await newPage(t);
  await arm(page);
  await setState(page, 'searching');
  await page.evaluate(() => {
    document.querySelector('.chat__messages').__reactInternalInstance$fixture = {
      return: { stateNode: { props: { rouletteState: 'searching', interlocutor: { Country: 'BR' } } } }
    };
  });
  await viewText(page, 'cg-status', 'Incoming skip queued');
  await wait(700);
  assert.deepEqual(await clicks(page), noClicks());
  await setState(page, 'connected', 'US');
  await viewText(page, 'cg-status', 'Country allowed');
  await wait(700);
  assert.deepEqual(await clicks(page), noClicks());
  await setState(page, 'searching');
  await viewText(page, 'cg-status', 'Incoming skip queued');
  await wait(700);
  await setState(page, 'connected', 'BR');
  await wait(150);
  assert.deepEqual(await clicks(page), { ...noClicks(), next: 1 });
});
