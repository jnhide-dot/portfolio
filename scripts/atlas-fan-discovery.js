/* Character Atlas fan discovery. No network, DOM access, or source-record mutation.
 * Usage: const discovery = AtlasDiscovery.create(DB, DB.discovery);
 * Character names require an exact ID, original name, and at least one scoped work.
 * Work translations use exact stored work titles; no franchise-prefix expansion.
 */
(function (root) {
  'use strict';

  const list = value => Array.isArray(value) ? value : [];
  const text = value => typeof value === 'string' ? value : '';
  const unique = values => [...new Set(values.filter(Boolean))];
  const identity = value => text(value).normalize('NFKC').trim();
  const normalize = value => text(value).normalize('NFKC').toLowerCase()
    .normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
    .replace(/[^\p{L}\p{N}]/gu, '');
  const normalizedFields = values => unique(values.map(normalize));
  const contains = (fields, token) => fields.some(field => field.includes(token));
  const confirmedTag = tag => ['확인','공식 설정 확인','출처 확인','출처 명시'].includes(tag.status);

  function create(DB, supplement) {
    DB = DB || {};
    supplement = supplement || DB.discovery || {};
    const baseWorks = DB.labels && DB.labels.works || {};
    const supplementalWorks = new Map();
    const supplementalCharacters = new Map();
    const traitAliases = new Map(list(DB.taxonomy).map(term => [term.name, list(term.aliases)]));
    const cache = new WeakMap();
    const confirmedCache = new WeakMap();
    let previousQuery = null;
    let previousParsed = null;

    for (const entry of list(supplement.works)) {
      if (!entry || !entry.work || !entry.label) continue;
      const key = identity(entry.work);
      // Ambiguous duplicate labels are deliberately not guessed.
      if (supplementalWorks.has(key) && supplementalWorks.get(key)?.label !== entry.label) {
        supplementalWorks.set(key, null);
      } else if (!supplementalWorks.has(key)) supplementalWorks.set(key, entry);
    }
    for (const entry of list(supplement.characters)) {
      if (!entry || !entry.id || !entry.originalName || !list(entry.works).length) continue;
      if (!supplementalCharacters.has(entry.id)) supplementalCharacters.set(entry.id, entry);
      else supplementalCharacters.set(entry.id, null);
    }

    function getCharacterSupplement(c) {
      const entry = supplementalCharacters.get(c.id);
      return entry && entry.originalName === c.name &&
        list(entry.works).some(work => list(c.works).includes(work)) ? entry : null;
    }
    function getDisplayName(c) {
      return c.nameKorean || getCharacterSupplement(c)?.nameKorean || c.name || '';
    }
    function getWorkLabel(raw) {
      return baseWorks[raw] || supplementalWorks.get(identity(raw))?.label || raw;
    }
    function getDisplayWorks(c) {
      const original = list(c.works);
      const displayed = list(c.displayWorks);
      if (!original.length) return displayed.slice();
      return original.map((raw, index) => {
        const label = getWorkLabel(raw);
        if (label !== raw) return label;
        return displayed[index] || raw;
      });
    }
    function getRepresentativeWork(c) {
      // Preserve source order. A translated label does not assert an origin work.
      return getDisplayWorks(c)[0] || '';
    }
    function getNameSources(c) {
      const entry = getCharacterSupplement(c);
      if (!entry || (c.nameKorean && c.nameKorean !== entry.nameKorean)) return [];
      return list(entry.sources).map(source => ({ ...source }));
    }
    function getWorkSources(raw) {
      const entry = supplementalWorks.get(identity(raw));
      return entry && getWorkLabel(raw) === entry.label ?
        list(entry.sources).map(source => ({ ...source })) : [];
    }
    function index(c, confirmedOnly = false) {
      const target = confirmedOnly ? confirmedCache : cache;
      if (target.has(c)) return target.get(c);
      const extra = getCharacterSupplement(c);
      const names = normalizedFields([getDisplayName(c), c.name, c.nameOriginal,
        ...list(c.aliases), extra?.nameKorean, ...list(extra?.aliases)]);
      const workAliases = list(c.works).flatMap(raw =>
        list(supplementalWorks.get(identity(raw))?.aliases));
      const works = normalizedFields([...list(c.works), ...getDisplayWorks(c),
        ...list(c.workAliases), ...workAliases]);
      const traits = list(c.tags).flatMap(tag => {
        if (confirmedOnly && !confirmedTag(tag)) return [];
        const key = typeof tag === 'string' ? tag : tag?.name;
        return [key, ...traitAliases.get(key) || []];
      });
      const other = normalizedFields([...list(c.searchTerms), ...Object.values(c.gameFacts || {}), ...traits]);
      const fields = unique([...names, ...works, ...other]);
      const result = { names, works, other, fields, searchText: fields.join('\u0000') };
      target.set(c, result);
      return result;
    }
    function parseQuery(query) {
      query = text(query);
      if (query === previousQuery) return previousParsed;
      const tokens = unique(query.trim().split(/\s+/u).map(normalize));
      previousQuery = query;
      previousParsed = { tokens, whole: normalize(query) };
      return previousParsed;
    }
    function getSearchText(c) { return index(c).searchText; }
    function matches(c, query) {
      const parsed = parseQuery(query);
      if (!parsed.tokens.length) return true;
      const fields = index(c).fields;
      return parsed.tokens.every(token => contains(fields, token));
    }
    function score(c, query, confirmedOnly = false) {
      const parsed = parseQuery(query);
      if (!parsed.tokens.length) return 0;
      const data = index(c, confirmedOnly);
      if (!parsed.tokens.every(token => contains(data.fields, token))) return -1;
      if (data.names.includes(parsed.whole)) return 1000;
      if (parsed.tokens.every(token => data.names.some(name => name === token))) return 950;
      if (parsed.tokens.every(token => contains(data.names, token))) return 800;
      const nameHits = parsed.tokens.filter(token => contains(data.names, token)).length;
      if (nameHits) return 600 + nameHits;
      if (data.works.includes(parsed.whole)) return 400;
      if (parsed.tokens.every(token => contains(data.works, token))) return 300;
      return 100;
    }

    return Object.freeze({ normalize, getDisplayName, getWorkLabel, getDisplayWorks,
      getRepresentativeWork, getSearchText, matches, score, getNameSources,
      getWorkSources, getCharacterSupplement });
  }

  root.AtlasDiscovery = Object.freeze({ create, normalize, confirmedTag });
})(typeof window !== 'undefined' ? window : globalThis);
