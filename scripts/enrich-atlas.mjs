import fs from 'node:fs';
import path from 'node:path';

export function enrichAtlas(db, scripts, output, files) {
  const read = file => JSON.parse(fs.readFileSync(path.join(scripts, file), 'utf8'));
  const byId = new Map(db.characters.map(record => [record.id, record]));
  function asset(relative) {
    if (!relative?.startsWith('game-art/') || relative.includes('..') || !fs.statSync(path.join(output, relative)).isFile()) {
      throw Error('Missing packaged portrait: ' + relative);
    }
    files.add(relative);
    return relative;
  }
  function cite(record, url, title, supports) {
    if (url && !record.sources.some(item => item.url === url && item.supports === supports))
      record.sources.push({url, title, supports});
  }
  const names = read('atlas-fan-discovery-labels.json');
  for (const work of names.works) db.labels.works[work.work] ||= work.label;
  for (const item of names.characters) {
    const c = byId.get(item.id);
    if (c?.name !== item.originalName || !item.works.some(work => c.works.includes(work))) throw Error('Character identity changed: ' + item.id);
    c.nameKorean ||= item.nameKorean;
    c.aliases = [...new Set([...c.aliases, c.nameKorean, ...(item.aliases || [])])];
    for (const ref of item.sources) cite(c, ref.url, ref.title, '한국어 이름');
  }
  const workSources = new Map(names.works.map(work => [work.work,work.sources]));
  for (const c of db.characters) {
    c.displayWorks = c.works.map((raw,i) => db.labels.works[raw] || c.displayWorks?.[i] || raw);
    for (const raw of c.works) for (const ref of workSources.get(raw) || []) cite(c, ref.url, ref.title, '한국어 작품명');
  }
  const gameDetails = {...read('atlas-game-details.json'), ...read('atlas-travelers.json')};
  for (const [id, item] of Object.entries(gameDetails)) {
    const c = byId.get(id);
    if (!c || (item.originalName && (item.originalName !== c.name || !c.works.includes('원신')))) throw Error('Game identity changed: ' + id);
    if (item.nameKorean) {
      c.nameKorean = item.nameKorean;
      c.aliases = [...new Set([...c.aliases, c.nameKorean, ...item.aliases])];
      cite(c, item.nameSource, '원신 한국어 캐릭터 명단', '여행자 한국어 이름');
    }
    c.gameFacts = item.facts;
    if (item.gender && c.gender === '기타·불명') c.gender = item.gender;
    if (item.variant || item.recordKind === 'unit_variant') c.recordKind = 'unit_variant';
    if (item.fallback) c.fallbackAsset = item.fallback;
    if (item.scopeNote) cite(c, item.source, '남녀 여행자 공통 일러스트', '이미지');
    else cite(c, item.source, c.works.includes('원신') ? '원신 캐릭터 데이터' : '니케 편성 실험실 캐릭터 자료', Object.keys(item.facts).join(' · '));
    if (item.portraitAsset) {
      c.originalImageUrl ||= c.imageUrl;
      c.imageUrl = item.portraitSource;
      c.imageSourceUrl = item.originalName ? item.source : item.portraitSource;
      c.cardAsset = asset(item.portraitAsset);
    }
  }
  const students = read('atlas-game-art/bluearchive-overlay.json').entries;
  const rosterSize = db.characters.filter(c => c.works.includes('블루 아카이브')).length;
  if (new Set(students.map(c => c.id)).size !== rosterSize || students.length !== rosterSize) throw Error('Incomplete Blue Archive portrait roster');
  for (const item of students) {
    const c = byId.get(item.id);
    if (c?.name !== item.originalName || !c.works.includes('블루 아카이브')) throw Error('Student identity changed: ' + item.id);
    const previous = c.nameKorean;
    c.nameKorean = item.nameKorean || previous;
    c.aliases = [...new Set([...c.aliases, previous, c.nameKorean, ...item.aliases].filter(Boolean))];
    c.recordKind = item.recordKind;
    c.originalImageUrl ||= c.imageUrl;
    c.imageUrl = item.imageUrl;
    c.imageSourceUrl = item.profileUrl;
    c.cardAsset = asset(item.imageAsset.path);
    c.detailAsset = asset(item.detailImageAsset.path);
    cite(c, item.profileUrl, 'SchaleDB 학생 도감', '학생·의상');
    cite(c, item.koreanSourceUrl, 'SchaleDB 한국어 학생 명단', '한국어 이름·학원·동아리·역할');
    cite(c, item.detailImageUrl, '학생 기본 일러스트', '상세 이미지');
    if (item.context) c.gameFacts = item.context;
  }
  db.meta.readerRevision = '2026-12-01';
  return names;
}
