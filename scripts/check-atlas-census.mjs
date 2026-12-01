import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

// Independent output inspection: does not import the packager or merger and never writes files.
const scripts=path.dirname(fileURLToPath(import.meta.url));
const levels=['profile','excerpt','roster','unavailable'];
const levelLabels={profile:'인물 소개·정보표',excerpt:'문단·필드 발췌',roster:'등장 명단만 확인',unavailable:'자료 미확보'};
const headers=['ID','이름','분류','대표 작품','자료 확인 수준','수록 모에속성','이번에 추가한 속성','조사 자료 주소','캐릭터 설정'];
const tagName=t=>typeof t==='string'?t:t.name;
const rank=l=>levels.indexOf(l);
const hash=b=>createHash('sha256').update(b).digest('hex');
const readJson=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const must=(value,message)=>assert.ok(value,message);
const unique=(values,message)=>assert.equal(new Set(values).size,values.length,message);
const validUrl=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password;}catch{return false;}};
const counters=()=>({total:0,profile:0,excerpt:0,roster:0,unavailable:0,tagged:0,newlyTagged:0,added:0});
const safeCsvValue=v=>{let s=String(v??'').replace(/[\r\n]+/g,' ');return /^[\s]*[=+@-]/.test(s)||/^\t/.test(s)?"'"+s:s;};

// RFC 4180 quoting, with the stricter export contract: every cell quoted and records end in CRLF.
export function* csvRows(text){
 let i=0;
 while(i<text.length){
  const row=[];
  for(;;){
   assert.equal(text[i++],'"','CSV cell is not quoted');
   let value='',closed=false;
   while(i<text.length){const ch=text[i++];
    if(ch==='"'){if(text[i]==='"'){value+='"';i++;}else{closed=true;break;}}
    else{must(ch!=='\r'&&ch!=='\n','CSV fields must have line breaks normalized');value+=ch;}
   }
   must(closed,'Unclosed CSV quote');row.push(value);
   if(text[i]===','){i++;continue;}
   assert.equal(text.slice(i,i+2),'\r\n','CSV record must end with CRLF');i+=2;break;
  }
  yield row;
 }
}

function exactCounts(actual,expected,label){
 must(actual&&typeof actual==='object',label+' missing');
 for(const k of Object.keys(expected))assert.equal(actual[k],expected[k],label+'.'+k);
 assert.equal(levels.reduce((n,l)=>n+actual[l],0),actual.total,label+' level denominator');
}
function addCount(target,c){
 target.total++;target[c.traitSurvey.level]++;
 if(c.tags.length)target.tagged++;
 if(c.traitSurvey.added.length&&c.tags.every(t=>c.traitSurvey.added.includes(tagName(t))))target.newlyTagged++;
 target.added+=c.traitSurvey.added.length;
}
function proofContains(tag,a){
 return [{url:tag.sourceUrl,note:tag.evidence},...(tag.additionalEvidence||[])].some(p=>p.url===a.source.url&&p.note===a.evidence);
}
function bangumiExport(bundles){
 const base=bundles.bangumi;must(base,'Bangumi text export requires the main Bangumi bundle');
 const alias=bundles['bangumi-alias'],text=bundles['bangumi-text'];if(!alias&&!text)return base;
 const terms=[...base.terms,...alias?.terms||[],...text?.terms||[]],first=new Map();
 for(const term of terms)if(!first.has(term.name))first.set(term.name,term);
 return {...base,audit:[...base.audit,...alias?.audit||[]],assignments:[...base.assignments,...alias?.assignments||[],...text?.assignments||[]],terms:[...first.values()]};
}
function selfTest(){
 assert.deepEqual([...csvRows('"a","쉼표, 값","인용 ""값"""\r\n')],[['a','쉼표, 값','인용 "값"']]);
 for(const text of ['a,"b"\r\n','"a"\n','"a"','"a","b\r\nc"\r\n','"a",\r\n'])assert.throws(()=>[...csvRows(text)]);
 const a={source:{url:'https://example.org/new'},evidence:'새 근거'};
 must(proofContains({additionalEvidence:[{url:a.source.url,note:a.evidence}]},a),'Additional evidence must satisfy preservation');
 must(!proofContains({sourceUrl:a.source.url,evidence:'다른 근거'},a),'A URL alone must not satisfy evidence preservation');
 assert.throws(()=>exactCounts({total:2,profile:1,excerpt:0,roster:0,unavailable:0},{total:2,profile:1,excerpt:0,roster:0,unavailable:0},'broken'));
 const combined=bangumiExport({bangumi:{terms:[{name:'base-term'}],assignments:['base-proof'],audit:['base-audit'],credit:'credit'},'bangumi-alias':{terms:[{name:'base-term'},{name:'alias-term'}],assignments:['alias-proof'],audit:['alias-audit']},'bangumi-text':{terms:[{name:'text-term'}],assignments:['text-proof'],audit:['text-audit']}});
 assert.deepEqual(combined,{terms:[{name:'base-term'},{name:'alias-term'},{name:'text-term'}],assignments:['base-proof','alias-proof','text-proof'],audit:['base-audit','alias-audit'],credit:'credit'});
 console.log('PASS: quoted CSV, CRLF, malformed CSV rejection, exact evidence, denominators, and combined Bangumi export');
}

async function main(){
 const args=process.argv.slice(2);if(args.includes('--self-test'))return selfTest();
 const option=name=>{const n=args.indexOf(name);if(n<0)return null;must(args[n+1]&&!args[n+1].startsWith('--'),'Missing value for '+name);return args[n+1];};
 for(let i=0;i<args.length;i++)if(!['--dir','--revision'].includes(args[i])&&!(i>0&&['--dir','--revision'].includes(args[i-1])))throw Error('Unknown argument '+args[i]);
 const dir=path.resolve(option('--dir')||path.join(scripts,'../dist/tools/character-atlas'));
 const expectedRevision=option('--revision')||'2026-12-02';
 const manifest=readJson(path.join(dir,'manifest.json'));
 must(manifest.traitCensus,'No manifest.traitCensus: run the final census build first');
 assert.equal(manifest.traitCensus.revision,expectedRevision,'Census revision');
 const verifiedAssets=new Set();
 function asset(meta){
  must(meta&&typeof meta.path==='string','Missing asset descriptor');
  const target=path.resolve(dir,meta.path),rel=path.relative(dir,target);
  must(rel&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel),'Asset leaves package: '+meta.path);
  const b=fs.readFileSync(target);
  if(!verifiedAssets.has(meta.path)){
   assert.equal(b.length,meta.bytes,'Asset byte count '+meta.path);
   assert.equal(hash(b),meta.sha256,'Asset SHA256 '+meta.path);verifiedAssets.add(meta.path);
  }
  const plain=meta.path.endsWith('.gz')?gunzipSync(b):b;
  if(meta.decodedBytes!==undefined)assert.equal(plain.length,meta.decodedBytes,'Decoded bytes '+meta.path);
  return plain;
 }
 function readPart(meta){const value=JSON.parse(asset(meta).toString('utf8').replace(/^\uFEFF/,''));if(meta.records!==undefined)assert.equal(value.length,meta.records,'Shard row count '+meta.path);return value;}
 const shared=readPart(manifest.reader.shared),settingTerms=manifest.research.fields.settingTaxonomy.parts.flatMap(readPart),moeNames=new Set(shared.taxonomy.map(t=>t.name));
 const taxonomy=new Map([...shared.taxonomy,...settingTerms].map(t=>[t.name,t]));
 for(const fact of settingTerms)must(!moeNames.has(fact.name),'Setting also in moe dictionary '+fact.name);
 for(const name of ['학우','사제 관계','대결 상대','교사','퇴마사'])must(!moeNames.has(name),'Ordinary setting in moe filters '+name);
 unique(shared.taxonomy.map(t=>t.name),'Duplicate dictionary names');
 const briefs=new Map(),readerOrder=[],readerCounts={anime:0,game:0};
 for(const part of manifest.reader.parts)for(const c of readPart(part)){
  must(c.id&&!briefs.has(c.id),'Duplicate/missing reader ID '+c.id);must(c.media in readerCounts,'Unknown reader media '+c.id);
  unique(c.tags.map(tagName),'Repeated reader tag '+c.id);readerCounts[c.media]++;readerOrder.push(c.id);
  must(c.tags.every(t=>moeNames.has(tagName(t))),'Non-moe tag in reader '+c.id);
  briefs.set(c.id,{media:c.media,settings:c.settings||[],tags:c.tags.map(t=>typeof t==='string'?{name:t}:{name:t.name,status:t.status})});
 }
 assert.equal(briefs.size,manifest.counts.characters,'Reader denominator');
 assert.equal(readerCounts.anime,manifest.counts.anime,'Anime denominator');assert.equal(readerCounts.game,manifest.counts.games,'Game denominator');
 assert.equal(readerCounts.anime+readerCounts.game,briefs.size,'Media partition');
 const bundles={},submitted=new Map(),expectedSurvey=new Map(),primaryCounts={};let inputAssignmentCount=0;
 const bundleDir=path.join(scripts,'atlas-census');
 const branches=fs.readdirSync(bundleDir,{withFileTypes:true}).filter(e=>e.isFile()&&e.name.endsWith('.json')).map(e=>e.name.slice(0,-5)).sort();
 for(const required of ['anime','games'])must(branches.includes(required),'Missing full-population input bundle '+required);
 for(const branch of branches){
  const bundle=readJson(path.join(scripts,'atlas-census',branch+'.json'));bundles[branch]=bundle;
  must(Array.isArray(bundle.terms)&&Array.isArray(bundle.assignments)&&Array.isArray(bundle.audit),'Invalid input bundle '+branch);
  for(const term of bundle.terms){must(taxonomy.has(term.name),'Missing term '+term.name);assert.equal(taxonomy.get(term.name).category,term.category,'Term category '+term.name);}
  const branchKeys=new Set();
  for(const a of bundle.assignments){
   must(briefs.has(a.id),'Input assignment unknown ID '+branch+' '+a.id);must(taxonomy.has(a.tag),'Input unknown tag '+a.tag);
   must(['출처 확인','해석'].includes(a.status)&&a.source?.title&&validUrl(a.source.url)&&a.evidence?.trim(),'Invalid input evidence '+branch+' '+a.id);
   const k=a.id+'|'+a.tag;must(!branchKeys.has(k),'Duplicate input assignment '+branch+' '+k);branchKeys.add(k);
   if(!submitted.has(k))submitted.set(k,[]);submitted.get(k).push(a);inputAssignmentCount++;
  }
  const scope=branch==='anime'?'anime':branch==='games'?'game':null,primary=new Set();
  function inspectAudit(row,isPrimary){
   must(Array.isArray(row)&&row.length===3,'Invalid audit row '+branch);const [id,level,url]=row;
   must(briefs.has(id)&&levels.includes(level),'Unknown audit ID/level '+branch+' '+id);
   must(level==='unavailable'?!url||validUrl(url):validUrl(url),'Invalid audit URL '+branch+' '+id);
   if(scope){assert.equal(briefs.get(id).media,scope,'Audit media '+id);if(isPrimary){must(!primary.has(id),'Duplicate primary audit '+id);primary.add(id);}}
   if(!expectedSurvey.has(id))expectedSurvey.set(id,{level:'unavailable',sources:new Map()});
   const survey=expectedSurvey.get(id);if(rank(level)<rank(survey.level))survey.level=level;
   if(url&&(!survey.sources.has(url)||rank(level)<rank(survey.sources.get(url))))survey.sources.set(url,level);
  }
  for(const row of bundle.audit)inspectAudit(row,true);for(const row of bundle.additionalAudit||[])inspectAudit(row,false);
  if(scope){assert.equal(primary.size,readerCounts[scope],'Primary '+branch+' denominator');for(const [id,c]of briefs)if(c.media===scope)must(primary.has(id),'Missing primary survey '+id);primaryCounts[scope]=primary.size;}
 }
 const actual={total:counters(),media:{anime:counters(),game:counters()},games:new Map()},fullIds=new Set(),expectedCsv=new Map();
 let cursor=0,preservedEvidence=0;
 for(const part of manifest.research.fields.characters.parts)for(const c of readPart(part)){
  must(!fullIds.has(c.id),'Duplicate full ID '+c.id);fullIds.add(c.id);assert.equal(c.id,readerOrder[cursor++],'Reader/full ID and order');
  const brief=briefs.get(c.id);must(brief,'Missing reader record '+c.id);assert.equal(c.media,brief.media,'Reader/full media '+c.id);
  unique(c.tags.map(tagName),'Repeated full tag '+c.id);
  assert.deepEqual(c.tags.map(t=>typeof t==='string'?{name:t}:{name:t.name,status:t.status}),brief.tags,'Reader/full tags '+c.id);
  const survey=c.traitSurvey;must(survey&&levels.includes(survey.level)&&Array.isArray(survey.sources)&&Array.isArray(survey.added),'Invalid traitSurvey '+c.id);
  const wanted=expectedSurvey.get(c.id)||{level:'unavailable',sources:new Map()};assert.equal(survey.level,wanted.level,'Survey level '+c.id);
  unique(survey.sources.map(s=>s.url),'Duplicate survey source '+c.id);assert.equal(survey.sources.length,wanted.sources.size,'Survey source count '+c.id);
  for(const source of survey.sources){must(validUrl(source.url),'Unsafe survey source '+c.id);assert.equal(source.level,wanted.sources.get(source.url),'Lost or changed audit source '+c.id+' '+source.url);}
  unique(survey.added,'Duplicate added tag '+c.id);
  for(const name of survey.added){must(c.tags.some(t=>tagName(t)===name),'Added tag absent from full '+c.id+' '+name);must(submitted.has(c.id+'|'+name),'Added tag lacks census input '+c.id+' '+name);}
  assert.deepEqual((c.settings||[]).map(tagName),brief.settings,'Reader/full settings '+c.id);
  for(const tag of [...c.tags,...c.settings||[]]){
   const key=c.id+'|'+tagName(tag),rows=submitted.get(key);if(!rows)continue;
   for(const a of rows){must(proofContains(tag,a),'Lost exact evidence '+key+' '+a.source.url);preservedEvidence++;}
   submitted.delete(key);
  }
  addCount(actual.total,c);addCount(actual.media[c.media],c);
  const work=c.displayWorks?.[0]||shared.labels?.works?.[c.works?.[0]]||c.works?.[0]||'작품 미상';
  if(c.media==='game'){if(!actual.games.has(work))actual.games.set(work,counters());addCount(actual.games.get(work),c);}
  expectedCsv.set(c.id,[c.id,c.nameKorean||c.nameOriginal||c.name,c.media==='anime'?'애니':'모바일 게임',work,levelLabels[survey.level],c.tags.map(tagName).join(' | '),survey.added.join(' | '),survey.sources.map(s=>s.url).join(' | '),(c.settings||[]).map(tagName).join(' | ')].map(safeCsvValue));
 }
 assert.equal(fullIds.size,briefs.size,'Full denominator');assert.equal(cursor,readerOrder.length,'Full/reader order length');
 assert.equal(submitted.size,0,'Input tags missing from full records: '+[...submitted.keys()].slice(0,8).join(', '));
 assert.equal(preservedEvidence,inputAssignmentCount,'Every submitted evidence must be preserved, including duplicate tags');
 exactCounts(manifest.traitCensus.total,actual.total,'Census total');for(const m of ['anime','game'])exactCounts(manifest.traitCensus.media[m],actual.media[m],'Census '+m);
 must(Array.isArray(manifest.traitCensus.games),'Missing per-game denominator table');unique(manifest.traitCensus.games.map(g=>g.name),'Duplicate game names');
 assert.equal(manifest.traitCensus.games.length,actual.games.size,'Per-game row count');
 for(const game of manifest.traitCensus.games){must(actual.games.has(game.name),'Unknown representative game '+game.name);exactCounts(game,actual.games.get(game.name),'Game '+game.name);}
 assert.equal(manifest.traitCensus.games.reduce((n,g)=>n+g.total,0),readerCounts.game,'Per-game totals must preserve all game records');
 const coverageField=manifest.research.fields.coverage;must(coverageField?.parts?.length===1,'Unexpected coverage field layout');
 assert.deepEqual(readPart(coverageField.parts[0]).traitCensus,manifest.traitCensus,'Research/manifest census report');
 const csvMeta=manifest.censusFiles?.csv;must(csvMeta,'Missing census CSV');const csv=asset(csvMeta);
 must(csv.length>=3&&csv[0]===0xef&&csv[1]===0xbb&&csv[2]===0xbf,'CSV must have UTF-8 BOM');
 const rows=csvRows(csv.subarray(3).toString('utf8'));assert.deepEqual(rows.next().value,headers,'CSV headers');
 let csvCount=0;const csvIds=new Set();
 for(const row of rows){assert.equal(row.length,headers.length,'CSV column count');const id=row[0];must(expectedCsv.has(id),'CSV unknown ID '+id);must(!csvIds.has(id),'CSV repeated ID '+id);csvIds.add(id);
  assert.equal(id,readerOrder[csvCount++],'CSV ID/order');assert.deepEqual(row,expectedCsv.get(id),'CSV cells '+id);
 }
 assert.equal(csvCount,briefs.size,'CSV row denominator');assert.equal(csvMeta.records,csvCount,'CSV descriptor rows');
 const follow=manifest.traitWorkFollowup,scope=readJson(path.join(scripts,'atlas-work-scope.json'));
 const assigned=new Set(),summary={anime:counters(),game:counters()},workTable=new Map();
 const workCsv=fs.readFileSync(path.join(dir,follow.csv.path));
 assert.equal(hash(workCsv),follow.csv.sha256,'Work CSV digest');
 for(const row of csvRows(workCsv.toString('utf8').replace(/^\uFEFF/,''))){
  if(row[0]==='대표 작품')continue;
  const key=JSON.stringify([row[0],row[1],...row.slice(2).map(Number)]);
  workTable.set(key,(workTable.get(key)||0)+1);
 }
 for(const work of scope.groups){
  const info=counters(),media=summary[work.media];
  for(const id of work.ids){
   must(!assigned.has(id),'Repeated work assignment '+id);assigned.add(id);
   const row=expectedCsv.get(id),level=levels.find(l=>levelLabels[l]===row[4]);
   const prior=new Set(scope.prior[id]||[]),newTags=row[5].split(' | ').filter(t=>t&&!prior.has(t));
   for(const v of [info,media]){v.total++;v[level]++;if(newTags.length)v.tagged++;v.added+=newTags.length;}
  }
  const key=JSON.stringify([safeCsvValue(work.title),work.media==='anime'?'애니':'모바일 게임',info.total,info.profile,info.excerpt,info.roster,info.tagged,info.added]);
  must(workTable.get(key)>0,'Incorrect work CSV row '+work.id);workTable.set(key,workTable.get(key)-1);
 }
 assert.equal(assigned.size,46782,'Followup baseline');
 assert.equal(follow.csv.records,scope.groups.length);assert.ok([...workTable.values()].every(n=>n===0));
 for(const [key,v] of Object.entries(summary))for(const metric of Object.keys(follow.media[key]))assert.equal(follow.media[key][metric],v[metric],'Followup '+key+' '+metric);
 assert.deepEqual(follow.workCounts,{anime:4531,game:56});
 for(const obj of follow.assets)assert.deepEqual(readPart(obj),bundles[obj.key],'Work download '+obj.key);
 for(const [key,meta] of Object.entries(manifest.censusFiles)){if(key==='csv')continue;asset(meta);}
 if(bundles.bangumi||bundles['bangumi-text']||bundles['bangumi-alias']){
  must(manifest.censusFiles.bangumi,'Missing combined Bangumi export');
  assert.deepEqual(readPart(manifest.censusFiles.bangumi),bangumiExport(bundles),'Bangumi export must preserve base + alias + text evidence and base + alias audit, deduplicating term names with first definition retained');
 }
 if(manifest.censusFiles.vndb){const vn=readPart(manifest.censusFiles.vndb);assert.deepEqual(vn.assignments,bundles.anime.assignments.filter(a=>/^https?:\/\/(?:www\.)?vndb\.org\//i.test(a.source.url)),'VNDB export evidence');}
 console.log(JSON.stringify({result:'PASS',revision:manifest.traitCensus.revision,records:briefs.size,media:readerCounts,gameGroups:actual.games.size,primaryAudit:primaryCounts,sourceBundles:branches,inputAssignments:inputAssignmentCount,preservedEvidence,csvRows:csvCount,verifiedAssets:verifiedAssets.size,checks:['전량 ID·순서','reader/full 태그·상태','출처 폴더 전체 입력의 모든 근거','자료 수준·출처 병합','매체·게임 분모','CSV 모든 셀·BOM·CRLF','다운로드 해시·바이트','Bangumi 기본·본문 자료 결합']},null,2));
}
main().catch(error=>{console.error('FAIL: '+error.message);process.exitCode=1;});
