__modules["stanza-sonorities.js"] = (() => {
  const STANZA_POLICY = Object.freeze({
    maximumPassageLines: 10,
    lineMinimumOccurrences: 4,
    minimumOccurrences: 8,
    minimumWords: 4,
    summaryLimit: 3,
    ranking: '4 × category density + 2 × word coverage + proximity + spread; schwa ×0.70, r ×0.85'
  });
  const categories = ['alliterations', 'assonances'];
  const isBlank = text => /^[\s\p{White_Space}]*$/u.test(text);
  const round = number => Math.round(number * 1_000_000) / 1_000_000;
  const absolutePosition = (offset, position) => Number.isInteger(position) ? offset + position : null;

  function compareSounds(first, second) {
    return Number(second.repeated) - Number(first.repeated)
      || second.rankScore - first.rankScore
      || second.wordCount - first.wordCount
      || second.count - first.count
      || first.phone.localeCompare(second.phone, 'fr');
  }

  function prepareLines(analysis) {
    let sourceOffset = 0;
    let number = 0;
    return (analysis?.lines || []).map((line, index) => {
      const original = String(line.original || '');
      const record = {
        line,
        original,
        lineIndex: Number.isInteger(line.lineIndex) ? line.lineIndex : index,
        sourceOffset,
        number: isBlank(original) ? null : ++number
      };
      // Input line endings have already been normalized by the application.
      sourceOffset += original.length + 1;
      return record;
    });
  }

  function splitGroups(lines) {
    const first = lines.findIndex(line => line.number !== null);
    if (first === -1) return {explicit: false, groups: []};
    let last = lines.length - 1;
    while (lines[last].number === null) last--;
    const content = lines.slice(first, last + 1);
    const explicit = content.some(line => line.number === null);
    const groups = [];
    let current = [];
    for (const line of content) {
      if (line.number === null) {
        if (current.length) groups.push(current);
        current = [];
      } else {
        current.push(line);
        if (!explicit && current.length === STANZA_POLICY.maximumPassageLines) {
          groups.push(current);
          current = [];
        }
      }
    }
    if (current.length) groups.push(current);
    return {explicit, groups};
  }

  function copyOccurrence(occurrence, record, phoneOffset) {
    const graphSpans = (occurrence.graphSpans || []).map(span => ({
      ...span,
      lineIndex: record.lineIndex,
      key: `${record.lineIndex}:${span.tokenIndex}:${span.segmentIndex}`,
      globalStart: absolutePosition(record.sourceOffset, span.start),
      globalEnd: absolutePosition(record.sourceOffset, span.end)
    }));
    const wordKey = `${record.lineIndex}:${occurrence.wordId}`;
    return {
      ...occurrence,
      lineIndex: record.lineIndex,
      lineNumber: record.number,
      lineStart: record.sourceOffset,
      localWordId: occurrence.wordId,
      wordId: wordKey,
      wordKey,
      key: `${record.lineIndex}:${occurrence.tokenIndex}:${occurrence.kind}:${occurrence.phone}:${occurrence.phonemeIndex}`,
      globalPhoneIndex: phoneOffset + occurrence.phoneIndex,
      globalWordStart: absolutePosition(record.sourceOffset, occurrence.wordStart),
      globalWordEnd: absolutePosition(record.sourceOffset, occurrence.wordEnd),
      globalSourceStart: absolutePosition(record.sourceOffset, occurrence.sourceStart),
      globalSourceEnd: absolutePosition(record.sourceOffset, occurrence.sourceEnd),
      reasons: [...(occurrence.reasons || [])],
      graphSpans
    };
  }

  function makeSound(phone, kind, occurrences, words, totalPhones, categoryCount) {
    const wordIds = [...new Set(occurrences.map(occurrence => occurrence.wordId))];
    const lineIndices = [...new Set(occurrences.map(occurrence => occurrence.lineIndex))];
    const count = occurrences.length;
    const wordCount = wordIds.length;
    const first = occurrences[0].globalPhoneIndex;
    const last = occurrences.at(-1).globalPhoneIndex;
    const averageGap = count > 1 ? (last - first) / (count - 1) : 0;
    const metrics = {
      density: round(count / Math.max(1, categoryCount)),
      coverage: round(wordCount / Math.max(1, words.size)),
      proximity: count > 1 ? round(1 / Math.max(1, averageGap)) : 0,
      spread: round((last - first) / Math.max(1, totalPhones - 1)),
      averageGap: round(averageGap)
    };
    let weight = 1;
    if (phone.replace(/ː/gu, '') === 'ə') weight = 0.7;
    if (phone === 'ʁ') weight = 0.85;
    const rankScore = round((4 * metrics.density + 2 * metrics.coverage
      + metrics.proximity + metrics.spread) * weight);
    const uncertainCount = occurrences.filter(occurrence => occurrence.uncertain).length;
    const unalignedCount = occurrences.filter(occurrence => !occurrence.alignmentCertain).length;
    return {
      phone,
      kind,
      count,
      wordCount,
      lineCount: lineIndices.length,
      lineIndices,
      wordIds,
      words: wordIds.map(id => words.get(id)),
      occurrences,
      semiConsonant: occurrences.some(occurrence => occurrence.semiConsonant),
      singleton: count === 1,
      repeated: count >= 2,
      prominent: wordCount >= STANZA_POLICY.minimumWords,
      internalOnly: count >= 2 && wordCount === 1,
      uncertain: uncertainCount > 0,
      uncertainCount,
      unalignedCount,
      metrics,
      rankScore,
      rankingReason: 'Classement par densité dans la catégorie, couverture des mots, proximité et étendue.'
        + (weight < 1 ? ` Pondération prudente de /${phone}/ ; décompte inchangé.` : '')
    };
  }

  function aggregateGroup(records, index, explicit) {
    const words = new Map();
    const collected = {alliterations: new Map(), assonances: new Map()};
    const categoryCounts = {alliterations: 0, assonances: 0};
    let totalPhones = 0;
    for (const record of records) {
      for (const word of record.line.words || []) {
        const key = `${record.lineIndex}:${word.id}`;
        words.set(key, {
          ...word,
          id: key,
          localWordId: word.id,
          lineIndex: record.lineIndex,
          lineNumber: record.number,
          tokenIndices: [...(word.tokenIndices || [])],
          globalStart: absolutePosition(record.sourceOffset, word.start),
          globalEnd: absolutePosition(record.sourceOffset, word.end)
        });
      }
      for (const category of categories) {
        // This includes per-line singletons and already grouped oi/ui units.
        for (const sound of record.line.soundGroups?.[category] || []) {
          if (!collected[category].has(sound.phone)) collected[category].set(sound.phone, []);
          const occurrences = collected[category].get(sound.phone);
          for (const occurrence of sound.occurrences) {
            occurrences.push(copyOccurrence(occurrence, record, totalPhones));
            categoryCounts[category]++;
          }
        }
      }
      totalPhones += record.line.occurrences?.length ?? record.line.stats?.phones ?? 0;
    }
    const soundGroups = {alliterations: [], assonances: []};
    for (const category of categories) {
      const kind = category === 'assonances' ? 'assonance' : 'alliteration';
      for (const [phone, occurrences] of collected[category]) {
        soundGroups[category].push(makeSound(phone, kind, occurrences, words, totalPhones, categoryCounts[category]));
      }
      soundGroups[category].sort(compareSounds);
    }
    const groups = Object.fromEntries(categories.map(category => [category,
      soundGroups[category].filter(sound => sound.repeated)]));
    const notable = [...soundGroups.alliterations, ...soundGroups.assonances]
      .filter(sound => sound.count >= STANZA_POLICY.minimumOccurrences
        && sound.wordCount >= STANZA_POLICY.minimumWords)
      .sort(compareSounds);
    const startNumber = records[0].number;
    const endNumber = records.at(-1).number;
    return {
      id: `sound-block-${records[0].lineIndex}-${records.at(-1).lineIndex}`,
      index,
      type: explicit ? 'stanza' : 'passage',
      explicit,
      label: `${explicit ? 'Strophe' : 'Passage'} ${index + 1} · lignes ${startNumber}–${endNumber}`,
      startNumber,
      endNumber,
      lineIndices: records.map(record => record.lineIndex),
      sourceStart: records[0].sourceOffset,
      sourceEnd: records.at(-1).sourceOffset + records.at(-1).original.length,
      soundGroups,
      groups,
      stats: {
        lines: records.length,
        words: words.size,
        phones: totalPhones,
        alliterations: groups.alliterations.length,
        assonances: groups.assonances.length
      },
      notable: notable.length > 0,
      notableSoundCount: notable.length,
      notableSounds: notable.slice(0, STANZA_POLICY.summaryLimit)
    };
  }

  function analyzeStanzas(analysis) {
    const {explicit, groups} = splitGroups(prepareLines(analysis));
    return groups.map((records, index) => aggregateGroup(records, index, explicit));
  }

  return {analyzeStanzas, STANZA_POLICY};
})();
