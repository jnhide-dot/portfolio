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

window.ATLAS_READY.then(() => {
'use strict';
const DB=window.ATLAS,all=DB.characters,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=v=>{if(typeof v!=='string'||!v.trim())return '';try{const u=new URL(v,location.href);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}};
const fmt=n=>Number(n||0).toLocaleString('ko-KR'),compare=new Intl.Collator('ko').compare;
const discovery = window.AtlasDiscovery?.create(DB);
const name=c=>c.nameKorean||c.name,workName=w=>DB.labels?.works?.[w]||w,works=c=>c.displayWorks||c.works.map(workName);
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const saved=new Set(read('character-atlas-saved',[])),notes=read('character-atlas-notes',{}),byId=new Map(all.map(c=>[c.id,c]));
const state={tab:'anime',query:'',work:'',tags:[],confirmed:false,category:'',termQuery:'',gender:'',period:'',role:'',kind:'',images:'',sort:'favorites',page:1,view:'grid'};
let activeCharacterId=null,detailTrigger=null,applyingRoute=false,lastRouteHash=null;
const routeKeys=['query','work','gender','period','role','kind','images','sort','view'];
function routeHash(character=activeCharacterId){const params=new URLSearchParams({tab:state.tab});for(const key of routeKeys){if(state[key]&&!(key==='view'&&state[key]==='grid'))params.set(key==='query'?'q':key,state[key]);}if(state.tab==='taxonomy'){
 if(state.category)params.set('category',state.category);
 if(state.termQuery)params.set('term',state.termQuery);
}else{
 for(const tag of state.tags)params.append('tag',tag);
 if(state.confirmed)params.set('confirmed','1');
}if(state.page>1)params.set('page',String(state.page));if(character)params.set('character',character);return '#'+params.toString();}
function writeRoute(replace=true){if(applyingRoute)return;const hash=routeHash();if(hash!==location.hash)history[replace?'replaceState':'pushState'](null,'',hash);lastRouteHash=location.hash;}
function readRoute(){if(lastRouteHash===location.hash)return;clearTimeout(timer);if(imageViewer.open)imageViewer.close();applyingRoute=true;const raw=location.hash.slice(1),params=new URLSearchParams(raw.includes('=')?raw:'tab='+raw);if($('#detail').open)$('#detail').close();activeCharacterId=null;state.view='grid';setTab(params.get('tab')||'anime',false);for(const key of routeKeys){const value=params.get(key==='query'?'q':key);if(value===null)continue;if(key==='view'){state.view=value==='table'?'table':'grid';continue;}const el=$('#'+key);if(key==='query'||el&&[...el.options||[]].some(o=>o.value===value)){state[key]=value;if(el)el.value=value;}}state.page=Math.max(1,Number.parseInt(params.get('page'),10)||1);if(state.tab==='taxonomy'){
  state.category=DB.taxonomy.some(t=>t.category===params.get('category'))?params.get('category'):'';
  state.termQuery=params.get('term')||'';
  $('#taxonomy-category').value=state.category;
  $('#taxonomy-query').value=state.termQuery;
  renderTaxonomy();
 }else{
  const available=new Set([...$('#tag').options].map(o=>o.value).filter(Boolean));
  state.tags=[...new Set(params.getAll('tag').filter(t=>available.has(t)))];
  state.confirmed=params.get('confirmed')==='1';
  render();
 }const id=params.get('character');if(id&&byId.has(id))openDetail(id,false);lastRouteHash=location.hash;applyingRoute=false;if(params.getAll('tag').some(t=>!state.tags.includes(t)))writeRoute();}
const SIZE=48,roleNames={MAIN:'주연',SUPPORTING:'조연',BACKGROUND:'배경 배역',UNKNOWN:'배역 미상'};
const tagName=t=>typeof t==='string'?t:t.name;
const confirmedTag=window.AtlasDiscovery?.confirmedTag || (t=>['확인','공식 설정 확인','출처 확인','출처 명시'].includes(t.status));
const listTags=c=>state.confirmed?c.tags.filter(confirmedTag):c.tags;
const tagStatus=t=>confirmedTag(t)?'출처 확인':/해석|추정/.test(t.status||'')?'해석':'검토 필요';
const shownTag=t=>tagName(t)+(confirmedTag(t)?'':'*');
const periods=c=>(c.workPeriods||[]).map(p=>typeof p==='string'?p:p.period).filter(p=>p>='2013-Q1'&&p<='2026-Q4');
const quarter=p=>p.replace(/(\d{4})-Q(\d)/,'$1년 $2분기');
const kind=c=>(c.variants?.length>1||c.battlesuits?.length>1)?'group':/unit|card|form|variant|카드|폼|변형|유닛/i.test(c.recordKind||c.recordType||'')?'variant':'entry';
const kindNames={entry:'개별 항목',variant:'카드·폼',group:'변형 묶음'};
const haystack=discovery ? null : new Map(all.map(c=>[c.id,[name(c),c.name,c.nameOriginal,...c.aliases||[],...c.works,...works(c),...c.workAliases||[],...c.searchTerms||[],...c.tags.map(tagName)].join(' ').toLowerCase()]));
const researchBase=$('#research-link').getAttribute('href');
const scopes={anime:all.filter(c=>c.media==='anime'),game:all.filter(c=>c.media==='game'),all};
function scope(){return state.tab==='saved'?all.filter(c=>saved.has(c.id)):scopes[state.tab]||all;}
function savePersonal(){try{localStorage.setItem('character-atlas-saved',JSON.stringify([...saved]));localStorage.setItem('character-atlas-notes',JSON.stringify(notes));}catch{toast('이 브라우저에서는 개인 기록을 저장할 수 없습니다.');}}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),2200);}
function options(id,values,label,display=v=>v){const el=$('#'+id);el.innerHTML='<option value="">'+esc(label)+'</option>'+[...new Set(values)].filter(Boolean).sort((a,b)=>compare(display(a),display(b))).map(v=>'<option value="'+esc(v)+'">'+esc(display(v))+'</option>').join('');el.value=state[id]||'';}
function resetFilters(){state.tags=[];state.confirmed=false;for(const key of ['query','work','gender','period','role','kind','images']){state[key]='';const el=$('#'+key);if(el)el.value='';}state.page=1;}
function configureMenu(){const game=state.tab==='game',anime=state.tab==='anime',rows=scope();
 $('#work-label').textContent=game?'게임':'작품';options('work',rows.flatMap(c=>c.works),game?'전체 게임':'전체 작품',workName);options('gender',rows.map(c=>c.gender),'전체 성별');options('period',rows.flatMap(periods),'전체 분기',quarter);
 $('#period-filter').hidden=game;$('#role-filter').hidden=!anime;$('#kind-filter').hidden=!game;
 $('#sort').innerHTML=(anime?'<option value="favorites">인기도순</option>':'')+'<option value="default">'+(game?'게임':'작품')+' · 이름순</option><option value="name">이름순</option><option value="tags">속성 많은 순</option>';state.sort=anime?'favorites':'default';$('#sort').value=state.sort;
 $('#query').placeholder=game?'캐릭터·게임·속성 검색':'캐릭터·작품·속성 검색';
 const gameShortcuts=['원신','붕괴: 스타레일','승리의 여신: 니케','블루 아카이브','명일방주','명조: 워더링 웨이브','Guardian Tales'];
 $('#context-menu').innerHTML=game?'<button data-game="" class="active">전체 게임</button>'+gameShortcuts.filter(w=>rows.some(c=>c.works.includes(w))).map(w=>'<button data-game="'+esc(w)+'">'+esc(workName(w))+'</button>').join(''):anime?'<button data-role="" class="active">전체 배역</button><button data-role="MAIN">주연</button><button data-role="SUPPORTING">조연</button>':'';
 $('#result-note').textContent=game?'· 카드·폼을 별도 항목으로 포함합니다.':'';
}
function setTab(tab,write=true){if(!['anime','game','all','saved','taxonomy'].includes(tab))tab='anime';state.tab=tab;resetFilters();document.body.dataset.section=tab;
 $$('#tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false');});
 const titles={anime:['애니메이션','주연부터 조연까지, 작품별로.','애니메이션 캐릭터 도감','이름, 작품, 모에속성으로 탐색하세요.'],game:['모바일 서브컬처','좋아하는 게임의 캐릭터를 한곳에.','모바일 수집형·가챠 캐릭터 도감','게임별 캐릭터와 카드·폼을 찾아보세요.'],all:['전체 캐릭터','애니와 게임을 함께 살펴보세요.','캐릭터 통합 도감','이름과 모에속성으로 새로운 캐릭터를 발견하세요.'],saved:['내 보관함','다시 보고 싶은 캐릭터들.','나만의 캐릭터 모음','별표로 보관하고 개인 메모를 남겨보세요.'],taxonomy:['모에속성 사전','','모에속성 탐색','궁금한 속성을 고르면 해당 캐릭터를 볼 수 있습니다.']};
 const t=titles[tab];$('#page-title').innerHTML=esc(t[0])+'<span>'+esc(t[1])+'</span>';$('#eyebrow').textContent=t[2];$('#page-intro').textContent=t[3];$('#breadcrumb').textContent='캐릭터 아틀라스 / '+t[0];$('#collection').hidden=tab==='taxonomy';$('#taxonomy-panel').hidden=tab!=='taxonomy';
 const rows=scope();$('#hero-count').textContent=fmt(tab==='taxonomy'?DB.taxonomy.length:rows.length);$('#hero-label').textContent=tab==='game'?'게임 캐릭터·카드':tab==='taxonomy'?'탐색할 속성':'수록 캐릭터';$('#hero-unit').textContent=tab==='taxonomy'?'개의 속성':'개의 항목';$('#hero-meta').textContent=tab==='taxonomy'?fmt(new Set(DB.taxonomy.map(t=>t.category)).size)+'개 분야':fmt(new Set(rows.flatMap(c=>c.works)).size)+'개 '+(tab==='game'?'게임':'작품')+' · '+fmt(rows.filter(c=>c.imageUrl).length)+'개 이미지';
 if(tab==='taxonomy'){
  state.category='';state.termQuery='';$('#taxonomy-query').value='';
  options('taxonomy-category',DB.taxonomy.map(t=>t.category),'전체 분야');
  renderTaxonomy();
 }else{configureMenu();render();}if(write)writeRoute(false);
}

function appearances(c) {
  return c.appearanceFilters || (c.workDetails || []).map(d => [c.works.indexOf(d.name), d.period, d.characterRole]);
}
function matchingAppearances(c) {
  return appearances(c).filter(([work, period, role]) =>
    (!state.work || c.works[work] === state.work) &&
    (!state.period || period === state.period) &&
    (!state.role || role === state.role));
}
function displayRole(c) {
  if (!state.work && !state.period && !state.role) return c.inclusion?.strongestRole;
  const roles = matchingAppearances(c).map(a => a[2]);
  return ['MAIN','SUPPORTING','BACKGROUND'].find(role => roles.includes(role));
}
function filtered() {
  const query = state.query.trim();
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const scores = new Map();
  const records = scope().filter(c => {
    if (state.work && !c.works.includes(state.work)) return false;
    if (state.confirmed && !c.tags.some(confirmedTag)) return false;
    if (!state.tags.every(selected => c.tags.some(t => tagName(t) === selected && (!state.confirmed || confirmedTag(t))))) return false;
    if (state.gender && c.gender !== state.gender) return false;
    if (state.kind && kind(c) !== state.kind) return false;
    if (state.images && (state.images === 'yes') !== Boolean(c.imageUrl)) return false;
    if (c.media === 'anime' && (state.role || state.period) && !matchingAppearances(c).length) return false;
    if (c.media !== 'anime' && (state.role || (state.period && !periods(c).includes(state.period)))) return false;
    if (!query) return true;
    if (!discovery) return tokens.every(t => haystack.get(c.id).includes(t));
    const rank = discovery.score(c, query, state.confirmed);
    if (rank < 0) return false;
    scores.set(c.id, rank);
    return true;
  });
  const value = c => c.id.startsWith('anime-anilist-') ? Number(c.popularity?.value || 0) : -1;
  return records.sort((a,b) => {
    const relevance = (scores.get(b.id) || 0) - (scores.get(a.id) || 0);
    if (relevance) return relevance;
    if (state.sort === 'favorites') return value(b) - value(a) || compare(name(a),name(b));
    if (state.sort === 'tags') return listTags(b).length - listTags(a).length || compare(name(a),name(b));
    if (state.sort === 'name') return compare(name(a),name(b));
    return compare(works(a)[0],works(b)[0]) || compare(name(a),name(b));
  });
}
function gameFacts(c) {
  return Object.entries(c.gameFacts || {}).filter(([,v])=>typeof v === 'string' && v)
    .map(([label,value]) => '<dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd>').join('');
}
function picture(c,eager=false){const original=safeUrl(c.fallbackAsset)||safeUrl(c.originalImageUrl),url=safeUrl(eager&&c.detailAsset)||safeUrl(c.imageAssetUrl)||(/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(c.imageDataUrl||'')?c.imageDataUrl:'')||safeUrl(c.imageUrl)||original;return '<div class="image-fallback"><strong>'+esc(name(c).slice(0,1))+'</strong><small>'+(url?'이미지 불러오는 중':'등록된 이미지 없음')+'</small></div>'+(url?'<img src="'+esc(url)+'"'+(c.imageUpgrade?.rule==='representative-illustration'?' class="representative-art"':c.imageUpgrade?.rule==='genshindev-exact-identity-portrait'?' class="illustration"':c.imageUpgrade?.rule==='guardian-korean-basic-illustration'?' class="guardian-art"':c.imageUpgrade?.rule==='namu-guardian-illustration'?' class="namu-illustration"':'')+(original&&original!==url?' data-fallback-src="'+esc(original)+'"':'')+' alt="'+esc(name(c))+'" loading="'+(eager?'eager':'lazy')+'" decoding="async" referrerpolicy="no-referrer">':'');}
function watchImages(root){root.querySelectorAll('img').forEach(img=>{
 if(img.dataset.watched)return;img.dataset.watched='true';
 const fallback=img.parentElement.querySelector('.image-fallback'),hint=img.closest('.detail-picture')?.querySelector('.image-quality-hint');
 const loaded=()=>{if(!img.naturalWidth||!img.naturalHeight){failed();return;}img.hidden=false;if(fallback)fallback.hidden=true;
  img.style.setProperty('--image-natural-width',img.naturalWidth+'px');img.style.setProperty('--image-natural-height',img.naturalHeight+'px');
  if(hint){const mobile=window.matchMedia('(max-width:750px)').matches,maxHeight=mobile?230:410,maxWidth=Math.min(img.parentElement.clientWidth,mobile?180:Infinity);hint.hidden=!(img.naturalWidth<maxWidth&&img.naturalHeight<maxHeight);}
 };
 const failed=()=>{const previous=safeUrl(img.dataset.fallbackSrc);if(previous&&!img.dataset.fallbackTried){img.dataset.fallbackTried='true';img.classList.remove('illustration','namu-illustration','guardian-art');img.hidden=false;img.src=previous;return;}img.hidden=true;if(fallback){fallback.hidden=false;fallback.querySelector('small').textContent='이미지를 불러오지 못했습니다';}if(hint)hint.hidden=true;};
 img.addEventListener('load',loaded);img.addEventListener('error',failed);if(img.complete){if(img.naturalWidth)loaded();else failed();}
});}
function tagButtons(c){const tags=listTags(c);return tags.slice(0,3).map(t=>'<button class="tag" data-tag="'+esc(tagName(t))+'">'+esc(shownTag(t))+'</button>').join('')+(tags.length>3?'<span class="tag">+'+(tags.length-3)+'</span>':'');}
function cardTraits(c) {
  const buttons = tagButtons(c);
  const facts = Object.entries(c.gameFacts || {}).slice(0, 2);
  return buttons + facts.map(([key,value]) => '<span class="game-trait" title="'+esc(key)+'">'+esc(key === '버스트' ? '버스트 '+value : value)+'</span>').join('');
}
function card(c){const gender=c.gender&&!/^(?:unknown|미상|불명|미확인|기타\s*[/·]\s*(?:불명|미상)|성별\s*(?:미상|불명))$/i.test(c.gender)?c.gender:'';return '<article class="card"><div class="portrait '+(c.imageKind?.includes('배너')?'banner':'')+'" role="button" tabindex="0" data-open="'+esc(c.id)+'" aria-label="'+esc(name(c))+' 상세 보기">'+picture(c)+'<span class="media-pill">'+(c.media==='anime'?'애니':'게임')+'</span></div><button class="save '+(saved.has(c.id)?'saved':'')+'" data-save="'+esc(c.id)+'" aria-label="'+esc(name(c))+' 보관함" aria-pressed="'+saved.has(c.id)+'">'+(saved.has(c.id)?'★':'☆')+'</button><div class="card-info"><div class="work-name" title="'+esc(works(c).join(' · '))+'">'+esc(state.work&&c.works.includes(state.work)?workName(state.work):works(c)[0])+(c.works.length>1?' 외 '+(c.works.length-1)+'작품':'')+'</div><button class="name-button" data-open="'+esc(c.id)+'" title="'+esc(name(c))+'">'+esc(name(c))+'</button><div class="tags">'+cardTraits(c)+'</div><div class="card-foot"><span>'+esc(gender)+'</span><span>'+esc(c.media==='game'?kindNames[kind(c)]:roleNames[displayRole(c)]||'')+'</span></div></div></article>';}
function table(rows){return '<div class="table-wrap"><table class="records"><thead><tr><th>이미지</th><th>이름</th><th>작품</th><th>성별</th><th>모에속성</th></tr></thead><tbody>'+rows.map(c=>'<tr><td><div class="table-portrait">'+picture(c)+'</div></td><td><button class="name-button" data-open="'+esc(c.id)+'">'+esc(name(c))+'</button></td><td>'+esc(works(c).join(' · '))+'</td><td>'+esc(c.gender)+'</td><td>'+esc(listTags(c).map(shownTag).join(' · ')||'미등록')+'</td></tr>').join('')+'</tbody></table></div>';}
function render(){const focused=document.activeElement,focusSave=focused?.dataset.save,restoreFocus=focused?.closest('#cards,#pagination');const rows=filtered(),pages=Math.max(1,Math.ceil(rows.length/SIZE));state.page=Math.max(1,Math.min(state.page,pages));const page=rows.slice((state.page-1)*SIZE,state.page*SIZE);$('#result-count').textContent=fmt(rows.length);$('#cards').innerHTML=page.length?(state.view==='grid'?page.map(card).join(''):table(page)):'<div class="empty">조건에 맞는 캐릭터가 없습니다.<br>검색어 또는 필터를 바꿔보세요.</div>';$('#pagination').innerHTML='<button data-page="'+(state.page-1)+'" '+(state.page===1?'disabled':'')+'>← 이전</button><span>'+state.page+' / '+pages+'</span><button data-page="'+(state.page+1)+'" '+(state.page===pages?'disabled':'')+'>다음 →</button>';$('#nav-saved').textContent=fmt([...saved].filter(id=>byId.has(id)).length);if(state.tab==='saved')$('#hero-count').textContent=fmt(scope().length);for(const [id,view]of [['grid-mode','grid'],['table-mode','table']]){$('#'+id).classList.toggle('active',state.view===view);$('#'+id).setAttribute('aria-pressed',String(state.view===view));}renderSelectedTraits(rows);watchImages($('#cards'));$('#context-menu').querySelectorAll('button').forEach(b=>{const active=b.hasAttribute('data-game')?b.dataset.game===state.work:b.dataset.role===state.role;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
 const count=['gender','period','role','kind','images'].filter(key=>state[key]&&!$('#'+key).closest('[hidden]')).length;$('#filter-active-count').textContent=count?count+'개 적용':'선택 없음';$('#advanced-filters').classList.toggle('has-active-filters',count>0);$('#result-status').textContent=fmt(rows.length)+'개의 결과, '+state.page+' / '+pages+'페이지';
 if(restoreFocus&&!focused.isConnected){const replacement=focusSave?$$('#cards [data-save]').find(button=>button.dataset.save===focusSave):null;(replacement||$('.results-line')).focus({preventScroll:true});}
}
const imageViewer=document.createElement('dialog');imageViewer.id='image-viewer';imageViewer.setAttribute('aria-label','캐릭터 이미지 크게 보기');document.body.append(imageViewer);
imageViewer.addEventListener('click',e=>{if(e.target===imageViewer||e.target.closest('[data-close-image]'))imageViewer.close();});
function openImage(id){const c=byId.get(id);if(!c)return;imageViewer.innerHTML='<button class="image-viewer-close" data-close-image aria-label="큰 이미지 닫기">×</button><div class="image-viewer-picture">'+picture(c,true)+'</div><div class="image-viewer-name">'+esc(name(c))+'</div>';imageViewer.showModal();watchImages(imageViewer);}
document.addEventListener('click',e=>{const button=e.target.closest('[data-zoom-image]');if(button)openImage(button.dataset.zoomImage);});
function openDetail(id,write=true){const c=byId.get(id);if(!c)return;if(!$('#detail').open)detailTrigger=document.activeElement;activeCharacterId=id;const names=works(c);const selectedWork=c.works.includes(state.work)?state.work:c.works[0];const variants=c.variants||c.battlesuits||[];const genderValue=String(c.gender||'').trim(),detailGender=/^(?:unknown|미상|불명|미확인|기타\s*[/·]\s*(?:불명|미상)|성별\s*(?:미상|불명))$/i.test(genderValue)?'':genderValue;
 $('#detail-body').innerHTML='<div class="detail-grid"><aside class="detail-picture"><div class="detail-image">'+picture(c,true)+'</div>'+((c.imageDataUrl||c.imageUrl)?'<button class="image-expand" data-zoom-image="'+esc(c.id)+'">이미지 크게 보기</button>':'')+'<p class="image-quality-hint" hidden>작은 원본 이미지라 확대하지 않고 표시합니다.</p></aside><div class="detail-info"><div class="eyebrow">'+(c.media==='anime'?'애니메이션 캐릭터':'모바일 서브컬처 캐릭터')+'</div><h2 id="detail-title">'+esc(name(c))+'</h2><p class="detail-sub">'+esc(workName(selectedWork))+'</p>'+(c.intro?'<p class="character-intro">'+esc(c.intro)+'</p>':'')+'<dl>'+(detailGender?'<dt>성별</dt><dd>'+esc(detailGender)+'</dd>':'')+'<dt>'+(c.media==='anime'?'배역':'형태')+'</dt><dd>'+esc(c.media==='anime'?roleNames[displayRole(c)]||'미상':kindNames[kind(c)])+'</dd>'+gameFacts(c)+'</dl><h3>모에속성</h3>'+(c.tags.some(t=>shownTag(t)!==tagName(t))?'<p class="note-hint">별표가 붙은 속성은 해석 또는 검토 단계입니다.</p>':'')+'<div class="detail-tags">'+(c.tags.length?detailTraits(c):'<p class="detail-sub">아직 등록된 속성이 없습니다.</p>')+'</div>'+(c.settings?.length?'<h3>캐릭터 설정</h3><p>'+c.settings.map(esc).join(' · ')+'</p>':'')+(names.length>1?'<details class="work-list"><summary>전체 출연작 '+names.length+'개</summary><ul>'+names.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul></details>':'')+(variants.length>1?'<details class="work-list"><summary>변형 '+variants.length+'개</summary><ul>'+variants.map(v=>'<li>'+esc(typeof v==='string'?v:v.nameKorean||v.name||v.title||'이름 미상')+'</li>').join('')+'</ul></details>':'')+'<h3><label for="personal-note">개인 메모</label></h3><textarea class="local-note" id="personal-note" data-id="'+esc(id)+'" placeholder="기억해 둘 내용을 적어보세요.">'+esc(notes[id]||'')+'</textarea><p class="note-hint">이 브라우저에 자동 저장됩니다.</p><div class="detail-actions"><button class="outline" data-browse-work="'+esc(selectedWork)+'" data-media="'+esc(c.media)+'" title="'+esc(workName(selectedWork))+'">이 작품 캐릭터 보기</button><button class="solid" data-save="'+esc(id)+'">'+(saved.has(id)?'보관함에서 빼기':'보관함에 넣기')+'</button><a class="research-link" target="_blank" rel="noopener" href="'+esc(researchBase)+'#'+esc(new URLSearchParams({character:id,return:routeHash(id).slice(1)}).toString())+'">자료실에서 원본·출처 보기 ↗</a></div></div></div>';if(!$('#detail').open)$('#detail').showModal();watchImages($('#detail-body'));$('#detail').scrollTop=0;if(write)writeRoute(false);}
const termsByName = new Map(DB.taxonomy.map(term => [term.name,term]));
function configureTraitOptions(counts) {
  const categories=new Map();
  for(const [key,count] of counts){
    const label=termsByName.get(key)?.category||'기타';
    if(!categories.has(label)) categories.set(label,[]);
    categories.get(label).push([key,count]);
  }
  $('#tag').innerHTML='<option value="">모에속성 추가</option>'+[...categories]
    .sort((a,b)=>compare(a[0],b[0])).map(([label,terms])=>
      '<optgroup label="'+esc(label)+'">'+terms.sort((a,b)=>compare(a[0],b[0])).map(([key,count])=>
        '<option value="'+esc(key)+'">'+esc(key)+' · '+fmt(count)+'</option>').join('')+'</optgroup>').join('');
}
function selectTrait(tag) {
  if (!state.tags.includes(tag)) state.tags.push(tag);
  state.page=1;
  render();
}
function renderSelectedTraits(rows) {
  const selected = $('#selected-traits');
  selected.innerHTML = state.tags.length ? '<span>모두 포함</span>'+state.tags.map(tag =>
    '<button type="button" data-remove-trait="'+esc(tag)+'" aria-label="'+esc(tag)+' 속성 해제">'+esc(tag)+' <span aria-hidden="true">×</span></button>'
  ).join('') : '';
  $('#confirmed-traits').checked=state.confirmed;
  const available=new Map();
  for(const c of rows) for(const t of c.tags){
    const key=tagName(t);
    if(!state.confirmed||confirmedTag(t)) available.set(key,(available.get(key)||0)+1);
  }
  configureTraitOptions(available);
  for (const option of $('#tag').options) option.disabled=state.tags.includes(option.value);
  const choices=state.tags.length?[...available].filter(([tag])=>!state.tags.includes(tag))
    .sort((a,b)=>b[1]-a[1]||compare(a[0],b[0])).slice(0,3):[];
  $('#related-traits').innerHTML=choices.length?'<span>함께 찾기</span>'+choices.map(([tag,count])=>
    '<button data-tag="'+esc(tag)+'">+ '+esc(tag)+' <small>'+fmt(count)+'</small></button>').join(''):'';
}
function detailTraits(c) {
  const groups = new Map();
  for (const tag of c.tags) {
    const label = termsByName.get(tagName(tag))?.category || '기타';
    if (!groups.has(label)) groups.set(label,[]);
    groups.get(label).push(tag);
  }
  return [...groups].map(([category,tags]) => '<div class="trait-row"><b>'+esc(category)+'</b><div>'+
    tags.map(tag=>'<button class="detail-trait" data-tag="'+esc(tagName(tag))+'" title="'+esc(tagName(tag))+' 캐릭터 찾기">'+
      esc(shownTag(tag))+' <small>'+esc(tagStatus(tag))+'</small></button>').join('')+'</div></div>').join('');
}
let traitIndex;
function indexTraits() {
  const index=new Map();
  for(const c of all) for(const tag of c.tags) {
    const key=tagName(tag);
    const entry=index.get(key)||{anime:0,game:0,score:-1,example:null};
    entry[c.media]++;
    const file=c.imageAssetUrl||c.imageDataUrl||safeUrl(c.imageUrl);
    const score=(confirmedTag(tag)?32:0)+(file?16:0)+(c.imageAssetUrl?5:0)+
      (/[가-힣]/.test(name(c))?4:0)+Math.min(4,Math.log10(1+Number(c.popularity?.value||0)));
    if(score>entry.score){entry.example=c;entry.score=score;}
    index.set(key,entry);
  }
  return index;
}
function termCard(term) {
  const entry=traitIndex.get(term.name);
  const common='<h3>'+esc(term.name)+'</h3><p>'+esc(term.description)+'</p>';
  if(!entry) return '<article class="term term-unused">'+common+'<small>아직 연결된 캐릭터가 없습니다.</small></article>';
  const c=entry.example;
  const counts=[entry.anime && '애니 '+fmt(entry.anime),entry.game && '게임 '+fmt(entry.game)].filter(Boolean).join(' · ');
  const example='<div class="trait-example"><div class="trait-portrait">'+picture(c)+'</div><div><span>대표 캐릭터</span><b>'+
    esc(name(c))+'</b><small>'+esc(works(c)[0]||'')+'</small></div></div>';
  return '<article class="term">'+common+example+'<button data-tag="'+esc(term.name)+'" aria-label="'+esc(term.name)+' 캐릭터 보기">'+
    counts+' <span aria-hidden="true">→</span></button></article>';
}
function renderTaxonomy() {
  traitIndex ||= indexTraits();
  const normalize = discovery?.normalize || (s=>s.toLowerCase().replace(/\s+/g,''));
  const query=normalize(state.termQuery);
  const terms=DB.taxonomy.filter(t=>(!state.category||t.category===state.category) &&
    [t.name,t.description,t.category,...t.aliases||[]].some(value=>normalize(value).includes(query)));
  $('#taxonomy-summary').textContent=(state.category||'전체 분야')+' · 속성 '+fmt(terms.length)+'개';
  const count=t=>{const e=traitIndex.get(t.name);return e?e.game+e.anime:0;};
  $('#taxonomy-list').innerHTML=[...new Set(terms.map(t=>t.category))].map(category=>
    '<section class="taxonomy-group"><h2>'+esc(category)+'</h2><div class="term-grid">'+
    terms.filter(t=>t.category===category).sort((a,b)=>count(b)-count(a)||compare(a.name,b.name)).map(termCard).join('')+
    '</div></section>').join('')||'<div class="empty">일치하는 속성이 없습니다. 다른 이름이나 분야를 선택해 보세요.</div>';
  watchImages($('#taxonomy-list'));
}
function download(filename,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function csvCell(v){let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
$('#export').onclick=()=>{const rows=filtered(),headers=['식별자','이름','작품','구분','성별','모에속성','이미지 주소','개인 메모'];download('캐릭터-목록.csv','\uFEFF'+[headers,...rows.map(c=>[c.id,name(c),works(c).join(' | '),c.media==='anime'?'애니메이션':'모바일 서브컬처',c.gender,listTags(c).map(tagName).join(' | '),safeUrl(c.imageAssetUrl||c.imageUrl),notes[c.id]||''])].map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast(fmt(rows.length)+'개 항목을 내려받았습니다.');};
const scrollResults=()=>$('.results-line').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
document.addEventListener('click',e=>{const el=e.target.closest('button,[data-open]');if(!el)return;
 if(el.dataset.tab)setTab(el.dataset.tab);
 if(el.dataset.open)openDetail(el.dataset.open);
 if(el.dataset.save){const id=el.dataset.save;saved.has(id)?saved.delete(id):saved.add(id);savePersonal();render();if($('#detail').open)el.textContent=saved.has(id)?'보관함에서 빼기':'보관함에 넣기';toast(saved.has(id)?'보관함에 넣었습니다.':'보관함에서 뺐습니다.');}
 if(el.dataset.tag){
   const fromTaxonomy=state.tab==='taxonomy', fromDetail=$('#detail').open;
   if(fromDetail){activeCharacterId=null;$('#detail').close();}
   if(fromTaxonomy)setTab('all',false);
   selectTrait(el.dataset.tag);
   writeRoute(!(fromTaxonomy||fromDetail));
   $('#tag').focus({preventScroll:true});
   if(fromTaxonomy||fromDetail)scrollResults();
 }
 if(el.dataset.removeTrait){
   state.tags=state.tags.filter(tag=>tag!==el.dataset.removeTrait);
   state.page=1;render();writeRoute();$('#tag').focus({preventScroll:true});
 }
 if(el.hasAttribute('data-game')){state.work=el.dataset.game;$('#work').value=state.work;state.page=1;render();writeRoute();}
 if(el.hasAttribute('data-role')){state.role=el.dataset.role;$('#role').value=state.role;state.page=1;render();writeRoute();}
 if(el.dataset.page){state.page=Number(el.dataset.page);render();writeRoute();scrollResults();}
 if(el.dataset.browseWork){const work=el.dataset.browseWork;activeCharacterId=null;$('#detail').close();setTab(el.dataset.media==='game'?'game':'anime',false);state.work=work;$('#work').value=work;render();writeRoute(false);$('.results-line').focus({preventScroll:true});scrollResults();}
});
let timer;$('#query').addEventListener('input',e=>{state.query=e.target.value;state.page=1;clearTimeout(timer);timer=setTimeout(()=>{render();writeRoute();},160);});
for(const key of ['work','gender','period','role','kind','images','sort'])$('#'+key).addEventListener('change',e=>{state[key]=e.target.value;state.page=1;render();writeRoute();});
$('#reset').onclick=()=>{resetFilters();render();writeRoute();};$('#grid-mode').onclick=()=>{state.view='grid';render();writeRoute();};$('#table-mode').onclick=()=>{state.view='table';render();writeRoute();};$('#close-detail').onclick=()=>$('#detail').close();$('#detail').addEventListener('click',e=>{if(e.target===$('#detail'))$('#detail').close();});$('#detail').addEventListener('input',e=>{if(e.target.id==='personal-note'){notes[e.target.dataset.id]=e.target.value;savePersonal();}});$('#taxonomy-query').addEventListener('input',e=>{state.termQuery=e.target.value;renderTaxonomy();writeRoute();});
$('#taxonomy-category').addEventListener('change',e=>{state.category=e.target.value;renderTaxonomy();writeRoute();});
$('#tag').addEventListener('change',e=>{if(e.target.value){selectTrait(e.target.value);writeRoute();}});
$('#confirmed-traits').addEventListener('change',e=>{state.confirmed=e.target.checked;state.page=1;render();writeRoute();});
$('#detail').addEventListener('close',()=>{if($('#detail').open||!activeCharacterId)return;const id=activeCharacterId;activeCharacterId=null;writeRoute();const trigger=detailTrigger?.isConnected?detailTrigger:$$('#cards [data-open]').find(el=>el.dataset.open===id);(trigger||$('.results-line')).focus({preventScroll:true});});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)&&!$('#detail').open){e.preventDefault();if(state.tab==='taxonomy')setTab('all');$('#query').focus();}if(['Enter',' '].includes(e.key)&&e.target.matches('.portrait')){e.preventDefault();openDetail(e.target.dataset.open);}});
window.addEventListener('hashchange',readRoute);window.addEventListener('popstate',readRoute);
$('#nav-anime').textContent=fmt(scopes.anime.length);$('#nav-game').textContent=fmt(scopes.game.length);$('#nav-all').textContent=fmt(all.length);readRoute();
}).catch(error=>{document.querySelector('#hero-meta').textContent='데이터를 열지 못했습니다: '+error.message;console.error(error);});
