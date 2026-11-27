import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'validation');
const hosted = process.argv.includes('--hosted');
fs.mkdirSync(output, {recursive:true});

let require = createRequire(import.meta.url);
let chromium;
try {
  ({chromium} = require('playwright'));
} catch {
  require = createRequire(path.join(path.dirname(process.execPath), '..', 'package.json'));
  ({chromium} = require('playwright'));
}

const executablePath = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find(file => fs.existsSync(file));
const browser = await chromium.launch({
  headless:true,
  ...(executablePath ? {executablePath} : {}),
  args:['--disable-background-networking', '--disable-component-update', '--no-first-run']
});
const context = await browser.newContext({offline:!hosted, viewport:{width:1280, height:1000}});
const source = path.join(root, hosted ? 'index.html' : 'downloads/syllaber.html');
const report = {
  distribution:hosted ? 'hosted-local' : 'standalone-offline',
  source:path.relative(root, source),
  sha256:createHash('sha256').update(fs.readFileSync(source)).digest('hex'),
  browser:browser.version(),
  offline:!hosted,
  remoteRequests:[],
  blockedRemoteRequests:[],
  optionalIconRequests:[],
  errors:[],
  checks:[],
  metrics:{}
};
const page = await context.newPage();
page.setDefaultTimeout(30000);
page.on('pageerror', error => report.errors.push(error.message));
page.on('dialog', async dialog => {
  report.errors.push('Unexpected dialog: ' + dialog.message());
  await dialog.dismiss();
});
context.on('request', request => {
  if (/^https?:/iu.test(request.url()) && !/^http:\/\/127\.0\.0\.1:/u.test(request.url())) {
    report.remoteRequests.push(request.url());
    if (request.url() === 'https://heroless-code.github.io/syllabes-et-sonorites/assets/icon.svg') {
      report.optionalIconRequests.push(request.url());
    }
  }
});

let server;
let url;
if (hosted) {
  const types = {'.html':'text/html', '.js':'text/javascript', '.svg':'image/svg+xml', '.txt':'text/plain'};
  server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
    fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port + '/';
} else {
  const isolated = path.join(output, 'stanza-browser-isolated');
  fs.mkdirSync(isolated, {recursive:true});
  const copy = path.join(isolated, 'syllaber.html');
  fs.copyFileSync(source, copy);
  url = pathToFileURL(copy).href;
}

await context.route('**/*', async route => {
  const resource = route.request().url();
  if (/^https?:/iu.test(resource) && !/^http:\/\/127\.0\.0\.1:/u.test(resource)) {
    report.blockedRemoteRequests.push(resource);
    await route.abort();
    return;
  }
  await route.continue();
});

const check = async (name, run) => {
  try {
    await run();
    report.checks.push({name, passed:true});
    console.log('PASS ' + name);
  } catch (error) {
    report.checks.push({name, passed:false, error:error.stack || error.message});
    console.log('FAIL ' + name + ': ' + error.message.split('\n')[0]);
  }
};
const rows = () => page.locator('.line-result');
const row = index => rows().nth(index);
const groups = () => page.locator('#sonority-summary-list .notable-stanza');
const group = index => groups().nth(index);
const inventories = () => page.locator('.stanza-inventory');
const inventory = index => group(index).locator('.stanza-inventory');
const chip = (index, phone) => inventory(index).locator('.sonority-chip[data-phone="' + phone + '"]');
const openInventory = async index => {
  const button = group(index).locator('.stanza-explore');
  if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
};
const press = (index, phone) => chip(index, phone).click();
const shortcut = (index, phone) => group(index).locator('.notable-sound[data-phone="' + phone + '"]').click();
const submit = async text => {
  await page.locator('#input-text').fill(text);
  await page.locator('#transcribe-button').click();
  await page.waitForFunction(() => !document.getElementById('transcribe-button').disabled && !document.getElementById('result-section').hidden);
  assert.equal(await page.locator('#status.error').count(), 0);
};
const pressed = async (id, enabled) => {
  const button = page.locator('#' + id);
  if (await button.getAttribute('aria-pressed') !== String(enabled)) await button.click();
};
const scope = async value => pressed('sonority-scope-' + value, true);
const singletons = async value => pressed('sonority-singletons', value);
const categories = async () => {
  await pressed('sonority-alliterations', true);
  await pressed('sonority-assonances', true);
};
const count = async (index, phone, occurrences, words) => {
  assert.equal(await chip(index, phone).count(), 1);
  assert.equal(Number(await chip(index, phone).getAttribute('data-occurrences')), occurrences);
  if (words !== undefined) assert.equal(Number(await chip(index, phone).getAttribute('data-words')), words);
};
const letters = locator => locator.evaluateAll(elements => elements.map(element => {
  const copy = element.cloneNode(true);
  copy.querySelectorAll('.syllable-divider,.caesura-divider').forEach(divider => divider.remove());
  return copy.textContent;
}));
const highlights = async index => letters(row(index).locator('.sonority-hit'));
const anchors = () => page.locator('.line-result[data-stanza-anchor]');
const metrics = () => rows().evaluateAll(elements => elements.map(element => ({
  original:element.querySelector('.line-original').textContent,
  count:element.querySelector('.verse-count').textContent,
  rhyme:element.querySelector('.verse-rhyme').textContent,
  scheme:element.querySelector('.verse-scheme').textContent,
  richness:element.querySelector('.verse-richness').textContent,
  boundaries:[...element.querySelectorAll('.caesura-divider')].map(cut => cut.dataset.pattern),
  internal:[...element.querySelectorAll('.internal-rhyme')].map(span => span.textContent).join('')
})));

try {
  const started = performance.now();
  await page.goto(url);
  await page.waitForFunction(() => !document.getElementById('transcribe-button').disabled, null, {timeout:120000});
  report.metrics.startupMs = Math.round(performance.now() - started);

  await check('Vers is the initial summary; Vers/Strophes is below its heading and absent from the top toolbar', async () => {
    await submit('sac\nsac');
    assert.equal(await page.locator('#sonority-scope-line').textContent(), 'Vers');
    assert.equal(await page.locator('#sonority-scope-stanza').textContent(), 'Strophes');
    assert.equal(await page.locator('#sonority-scope-line').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#sonority-summary .sonority-scope').count(), 1);
    assert.equal(await page.locator('#sonorities-description .sonority-scope').count(), 0);
    assert.equal(await page.locator('.stanza-header').count(), 0);
    assert.equal(await rows().locator('.sonorities-panel').count(), 2);
  });

  await check('switching only the bottom summary preserves the exact main DOM, verse counts and measures', async () => {
    await submit('sac sac\nsac sac\nsac sac\nsac sac');
    await page.evaluate(() => { window.savedVerseRows = [...document.querySelectorAll('.line-result')]; });
    const before = await metrics();
    const chips = await rows().locator('.sonority-chip').allTextContents();
    await scope('stanza');
    assert.equal(await page.evaluate(() => window.savedVerseRows.every((node, i) => node === document.querySelectorAll('.line-result')[i])), true);
    assert.deepEqual(await metrics(), before);
    assert.deepEqual(await rows().locator('.sonority-chip').allTextContents(), chips);
    assert.equal(await row(0).locator('[data-phone="s"]').getAttribute('data-occurrences'), '2');
    assert.equal(await groups().count(), 1);
    await scope('line');
    assert.equal(await inventories().count(), 0);
    assert.deepEqual(await metrics(), before);
  });

  await check('eight per-verse singletons qualify a stanza and its shortcut isolates all eight with top ×1 off', async () => {
    await submit(Array(8).fill('sac').join('\n'));
    await singletons(false);
    assert.equal(await page.locator('.notable-verse').count(), 0);
    await scope('stanza');
    assert.equal(await groups().count(), 1);
    assert.equal(await rows().locator('.sonority-chip').count(), 0);
    await shortcut(0, 's');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['s']);
    assert.equal(await rows().locator('.sonorities-panel').count(), 8);
    assert.ok(await anchors().first().evaluate(node => node === document.activeElement));
    assert.match(await group(0).locator('.stanza-detail').textContent(), /8 occurrences dans 8 mots et 8 lignes/u);
  });

  await check('stanza shortcuts affect only their own stanza and retain other stanza selections', async () => {
    await submit(Array(8).fill('sac').join('\n') + '\n\n' + Array(8).fill('sac').join('\n'));
    await shortcut(1, 's');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), []);
    for (let i = 8; i < 16; i++) assert.deepEqual(await highlights(i), ['s']);
    await shortcut(0, 'a');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['a']);
    for (let i = 8; i < 16; i++) assert.deepEqual(await highlights(i), ['s']);
  });

  await check('the expanded stanza inventory keeps multiple selection and focus/hide/restore', async () => {
    await openInventory(1);
    await count(1, 's', 8, 8);
    await press(1, 'a');
    assert.equal(await chip(1, 's').getAttribute('aria-pressed'), 'true');
    for (let i = 8; i < 16; i++) assert.deepEqual(await highlights(i), ['s', 'a']);
    await press(1, 's');
    assert.equal(await chip(1, 's').getAttribute('data-sonority-state'), 'hidden');
    for (let i = 8; i < 16; i++) assert.deepEqual(await highlights(i), ['a']);
    await press(1, 's');
    assert.equal(await chip(1, 's').getAttribute('data-sonority-state'), 'focused');
    assert.equal(await chip(1, 'a').getAttribute('aria-pressed'), 'true');
    assert.equal(await chip(1, 's').getAttribute('aria-pressed'), 'true');
    for (let i = 8; i < 16; i++) assert.deepEqual(await highlights(i), ['s', 'a']);
  });

  await check('remarkable shortcuts cumulate consonants and vowels and independently hide or restore each sound', async () => {
    await submit(Array(8).fill('sac').join('\n') + '\n\n' + Array(8).fill('sac').join('\n'));
    await shortcut(0, 's');
    await shortcut(0, 'a');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['s', 'a']);
    assert.equal(await group(0).locator('.notable-sound[aria-pressed="true"]').count(), 2);
    await shortcut(0, 's');
    const masked = group(0).locator('.notable-sound[data-phone="s"]');
    assert.equal(await masked.getAttribute('data-sonority-state'), 'hidden');
    assert.match(await masked.getAttribute('class'), /sonority-hidden/u);
    assert.match(await masked.getAttribute('aria-label'), /masquée.*rétablir/u);
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['a']);
    await shortcut(0, 's');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['s', 'a']);
    await openInventory(0);
    assert.equal(await chip(0, 's').getAttribute('aria-pressed'), 'true');
    await press(0, 'a');
    assert.equal(await group(0).locator('.notable-sound[data-phone="a"]').getAttribute('data-sonority-state'), 'hidden');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['s']);
    await shortcut(0, 'a');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['s', 'a']);
    for (let i = 8; i < 16; i++) assert.deepEqual(await highlights(i), []);
  });

  await check('hiding the last stanza sound leaves no overview and persists through rerendering and scope changes', async () => {
    await submit(Array(4).fill('sac sac').join('\n'));
    await scope('line');
    await row(0).locator('.sonority-chip[data-phone="k"]').click();
    await scope('stanza');
    await shortcut(0, 's');
    await shortcut(0, 's');
    assert.equal(await rows().locator('.sonority-overview').count(), 0);
    await singletons(true);
    assert.equal(await rows().locator('.sonority-overview').count(), 0);
    await singletons(false);
    await scope('line');
    assert.deepEqual(await highlights(0), ['c', 'c']);
    await scope('stanza');
    assert.equal(await rows().locator('.sonority-overview').count(), 0);
    await shortcut(0, 's');
    for (let i = 0; i < 4; i++) assert.deepEqual(await highlights(i), ['s', 's']);
  });

  await check('verse and stanza selections restore separately without changing the per-verse main layout', async () => {
    await submit(Array(4).fill('sac sac').join('\n'));
    await scope('line');
    await row(1).locator('.sonority-chip[data-phone="a"]').click();
    assert.deepEqual(await highlights(1), ['a', 'a']);
    await scope('stanza');
    await shortcut(0, 's');
    assert.deepEqual(await highlights(0), ['s', 's']);
    assert.deepEqual(await highlights(1), ['s', 's']);
    assert.equal(await row(1).locator('.sonority-chip[data-phone="a"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await row(1).locator('.sonority-chip[data-phone="a"]').getAttribute('data-occurrences'), '2');
    await scope('line');
    assert.deepEqual(await highlights(0), []);
    assert.deepEqual(await highlights(1), ['a', 'a']);
    await scope('stanza');
    assert.deepEqual(await highlights(0), ['s', 's']);
    assert.equal(await rows().locator('.sonorities-panel').count(), 4);
  });

  await check('a local verse click returns its stanza to verse controls and leaves other stanzas untouched', async () => {
    await submit(Array(4).fill('sac sac').join('\n') + '\n\n' + Array(4).fill('sac sac').join('\n'));
    await shortcut(0, 's');
    await shortcut(1, 's');
    await row(1).locator('.sonority-chip[data-phone="a"]').click();
    assert.deepEqual(await highlights(1), ['a', 'a']);
    assert.deepEqual(await highlights(0), []);
    assert.deepEqual(await highlights(4), ['s', 's']);
    assert.equal(await group(0).locator('.notable-sound[aria-pressed="true"]').count(), 0);
  });

  await check('editing a verse selection in Vers preserves inactive stanza selections and their expanded inventory', async () => {
    await submit(Array(4).fill('sac sac').join('\n'));
    await shortcut(0, 's');
    await openInventory(0);
    await scope('line');
    await row(1).locator('.sonority-chip[data-phone="a"]').click();
    assert.deepEqual(await highlights(1), ['a', 'a']);
    await scope('stanza');
    assert.equal(await chip(0, 's').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await highlights(1), ['s', 's']);
    await scope('line');
    assert.deepEqual(await highlights(1), ['a', 'a']);
    await scope('stanza');
  });

  await check('remarkable verse chips highlight only their copied verse and never navigate or alter the main analysis', async () => {
    await submit('sac sac sac sac\nsac sac sac sac');
    await scope('line');
    const before = await rows().locator('.sonority-unit').evaluateAll(nodes => nodes.map(node => node.dataset.sonorityPhones || ''));
    const badge = page.locator('.notable-verse').first().locator('.notable-sound').first();
    await badge.click();
    assert.equal(await badge.getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('.notable-verse').first().locator('.sonority-hit').count() > 0);
    assert.deepEqual(await rows().locator('.sonority-unit').evaluateAll(nodes => nodes.map(node => node.dataset.sonorityPhones || '')), before);
    assert.equal(await badge.evaluate(node => node === document.activeElement), true);
    await badge.click();
    assert.equal(await page.locator('.notable-verse .sonority-hit').count(), 0);
    await scope('stanza');
  });

  await check('adding a remarkable stanza sound reopens its filter and keeps other selected sounds', async () => {
    await submit('sac sac sac sac\nsac sac sac sac');
    await shortcut(0, 'a');
    assert.ok(await rows().locator('.sonority-assonance.sonority-hit').count() > 0);
    await row(0).locator('[data-category="alliterations"]').click();
    await shortcut(0, 's');
    assert.equal(await row(0).locator('[data-category="alliterations"]').getAttribute('aria-pressed'), 'true');
    for (let i = 0; i < 2; i++) assert.deepEqual(await highlights(i), ['s', 'a', 's', 'a', 's', 'a', 's', 'a']);
    assert.equal(await group(0).locator('.notable-sound[aria-pressed="true"]').count(), 2);
  });

  await check('Tous les sons expands only the bottom inventory, including its own pale ×1 without changing top ×1', async () => {
    await submit(Array(8).fill('sac').join('\n') + '\npoème');
    await singletons(false);
    const before = await rows().locator('.sonority-chip').allTextContents();
    await openInventory(0);
    await count(0, 'p', 1, 1);
    assert.match(await chip(0, 'p').getAttribute('class'), /sonority-singleton/u);
    assert.equal(await page.locator('#sonority-singletons').getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await rows().locator('.sonority-chip').allTextContents(), before);
    await press(0, 'p');
    assert.deepEqual(await highlights(8), ['p']);
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), []);
    await group(0).locator('.stanza-explore').click();
    assert.equal(await inventories().count(), 0);
    assert.deepEqual(await highlights(8), ['p']);
    await openInventory(0);
    assert.equal(await chip(0, 'p').getAttribute('aria-pressed'), 'true');
    assert.match(await chip(0, 'p').getAttribute('aria-label'), /1 lignes concernées/u);
  });

  await check('23 continuous lines retain 3 sound anchors, 2 notable passages and no artificial rhyme boundary', async () => {
    await submit(Array(23).fill('sac').join('\n'));
    assert.equal(await rows().count(), 23);
    assert.equal(await anchors().count(), 3);
    assert.equal(await groups().count(), 2);
    assert.equal(await page.locator('.line-result.stanza-start').count(), 0);
    assert.match(await group(0).locator('.stanza-jump').textContent(), /Passage 1.*1.*10/u);
    assert.match(await group(1).locator('.stanza-jump').textContent(), /Passage 2.*11.*20/u);
    await openInventory(1);
    await count(1, 's', 10, 10);
    await shortcut(1, 's');
    assert.deepEqual(await highlights(9), []);
    assert.deepEqual(await highlights(10), ['s']);
    assert.deepEqual(await highlights(19), ['s']);
    assert.deepEqual(await highlights(20), []);
  });

  await check('explicit long stanzas and whitespace separators preserve full groups and visible numbering', async () => {
    await submit('\n' + Array(14).fill('sac').join('\n') + '\n \t\u00a0\n\n' + Array(8).fill('sac').join('\n') + '\n\n');
    assert.equal(await anchors().count(), 2);
    assert.equal(await groups().count(), 2);
    assert.equal(await rows().count(), 22);
    assert.match(await group(0).locator('.stanza-jump').textContent(), /Strophe 1.*1.*14/u);
    assert.match(await group(1).locator('.stanza-jump').textContent(), /Strophe 2.*15.*22/u);
    await openInventory(0);
    await count(0, 's', 14, 14);
  });

  await check('leading and trailing blanks alone still allow ten-line passages', async () => {
    await submit('\n\n' + Array(11).fill('sac').join('\n') + '\n\n');
    assert.equal(await anchors().count(), 2);
    assert.equal(await groups().count(), 1);
    await openInventory(0);
    await count(0, 's', 10, 10);
  });

  await check('seven occurrences stay below the stanza threshold while four still qualify a verse', async () => {
    await submit(Array(7).fill('sac').join('\n'));
    assert.equal(await groups().count(), 0);
    await submit('sac sac sac sac');
    assert.equal(await groups().count(), 0);
    await scope('line');
    assert.equal(await page.locator('.notable-verse').count(), 1);
    await scope('stanza');
  });

  await check('a remarkable single-line prose paragraph isolates and navigates directly', async () => {
    await submit('sac sac sac sac sac sac sac sac');
    assert.equal(await rows().count(), 1);
    assert.equal(await groups().count(), 1);
    assert.equal(await group(0).locator('.line-original,.notable-text').count(), 0);
    await shortcut(0, 's');
    assert.equal((await highlights(0)).length, 8);
    assert.ok(await row(0).evaluate(node => node === document.activeElement));
  });

  await check('oi/ui stanza selections retain all grapheme segments without double-counting their vowels', async () => {
    await submit(Array(8).fill('Parfois nuit').join('\n'));
    await openInventory(0);
    await count(0, 'wa', 8, 8);
    await count(0, 'ɥi', 8, 8);
    await press(0, 'wa');
    for (let i = 0; i < 8; i++) assert.deepEqual(await highlights(i), ['oi']);
    await press(0, 'ɥi');
    for (let i = 0; i < 8; i++) assert.equal((await highlights(i)).join(''), 'oiui');
    await press(0, 'w');
    await press(0, 'wa');
    const oi = row(0).locator('.sonority-unit').filter({hasText:/^oi$/u});
    assert.deepEqual(JSON.parse(await oi.getAttribute('data-sonority-phones')), ['w']);
    await press(0, 'w');
    for (let i = 0; i < 8; i++) assert.equal((await highlights(i)).join(''), 'ui');
    await press(0, 'wa');
    for (let i = 0; i < 8; i++) assert.equal((await highlights(i)).join(''), 'oiui');
  });

  await check('global and local verse category filters keep their own scope and all counts stay unchanged', async () => {
    await submit(Array(4).fill('sac sac').join('\n'));
    await shortcut(0, 's');
    await row(0).locator('[data-category="alliterations"]').click();
    assert.deepEqual(await highlights(0), []);
    assert.deepEqual(await highlights(1), ['s', 's']);
    assert.equal(await page.locator('#sonority-alliterations').getAttribute('aria-pressed'), 'mixed');
    await pressed('sonority-alliterations', true);
    assert.deepEqual(await highlights(0), ['s', 's']);
    assert.equal(await row(0).locator('[data-phone="s"]').getAttribute('data-occurrences'), '2');
    await openInventory(0);
    await count(0, 's', 8, 8);
    await pressed('sonority-assonances', false);
    assert.equal(await rows().locator('.sonority-assonance').count(), 0);
    await categories();
  });

  await check('NFC and NFD preserve exact source text, per-verse counts and stanza anchors', async () => {
    const text = 'élève élève élève élève';
    await submit(text + '\n' + text.normalize('NFD'));
    await openInventory(0);
    await count(0, 'ɛ', 8, 8);
    assert.equal(await row(0).locator('[data-phone="ɛ"]').getAttribute('data-occurrences'), '4');
    assert.deepEqual(await letters(page.locator('.line-original')), [text, text.normalize('NFD')]);
    await press(0, 'ɛ');
    assert.equal((await highlights(1)).join('').normalize('NFC'), 'èèèè');
  });

  const example = fs.readFileSync(path.join(root, 'docs/examples/le-bateau-ivre.txt'), 'utf8');
  await check('Bateau ivre preserves 100 verse inventories, 25 stanzas, rhymes, caesuras and measures', async () => {
    await submit(example);
    await pressed('caesuras-enabled', true);
    const before = await metrics();
    assert.equal(before.length, 100);
    assert.equal(await anchors().count(), 25);
    assert.equal(await rows().locator('.sonorities-panel').count(), 100);
    await scope('line');
    assert.deepEqual(await metrics(), before);
    await scope('stanza');
    assert.deepEqual(await metrics(), before);
    await group(0).locator('.notable-sound').first().click();
    assert.deepEqual(await metrics(), before);
    await pressed('sonorities-enabled', false);
    assert.deepEqual(await metrics(), before);
    await pressed('sonorities-enabled', true);
    assert.deepEqual(await metrics(), before);
  });

  await check('new analyses clear stanza selections while edits leave the previous result explicitly marked', async () => {
    await submit(Array(8).fill('sac').join('\n'));
    await shortcut(0, 's');
    await page.locator('#input-text').fill('jour\njour');
    assert.match(await page.locator('#status').textContent(), /précédent|actualiser/iu);
    await submit('jour\njour');
    assert.equal(await rows().locator('.sonority-hit').count(), 0);
    assert.equal(await groups().count(), 0);
    assert.equal((await letters(page.locator('.line-original').first()))[0], 'jour');
  });

  await check('editing during an analysis frame cannot mix old and new results', async () => {
    await submit('sac\nsac');
    await page.evaluate(() => {
      const field = document.getElementById('input-text');
      field.value = 'porte\nporte';
      field.dispatchEvent(new Event('input', {bubbles:true}));
      document.getElementById('transcription-form').requestSubmit();
      field.value = 'jour\njour';
      field.dispatchEvent(new Event('input', {bubbles:true}));
    });
    await page.waitForFunction(() => !document.getElementById('transcribe-button').disabled);
    assert.equal(await page.locator('#input-text').inputValue(), 'jour\njour');
    assert.deepEqual(await letters(page.locator('.line-original')), ['sac', 'sac']);
    assert.match(await page.locator('#status').textContent(), /précédent|actualiser/iu);
    await submit('jour\njour');
    assert.deepEqual(await letters(page.locator('.line-original')), ['jour', 'jour']);
  });

  await check('keyboard selects a remarkable stanza, then cycles an inventory sound with a visible focus', async () => {
    await submit(Array(8).fill('sac').join('\n'));
    await group(0).locator('.notable-sound[data-phone="s"]').focus();
    await page.keyboard.press('Enter');
    assert.deepEqual(await highlights(0), ['s']);
    assert.ok(await anchors().first().evaluate(node => node === document.activeElement));
    await openInventory(0);
    await chip(0, 's').focus();
    await page.keyboard.press('Space');
    assert.equal(await chip(0, 's').getAttribute('data-sonority-state'), 'hidden');
    await page.keyboard.press('Enter');
    assert.equal(await chip(0, 's').getAttribute('data-sonority-state'), 'focused');
    assert.equal(await chip(0, 's').evaluate(node => node === document.activeElement), true);
    assert.ok(await chip(0, 's').evaluate(node => parseFloat(getComputedStyle(node).outlineWidth) >= 2));
  });

  await check('touch can cumulate, hide and restore remarkable stanza sounds at 390 pixels', async () => {
    const touchContext = await browser.newContext({offline:!hosted, viewport:{width:390, height:844}, hasTouch:true, isMobile:true});
    await touchContext.route('**/*', route => /^https?:/iu.test(route.request().url()) && !/^http:\/\/127\.0\.0\.1:/u.test(route.request().url()) ? route.abort() : route.continue());
    const touch = await touchContext.newPage();
    touch.on('pageerror', error => report.errors.push(error.message));
    try {
      await touch.goto(url);
      await touch.waitForFunction(() => !document.getElementById('transcribe-button').disabled, null, {timeout:120000});
      await touch.locator('#input-text').fill(Array(8).fill('sac').join('\n'));
      await touch.locator('#transcribe-button').tap();
      await touch.waitForFunction(() => !document.getElementById('transcribe-button').disabled && !document.getElementById('result-section').hidden);
      await touch.locator('#sonority-scope-stanza').tap();
      const sound = phone => touch.locator('.notable-stanza .notable-sound[data-phone="' + phone + '"]');
      await sound('s').tap();
      await sound('a').tap();
      assert.equal(await touch.locator('.line-result .sonority-hit').count(), 16);
      await sound('s').tap();
      assert.equal(await touch.locator('.line-result .sonority-hit').count(), 8);
      assert.equal(await sound('s').getAttribute('data-sonority-state'), 'hidden');
      await sound('s').tap();
      assert.equal(await touch.locator('.line-result .sonority-hit').count(), 16);
      assert.equal(await touch.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    } finally {
      await touchContext.close();
    }
  });

  await check('a thousand-line text retains 100 passages and per-verse main inventories without retranscribing on selection', async () => {
    await categories();
    const start = performance.now();
    await submit(Array(1000).fill('Le soleil danse sur la mer.').join('\n'));
    report.metrics.thousandLinesMs = Math.round(performance.now() - start);
    assert.equal(await rows().count(), 1000);
    assert.equal(await anchors().count(), 100);
    assert.equal(await rows().locator('.sonorities-panel').count(), 1000);
    assert.ok(report.metrics.thousandLinesMs < 60000);
    const selectionStart = performance.now();
    await group(0).locator('.notable-sound').first().click();
    report.metrics.thousandLineShortcutMs = Math.round(performance.now() - selectionStart);
    assert.equal(await row(999).locator('.sonority-hit').count(), 0);
    await openInventory(0);
    const localStart = performance.now();
    await inventory(0).locator('.sonority-chip').first().click();
    report.metrics.thousandLineLocalSelectionMs = Math.round(performance.now() - localStart);
  });

  await check('a long explicit stanza and a long wrapped prose paragraph remain whole', async () => {
    const start = performance.now();
    await submit(Array(120).fill('Le soleil danse sur la mer.').join('\n') + '\n\nLa lune luit.');
    report.metrics.longStanzaMs = Math.round(performance.now() - start);
    assert.equal(await anchors().count(), 2);
    assert.match(await group(0).locator('.stanza-jump').textContent(), /1.*120/u);
    await submit(Array(250).fill('Le soleil danse sur la mer.').join(' '));
    assert.equal(await anchors().count(), 1);
    assert.equal(await rows().count(), 1);
  });

  const screenshotText = example.split(/\r?\n/u).slice(0, 14).join('\n');
  await submit(screenshotText);
  await singletons(false);
  await pressed('classical-enabled', true);
  await pressed('numbering-enabled', true);
  await pressed('caesuras-enabled', true);
  await openInventory(0);
  const stableLabels = await page.locator('.stanza-jump').allTextContents();
  const stableCounts = await inventory(0).locator('.sonority-chip').allTextContents();

  for (const [width, height] of [[320, 900], [390, 844], [768, 1024], [1280, 1000], [844, 390]]) {
    await check('compact per-verse view and bottom stanza inventory fit ' + width + '×' + height, async () => {
      await page.setViewportSize({width, height});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.deepEqual(await page.locator('.stanza-jump').allTextContents(), stableLabels);
      assert.deepEqual(await inventory(0).locator('.sonority-chip').allTextContents(), stableCounts);
      await group(0).locator('.notable-sound').first().click();
      const box = await anchors().first().boundingBox();
      const toolbarBottom = await page.locator('.result-toolbar').evaluate(node => node.getBoundingClientRect().bottom);
      assert.ok(box.y >= toolbarBottom - 2, 'navigation stays below the sticky toolbar');
    });
  }
  await check('200% zoom keeps grouping and wrapped controls usable', async () => {
    await page.setViewportSize({width:1280, height:1000});
    await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
    assert.deepEqual(await page.locator('.stanza-jump').allTextContents(), stableLabels);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await group(0).locator('.notable-sound').first().click();
    await page.evaluate(() => { document.documentElement.style.zoom = ''; });
  });

  if (!hosted) {
    for (const index of [0, 1]) {
      const sound = group(0).locator('.notable-sound').nth(index);
      if (await sound.getAttribute('aria-pressed') !== 'true') await sound.click();
    }
    await page.setViewportSize({width:1280, height:1000});
    await page.locator('#sonority-summary').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(output, 'stanza-desktop.png')});
    await group(0).locator('.stanza-jump').click();
    await page.screenshot({path:path.join(output, 'stanza-desktop-isolation.png')});
    await page.setViewportSize({width:390, height:844});
    await page.locator('#sonority-summary-title').scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(output, 'stanza-mobile.png')});
    await group(0).locator('.stanza-jump').click();
    await page.screenshot({path:path.join(output, 'stanza-mobile-isolation.png')});
  }
  await check('standalone works isolated offline and no application errors or required remote requests occur', async () => {
    if (hosted) {
      const applicationRequests = report.remoteRequests.filter(url => !report.optionalIconRequests.includes(url));
      assert.deepEqual(applicationRequests, report.blockedRemoteRequests.filter(url => !report.optionalIconRequests.includes(url)));
    } else assert.deepEqual(report.remoteRequests, []);
    assert.deepEqual(report.errors, []);
  });
} finally {
  await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  report.passed = report.checks.filter(item => item.passed).length;
  report.failed = report.checks.length - report.passed;
  fs.writeFileSync(path.join(output, hosted ? 'stanza-browser-hosted.json' : 'stanza-browser.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({passed:report.passed, failed:report.failed, metrics:report.metrics}, null, 2));
  if (report.failed) process.exitCode = 1;
}
