import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const context = {Blob, Response, DecompressionStream, atob, structuredClone, console};
runInNewContext(read('src/phonetics.js') + '\n' + read('src/stanza-sonorities.js')
  + '\nglobalThis.modules = __modules;', context);
const {initialize, transcribe} = context.modules['engine.js'];
const {applyPoeticReading} = context.modules['poetry.js'];
const {analyzeSonorities, analyzeLine} = context.modules['sonorities.js'];
const {analyzeStanzas, STANZA_POLICY} = context.modules['stanza-sonorities.js'];
await initialize();

const report = {passed: 0, failed: 0, checks: [], failures: []};
function check(name, test) {
  try {
    test();
    report.passed++;
    report.checks.push(name);
  } catch (error) {
    report.failed++;
    report.failures.push({name, error: error.message});
  }
}
const normalize = value => JSON.parse(JSON.stringify(value));
const analyze = text => analyzeSonorities(applyPoeticReading(transcribe(text)));
const blocks = text => analyzeStanzas(analyze(text));
const group = (block, phone) => [...block.soundGroups.alliterations,
  ...block.soundGroups.assonances].find(sound => sound.phone === phone);
const simpleLines = count => Array(count).fill('sac').join('\n');

for (const [count, expected] of [[1, [1]], [9, [9]], [10, [10]], [11, [10, 1]], [20, [10, 10]], [23, [10, 10, 3]]]) {
  check(`automatic grouping of ${count} logical lines`, () => {
    const result = blocks(simpleLines(count));
    assert.deepEqual(normalize(result.map(block => block.lineIndices.length)), expected);
    assert.ok(result.every(block => !block.explicit && block.type === 'passage'));
    assert.equal(result[0].startNumber, 1);
    assert.equal(result.at(-1).endNumber, count);
    if (count === 23) assert.equal(result[1].label, 'Passage 2 · lignes 11–20');
  });
}

check('an internal separator preserves long explicit stanzas', () => {
  const result = blocks(simpleLines(14) + '\n\n' + simpleLines(6));
  assert.deepEqual(normalize(result.map(block => block.stats.lines)), [14, 6]);
  assert.equal(result[0].label, 'Strophe 1 · lignes 1–14');
  assert.equal(result[1].label, 'Strophe 2 · lignes 15–20');
  assert.ok(result.every(block => block.explicit));
});
check('leading and trailing blank lines do not imply explicit stanzas', () => {
  const result = blocks('\n \t\n' + simpleLines(11) + '\n\n');
  assert.deepEqual(normalize(result.map(block => block.stats.lines)), [10, 1]);
  assert.equal(result[0].label, 'Passage 1 · lignes 1–10');
  assert.equal(result[0].lineIndices[0], 2);
  assert.equal(result[1].lineIndices[0], 12);
});
check('multiple whitespace-only separators produce no empty group', () => {
  const result = blocks('sac\n \t\n\u00a0\u2003\n\nsac\n\n');
  assert.equal(result.length, 2);
  assert.equal(result[1].startNumber, 2);
  assert.equal(result[1].lineIndices[0], 4);
});
check('empty and whitespace-only texts have no group', () => {
  assert.equal(analyzeStanzas({lines: []}).length, 0);
  assert.equal(blocks('\n \t\n\u00a0\u2003').length, 0);
});
check('all supported input line endings normalize to the same groups', () => {
  const text = simpleLines(11);
  const normalized = separator => text.replaceAll('\n', separator).replace(/\r\n|[\r\u2028\u2029]/gu, '\n');
  const signatures = ['\n', '\r\n', '\r', '\u2028', '\u2029'].map(separator =>
    blocks(normalized(separator)).map(block => [block.startNumber, block.endNumber, group(block, 's').count]));
  assert.ok(signatures.every(value => JSON.stringify(value) === JSON.stringify(signatures[0])));
});
check('a prose paragraph is one logical line regardless of its length', () => {
  const result = blocks(Array(150).fill('sac').join(' '));
  assert.equal(result.length, 1);
  assert.equal(result[0].stats.lines, 1);
  assert.equal(group(result[0], 's').count, 150);
  assert.equal(group(result[0], 's').lineCount, 1);
  assert.ok(result[0].notable);
});
check('per-line singletons become a repeated and notable stanza sound', () => {
  const analysis = analyze(simpleLines(8));
  assert.ok(analysis.lines.every(line => line.groups.alliterations.length === 0));
  const [block] = analyzeStanzas(analysis);
  const sound = group(block, 's');
  assert.equal(sound.count, 8);
  assert.equal(sound.wordCount, 8);
  assert.equal(sound.lineCount, 8);
  assert.equal(sound.singleton, false);
  assert.equal(sound.repeated, true);
  assert.ok(block.notableSounds.some(candidate => candidate.phone === 's'));
});
check('singletons are evaluated in the full group', () => {
  const [block] = blocks('sac\nsac\nsac\nvu');
  assert.equal(group(block, 's').count, 3);
  assert.equal(group(block, 's').singleton, false);
  assert.equal(group(block, 'v').count, 1);
  assert.equal(group(block, 'v').singleton, true);
});
check('several sounds inside one word preserve occurrence and word counts', () => {
  const [block] = blocks('sauce');
  const sound = group(block, 's');
  assert.equal(sound.count, 2);
  assert.equal(sound.wordCount, 1);
  assert.equal(sound.lineCount, 1);
  assert.equal(sound.internalOnly, true);
});
check('repeated spellings in different lines have distinct word identities', () => {
  const [block] = blocks('sauce sauce\nsauce sauce');
  const sound = group(block, 's');
  assert.equal(sound.count, 8);
  assert.equal(sound.wordCount, 4);
  assert.equal(sound.lineCount, 2);
  assert.deepEqual(normalize(sound.wordIds), ['0:0', '0:1', '1:0', '1:1']);
  assert.equal(new Set(sound.occurrences.map(occurrence => occurrence.key)).size, 8);
});
check('occurrence identities distinguish repeated tokens and composite sounds', () => {
  const [block] = blocks('sac sac\nmoi moi\nnuit nuit');
  for (const phone of ['s', 'wa', 'ɥi']) {
    const sound = group(block, phone);
    assert.equal(sound.count, 2);
    assert.equal(sound.occurrences[0].phonemeIndex, sound.occurrences[1].phonemeIndex);
    assert.notEqual(sound.occurrences[0].tokenIndex, sound.occurrences[1].tokenIndex);
    assert.notEqual(sound.occurrences[0].key, sound.occurrences[1].key);
  }
  const occurrences = [...block.soundGroups.alliterations, ...block.soundGroups.assonances]
    .flatMap(sound => sound.occurrences);
  assert.equal(new Set(occurrences.map(occurrence => occurrence.key)).size, occurrences.length);
});
check('seven occurrences remain below the stanza threshold', () => {
  const [block] = blocks(simpleLines(7));
  assert.equal(group(block, 's').count, 7);
  assert.equal(block.notable, false);
});
check('eight occurrences in four words reach the stanza threshold', () => {
  const [block] = blocks('sauce sauce sauce sauce');
  assert.equal(group(block, 's').count, 8);
  assert.equal(group(block, 's').wordCount, 4);
  assert.ok(block.notableSounds.some(sound => sound.phone === 's'));
});
check('eight occurrences in three words remain below the word threshold', () => {
  const [block] = blocks('saucisse saucisse sauce');
  const sound = group(block, 's');
  assert.equal(sound.count, 8);
  assert.equal(sound.wordCount, 3);
  assert.equal(block.notableSounds.some(candidate => candidate.phone === 's'), false);
});
check('the independent verse threshold remains four occurrences', () => {
  assert.equal(STANZA_POLICY.lineMinimumOccurrences, 4);
  const analysis = analyze('sauce sauce');
  assert.equal(analysis.lines[0].groups.alliterations.find(sound => sound.phone === 's').count, 4);
  assert.equal(analyzeStanzas(analysis)[0].notable, false);
});
check('traditional vowel qualities, durations and nasal units stay distinct', () => {
  const [block] = blocks('tache tâche\nbrin brun\nmettre maître');
  for (const phone of ['a', 'ɑː', 'ɛ̃', 'œ̃', 'ɛ', 'ɛː']) assert.equal(group(block, phone).count, 1, phone);
  assert.ok(!group(block, 'ː'));
  assert.ok(!group(block, '̃'));
});
check('existing oi and ui groups are not expanded into separate vowels', () => {
  const [block] = blocks('moi moi\ntrois trois\nnuit nuit');
  for (const phone of ['wa', 'wɑ', 'ɥi']) assert.equal(group(block, phone).count, 2);
  assert.equal(group(block, 'a'), undefined);
  assert.equal(group(block, 'ɑ'), undefined);
  assert.equal(group(block, 'i'), undefined);
  assert.equal(group(block, 'w').count, 4);
  assert.equal(group(block, 'ɥ').count, 2);
});
check('aggregation does not synthesize sequences across lines', () => {
  const tokens = [
    {type: 'word', text: 'w', ipa: 'w', segments: [{text: 'w', phones: ['w']}], confidence: 'lexical'},
    {type: 'word', text: 'a', ipa: 'a', segments: [{text: 'a', phones: ['a']}], confidence: 'lexical'}
  ];
  const lines = tokens.map((token, lineIndex) => ({...analyzeLine({original: token.text, ipa: token.ipa, tokens: [token]}), lineIndex}));
  const [block] = analyzeStanzas({lines});
  assert.equal(group(block, 'wa'), undefined);
  assert.equal(group(block, 'w').count, 1);
  assert.equal(group(block, 'a').count, 1);
});
check('elisions, compounds and expanded numbers keep graphic word counts', () => {
  const text = "l’homme l'homme\ntête-à-tête\n21 21";
  const analysis = analyze(text);
  const [block] = analyzeStanzas(analysis);
  assert.equal(block.stats.words, 5);
  assert.equal(group(block, 'l').wordCount, 2);
  assert.equal(group(block, 'v').wordCount, 2);
  assert.equal(group(block, 'v').unalignedCount, 2);
});
check('a realized liaison is counted once and silent consonants add none', () => {
  const [block] = blocks('les enfants\nles enfants');
  assert.equal(group(block, 'z').count, 2);
  assert.equal(group(block, 's'), undefined);
});
check('uncertain readings and unaligned occurrences retain their limits', () => {
  const [block] = blocks('21 21\nplourimètre plourimètre');
  const numbers = group(block, 'v');
  assert.equal(numbers.uncertainCount, 2);
  assert.equal(numbers.unalignedCount, 2);
  assert.ok(numbers.occurrences.every(occurrence => occurrence.graphSpans.length === 0));
  assert.ok(numbers.occurrences.every(occurrence => occurrence.globalSourceStart === null));
  assert.equal(group(block, 'p').uncertain, true);
});
check('NFC and NFD inputs have identical phones and exact source spans', () => {
  const text = 'élève élève\nE\u0301le\u0301onore aime le me\u0301le\u0300ze.';
  const signature = value => blocks(value)[0].soundGroups.assonances.map(sound => [sound.phone, sound.count, sound.wordCount]);
  assert.deepEqual(normalize(signature(text.normalize('NFC'))), normalize(signature(text.normalize('NFD'))));
  const [block] = blocks(text);
  for (const category of ['alliterations', 'assonances']) {
    for (const sound of block.soundGroups[category]) {
      for (const occurrence of sound.occurrences) {
        assert.equal(text.slice(occurrence.globalWordStart, occurrence.globalWordEnd), occurrence.wordText);
        for (const span of occurrence.graphSpans) assert.equal(text.slice(span.globalStart, span.globalEnd), span.text);
      }
    }
  }
});
check('duplicate local anchors remain distinct between lines', () => {
  const [block] = blocks('sac\nsac');
  const occurrences = group(block, 's').occurrences;
  assert.equal(occurrences[0].graphSpans[0].tokenIndex, occurrences[1].graphSpans[0].tokenIndex);
  assert.equal(occurrences[0].graphSpans[0].segmentIndex, occurrences[1].graphSpans[0].segmentIndex);
  assert.notEqual(occurrences[0].graphSpans[0].key, occurrences[1].graphSpans[0].key);
  assert.equal(occurrences[0].graphSpans[0].globalStart, 0);
  assert.equal(occurrences[1].graphSpans[0].globalStart, 4);
});
check('ranking uses category density and bounded normalized measures', () => {
  const [block] = blocks('sauce sauce sauce sauce\nlune lune lune lune');
  for (const category of ['alliterations', 'assonances']) {
    const total = block.soundGroups[category].reduce((sum, sound) => sum + sound.count, 0);
    for (const sound of block.soundGroups[category]) {
      assert.ok(Math.abs(sound.metrics.density - sound.count / total) <= 0.000001);
      for (const key of ['density', 'coverage', 'proximity', 'spread']) {
        assert.ok(sound.metrics[key] >= 0 && sound.metrics[key] <= 1);
      }
      assert.ok(Number.isFinite(sound.rankScore));
    }
  }
});
check('raw repetition volume does not multiply the ranking score', () => {
  const small = group(blocks('sac sac')[0], 's');
  const large = group(blocks(Array(40).fill('sac').join(' '))[0], 's');
  assert.equal(large.count, 20 * small.count);
  assert.ok(large.rankScore < small.rankScore + 1);
});
check('the notable summary contains at most three eligible sounds', () => {
  const [block] = blocks(Array(8).fill('sac lune').join(' '));
  assert.ok(block.notableSoundCount > 3);
  assert.equal(block.notableSounds.length, 3);
  assert.ok(block.notableSounds.every(sound => sound.count >= 8 && sound.wordCount >= 4));
});
check('frozen inputs are preserved and returned nested arrays are independent', () => {
  const analysis = analyze('moi moi\nnuit nuit');
  const before = JSON.stringify(analysis);
  const freeze = value => {
    if (!value || typeof value !== 'object') return;
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  };
  freeze(analysis);
  const [block] = analyzeStanzas(analysis);
  group(block, 'wa').occurrences[0].reasons.push('Independent output');
  group(block, 'wa').occurrences[0].graphSpans[0].text = 'Changed output';
  group(block, 'wa').words[0].tokenIndices.push(999);
  assert.equal(JSON.stringify(analysis), before);
});

mkdirSync(new URL('validation/', root), {recursive: true});
writeFileSync(new URL('validation/stanza-sonorities.json', root), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (report.failed) process.exitCode = 1;
