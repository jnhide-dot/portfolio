import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {coverage,mergeAtlasTraits} from './merge-atlas-traits.mjs';
import {isMoeTerm} from './atlas-moe.mjs';

export const censusRevision='2026-12-02';
export const levelNames={profile:'인물 소개·정보표',excerpt:'문단·필드 발췌',roster:'등장 명단만 확인',unavailable:'자료 미확보'};
const levels=Object.keys(levelNames);
const tagName=t=>typeof t==='string'?t:t.name;
const firstWork=(c,db)=>c.displayWorks?.[0]||db.labels?.works?.[c.works?.[0]]||c.works?.[0]||'작품 미상';
const newCounts=()=>({total:0,profile:0,excerpt:0,roster:0,unavailable:0,tagged:0,newlyTagged:0,added:0});
function count(t,c){
  t.total++;
  t[c.traitSurvey.level]++;
  if(c.tags.length)t.tagged++;
  if(c.traitSurvey.added.length && c.tags.every(x=>c.traitSurvey.added.includes(tagName(x))))t.newlyTagged++;
  t.added+=c.traitSurvey.added.length;
}
function safeUrl(value){
  if(!value)return false;
  try{const u=new URL(value);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&!/[?&](?:access_token|api_key|signature|token)=/i.test(value);}
  catch{return false;}
}
export function applyCensus(db,bundles){
  const byId=new Map(db.characters.map(c=>[c.id,c]));
  const originalMoe=new Set(db.taxonomy.filter(isMoeTerm).map(t=>t.name));
  const oldRows=db.characters.map(c=>({id:c.id,media:c.media,tags:c.tags.filter(t=>originalMoe.has(tagName(t)))}));
  const baseline=new Map(oldRows.filter(c=>c.tags.length).map(c=>[c.id,new Set(c.tags.map(tagName))]));
  for(const c of db.characters)c.traitSurvey={level:'unavailable',sources:[],added:[]};
  for(const [key,b] of Object.entries(bundles)){
    for(const entry of b.localizations||[]){
      const c=byId.get(entry.id);
      if(!c||!/[가-힣]/.test(entry.name)||!safeUrl(entry.source))throw Error('Invalid sourced name '+entry.id);
      if(c.nameKorean)continue;
      c.nameKorean=entry.name;
      c.aliases=[...new Set([...(c.aliases||[]),entry.name])];
      c.localizationStatus='한국어 인물 문서 확인';
      c.sources.push({title:entry.name+' · 나무위키',url:entry.source,supports:'캐릭터 한국어 이름 표기'});
    }
    const scope=key==='anime'?'anime':key==='games'?'game':null;
    const primary=new Set();
    const add=(row,required)=>{
      const [id,level,url]=row,c=byId.get(id);
      if(!c||!Object.hasOwn(levelNames,level)||(level!=='unavailable'&&!safeUrl(url))||(url&&!safeUrl(url)))throw Error('Invalid survey row '+key+' '+id);
      if(scope&&c.media!==scope)throw Error('Survey media mismatch '+id);
      if(required&&scope){if(primary.has(id))throw Error('Repeated primary row '+id);primary.add(id);}
      const survey=c.traitSurvey;
      if(levels.indexOf(level)<levels.indexOf(survey.level))survey.level=level;
      if(!url)return;
      const old=survey.sources.find(s=>s.url===url);
      if(!old)survey.sources.push({level,url});
      else if(levels.indexOf(level)<levels.indexOf(old.level))old.level=level;
    };
    for(const row of b.audit)add(row,true);
    for(const row of b.additionalAudit||[])add(row,false);
    if(scope&&primary.size!==db.characters.filter(c=>c.media===scope).length)throw Error('Incomplete primary survey '+key);
  }
  const changes=mergeAtlasTraits(db,bundles,{}, {revision:censusRevision,coverageKey:'censusChanges'});
  db.settingTaxonomy=db.taxonomy.filter(t=>!isMoeTerm(t));
  db.taxonomy=db.taxonomy.filter(isMoeTerm);
  const moe=new Set(db.taxonomy.map(t=>t.name));
  const seen=new Set(),affected=new Set();
  for(const [key,b] of Object.entries(bundles)){
    const d={submitted:0,added:0,existing:0};
    for(const a of b.assignments)if(moe.has(a.tag)){
      const pair=a.id+'|'+a.tag;d.submitted++;affected.add(a.id);
      if(seen.has(pair)||baseline.get(a.id)?.has(a.tag))d.existing++;else d.added++;
      seen.add(pair);
    }
    changes.departments[key]=d;
  }
  const total=newCounts(), media={anime:newCounts(),game:newCounts()}, games=new Map();
  for(const c of db.characters){
    const facts=c.tags.filter(t=>!moe.has(tagName(t)));
    if(facts.length)c.settings=facts;
    c.tags=c.tags.filter(t=>moe.has(tagName(t)));
    c.traitSurvey.added=c.tags.map(tagName).filter(t=>!baseline.get(c.id)?.has(t));
    c.traitSurvey.sources.sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level));
    count(total,c);count(media[c.media],c);
    if(c.media==='game'){
      const work=firstWork(c,db);
      if(!games.has(work))games.set(work,{name:work,...newCounts()});
      count(games.get(work),c);
    }
  }
  Object.assign(changes,{before:coverage(oldRows),after:coverage(db.characters),affectedCharacters:affected.size,terms:db.taxonomy.length,refined:0});
  const report={revision:censusRevision,total,media,games:[...games.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'ko')),changes};
  db.coverage.traitCensus=report;
  if(db.labels)db.labels.koreanCharacterNames=db.characters.filter(c=>c.nameKorean).length;
  db.meta.readerRevision=censusRevision;
  return report;
}

const csvCell=value=>{
  let s=String(value??'').replace(/[\r\n]+/g,' ');
  if(/^[\s]*[=+@-]/.test(s)||/^\t/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
};
export function writeCensusFiles(db,bundles,write,gzipAsset){
  const csvRows=[['ID','이름','분류','대표 작품','자료 확인 수준','수록 모에속성','이번에 추가한 속성','조사 자료 주소','캐릭터 설정'].map(csvCell).join(',')];
  for(const c of db.characters){
    const s=c.traitSurvey;
    csvRows.push([c.id,c.nameKorean||c.nameOriginal||c.name,c.media==='anime'?'애니':'모바일 게임',firstWork(c,db),levelNames[s.level],
      c.tags.map(tagName).join(' | '),s.added.join(' | '),s.sources.map(source=>source.url).join(' | '),(c.settings||[]).map(tagName).join(' | ')].map(csvCell).join(','));
  }
  const plain=Buffer.from('\uFEFF'+csvRows.join('\r\n')+'\r\n'),zipped=gzipSync(plain,{level:9});
  const sha256=createHash('sha256').update(zipped).digest('hex');
  const path='data/census.'+sha256.slice(0,16)+'.csv.gz';
  write(path,zipped);
  const vn=bundles.anime;
  const vnSource=url=>/^https?:\/\/(?:www\.)?vndb\.org\//i.test(url);
  const vnAudit=new Map([...vn.audit,...vn.additionalAudit||[]].filter(row=>vnSource(row[2])).map(row=>[row[0],row]));
  const vndb=gzipAsset('census-vndb',{credits:vn.credits,audit:[...vnAudit.values()],assignments:vn.assignments.filter(a=>vnSource(a.source.url))});
  const base=bundles.bangumi,bangumiParts=[base,bundles['bangumi-alias'],bundles['bangumi-text']].filter(Boolean);
  const terms=new Map();
  for(const term of bangumiParts.flatMap(b=>b.terms))if(!terms.has(term.name))terms.set(term.name,term);
  const bangumi=gzipAsset('census-bangumi',{...base,terms:[...terms.values()],audit:[...base.audit,...bundles['bangumi-alias']?.audit||[]],assignments:bangumiParts.flatMap(b=>b.assignments)});
  return {csv:{path,sha256,bytes:zipped.length,decodedBytes:plain.length,records:db.characters.length},vndb,bangumi};
}
