// Optional browser integration check. See docs/team-dashboards/README.md.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openRepository } = require('./sqlite');
const { seed } = require('./seed');
const { start } = require('./local');
const { host, port } = require('./config');
const url = 'http://' + host + ':' + (port + 1) + '/workspace/technical';

async function tabTo(page, target) {
  await target.waitFor();
  for (let i = 0; i < 90; i++) {
    if (await target.evaluate((el) => document.activeElement === el)) {
      assert.notEqual(await target.evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw Error('Tab could not reach ' + target);
}
async function press(page, target) {
  await tabTo(page, target);
  await page.keyboard.press('Enter');
}
const button = (root, name) => root.getByRole('button', { name, exact: true });
const dialog = (page) => page.locator('dialog[open]');
async function enter(page, name, value) {
  await tabTo(page, page.locator('[name="' + name + '"]'));
  await page.keyboard.type(value);
}
async function confirm(page, name) {
  await press(page, button(dialog(page), name));
  await dialog(page).waitFor({ state: 'hidden' });
}
async function action(page, name) {
  await press(page, button(page, name));
  await confirm(page, name);
}
async function submit(page, revision) {
  await press(page, button(page, revision ? 'Resubmit work' : 'Submit work'));
  await enter(page, 'notes', revision ? 'Added versions' : 'Lab machines checked');
  await enter(page, 'evidence', 'https://example.org/check/' + (revision ? 2 : 1));
  await tabTo(page, page.locator('[name=test]'));
  await page.keyboard.press('ArrowDown');
  await enter(page, 'testNotes', 'Manual check in lab');
  await confirm(page, 'Submit for review');
}

async function check() {
  const dir = mkdtempSync(join(tmpdir(), 'technical-keyboard-'));
  const file = join(dir, 'browser.sqlite');
  const repo = openRepository(file);
  await seed(repo);
  repo.close();
  const server = await start(file, port + 1);
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const errors = [];
    async function login(id, width, height) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.setDefaultTimeout(8000);
      await page.goto(url);
      await enter(page, 'login', id);
      await enter(page, 'password', 'local-' + id + '-26');
      await page.keyboard.press('Enter');
      await page.locator('.ws-task').first().waitFor();
      return page;
    }
    const title = 'Review the cloud lab prerequisites';
    const open = (page) => press(page, page.locator('.ws-task').filter({ hasText: title }).first());
    const member = await login('member', 390, 844);
    await open(member);
    await action(member, 'Accept task');
    await press(member, button(member, 'Start work'));
    await submit(member, false);
    const head = await login('head', 1440, 900);
    await open(head);
    await press(head, button(head, 'Start review'));
    await press(head, button(head, 'Request changes'));
    await enter(head, 'reason', 'Include version numbers');
    await confirm(head, 'Request changes');
    await press(member, button(member, 'Refresh'));
    await member.getByText('Include version numbers', { exact: true }).first().waitFor();
    await submit(member, true);
    const cohead = await login('cohead', 768, 1024);
    await open(cohead);
    await cohead.getByText('Added versions').waitFor();
    await press(cohead, button(cohead, 'Start review'));
    await action(cohead, 'Approve deliverable');
    await action(cohead, 'Complete task');
    await cohead.getByText('Chapter review complete.').waitFor();
    assert.equal(await cohead.locator('.ws-entry').count(), 11);
    assert.deepEqual(errors, []);
    console.log('PASS keyboard-only member, Head and Co-Head flow with two versions.');
  } finally {
    await browser?.close();
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
