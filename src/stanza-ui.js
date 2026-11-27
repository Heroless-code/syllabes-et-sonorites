// This scope belongs to the bottom summary. The main inventory stays per verse.
let sonorityScope = 'line';
const stanzaCache = new WeakMap();
const stanzaLineCache = new WeakMap();
const stanzaStates = new Map();
const stanzaViews = new Map();

function getStanzas(result) {
  if (!stanzaCache.has(result)) stanzaCache.set(result, analyzeStanzas(getSonorities(result)));
  return stanzaCache.get(result);
}

function stanzaState(blockId) {
  if (!stanzaStates.has(blockId)) stanzaStates.set(blockId, {
    selected:new Set(), hiddenPhones:new Set(),
    categories:{alliterations:true, assonances:true}, detailPhone:null, expanded:false
  });
  return stanzaStates.get(blockId);
}

function resetStanzaSelections() {
  stanzaStates.clear();
  stanzaViews.clear();
}

function syncSonorityScope() {
  for (const scope of ['line', 'stanza']) {
    $('sonority-scope-' + scope).setAttribute('aria-pressed', String(scope === sonorityScope));
  }
  const title = 'Afficher ou masquer les sons présents une seule fois dans chaque vers';
  $('sonority-singletons').title = title;
  $('sonority-singletons').setAttribute('aria-label', '×1, sons présents une fois dans chaque vers');
  $('stanza-reading').hidden = sonorityScope !== 'stanza';
}

function stanzaLineAnalysis(block, lineIndex) {
  if (!stanzaLineCache.has(block)) {
    const analyses = new Map(block.lineIndices.map(index => [index, {soundGroups:{alliterations:[], assonances:[]}}]));
    for (const kind of ['alliterations', 'assonances']) {
      for (const group of block.soundGroups[kind]) {
        const byLine = new Map();
        for (const occurrence of group.occurrences) {
          if (!byLine.has(occurrence.lineIndex)) byLine.set(occurrence.lineIndex, []);
          byLine.get(occurrence.lineIndex).push(occurrence);
        }
        for (const index of block.lineIndices) {
          analyses.get(index).soundGroups[kind].push({...group, occurrences:byLine.get(index) || []});
        }
      }
    }
    stanzaLineCache.set(block, analyses);
  }
  return stanzaLineCache.get(block).get(lineIndex);
}

function stanzaSoundDescription(sound) {
  const plural = (count, singular, multiple) => count + ' ' + (count === 1 ? singular : multiple);
  return '/' + sound.phone + '/ — ' + plural(sound.count, 'occurrence', 'occurrences') +
    ' dans ' + plural(sound.wordCount, 'mot', 'mots') + ' et ' + plural(sound.lineCount, 'ligne', 'lignes');
}

function refreshStanza(view) {
  const state = stanzaState(view.block.id);
  const active = sonorityScope === 'stanza' && (state.selected.size > 0 || state.hiddenPhones.size > 0 ||
    !state.categories.alliterations || !state.categories.assonances);
  // Never overwrite the verse chip counts with the aggregated stanza counts.
  if (active || view.painted) {
    for (const row of view.rows) {
      const categories = sonorityVerseCategories.get(row.lineIndex) || sonorityCategories;
      const hidden = sonorityHiddenPhones.get(row.lineIndex) || new Set();
      focusSonority(row.entry, row.lineAnalysis, sonoritySelections.get(row.lineIndex) || new Set(), {
        categories, hiddenPhones:hidden, showSingletons
      });
      if (!active) continue;
      const groups = [...row.analysis.soundGroups.alliterations, ...row.analysis.soundGroups.assonances];
      const allowed = group => {
        const kind = group.kind === 'assonance' ? 'assonances' : 'alliterations';
        return categories[kind] && state.categories[kind] && !state.hiddenPhones.has(group.phone) && !hidden.has(group.phone);
      };
      const focused = new Set(groups.filter(group => allowed(group) && state.selected.has(group.phone)).map(group => group.phone));
      if (focused.size) markSounds(row.original, groups.filter(allowed), focused);
      else if (state.selected.size || state.hiddenPhones.size) {
        // Hiding the last focused sound leaves the stanza uncoloured; it must
        // not bring back the overview or a previous verse selection.
        markSounds(row.original, [], new Set([...state.selected, ...state.hiddenPhones]));
      }
      else {
        const baseline = [...row.lineAnalysis.soundGroups.alliterations, ...row.lineAnalysis.soundGroups.assonances];
        const visible = baseline.filter(group => allowed(group) && (showSingletons || group.count > 1));
        const selected = sonoritySelections.get(row.lineIndex) || new Set();
        markSounds(row.original, visible, new Set(visible.filter(group => selected.has(group.phone)).map(group => group.phone)));
      }
    }
  }
  view.painted = active;
  const sounds = [...view.block.soundGroups.alliterations, ...view.block.soundGroups.assonances];
  const byPhone = new Map(sounds.map(sound => [sound.phone, sound]));
  if (view.panel) {
    focusSonority(view.panel, view.block, state.selected, {...state, showSingletons:true});
    for (const chip of view.panel.querySelectorAll('.sonority-chip')) {
      const sound = byPhone.get(chip.dataset.phone);
      chip.dataset.lines = sound.lineCount;
      chip.setAttribute('aria-label', chip.getAttribute('aria-label') + ' · ' + sound.lineCount + ' lignes concernées');
      chip.title += ' · ' + sound.lineCount + ' lignes concernées';
    }
  }
  const sound = byPhone.get(state.detailPhone);
  if (view.detail) {
    view.detail.hidden = !sound;
    if (sound) {
      const notes = [stanzaSoundDescription(sound)];
      if (sound.uncertain) notes.push('Lecture variable ou proposée.');
      if (sound.unalignedCount) notes.push(sound.unalignedCount + ' occurrence(s) sans correspondance graphique certaine.');
      if (state.hiddenPhones.has(sound.phone)) notes.push('Couleur masquée.');
      view.detail.textContent = notes.join(' ');
    }
  }
  for (const chip of view.summaryChips) {
    const phone = chip.dataset.phone;
    const selected = state.selected.has(phone), hidden = state.hiddenPhones.has(phone);
    const status = hidden ? 'Couleur masquée. Cliquez pour la rétablir avec les autres sons sélectionnés.'
      : selected ? 'Son sélectionné. Cliquez pour masquer sa couleur.'
      : 'Cliquez pour ajouter ce son aux autres sons sélectionnés.';
    chip.dataset.sonorityState = hidden ? 'hidden' : selected ? 'focused' : 'visible';
    chip.classList.toggle('sonority-hidden', hidden);
    chip.setAttribute('aria-pressed', String(selected));
    chip.setAttribute('aria-label', stanzaSoundDescription(byPhone.get(phone)) + '. ' + status);
    chip.title = chip.getAttribute('aria-label');
  }
}

function clearStanzaFocus(lineIndex) {
  if (sonorityScope !== 'stanza') return;
  for (const view of stanzaViews.values()) {
    if (!view.block.lineIndices.includes(lineIndex)) continue;
    const state = stanzaState(view.block.id);
    state.selected.clear();
    state.hiddenPhones.clear();
    state.categories = {alliterations:true, assonances:true};
    refreshStanza(view);
  }
}

function clearStanzaCategory(kind, lineIndex) {
  for (const view of stanzaViews.values()) {
    if (lineIndex !== undefined && !view.block.lineIndices.includes(lineIndex)) continue;
    const state = stanzaState(view.block.id);
    for (const phone of state.selected) {
      if ((isAssonance(phone) ? 'assonances' : 'alliterations') === kind) state.selected.delete(phone);
    }
  }
}

function selectStanzaSound(blockId, phone) {
  const state = stanzaState(blockId);
  if (state.hiddenPhones.delete(phone)) state.selected.add(phone);
  else if (state.selected.delete(phone)) state.hiddenPhones.add(phone);
  else state.selected.add(phone);
  state.detailPhone = phone;
  let rebuild = false;
  if (state.selected.has(phone)) {
    const kind = isAssonance(phone) ? 'assonances' : 'alliterations';
    rebuild = !state.categories[kind];
    state.categories[kind] = true;
    const block = getStanzas(currentResult).find(candidate => candidate.id === blockId);
    for (const index of block.lineIndices) {
      const categories = sonorityVerseCategories.get(index) || {...sonorityCategories};
      if (!categories[kind]) rebuild = true;
      categories[kind] = true;
      sonorityVerseCategories.set(index, categories);
      sonorityHiddenPhones.get(index)?.delete(phone);
    }
  }
  // The shortcut and full inventory share one state. Most clicks only repaint
  // this stanza and keep the rest of the result DOM and phonetics untouched.
  if (rebuild) render(currentResult);
  else {
    const view = stanzaViews.get(blockId);
    if (view) refreshStanza(view);
  }
}

function revealStanza(blockId, phone) {
  if (phone) selectStanzaSound(blockId, phone);
  const anchor = stanzaViews.get(blockId)?.anchor;
  anchor?.scrollIntoView({block:'start', behavior:'auto'});
  anchor?.focus({preventScroll:true});
}

function renderStanzaInventory(view) {
  const {block} = view;
  const state = stanzaState(block.id);
  const panel = document.createElement('div');
  panel.id = 'inventory-' + block.id;
  panel.className = 'stanza-inventory';
  renderSonorityPanel(panel, block, {
    ...state, showSingletons:true,
    onSelect:phone => selectStanzaSound(block.id, phone),
    onToggleCategory:kind => {
      state.categories[kind] = !state.categories[kind];
      if (!state.categories[kind]) for (const phone of state.selected) {
        if ((isAssonance(phone) ? 'assonances' : 'alliterations') === kind) state.selected.delete(phone);
      }
      renderStanzaSummary(getStanzas(currentResult));
      stanzaViews.get(block.id)?.panel.querySelector('[data-category="' + kind + '"]')?.focus({preventScroll:true});
    }
  });
  panel.querySelector('.sonorities-panel').setAttribute('aria-label', 'Tous les sons de ' + block.label);
  for (const button of panel.querySelectorAll('.sonority-category-toggle')) {
    button.title = 'Afficher ou masquer cette catégorie dans cet inventaire de strophe.';
  }
  view.panel = panel;
  return panel;
}

function renderStanzaSummary(blocks) {
  $('sonority-summary-note').textContent = 'Au moins 8 occurrences dans 4 mots pour un même son. Cliquez pour cumuler les sons dans la strophe ; recliquez pour masquer ou rétablir leur couleur. Repérage exploratoire.';
  const list = $('sonority-summary-list');
  const items = document.createDocumentFragment();
  for (const view of stanzaViews.values()) {
    view.panel = null; view.detail = null; view.summaryChips = [];
  }
  for (const block of blocks) {
    if (!block.notableSounds.length) continue;
    const state = stanzaState(block.id);
    const view = stanzaViews.get(block.id);
    const item = document.createElement('li');
    item.className = 'notable-stanza';
    item.dataset.stanzaId = block.id;
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.className = 'stanza-jump';
    jump.textContent = block.label;
    jump.addEventListener('click', () => revealStanza(block.id));
    const details = document.createElement('div');
    details.className = 'notable-details';
    for (const sound of block.notableSounds) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'notable-sound';
      chip.dataset.phone = sound.phone;
      chip.dataset.kind = sound.kind;
      chip.textContent = '/' + sound.phone + '/ ×' + sound.count;
      chip.title = stanzaSoundDescription(sound);
      chip.setAttribute('aria-label', stanzaSoundDescription(sound) + '. Isoler dans ' + block.label);
      chip.setAttribute('aria-pressed', String(state.selected.has(sound.phone)));
      applySonorityStyle(chip, [sound.phone]);
      chip.addEventListener('click', () => revealStanza(block.id, sound.phone));
      details.append(chip);
      view?.summaryChips.push(chip);
    }
    const explore = document.createElement('button');
    explore.type = 'button';
    explore.className = 'stanza-explore';
    explore.textContent = 'Tous les sons';
    explore.setAttribute('aria-expanded', String(state.expanded));
    explore.setAttribute('aria-controls', 'inventory-' + block.id);
    explore.addEventListener('click', () => {
      state.expanded = !state.expanded;
      renderStanzaSummary(blocks);
      list.querySelector('[data-stanza-id="' + block.id + '"] .stanza-explore')?.focus({preventScroll:true});
    });
    item.append(jump, details, explore);
    if (view) {
      if (state.expanded) item.append(renderStanzaInventory(view));
      const detail = document.createElement('p');
      detail.className = 'stanza-detail';
      detail.setAttribute('role', 'status');
      detail.setAttribute('aria-live', 'polite');
      view.detail = detail;
      item.append(detail);
      refreshStanza(view);
    }
    items.append(item);
  }
  list.replaceChildren(items);
  const hasNotable = blocks.some(block => block.notableSounds.length);
  list.hidden = !hasNotable;
  $('sonority-summary-empty').hidden = hasNotable;
  $('sonority-summary-empty').textContent = 'Aucun groupe n’atteint le seuil de 8 occurrences dans 4 mots.';
}
