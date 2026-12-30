import fs from 'node:fs';
import path from 'node:path';

export const profileFiles=['atlas-anime-korean.json','atlas-anime-profiles.json','atlas-game-profiles.json',
  'atlas-game-portraits.json','atlas-game-portraits-ma.json','atlas-game-portraits-retain.json',
  'atlas-game-biographies.json','atlas-game-art/local-portraits.json'];
function cite(c,title,url,supports) {
  if(!url) return;
  if(!/^https?:\/\//.test(url))throw Error('Invalid public source '+c.id);
  const list=c.sources??=[];
  if(!list.some(s=>s.url===url&&s.supports===supports))list.push({title,url,supports});
}
function setName(c,info){
  if(!info?.name)return;
  const value=info.name.trim(),kind=info.nameKind||info.kind;
  if(!value||/[\n\r<>]/.test(value))throw Error('Invalid name '+c.id);
  c.aliases=[...new Set([...(c.aliases||[]),c.nameKorean,c.name,c.nameOriginal,value].filter(Boolean))];
  c.nameKorean=value;
  c.localizationStatus=({published:'한국어 표기 확인',reading:'원어 발음에 따른 한글 표기',role:'배역·명칭 한국어 번역',code:'한국어판 고유 기호'})[kind]||'한국어 표기';
  const source=info.nameUrl||info.url||c.profileUrl||c.sources?.[0]?.url;
  cite(c,info.nameSourceTitle||(c.media==='anime'&&info.sourceTitle)||'캐릭터 이름 자료',source,c.localizationStatus);
}
function setIntro(c,info) {
  if(!info?.intro)return;
  const text=info.intro.trim().replace(/([가-힣])」(?:으)?로 불리는/g,(_,last)=>{
    const final=(last.charCodeAt(0)-0xac00)%28;
    return last+'」'+(final&&final!==8?'으로':'로')+' 불리는';
  });
  if(!/[가-힣]/.test(text)||/<[a-z/][^>]+>|https?:\/\//i.test(text)||!info.url)throw Error('Invalid biography '+c.id);
  c.intro=text;
  c.introKind=info.kind||'profile';
  cite(c,info.sourceTitle||'캐릭터 소개',info.url,info.kind==='summary'?'인물 소개 · 원문 자동 요약 및 번역':'캐릭터 소개 근거');
}
function setPortrait(c,art,keep){
  // A failed remote portrait must not silently fall back to an icon or a promotional banner.
  delete c.fallbackAsset;
  if(c.originalImageUrl)delete c.originalImageUrl;
  if(art){
    if(/(?:^|[-_/.])(thumb|thumbnail|icon|banner|sticker|event|chibi|skin[1-9]\d*|headicon)(?:[-_/.]|$)/i.test(art.url))throw Error('Non-representative image '+c.id);
    if(!(/^https:\/\//.test(art.url)||/^game-art\/main-[a-f0-9]{20}\.webp$/.test(art.url))||!art.sourceUrl)throw Error('Invalid portrait '+c.id);
    c.imageUrl=art.url;
    c.imageSourceUrl=art.sourceUrl;
    if(art.url.startsWith('game-art/'))c.cardAsset=art.url;
    else delete c.cardAsset;
    delete c.detailAsset;
    cite(c,art.sourceTitle,art.sourceUrl,'대표 일러스트');
  }else if(keep){
    if(c.works.includes('블루 아카이브')){
      if(!c.detailAsset)throw Error('Missing full illustration '+c.id);
      c.cardAsset=c.detailAsset;
      c.imageUrl=c.detailAsset;
    }
  }else{
    if(c.imageDataUrl)throw Error('Missing approval for embedded art '+c.id);
    delete c.cardAsset;
    delete c.detailAsset;
    delete c.imageUrl;
    delete c.imageUpgrade;
    c.imageKind='대표 일러스트 미확인';
    return 'missing';
  }
  c.imageKind='대표 일러스트';
  c.imageUpgrade={rule:'representative-illustration'};
  return art?'replaced':'retained';
}
export function applyProfiles(db,dir,sanitize,output,files) {
  const [animeNames,animeBios,games,illustrations,ma,retained,more,local]=profileFiles.map(f=>sanitize(JSON.parse(fs.readFileSync(path.join(dir,f),'utf8').replace(/^\uFEFF/,''))));
  const keep=new Set(retained),portraits={...illustrations,...ma,...local};
  for(const [id,extra] of Object.entries(more))games[id]={...games[id],...extra};
  for(const {url} of Object.values(local)){
    if(!/^game-art\/main-[a-f0-9]{20}\.webp$/.test(url)||!fs.statSync(path.join(output,url)).isFile())throw Error('Local character art missing');
    files.add(url);
  }
  const index=new Map(db.characters.map(c=>[c.id,c.media]));
  for(const [media,ids] of [['anime',[...Object.keys(animeNames),...Object.keys(animeBios)]],['game',[...Object.keys(games),...Object.keys(portraits),...keep]]]){
    for(const id of ids)if(index.get(id)!==media)throw Error('Profile outside roster '+id);
  }
  const counts=()=>({total:0,hangul:0,biographies:0,summary:0,withoutBiography:0});
  const report={anime:counts(),game:counts(),portraits:{replaced:0,retained:0,missing:0}};
  for(const c of db.characters) {
    const stats=report[c.media],game=c.media==='game';
    setName(c,game?games[c.id]:animeNames[c.id]);
    setIntro(c,game?games[c.id]:animeBios[c.id]);
    if(game)report.portraits[setPortrait(c,portraits[c.id],keep.has(c.id))]++;
    stats.total++;
    if(/[가-힣]/.test(c.nameKorean||c.name))stats.hangul++;
    if(c.intro)stats.biographies++;else stats.withoutBiography++;
    if(c.introKind==='summary')stats.summary++;
  }
  db.labels.koreanCharacterNames=db.characters.filter(c=>c.nameKorean).length;
  db.meta.readerRevision='2026-12-31';
  return report;
}
