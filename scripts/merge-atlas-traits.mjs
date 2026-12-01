const checked = new Set(['확인','공식 설정 확인','출처 확인','출처 명시']);
const authority = status => checked.has(status) ? 2 : /해석|추정/.test(status || '') ? 1 : 0;

function validReference(ref) {
  if (!ref?.title || !ref.url) return false;
  try { return ['https:', 'http:'].includes(new URL(ref.url).protocol); }
  catch { return false; }
}

export function coverage(characters) {
  const total = {anime:0, game:0, tags:0, confirmed:0, distinct:0};
  const names = new Set();
  for (const c of characters) {
    if (c.tags.length) total[c.media]++;
    total.tags += c.tags.length;
    for (const t of c.tags) {
      names.add(typeof t === 'string' ? t : t.name);
      if (checked.has(t.status)) total.confirmed++;
    }
  }
  total.distinct = names.size;
  return total;
}

export function mergeAtlasTraits(db, bundles, glosses={}, {revision='2026-12-01',coverageKey='traitExpansion'}={}) {
  const byId = new Map(db.characters.map(c=>[c.id,c]));
  const terms = new Map(db.taxonomy.map(t=>[t.name,t]));
  const ids = new Set(db.taxonomy.map(t=>t.id));
  const before = coverage(db.characters);
  const affected = new Set();
  const departments = {};
  let refined = 0;
  for (const bundle of Object.values(bundles)) {
    for (const term of bundle.terms) {
      if (!term.name || !term.category || !term.description || !term.sources?.length ||
          !term.sources.every(validReference)) throw Error('Incomplete trait definition: '+term.name);
      if (terms.has(term.name)) {
        if (terms.get(term.name).category !== term.category) throw Error('Trait category conflict: '+term.name);
        continue;
      }
      const id='trait-'+term.name;
      if (ids.has(id)) throw Error('Trait ID collision: '+id);
      const record={id, name:term.name, category:term.category, description:glosses[term.name]||term.description,
        aliases:[...new Set(term.aliases||[])], sourceUrl:term.sources[0].url,
        sources:term.sources, sourceStatus:'용어 분류 참고', assignmentRule:term.assignmentRule||term.description};
      terms.set(term.name,record);
      ids.add(id);
      db.taxonomy.push(record);
    }
  }
  for (const [department, bundle] of Object.entries(bundles)) {
    const added = new Set();
    const seen = new Set();
    let updates=0;
    for (const a of bundle.assignments) {
      const c=byId.get(a.id), term=terms.get(a.tag);
      if (!c || !term || !validReference(a.source) || !a.evidence?.trim() || !['출처 확인','해석'].includes(a.status))
        throw Error('Invalid character trait: '+[a.id,a.tag,a.status].join(' '));
      const key=c.id+'|'+term.name;
      if(seen.has(key)) throw Error('Duplicate submission in '+department+': '+key);
      seen.add(key);
      const next={name:a.tag,category:term.category,status:a.status,evidence:a.evidence,
        sourceUrl:a.source.url,sourceTitle:a.source.title};
      const previous=c.tags.find(t=>(typeof t==='string'?t:t.name)===term.name);
      if (previous) {
        const index=c.tags.indexOf(previous);
        const old=typeof previous==='string'?{name:previous,category:term.category}:previous;
        const useNew=authority(old.status)<authority(next.status)||
          (authority(old.status)===authority(next.status)&&(!old.evidence||!old.sourceUrl));
        const [main,other]=useNew?[next,old]:[old,next];
        const evidence=[...(old.additionalEvidence||[])];
        if(other.sourceUrl && (main.sourceUrl!==other.sourceUrl||main.evidence!==other.evidence) &&
            !evidence.some(e=>e.url===other.sourceUrl&&e.note===other.evidence)){
          evidence.push({url:other.sourceUrl,title:other.sourceTitle||'속성 근거',note:other.evidence,status:other.status});
        }
        c.tags[index]={...main,...(evidence.length?{additionalEvidence:evidence}:{})};
        updates++;
      } else {
        c.tags.push(next);
        added.add(key);
      }
      if (a.tag==='하프엘프' && checked.has(a.status)) {
        const earlier=c.tags.find(t=>t.name==='엘프' && t.status==='검토 필요' && /half[- ]elf/i.test(t.evidence));
        if (earlier) {
          c.tags.splice(c.tags.indexOf(earlier),1);
          (c.refinedTraits ||= []).push({...earlier,replacement:a.tag});
          refined++;
        }
      }
      affected.add(c.id);
    }
    departments[department]={submitted:seen.size,added:added.size,existing:updates};
  }
  const after=coverage(db.characters);
  const report={revision,before,after,affectedCharacters:affected.size,refined,departments,terms:db.taxonomy.length};
  db.coverage[coverageKey]=report;
  return report;
}
