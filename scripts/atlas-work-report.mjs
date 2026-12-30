import {createHash} from 'node:crypto';

const columns=['대표 작품','분류','조사 대상','개별 프로필','작품 내 인물 문단·인물 필드','명단만 확인','새 속성이 붙은 항목','새 속성 연결'];
const mediaName={anime:'애니',game:'모바일 게임'};
const sourceNames={'work-a':'코난 전문 위키·한국어 및 일본어 인물 문서','work-b':'작품별 전문 위키 인물 소개','work-c':'영어 위키백과·작품별 전문 위키 인물 문서','work-bgm':'Bangumi 인물 소개','work-ja':'일본어 위키백과 인물·작품 문서','work-persona':'AniPersonaCaps의 팬 위키 인물 소개','work-mobile':'모바일 게임별 캐릭터 자료','work-ma':'괴리성 밀리언아서 카드 자료','work-namu':'나무위키 캐릭터 문서'};
export {sourceNames};
sourceNames['work-mal']='MyAnimeList 인물 소개 보관본';
sourceNames['work-conan']='명탐정 코난 회차별 인물 정보표';
sourceNames['work-azur']='벽람항로 함선별 인게임 소개';
sourceNames['work-mal-full']='MyAnimeList 작품별 출연표·캐릭터 소개';
sourceNames['work-vn']='애니 원작 비주얼 노벨의 인물 정보';
const counters=()=>({total:0,profile:0,excerpt:0,roster:0,tagged:0,added:0});
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const number=value=>value.toLocaleString('ko-KR');
function cell(value){
  const text=String(value??'').replace(/[\r\n]+/g,' ');
  return '"'+(/^[\s]*[=+@-]/.test(text)?"'":"")+text.replaceAll('"','""')+'"';
}
export function writeWorkReport(db,scope,bundles,write,gzipAsset){
  const index=new Map(db.characters.map(c=>[c.id,c])),seen=new Set(),works=[],media={anime:counters(),game:counters()};
  const sources=Object.entries(bundles).filter(([key])=>key.startsWith('work-'));
  const assets=sources.map(([key,b])=>({key,label:sourceNames[key]||key,...gzipAsset('followup-'+key,b)}));
  for(const g of scope.groups){
    const row={title:g.title,...counters()},result=media[g.media];
    let original='',readerWork='';
    for(const id of g.ids){
      const c=index.get(id);
      if(!c||seen.has(id)||c.media!==g.media||!['roster','excerpt','profile'].includes(c.traitSurvey.level))throw Error('Invalid work report entry '+id);
      seen.add(id);
      if(!readerWork){readerWork=c.works?.[0]||'';original=c.workDetails?.[0]?.nameOriginal||'';}
      const prior=new Set(scope.prior[id]||[]),tags=c.tags.map(t=>t.name||t);
      const added=tags.filter(t=>!prior.has(t)).length;
      for(const target of [result,row]){
        target.total++;target[c.traitSurvey.level]++;target.added+=added;if(added)target.tagged++;
      }
    }
    works.push({...row,media:g.media,original,readerWork});
  }
  if(media.anime.total!==36624||media.game.total!==10158)throw Error('Incomplete work survey');
  for(const [key,b] of sources)for(const [id] of b.audit)if(!seen.has(id))throw Error('New source out of scope '+key+' '+id);
  works.sort((a,b)=>b.total-a.total||a.title.localeCompare(b.title,'ko'));
  const csv=Buffer.from('\uFEFF'+[columns,...works.map(w=>[w.title,mediaName[w.media],w.total,w.profile,w.excerpt,w.roster,w.tagged,w.added])].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n');
  const digest=createHash('sha256').update(csv).digest('hex'),csvPath='data/work-survey.'+digest.slice(0,16)+'.csv';
  write(csvPath,csv);
  const page='works.html';
  write(page,reportPage(works,media,csvPath,assets));
  return {baseline:scope.revision,page,workCount:works.length,workCounts:{anime:works.filter(w=>w.media==='anime').length,game:works.filter(w=>w.media==='game').length},media,assets,csv:{path:csvPath,sha256:digest,records:works.length}};
}
function reportPage(works,media,csvPath,assets){
  const data=JSON.stringify(works.map(w=>[w.title,w.original,w.media,w.total,w.profile,w.excerpt,w.roster,w.tagged,w.added,w.readerWork])).replaceAll('<','\\u003c');
  const summary=Object.entries(media).map(([key,s])=>'<article><h2>'+mediaName[key]+'</h2><strong>'+number(s.profile+s.excerpt)+'<small> / '+number(s.total)+'개</small></strong><p>개별 프로필 '+number(s.profile)+' · 인물 문단·필드 '+number(s.excerpt)+'</p><p>새 모에속성 연결 '+number(s.added)+'건 · 명단만 '+number(s.roster)+'개</p></article>').join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>작품별 프로필 조사 · 캐릭터 아틀라스</title><style>
*{box-sizing:border-box}body{margin:0;background:#fbf9f5;color:#272c26;font:16px/1.6 system-ui,"Malgun Gothic",sans-serif;word-break:keep-all}main{max-width:1100px;padding:0 22px;margin:0 auto 50px}a{color:#65412d;text-underline-offset:3px}nav,footer,.controls,.pager,.actions{display:flex;gap:16px;align-items:center;flex-wrap:wrap}nav{justify-content:space-between;padding:16px 0;border-bottom:1px solid #c6c2b8}header{margin:38px 0 24px}h1{font-size:clamp(2.1rem,5vw,3.4rem);letter-spacing:-.055em;line-height:1.2;margin:0}p{margin:8px 0}h2{font-size:1.28rem;margin:0}.stats{display:grid;grid-template-columns:repeat(2,1fr);padding-block:18px;margin:20px 0 28px;border-block:1px solid #b2b2a5;gap:20px}article{border-left:3px solid #997a60;padding-left:15px}article strong{display:block;font-size:1.8rem;line-height:1.3}article small,article p,.count{color:#51564e;font-size:.88rem}.controls{gap:12px;align-items:end}.controls label{display:grid;gap:3px;font-size:.88rem;font-weight:650}.controls input,select,button{font:inherit;padding:7px 10px;background:#fffefb;color:inherit;border:1px solid #8d9287;border-radius:5px}input{width:min(275px,78vw)}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}:focus-visible{outline:3px solid #895331;outline-offset:3px}.table{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:.92rem}thead th{background:#efede5;color:#434a40;white-space:nowrap;font-size:.8rem}td,th{border-bottom:1px solid #dad8ce;text-align:right;padding:8px 10px;font-variant-numeric:tabular-nums}th:first-child{text-align:left;min-width:175px;max-width:360px}.pager{justify-content:center;margin:14px 0 22px}.count{min-height:1.5em}.actions,details{margin-top:16px}summary{cursor:pointer}.note{max-width:78ch;font-size:.9rem}.sources li{margin:5px 0}footer{border-top:1px solid #bdbdb1;margin-top:24px;padding-top:14px}@media(max-width:600px){main{padding:0 14px}.stats{grid-template-columns:1fr;gap:12px}header{margin-top:22px}td,th{padding:6px 7px}}
</style></head><body><main><nav><a href="index.html">← 캐릭터 도감</a><a href="research.html">출처·조사 자료실</a></nav><header><h1>작품별 프로필 조사</h1><p>이전 조사에서 등장 명단만 확인한 46,782개 항목을 대표 작품별로 묶었습니다. 같은 인물은 한 번, 게임의 별도 의상과 카드는 도감 항목별로 셌습니다.</p></header><div class="stats">${summary}</div>
<div class="controls"><label>분류<select id="media"><option value="anime">애니</option><option value="game">모바일 게임</option></select></label><label>작품명<input type="search" id="query" placeholder="작품명 또는 원제"></label><label>정렬<select id="order"><option value="3">조사 대상 많은 순</option><option value="6">명단만 남은 순</option><option value="8">새 속성 많은 순</option></select></label></div>
<p id="found" role="status" class="count"></p><div class="table" tabindex="0" aria-label="작품별 조사 결과"><table><thead><tr>${[columns[0],...columns.slice(2)].map(s=>'<th scope="col">'+s+'</th>').join('')}</tr></thead><tbody id="rows"></tbody></table></div><div class="pager"><button id="prev" type="button">이전</button><span id="at"></span><button id="next" type="button">다음</button></div>
<p class="note">개별 프로필은 해당 캐릭터 전용 소개·정보표입니다. 작품 내 인물 문단·인물 필드에는 회차별 정보표에서 나이·직업만 확인한 경우도 포함됩니다. 이런 설정만 있으면 모에속성은 비워 두었습니다. 명단만 남은 항목에는 동명이인, 단역, 소개문 미확보가 포함됩니다. 새 속성은 이전 조사와 비교해 인물과 속성 조합마다 한 번 셌습니다.</p>
<div class="actions"><a download="작품별-프로필-조사.csv" href="${esc(csvPath)}">작품별 조사표 (.csv)</a><a href="census.html">전체 인물 조사표와 근거 주소</a></div>
<details class="sources"><summary>조사 자료와 이용 조건</summary><p>개별 인물의 출처 주소와 근거는 자료실에서 확인할 수 있습니다. 아래 조사 파일에는 대조한 문서 주소와 한국어로 정리한 사실을 담았습니다.</p>
<ul><li><a href="https://bgm.tv/about/copyright">Bangumi 기여자 · CC BY-SA 3.0</a></li><li><a href="https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use">위키백과 기여자 · CC BY-SA 4.0</a></li><li><a href="https://huggingface.co/datasets/mrzjy/AniPersonaCaps">AniPersonaCaps · CC BY 4.0</a>의 팬 위키 기여자 작성 소개·외형·성격 자료를 확인했습니다. <a href="https://www.fandom.com/licensing">팬덤 위키별 원문 이용 조건</a> 및 <a href="https://bulbapedia.bulbagarden.net/wiki/Bulbapedia:Copyrights">Bulbapedia 고지</a>가 별도로 적용됩니다.</li><li>나무위키 기여자가 작성한 캐릭터 문서를 <a href="https://huggingface.co/datasets/hell0ks/namuwiki-extracted-acg-filtered">hell0ks의 공개 자료</a>에서 대조했습니다. <a href="https://creativecommons.org/licenses/by-nc-sa/2.0/kr/">CC BY-NC-SA 2.0 KR</a></li><li>MyAnimeList 인물 소개는 arda-의 <a href="https://github.com/arda-/anime-character-offline-database">Anime Character Offline Database</a>에서 대조했습니다. <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a> · <a href="https://opendatacommons.org/licenses/dbcl/1-0/">DbCL 1.0</a></li></ul>
<ul>${assets.map(a=>'<li><a download href="'+esc(a.path)+'">'+esc(a.label)+' (.json.gz)</a></li>').join('')}</ul></details><footer><a href="index.html">캐릭터 도감</a></footer></main>
<script type="application/json" id="data">${data}</script><script>
const works=JSON.parse(document.getElementById('data').textContent),get=id=>document.getElementById(id),fmt=n=>n.toLocaleString('ko-KR');
let page=0;const size=40;function render(){
  const term=get('query').value.trim().toLocaleLowerCase(),media=get('media').value,order=Number(get('order').value);
  const result=works.filter(w=>w[2]===media&&[w[0],w[1],w[9]].some(s=>s.toLocaleLowerCase().includes(term))).sort((a,b)=>b[order]-a[order]||b[3]-a[3]||a[0].localeCompare(b[0],'ko'));
  const pages=Math.ceil(result.length/size);page=Math.max(0,Math.min(page,pages-1));const body=get('rows');body.replaceChildren();
  for(const w of result.slice(page*size,(page+1)*size)){
    const tr=document.createElement('tr'),head=document.createElement('th'),a=document.createElement('a');head.scope='row';a.textContent=w[0];a.href='index.html#'+new URLSearchParams({tab:w[2],q:w[9]||w[0]});head.append(a);tr.append(head);
    for(const n of w.slice(3,9)){const td=document.createElement('td');td.textContent=fmt(n);tr.append(td);}body.append(tr);
  }
  get('found').textContent=result.length?fmt(result.length)+'개 작품 · '+fmt(page*size+1)+'–'+fmt(Math.min((page+1)*size,result.length))+'번째':'일치하는 작품이 없습니다.';
  get('at').textContent=pages?fmt(page+1)+' / '+fmt(pages):'0 / 0';get('prev').disabled=page===0;get('next').disabled=page+1>=pages;
}
for(const id of ['media','query','order'])get(id).addEventListener(id==='query'?'input':'change',()=>{page=0;render()});get('prev').onclick=()=>{page--;render()};get('next').onclick=()=>{page++;render()};render();
</script></body></html>`;
}
