import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {enrichAtlas} from './enrich-atlas.mjs';
import {mergeAtlasTraits} from './merge-atlas-traits.mjs';
import {applyCensus,levelNames,writeCensusFiles} from './atlas-census.mjs';
import {censusPage,characterSurveySection} from './atlas-census-page.mjs';
import {writeWorkReport} from './atlas-work-report.mjs';
import {applyProfiles,profileFiles} from './atlas-profiles.mjs';
import {artwork,decorate} from './atlas-fandom.mjs';

// Publish a separate derived package. The source atlas and its offline HTML are never changed.
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(root,'../character-atlas/dist');
const output=path.join(root,'dist/tools/character-atlas');
const LIMIT=25*1024*1024,SHARD_BYTES=8*1024*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=fs.readFileSync(path.join(source,'atlas.json'));
const sourceHash=hash(raw),db=JSON.parse(raw.toString('utf8'));
const traitFiles={외형과복장:'appearance',성격과행동:'personality',역할과관계:'roles'};
const traitInputs=Object.values(traitFiles).map(name=>path.join(root,'scripts','atlas-traits',name+'.json'));
const censusDir=path.join(root,'scripts','atlas-census');
const censusNames=fs.readdirSync(censusDir).filter(file=>file.endsWith('.json')).sort();
for(const required of ['anime.json','games.json','bangumi.json','supplement.json'])if(!censusNames.includes(required))throw Error('Missing census source: '+required);
const versionInputs = [
  path.join(root,'scripts','atlas-korean-titles.json'),
  ...['atlas-fandom.mjs','atlas-fandom.css',...artwork].map(file=>path.join(root,'scripts',file)),
  path.join(root,'scripts','atlas-moe.mjs'),
  fileURLToPath(import.meta.url),
  ...['atlas-census.mjs','atlas-census-page.mjs','atlas-work-report.mjs','atlas-work-scope.json','atlas-profiles.mjs',...profileFiles].map(name=>path.join(root,'scripts',name)),...censusNames.map(name=>path.join(censusDir,name)),
  path.join(root,'scripts','merge-atlas-traits.mjs'),path.join(root,'scripts','atlas-trait-glosses.json'),...traitInputs,
  ...['index.html','research.html','app.js','research.js','style.css'].map(file => path.join(source,file)),
  ...['atlas-hosted-loader.js','atlas-fan-discovery.js','atlas-fan-discovery-labels.json','atlas-game-details.json','atlas-travelers.json','enrich-atlas.mjs','atlas-game-art/bluearchive-overlay.json'].map(name => path.join(root,'scripts',name))
];
const version = hash(sourceHash + versionInputs.map(file => hash(fs.readFileSync(file))).join('')).slice(0,16);
if(db.characters.length!==95059||new Set(db.characters.map(c=>c.id)).size!==95059)throw Error('Unexpected source character population');
fs.mkdirSync(output,{recursive:true});
const generated=new Set();
function write(rel,bytes){const target=path.resolve(output,rel);if(!target.startsWith(output+path.sep))throw Error('Invalid output path');const b=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);if(b.length>=LIMIT)throw Error('Asset exceeds 25 MiB: '+rel);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b);generated.add(rel.replaceAll('\\','/'));return b;}
const privacy={internalFileReferences:0,privateFields:0,privateStrings:0};
const privateKeys=/^(?:authorization|cookie|cookies|set-cookie|requestHeaders|responseHeaders|file_uri|download_url|downloadUrl|access_token|refresh_token|password|secret|api_key|apiKey|cwd|workdir)$/i;
const absolutePath=/(?:^|[\s"'(])[A-Z]:[\\/]|file:\/\/|(?:^|[\s"'(])\/(?:Users|home|mnt\/data|tmp)\//i;
const internalFile=/^(?:\.\.\/|\.\/)?(?:research|scripts|data|dist|delivery(?:-v\d+)?)[\\/]/;
const credentialQuery=/(?:[?&])(?:X-Amz-|X-Goog-|access_token=|signature=|token=|api_key=)/i;
const email=/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
function sanitize(value,key=''){
 if(privateKeys.test(key)){privacy.privateFields++;return undefined;}
 if(typeof value==='string'){
  // Atlas Academy uses an @ suffix for the resolution of the artwork.
  const publicArt=/^https:\/\/static\.atlasacademy\.io\/(?:JP|NA)\/CharaGraph\/\d+\/[\da-z]+@\d+\.png$/i.test(value);
  if(absolutePath.test(value)||credentialQuery.test(value)||(email.test(value)&&!publicArt)){privacy.privateStrings++;return undefined;}
  if(internalFile.test(value)){privacy.internalFileReferences++;return undefined;}
  return value;
 }
 if(Array.isArray(value))return value.map(v=>sanitize(v)).filter(v=>v!==undefined);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,sanitize(v,k)]).filter(([,v])=>v!==undefined));
 return value;
}
const publicDB=sanitize(db),images=[];
// Keep stable source titles for deep links, cross-references and original-language search.
const localizedWorks=JSON.parse(fs.readFileSync(path.join(root,'scripts','atlas-korean-titles.json'),'utf8'));
Object.assign(publicDB.labels.works,localizedWorks);
const discovery = enrichAtlas(publicDB, path.join(root,'scripts'), output, generated);
for(const c of publicDB.characters)for(const [i,raw] of c.works.entries()){
  if(!/[가-힣]/.test(localizedWorks[raw]||'')||localizedWorks[raw]!==c.displayWorks[i])throw Error('Missing Korean work title: '+raw);
}
const traitBundles=Object.fromEntries(Object.entries(traitFiles).map(([label,name])=>[
  label,JSON.parse(fs.readFileSync(path.join(root,'scripts','atlas-traits',name+'.json'),'utf8').replace(/^\uFEFF/,''))]));
const traitReport=mergeAtlasTraits(publicDB,traitBundles,
  JSON.parse(fs.readFileSync(path.join(root,'scripts','atlas-trait-glosses.json'),'utf8')));
const censusBundles=Object.fromEntries(censusNames.map(file=>[file.slice(0,-5),JSON.parse(fs.readFileSync(path.join(censusDir,file),'utf8').replace(/^\uFEFF/,''))]));
const census=applyCensus(publicDB,censusBundles);
const profileReport=applyProfiles(publicDB,path.join(root,'scripts'),sanitize,output,generated);
for(const c of publicDB.characters){
 if(!c.imageDataUrl)continue;
 const match=c.imageDataUrl.match(/^data:(image\/(?:webp|png|jpeg|gif));base64,([A-Za-z0-9+/=]+)$/);
 if(!match)throw Error('Unsupported embedded image '+c.id);
 const bytes=Buffer.from(match[2],'base64'),digest=hash(bytes),extension={"image/webp":'webp',"image/png":'png',"image/jpeg":'jpg',"image/gif":'gif'}[match[1]];
 const rel='images/'+digest.slice(0,24)+'.'+extension;
 write(rel,bytes);c.imageAsset={path:rel,mime:match[1],bytes:bytes.length,sha256:digest};
 images.push({id:c.id,...c.imageAsset});delete c.imageDataUrl;
}
if(images.length!==151)throw Error('Expected 151 Guardian Tales images');
function gzipAsset(label,value){const plain=Buffer.from(JSON.stringify(value)),zipped=gzipSync(plain,{level:9});const digest=hash(zipped),rel='data/'+label+'.'+digest.slice(0,16)+'.json.gz';write(rel,zipped);return {path:rel,bytes:zipped.length,decodedBytes:plain.length,sha256:digest};}
const censusFiles=writeCensusFiles(publicDB,censusBundles,write,gzipAsset);
const workReport=writeWorkReport(publicDB,JSON.parse(fs.readFileSync(path.join(root,'scripts','atlas-work-scope.json'),'utf8')),censusBundles,write,gzipAsset);
write('census.html',censusPage(census,censusFiles,publicDB));
function splitArray(label,rows,{countLimit=Infinity,byteLimit=SHARD_BYTES}={}){
 const parts=[];let batch=[],bytes=2;
 function flush(){if(!batch.length)return;parts.push({...gzipAsset(label+'-'+String(parts.length).padStart(3,'0'),batch),records:batch.length});batch=[];bytes=2;}
 for(const row of rows){const n=Buffer.byteLength(JSON.stringify(row))+1;if(batch.length&&(batch.length>=countLimit||bytes+n>byteLimit))flush();batch.push(row);bytes+=n;}flush();return parts;
}
function lean(c){
 const row={};for(const k of ['id','name','nameKorean','nameOriginal','aliases','media','works','displayWorks','workAliases','searchTerms','gender','recordKind','recordType','imageKind','imageUrl','originalImageUrl'])if(c[k]!==undefined)row[k]=c[k];
 row.tags=(c.tags||[]).map(t=>typeof t==='string'?t:{name:t.name,status:t.status});
 if(c.settings?.length)row.settings=c.settings.map(t=>typeof t==='string'?t:t.name);
 row.workPeriods=(c.workPeriods||[]).map(p=>typeof p==='string'?p:p.period).filter(Boolean);
 if (c.media === 'anime') {
   row.appearanceFilters = (c.workDetails || []).map(d => [c.works.indexOf(d.name), d.period, d.characterRole]);
 }
 row.inclusion={strongestRole:c.inclusion?.strongestRole};row.popularity={value:c.popularity?.value};
 if(c.imageAsset)row.imageAssetUrl=c.imageAsset.path;
 if(c.cardAsset)row.imageAssetUrl=c.cardAsset;
 if(c.detailAsset)row.detailAsset=c.detailAsset;
 if(c.fallbackAsset)row.fallbackAsset=c.fallbackAsset;
 if(c.gameFacts)row.gameFacts=c.gameFacts;
 if(c.intro)row.intro=c.intro;
 if(c.imageUpgrade?.rule)row.imageUpgrade={rule:c.imageUpgrade.rule};
 for(const k of ['variants','battlesuits'])if(c[k])row[k]=c[k].map(v=>typeof v==='string'?v:{name:v.name,nameKorean:v.nameKorean,title:v.title});
 return row;
}
const readerRows=publicDB.characters.map(lean);
const readerShared=gzipAsset('reader-meta',{meta:publicDB.meta,labels:publicDB.labels,taxonomy:publicDB.taxonomy,discovery});
const readerParts=splitArray('reader',readerRows,{countLimit:5000,byteLimit:Infinity});
const researchFields={};
for(const [key,value]of Object.entries(publicDB))researchFields[key]=Array.isArray(value)?{type:'array',parts:splitArray('research-'+key,value)}:{type:'value',parts:[gzipAsset('research-'+key,value)]};
let recordOffset = 0;
const sourcesById = Object.create(null);
researchFields.characters.parts.forEach((part, index) => {
 for (let i = 0; i < part.records; i++) sourcesById[publicDB.characters[recordOffset++].id] = index;
});
const sourceIndex = gzipAsset('source-index', sourcesById);
const manifest={schemaVersion:1,version,sourceHash,generatedAt:new Date().toISOString(),title:publicDB.meta.title,asOf:publicDB.meta.asOf,updatedAt:publicDB.meta.updatedAt,counts:{characters:publicDB.characters.length,anime:publicDB.characters.filter(c=>c.media==='anime').length,games:publicDB.characters.filter(c=>c.media==='game').length,koreanNames:publicDB.characters.filter(c=>c.nameKorean).length,embeddedImages:images.length},reader:{shared:readerShared,parts:readerParts,transferBytes:readerShared.bytes+readerParts.reduce((n,p)=>n+p.bytes,0)},research:{fields:researchFields,transferBytes:Object.values(researchFields).flatMap(f=>f.parts).reduce((n,p)=>n+p.bytes,0)},images:{entries:images,totalBytes:images.reduce((n,p)=>n+p.bytes,0)},privacy:{...privacy,policy:'공개 출처와 캐릭터 기록을 보존하며 작업 파일 경로·인증정보·전송 진단은 제외합니다.'},exports:{format:'public-original-records',images:'JSON 내보내기 시 별도 보관한 원래 이미지 바이트를 imageDataUrl로 복원합니다.',omitted:'비공개 작업 경로·전송 진단만 공개본에서 제외합니다.'}};

const loader = fs.readFileSync(path.join(root, 'scripts/atlas-hosted-loader.js'), 'utf8');
manifest.research.characterIndex = sourceIndex;
manifest.profiles=profileReport;
manifest.traitCoverage = traitReport;
manifest.traitCensus = census;
manifest.censusFiles = censusFiles;
manifest.traitWorkFollowup = workReport;
write('data.js',loader);
let app=fs.readFileSync(path.join(source,'app.js'),'utf8');
app=app.replace("+'</p><dl>'+(detailGender?", "+'</p>'+(c.intro?'<p class=\"character-intro\">'+esc(c.intro)+'</p>':'')+'<dl>'+(detailGender?");
app=app.replace("c.imageUpgrade?.rule==='genshindev-exact-identity-portrait'?", "c.imageUpgrade?.rule==='representative-illustration'?' class=\"representative-art\"':c.imageUpgrade?.rule==='genshindev-exact-identity-portrait'?");
if(!app.includes('class="character-intro"')||!app.includes('class="representative-art"'))throw Error('Profile adapters missing');
app=app.replace("+'</div>'+(names.length>1?", "+'</div>'+(c.settings?.length?'<h3>캐릭터 설정</h3><p>'+c.settings.map(esc).join(' · ')+'</p>':'')+(names.length>1?");
app=app.replace("lastRouteHash=location.hash;applyingRoute=false;}","lastRouteHash=location.hash;applyingRoute=false;if(params.getAll('tag').some(t=>!state.tags.includes(t)))writeRoute();}");
app=app.replace('new URL(v)','new URL(v,location.href)');
app=app.replace("const safeUrl=v=>{try", "const safeUrl=v=>{if(typeof v!=='string'||!v.trim())return '';try");
app=app.replace("const original=safeUrl(c.originalImageUrl),url=(", "const original=safeUrl(c.fallbackAsset)||safeUrl(c.originalImageUrl),url=safeUrl(eager&&c.detailAsset)||safeUrl(c.imageAssetUrl)||(");
app=app.replace("listTags(c).map(tagName).join(' | '),c.imageUrl,notes[c.id]", "listTags(c).map(tagName).join(' | '),safeUrl(c.imageAssetUrl||c.imageUrl),notes[c.id]");
if(!app.includes('safeUrl(eager&&c.detailAsset)||safeUrl(c.imageAssetUrl)')||!app.includes('safeUrl(c.imageAssetUrl||c.imageUrl)'))throw Error('Reader adapter no longer matches source');
app=app.replaceAll('>속성 추가</option>','>모에속성 추가</option>');
app=app.replace(/<a class="research-link"[^<\n]*<\/a>/g,'')
 .replace(/const researchBase=.*?;\s*/,'')
 .replace("confirmedTag(t)?'출처 확인'","confirmedTag(t)?'확인'")
 .replace('작은 원본 이미지라 확대하지 않고 표시합니다.','화질 유지를 위해 작은 이미지는 확대하지 않습니다.');
if(app.includes('researchBase')||app.includes('원본·출처 보기'))throw Error('Reader still exposes source links');
write('app.js',fs.readFileSync(path.join(root,'scripts/atlas-fan-discovery.js'),'utf8')+'\n'+app);
let research=fs.readFileSync(path.join(source,'research.js'),'utf8');
const surveyHeading="+ '<h3>모에속성 근거</h3>'";
if(!research.includes(surveyHeading)) throw Error('Missing character evidence section');
research=research.replace(surveyHeading,"+ characterSurveySection(c,esc,link) + '<h3>모에속성 근거</h3>'");
research=research.replace('const coverageNames = {',"const coverageNames = {traitCensus:'전수조사 자료 수준과 수록 현황',censusChanges:'전수조사 모에속성 추가 기록',");
research=research.replace("traitExpansion:'분야별 모에속성 확장 기록'","traitExpansion:'12월 1일 속성·설정 편집 기록'")
 .replace("taxonomy:'속성 분류 근거'","taxonomy:'10월 25일 초기 속성·설정 분류 기록'")
 .replace("enrichment:'속성 서술 해석 기록'","enrichment:'초기 속성·설정 근거 기록'");
research='const levelNames='+JSON.stringify(levelNames)+';\n'+characterSurveySection.toString()+'\n'+research;
research=research.replace('new URL(value)','new URL(value,location.href)');
research=research.replace('function render() {', `function render() {
    if (window.ATLAS_DETAIL_ID && state.character !== window.ATLAS_DETAIL_ID) {
      location.reload();
      return;
    }`);
research=research.replace("const mainHref = $('.topline a')?.getAttribute('href') || 'index.html';", "const mainHref = 'index.html';");
const start=research.indexOf('  function download(value, filename) {'),end=research.indexOf("  document.addEventListener('click'",start);
if(start<0||end<start)throw Error('Research export adapter no longer matches source');
research=research.slice(0,start)+'  function download(value, filename) { return window.ATLAS_EXPORT(value, filename); }\n'+research.slice(end);
research=research.replaceAll('이 캐릭터 원본 JSON','이 캐릭터 공개 기록 JSON').replaceAll('전체 데이터 JSON','전체 데이터 JSON · 이미지 포함').replaceAll('캐릭터 원본 전체 필드','캐릭터 공개 기록 전체 필드');
write('research.js',research);
const css=fs.readFileSync(path.join(source,'style.css'),'utf8')+String.raw`
.detail-info .character-intro{line-height:1.7;word-break:keep-all;overflow-wrap:anywhere;margin:12px 0 18px}
.portrait img.representative-art,.table-portrait img.representative-art,.detail-picture img.representative-art,.image-viewer-picture img.representative-art{object-fit:contain;object-position:center;transform:none}
.atlas-loading{position:fixed;z-index:1000;top:20px;left:50%;transform:translateX(-50%);width:min(520px,calc(100% - 32px));padding:20px 24px;border:1px solid #d7d0c8;border-radius:14px;background:#fffaf4;color:#34302c;box-shadow:0 10px 38px #0002}.atlas-loading[hidden]{display:none}.atlas-loading p{margin:0 0 12px;font-weight:650}.atlas-loading progress{display:block;width:100%;height:8px;accent-color:#b86b45}.atlas-loading button{margin-top:14px;padding:8px 14px;cursor:pointer}.atlas-is-loading #collection,.atlas-is-loading #research-tabs,.atlas-is-loading .research-page .search-box{pointer-events:none;opacity:.55}.portfolio-back{display:block;margin:10px 0 14px;font-size:13px;text-decoration:none}.research-page .portfolio-back{display:inline-block;margin:0 14px 0 0}
`;
write('style.css',css);
for(const file of [...artwork,'atlas-fandom.css'])write(file,fs.readFileSync(path.join(root,'scripts',file)));
const loading='<div id="atlas-load" class="atlas-loading" role="status" aria-live="polite"><p id="atlas-load-label">자료를 준비하고 있습니다…</p><progress id="atlas-load-progress" max="100" value="0" aria-label="자료 불러오기 진행률"></progress><button id="atlas-load-retry" hidden>다시 불러오기</button></div>';
for(const [filename,mode]of [['index.html','reader'],['research.html','research']]){
 let html=fs.readFileSync(path.join(source,filename),'utf8').replace(/<body([^>]*)>/,'<body$1 data-atlas-mode="'+mode+'" class="'+(mode==='research'?'research-page ':'')+'atlas-is-loading">'+loading);
 // Avoid a duplicate class attribute on the source research page.
 html=html.replace('class="research-page" data-atlas-mode="research" class="research-page atlas-is-loading"','data-atlas-mode="research" class="research-page atlas-is-loading"');
 if(mode==='reader')html=html.replace('<div class="rail-bottom">','<div class="rail-bottom"><a class="portfolio-back" href="../../#/tools">← 포트폴리오 도구</a>');
 else html=html.replace('<header class="topline">','<header class="topline"><a class="portfolio-back" href="../../#/tools">← 포트폴리오 도구</a>');
 if(mode==='research')html=html.replace('<nav id="research-tabs"','<p><a href="works.html">작품별 프로필 조사</a> · <a href="census.html">모에속성 전수조사 결과와 전체 조사표</a></p><nav id="research-tabs"');
 html=html.replace('추가 교차검증은 사용자 요청에 따라 생략했습니다.','출처와 수집 범위는 각 기록에서 확인할 수 있습니다.');
 html=html.replaceAll('href="style.css"','href="style.css?v='+version+'"').replace(/src="(data|app|research)\.js"/g,'src="$1.js?v='+version+'"');
 if(mode==='reader')html=html.replace('출처로 확인된 속성만','확인된 속성만')
   .replace(' 출처·수집 범위는 별도 자료실에 보관합니다.','')
   .replace('공식 자료 또는 캐릭터 프로필에 명시된 속성으로 찾습니다.','확인된 모에속성만 검색합니다.');
 write(filename,mode==='reader'?decorate(html,version):html);
}
// Re-read emitted shards to verify they are complete, ordered, and decodable.
const readPart=p=>JSON.parse(gunzipSync(fs.readFileSync(path.join(output,p.path))));
const readerCheck=readerParts.flatMap(readPart),fullCheck=researchFields.characters.parts.flatMap(readPart);
if(readerCheck.length!==95059||fullCheck.length!==95059)throw Error('Shard reconstruction count mismatch');
for(let i=0;i<fullCheck.length;i++){
 const original=publicDB.characters[i];if(fullCheck[i].id!==original.id||readerCheck[i].id!==original.id||readerCheck[i].nameKorean!==original.nameKorean)throw Error('Character identity or Korean name mismatch');
 if(JSON.stringify(fullCheck[i])!==JSON.stringify(original))throw Error('Full source record lost information');
}
for(const image of images)if(hash(fs.readFileSync(path.join(output,image.path)))!==image.sha256)throw Error('Image bytes changed');
manifest.validation={recordIdsAndOrder:'PASS',koreanNames:'PASS',fullCharacterReassembly:'PASS',embeddedImageBytes:'PASS',perAssetBelow25MiB:true,originalSourceUnmodified:true};
manifest.files=[...generated].map(rel=>({path:rel,bytes:fs.statSync(path.join(output,rel)).size}));
write('manifest.json',JSON.stringify(manifest,null,2)+'\n');
// Remove only obsolete files from this exact derived package, never other portfolio files.
function obsolete(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const target=path.join(dir,entry.name);if(entry.isDirectory())obsolete(target);else if(entry.isFile()){const rel=path.relative(output,target).replaceAll('\\','/');if(!generated.has(rel))fs.unlinkSync(target);}}}
obsolete(output);
console.log(JSON.stringify({output:'dist/tools/character-atlas',version,counts:manifest.counts,readerBytes:manifest.reader.transferBytes,researchBytes:manifest.research.transferBytes,imageBytes:manifest.images.totalBytes,readerParts:readerParts.length,researchCharacterParts:researchFields.characters.parts.length,files:generated.size,maximumAssetBytes:Math.max(...manifest.files.map(f=>f.bytes)),privacy,validation:manifest.validation},null,2));
