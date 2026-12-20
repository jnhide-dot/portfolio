const {docs,attachments,playlist,images,playlistImages=[],foundationImages=[],previews=[]}=window.PORTFOLIO;
const pageMain=document.querySelector('main'),nav=document.querySelector('#nav');
let main=pageMain;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=d=>'#/docs/'+d.id;
const gameImage=g=>playlistImages.find(i=>i.game===g.id)||images.find(i=>g.title.includes(i.match));
const isSubculture=g=>[...(g.genres||[]),...(g.tags||[])].some(t=>/^서브컬[처쳐]$/.test(t));
const imageForDoc=d=>images.find(i=>i.doc===d.id);
const imageTag=(i,cls='',eager=false)=>i?'<img class="'+cls+'" src="'+E(i.url)+'" alt="'+E(i.title)+' 공식 이미지" '+(eager?'fetchpriority="high"':'loading="lazy"')+'>':'';
const mobile=matchMedia('(max-width:800px)');
const spirit={id:'spirit',title:'프로젝트 스피릿'};
const menuGroups=[
  {id:'about',title:'About Me',items:[]},
  {id:'portfolio',title:'문서',items:docs.filter(d=>d.primary||d.deck==='research')},
  {id:'projects',title:'프로젝트',items:docs.filter(d=>d.type)},
  {id:'playlist',title:'플레이리스트',items:playlist},
  {id:'tools',title:'도구',items:[{id:'nikke',title:'니케 편성 실험실',href:'tools/nikke/'},{id:'character-atlas',title:'캐릭터 아틀라스',href:'tools/character-atlas/'}]}
];
nav.innerHTML=menuGroups.map(g=>g.id==='about'?'<div class="nav-group"><a class="nav-trigger" data-section="about" href="#/about">About Me</a></div>':'<div class="nav-group"><button class="nav-trigger" data-section="'+g.id+'" aria-expanded="false" aria-controls="submenu-'+g.id+'">'+g.title+'<svg class="nav-chevron" viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="nav-dropdown" id="submenu-'+g.id+'" hidden><div class="dropdown-heading"><strong>'+g.title+'</strong><a href="#/'+g.id+'">전체 보기 →</a></div><div class="dropdown-links">'+g.items.map(d=>'<a href="'+(g.id==='about'?'#/about/'+d.id:g.id==='playlist'?'#/games/'+d.id:g.id==='tools'?E(d.href):link(d))+'">'+E(d.title)+(g.id==='projects'?'<small>'+E(d.type)+'</small>':'')+'</a>').join('')+'</div></div></div>').join('');
nav.querySelectorAll('.nav-trigger').forEach(trigger=>trigger.insertAdjacentHTML('afterbegin',window.PORTFOLIO_THEME.icon(trigger.dataset.section)));
let hoverOpened=false;
function closeSubmenus(){nav.querySelectorAll('button.nav-trigger').forEach(b=>b.setAttribute('aria-expanded','false'));nav.querySelectorAll('.nav-dropdown').forEach(p=>p.hidden=true);hoverOpened=false;}
function openSubmenu(button){closeSubmenus();button.setAttribute('aria-expanded','true');document.getElementById(button.getAttribute('aria-controls')).hidden=false;}
nav.querySelectorAll('.nav-group').forEach(group=>{
  const button=group.querySelector('button');if(!button)return;
  group.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!mobile.matches&&button.getAttribute('aria-expanded')!=='true'){openSubmenu(button);hoverOpened=true;}});
  button.onclick=()=>{if(hoverOpened&&button.getAttribute('aria-expanded')==='true'){hoverOpened=false;return;}button.getAttribute('aria-expanded')==='true'?closeSubmenus():openSubmenu(button);};
  button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();openSubmenu(button);group.querySelector('.nav-dropdown a').focus();}});
});
document.querySelector('.site-header').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!mobile.matches)closeSubmenus();});
document.addEventListener('click',e=>{if(!e.target.closest('.site-header'))closeMenu();});
document.querySelector('.site-header').addEventListener('focusout',e=>{if(!e.currentTarget.contains(e.relatedTarget))closeSubmenus();});
nav.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
function closeMenu(){closeSubmenus();nav.classList.remove('open');document.querySelector('#menu').setAttribute('aria-expanded','false');document.querySelector('#menu').setAttribute('aria-label','메뉴 열기');nav.inert=mobile.matches;}
mobile.addEventListener('change',closeMenu);
document.querySelector('#menu').onclick=()=>{const open=!nav.classList.contains('open');nav.classList.toggle('open',open);nav.inert=!open&&mobile.matches;document.querySelector('#menu').setAttribute('aria-expanded',open);document.querySelector('#menu').setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const trigger=nav.querySelector('.nav-trigger[aria-expanded="true"]');if(trigger){closeSubmenus();trigger.focus();}else if(mobile.matches&&nav.classList.contains('open')){closeMenu();document.querySelector('#menu').focus();}}});
const row=d=>'<a class="doc-row" href="'+link(d)+'"><span class="row-num">'+d.number+'</span><div><div class="row-title">'+d.title+'</div><div class="row-desc">'+d.description+'</div></div><div class="row-meta"><span class="badge">'+d.status+'</span><span class="arrow">↗</span></div></a>';
const projects=()=>window.PORTFOLIO_THEME.projectCards();
function gameCard(g){const i=gameImage(g);return '<a class="game-card '+(i?'with-image':'')+'" href="#/games/'+g.id+'"><div class="game-cover">'+(i?imageTag(i):'<span class="game-monogram">'+E(g.title.slice(0,2))+'</span>')+(isSubculture(g)?'<span class="game-tag">서브컬처</span>':'')+'<span class="game-cover-title">'+E(g.title)+'</span></div><div class="game-card-info"><span>'+E(g.playRecord||g.status||'기록 확인 중')+'</span><span>'+E(g.proficiency||g.genres[0]||'')+'</span></div></a>';}
function home(){
main.className='home-main';
main.innerHTML=window.PORTFOLIO_THEME.home();
}
function profileSection(){return '<section class="home-section home-profile" aria-labelledby="home-profile-title"><div class="section-title"><div><p class="eyebrow">ABOUT ME</p><h2 id="home-profile-title">프로필</h2></div></div><a class="profile-card" href="#/about"><div class="profile-identity"><span class="profile-handle">JNHIDE</span><h3>어 식</h3><p>캐릭터 기획</p></div><div class="profile-summary"><dl><div><dt>전공</dt><dd>컴퓨터공학</dd></div><div><dt>경험</dt><dd><ul class="profile-experience"><li>자연어 처리 학부연구생 · 1년</li><li><strong>매스 블리츠</strong><span>개인 프로젝트</span></li><li><strong>ProjectG</strong><span>첫 팀 프로젝트 · 캐릭터 전투 기획·서브 개발</span></li><li><strong>ProjectMD</strong><span>기업 협약 프로젝트 · PM·팀장·개발 총괄</span></li></ul></dd></div><div><dt>자격·어학</dt><dd>MOS Master · JLPT N3</dd></div></dl><span class="profile-view">프로필·연혁·사용 가능한 툴 보기 <span aria-hidden="true">↗</span></span></div></a></section>';}
function documentCover(d){
 if(d.deck==='consumption')return '<div class="document-card-art consumption-card-art"><div class="consumption-cover-panels" aria-hidden="true"><div><img src="images/consumption/acheron-icon.png" alt="" loading="lazy"></div><div><img src="images/consumption/ineffa.png" alt="" loading="lazy"></div><div><img src="images/consumption/lucy.png" alt="" loading="lazy"></div></div><div class="cover-copy"><span class="cover-kicker">PURCHASE & CHOICE</span><strong>소비 분석<br>리포트</strong><span class="cover-caption">구매 경험에서 설계 기준으로</span></div><span class="cover-index" aria-hidden="true">04</span></div>';
 if(d.deck==='character')return '<div class="document-card-art spirit-card-art"><div class="cover-copy"><span class="cover-kicker">PROJECT SPIRITS</span><strong>첫 전투를 이끄는<br>이도류 검사</strong><span class="cover-caption">공개 원화를 바탕으로 한 개인 설계</span></div><img class="spirit-cover-portrait" src="'+E(d.cover)+'" alt="프로젝트 스피릿 공개 원화 속 이도류 검사와 동료"></div>';
 if(d.deck==='analysis')return '<div class="document-card-art combat-card-art"><div class="cover-panels">'+['wuwa','genshin','zzz'].map((g,i)=>'<img src="images/portfolio-20261002/'+g+'.jpg" alt="'+['명조','원신','젠레스 존 제로'][i]+'" loading="lazy">').join('')+'</div><div class="cover-copy"><span class="cover-kicker">COMBAT SYSTEMS</span><strong>액션 전투<br>분석</strong><span class="cover-caption">명조 · 원신 · 젠레스 존 제로</span></div><span class="cover-index" aria-hidden="true">01</span></div>';
 return '<div class="nikke-card-art leona-card-art"><span>NIKKE<br><b>CHARACTER PROPOSAL</b></span><img src="images/nikke-proposal/leona.webp" alt="레오나: 미드나잇 서커스" loading="lazy"></div>';
}
function spiritCard(){return window.PORTFOLIO_THEME.documentCards();}
function researchSection(){const items=docs.filter(d=>d.deck==='research');return items.length?'<section class="research-section" aria-labelledby="research-title"><div class="section-title"><div><p class="eyebrow">RESEARCH</p><h2 id="research-title">연구 경험</h2></div></div>'+items.map(row).join('')+'</section>':'';}
function combatCards(){const d=docs.find(d=>d.id==='action-foundations');return '<div class="feature-grid combat-grid"><a class="feature-card" href="'+link(d)+'"><div class="feature-image foundation-triptych">'+foundationImages.map(i=>'<div>'+imageTag(i)+'<span>'+E(i.title)+'</span></div>').join('')+'</div><div class="feature-meta"><span>'+d.number+' / 전투 분석</span><span>↗</span></div><h3>'+E(d.title)+'</h3><p>'+E(d.description)+'</p></a>'+images.map(i=>{const d=docs.find(d=>d.id===i.doc);return '<a class="feature-card" href="'+link(d)+'"><div class="feature-image">'+imageTag(i)+'</div><div class="feature-meta"><span>'+d.number+' / 전투 분석</span><span>↗</span></div><h3>'+E(i.title)+'</h3><p>'+d.description+'</p></a>';}).join('')+'</div>';}
function portfolioPage(detail){
main.className='collection-main';document.title='전투 분석·캐릭터 제안 — Jnhide';
const primary=docs.filter(d=>d.primary);
main.innerHTML='<header class="collection-head"><p class="eyebrow">DOCUMENTS</p><h1>전투 분석·캐릭터 제안</h1></header>'+spiritCard()+researchSection();
}

const toolInfo={
 'Notion':['notion.svg','https://www.notion.com/'],
 'Jira':['jira.svg','https://www.atlassian.com/software/jira'],
 'Word':['word.svg','https://www.microsoft.com/microsoft-365/word'],
 'Excel':['excel.svg','https://www.microsoft.com/microsoft-365/excel'],
 'PowerPoint':['powerpoint.svg','https://www.microsoft.com/microsoft-365/powerpoint'],
 'Figma':['figma.svg','https://www.figma.com/'],
 'Photoshop':['photoshop.svg','https://www.adobe.com/products/photoshop.html'],
 'Premiere':['premiere.svg','https://www.adobe.com/products/premiere.html'],
 'Unity':['unity.svg','https://unity.com/'],
 'Python':['python.svg','https://www.python.org/'],
 'Lua Script':['lua.svg','https://www.lua.org/'],
 'GitHub':['github.png','https://github.com/'],
 'Fork':['fork.png','https://fork.dev/'],
 'Antigravity':['antigravity.png','https://antigravity.google/'],
 'Claude':['claude.svg','https://claude.ai/'],
 'GPT':['openai.svg','https://chatgpt.com/'],
 'Gemini':['googlegemini.svg','https://gemini.google.com/']
};
function toolCard(name){
 const [icon,url]=toolInfo[name];
 return '<li><a class="tool-link" href="'+E(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+E(name)+' 공식 사이트 (새 탭)"><span class="tool-icon"><img src="images/tools/'+E(icon)+'" width="32" height="32" alt="" loading="lazy"></span><span class="tool-name">'+E(name)+'</span><span class="tool-external" aria-hidden="true">↗</span></a></li>';
}
function aboutSection(id){
const skills=id==='qualifications-tools';main.className='collection-main';document.title=(skills?'자격증·사용 가능한 툴':'프로필·연혁')+' — Jnhide';
const groups=[['문서·협업',['Notion','Jira','Word','Excel','PowerPoint']],['디자인·영상',['Figma','Photoshop','Premiere']],['개발',['Unity','Python','Lua Script','GitHub','Fork']],['AI',['Antigravity','Claude','GPT','Gemini']]];
main.innerHTML='<header class="collection-head"><p class="eyebrow">ABOUT</p><h1>'+(skills?'자격증·사용 가능한 툴':'프로필·연혁')+'</h1><p class="intro">어 식 · 캐릭터 기획</p></header>'+(skills?'<section class="about-section"><h2>자격증</h2><dl class="game-facts"><div><dt>자격</dt><dd>MOS Master</dd></div><div><dt>어학</dt><dd>JLPT N3</dd></div></dl></section><section class="about-section"><h2>사용 가능한 툴</h2><div class="about-tool-grid">'+groups.map(([title,items])=>'<section><h3>'+title+'</h3><ul>'+items.map(toolCard).join('')+'</ul></section>').join('')+'</div></section>':'<section class="about-section"><h2>프로필</h2><dl class="game-facts"><div><dt>이름</dt><dd>어 식</dd></div><div><dt>분야</dt><dd>캐릭터 기획</dd></div><div><dt>전공</dt><dd>컴퓨터공학</dd></div></dl></section><section class="about-section"><h2>연혁</h2><dl class="game-facts"><div><dt>전공</dt><dd>컴퓨터공학</dd></div><div><dt>1년</dt><dd>자연어 처리 학부연구생<br><a href="#/docs/nlp-research">한국어 혐오 표현 분류 연구 · 모델 학습 및 성능 비교 ↗</a></dd></div><div><dt>약 2개월</dt><dd>캐릭터 전투 시스템 기획 · 기획 연수생 5인 팀</dd></div><div><dt>2026.07.21–09.09</dt><dd>PM·팀장 프로젝트 · 종료·인계 완료</dd></div></dl></section>');
}
function aboutPage(){
aboutSection('profile-history');const profile=main.innerHTML;
aboutSection('qualifications-tools');const skills=main.innerHTML.replace(/<header class="collection-head">[\s\S]*?<\/header>/,'');
main.innerHTML=profile.replace('<h1>프로필·연혁</h1>','<h1>About Me</h1>')+skills;document.title='About Me — Jnhide';
}
function collection(kind){
const types={analysis:['COMBAT ANALYSIS','전투 분석','공통 전투 구조와 게임별 고유 시스템.',docs.filter(d=>['분석','도출'].includes(d.group))],design:['CHARACTER DESIGN','캐릭터 전투 설계','검사의 역할과 매력 · 전투 시스템 · 캐릭터 조작과 스킬',docs.filter(d=>d.deck==='character')],projects:['PROJECTS','프로젝트','개인 프로젝트, 첫 팀 프로젝트, 기업 협약 프로젝트.',[]]};
const [eyebrow,title,desc,items]=types[kind];main.className='collection-main';main.innerHTML='<header class="collection-head"><p class="eyebrow">'+eyebrow+'</p><h1>'+title+'</h1><p class="intro">'+desc+'</p></header>'+(kind==='projects'?projects():items.map(row).join(''));document.title=title+' — Jnhide';
}
const spiritPageNames=["캐릭터 전투 설계","목차","기획 목적 및 범위","검사의 역할과 매력","기획 개요 및 구성","첫 전투에서 이도류 검사를 체험하는 이유","첫 전투를 이끄는 이도류 검사","공개 외형의 해석과 액션 연출","전투 시스템","전투 시스템 개요 및 구성","교대형 QTE · 연계 시점 비교","협공 방식 · 두 공격이 겹치는 교대","연계 조건과 시간 · 동료 필살기 적중 후 4초","적용 규칙 · 공통 전투 규칙","캐릭터 조작과 스킬","설계 개요 및 구성","역할과 기능의 참고 사례","직접 전투와 교대 연계","입력과 반응","스킬 구성","일반 공격 · 연속 입력","강공격 · 길게 누르기","낙하 공격 · 공중 입력","전투 스킬 · 돌진 베기","필살기 · 제자리 발도","연계기 · QTE 교대","엄호기 · QTE 교대","패시브 · 충전과 표식","첫 전투에서 검사가 맡는 역할"];
function spiritSlides(d, requestedPage){
  const total=spiritPageNames.length;
  const page=Math.max(1,Math.min(total,Number.parseInt(requestedPage,10)||1));
  const title=spiritPageNames[page-1];
  main.className='reader-main sp-deck';
  document.title=title+' · '+d.title+' — Jnhide';
  main.innerHTML=`
    <a class="back-link" href="${link(d)}">← ${E(d.title)} 본문</a>
    <section class="sp-viewer" aria-label="슬라이드 전체 보기">
      <div class="sp-controls">
        <button type="button" data-skip="-1" ${page===1?'disabled':''}>← 이전</button>
        <select aria-label="슬라이드 선택">${spiritPageNames.map((t,i)=>'<option value="'+(i+1)+'" '+(i+1===page?'selected':'')+'>'+String(i+1).padStart(2,'0')+'　'+E(t)+'</option>').join('')}</select>
        <button type="button" data-skip="1" ${page===total?'disabled':''}>다음 →</button>
      </div>
      <div class="sp-canvas" tabindex="0"><img width="1600" height="900" src="images/spirits-combat/${String(page).padStart(2,'0')}.webp" alt="${E(title)}"></div>
      <div class="sp-deck-meta"><span role="status">${page} / ${total}　${E(title)}</span><button type="button" aria-pressed="false">확대</button></div>
    </section>`;
  const viewer=main.querySelector('.sp-viewer');
  const go=n=>{
    const path=link(d)+'/slides/'+n;
    history.replaceState(history.state,'',path);
    spiritSlides(d,n);
  };
  viewer.querySelector('select').onchange=e=>go(+e.target.value);
  viewer.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>go(page+Number(b.dataset.skip)));
  viewer.querySelector('.sp-deck-meta button').onclick=e=>{
    const zoom=viewer.querySelector('.sp-canvas').classList.toggle('is-zoom');
    e.currentTarget.setAttribute('aria-pressed',String(zoom));
    e.currentTarget.textContent=zoom?'화면에 맞춤':'확대';
  };
}
window.addEventListener('keydown',e=>{
  if(!pageMain.classList.contains('sp-deck')||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select, input, .is-zoom'))return;
  const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(step){e.preventDefault();pageMain.querySelector('[data-skip="'+step+'"]')?.click();}
});
function documentPage(d){
main.className='reader-main'+(d.id==='nikke-meta'?' nikke-document':d.id==='consumption-report'?' consumption-document':d.cover?' synced-document '+d.deck+'-document':'');
main.innerHTML='<a class="back-link" href="#/'+(d.type?'projects':'portfolio/spirit')+'">← '+(d.type?'프로젝트':'문서')+'</a><header class="document-head"><p class="eyebrow">'+(d.type?'PROJECT':'DOCUMENT')+' '+d.number+'</p><h1>'+d.title+'</h1><p class="intro">'+d.description+'</p><div class="doc-info"><span class="badge">'+d.status+'</span><span>Jnhide</span></div></header>'+(d.cover?'<div class="document-hero-cover">'+documentCover(d)+'</div>':'')+'<div class="doc-layout"><article class="article">'+d.body+'</article><aside class="toc" aria-label="이 문서의 목차"><strong>목차</strong></aside></div><section class="attachments"><h2>첨부 자료</h2><div id="assets"></div></section><nav class="doc-pager" aria-label="이전 다음 문서">'+(docs.indexOf(d)>0?'<a href="'+link(docs[docs.indexOf(d)-1])+'">← 이전 문서</a>':'<a href="#/portfolio/spirit">← 문서</a>')+(docs.indexOf(d)<docs.length-1?'<a href="'+link(docs[docs.indexOf(d)+1])+'">다음 문서 →</a>':'<a href="#/projects">프로젝트 →</a>')+'</nav>';
main.querySelectorAll(d.id==='nikke-meta'?'.article h2,.nk-section > h3':'.article h2').forEach((h,i)=>{if(!h.id)h.id='section-'+i;const a=document.createElement('a');a.href='#'+h.id;a.textContent=h.textContent;if(h.tagName==='H3')a.className='sub';a.onclick=e=>{e.preventDefault();h.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};main.querySelector('.toc').append(a);});
main.querySelectorAll('[data-nk-jump]').forEach(b=>b.onclick=()=>main.querySelector('#'+b.dataset.nkJump)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
const files=attachments.filter(a=>a.document===d.id&&!a.hidden);document.querySelector('#assets').innerHTML=files.length?files.map(a=>'<a class="attachment" href="'+E(a.source||(a.body?'#/artifacts/'+a.id:a.url))+'"'+(a.body&&!a.source?'':' target="_blank" rel="noopener"')+'><small>'+E(a.type)+'</small>'+E(a.title)+' ↗'+(a.type==='이미지'?'<img src="'+E(a.url)+'" alt="'+E(a.title)+'" loading="lazy">':'')+'</a>').join(''):'<p class="empty-assets">아직 등록된 첨부 자료가 없습니다.</p>';main.querySelector('.attachments').hidden=!files.length;document.title=d.title+' — Jnhide';
}
function artifactPage(a){
const parent=docs.find(d=>d.id===a.document);
main.className='reader-main';document.title=a.title+' — Jnhide';
main.innerHTML='<a class="back-link" href="'+link(parent)+'">← '+E(parent.title)+'</a><header class="document-head"><p class="eyebrow">'+E(parent.title)+'</p><h1>'+E(a.title)+'</h1></header><div class="doc-layout"><article class="article">'+a.body+'</article><aside class="toc" aria-label="이 문서의 목차"><strong>목차</strong></aside></div>';
main.querySelectorAll('.article h2').forEach((h,i)=>{h.id='section-'+i;const anchor=document.createElement('a');anchor.href='#'+h.id;anchor.textContent=h.textContent;anchor.onclick=e=>{e.preventDefault();h.scrollIntoView({behavior:'smooth'});};main.querySelector('.toc').append(anchor);});
const toc=main.querySelector('.toc');if(!toc.querySelector('a'))toc.hidden=true;
}
function previewPage(p, requestedPage){
const page=Math.max(1,Math.min(p.pages,Number.parseInt(requestedPage,10)||1));
main.className='reader-main preview-main';document.title=p.title+' — Jnhide';
main.innerHTML='<a class="back-link" href="#/artifacts/project-md-handover">← 개발·인계 자료 목록</a><header class="document-head"><p class="eyebrow">PROJECT MD · '+E(p.category)+'</p><h1>'+E(p.title)+'</h1><p class="intro">워터마크 이미지 미리보기 · 무단 복제·재배포 금지</p></header><section class="image-preview" aria-label="문서 이미지 미리보기"><div class="preview-toolbar"><button type="button" data-step="-1" '+(page===1?'disabled':'')+'>← 이전</button><form class="preview-page-form"><label>페이지 <input type="number" min="1" max="'+p.pages+'" value="'+page+'" aria-label="이동할 페이지"></label><span> / '+p.pages+'</span><button type="submit">이동</button></form><button type="button" data-step="1" '+(page===p.pages?'disabled':'')+'>다음 →</button><button type="button" class="preview-zoom" aria-pressed="false">확대</button></div><p class="preview-status" role="status">이미지를 불러오는 중…</p><div class="preview-viewport" tabindex="0" aria-label="확대 시 좌우로 스크롤할 수 있는 문서 이미지"><img class="preview-image" src="files/project-md/previews/'+p.id+'/'+String(page).padStart(4,'0')+'.webp" alt="'+E(p.title)+' · '+page+' / '+p.pages+'쪽" draggable="false"></div></section>';
const panel=main.querySelector('.image-preview'),viewport=panel.querySelector('.preview-viewport'),status=panel.querySelector('.preview-status'),img=panel.querySelector('img');
const go=n=>{const path='#/previews/'+p.id+'/'+Math.max(1,Math.min(p.pages,n));if(popup.open){history.pushState({portfolioPopup:{session:popupSession,depth:(history.state?.portfolioPopup?.depth||0)+1,path}},'',location.href);showPopup(path);}else location.hash=path;};
panel.querySelectorAll('[data-step]').forEach(button=>button.onclick=()=>go(page+Number(button.dataset.step)));
panel.querySelector('form').onsubmit=e=>{e.preventDefault();const input=panel.querySelector('input');if(input.checkValidity())go(Number(input.value));};
panel.querySelector('.preview-zoom').onclick=e=>{const zoomed=viewport.classList.toggle('zoomed');e.currentTarget.setAttribute('aria-pressed',String(zoomed));e.currentTarget.textContent=zoomed?'화면에 맞춤':'확대';};
img.onload=()=>{status.textContent=page+' / '+p.pages+'쪽';};img.onerror=()=>{status.textContent='이미지를 불러오지 못했습니다. 페이지를 새로고침해 주세요.';};
if(img.complete&&img.naturalWidth)img.onload();
viewport.oncontextmenu=e=>e.preventDefault();viewport.ondragstart=e=>e.preventDefault();
}
function playlistPage(){
main.className='collection-main playlist-main';document.title='플레이리스트 — Jnhide';
main.innerHTML='<header class="collection-head"><p class="eyebrow">PLAYLIST</p><h1>플레이리스트</h1><p class="intro">플레이한 게임과 진행도, 주력 콘텐츠를 기록합니다.</p></header><div class="playlist-toolbar"><div class="filter-buttons" role="group" aria-label="플레이 기록 필터"><button class="selected" aria-pressed="true" data-filter="all">전체 <span>'+playlist.length+'</span></button><button aria-pressed="false" data-filter="subculture">서브컬처</button><button aria-pressed="false" data-filter="playing">플레이 중</button><button aria-pressed="false" data-filter="analysis">분석 연결</button></div><label class="game-search"><span>게임 검색</span><input id="game-search" type="search" placeholder="게임명 검색" autocomplete="off"></label></div><p class="record-caption">게임별 기록 기준일은 상세 페이지에 표시됩니다.</p><div class="games-grid" id="games"></div>';
let filter='all';const paint=()=>{const q=document.querySelector('#game-search').value.trim().toLowerCase();const filtered=playlist.filter(g=>(filter==='all'||(filter==='subculture'?isSubculture(g):filter==='playing'?g.status.includes('플레이'):!!g.relatedDoc))&&g.title.toLowerCase().includes(q));document.querySelector('#games').innerHTML=filtered.length?filtered.map(gameCard).join(''):'<p class="empty-assets">검색한 게임이 없습니다.</p>';};main.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;main.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',x===b);});paint();});document.querySelector('#game-search').oninput=paint;paint();
}
function gamePage(g){
main.className='game-detail-main';const i=gameImage(g);const related=docs.find(d=>d.id===g.relatedDoc);document.title=g.title+' · 플레이리스트 — Jnhide';
main.innerHTML='<a class="back-link" href="#/playlist">← 플레이리스트</a><header class="game-detail-head '+(i?'has-art':'')+'">'+imageTag(i)+'<div><p class="eyebrow">PLAYLIST</p><h1>'+E(g.title)+'</h1><p>'+E([...new Set([...g.genres,...(g.tags||[])])].join(' · '))+'</p></div></header><div class="game-content"><section><div class="section-title"><h2>플레이 기록</h2><a class="edit-record" href="https://github.com/jnhide-dot/portfolio/edit/main/content/playlist/'+g.id+'.json" target="_blank" rel="noopener">기록 편집 ↗</a></div><p class="record-caption">'+E(g.recordSource||'노션 기록')+' · '+E(g.snapshot)+'</p><dl class="game-facts">'+[['기록 상태',g.status],['진행도',g.progress],['숙련도',g.proficiency],['플랫폼',g.platforms.join(' · ')],['플레이',g.playRecord||(g.hours===null?'':g.hours+'시간')],['구매',g.purchase||'']].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+E(v||'미기록')+'</dd></div>').join('')+'</dl><h2>주력 플레이</h2><p>'+E(g.mainPlay||'아직 작성한 기록이 없습니다.')+'</p><h2>주요 콘텐츠</h2><p>'+E(g.mainContent||'아직 작성한 기록이 없습니다.')+'</p><h2>플레이 경험</h2><p>'+E(g.insight||'아직 작성한 기록이 없습니다.')+'</p></section><aside class="related-analysis"><p class="eyebrow">RELATED</p><h2>연결된 분석</h2>'+(related?'<a href="'+link(related)+'">'+related.title+' ↗</a>':'<p>아직 연결된 분석이 없습니다.</p>')+'</aside></div>';
}
function render(hash=location.hash){
const mergedRoutes={"wuthering-waves": "action-foundations", "genshin-impact": "action-foundations", "zenless-zone-zero": "action-foundations", "combat-comparison": "action-foundations", "system-proposal": "character-proposal"};const oldId=(hash||'').split('/')[2];if((hash||'').startsWith('#/docs/')&&mergedRoutes[oldId]){location.replace('#/docs/'+mergedRoutes[oldId]);return;}
closeMenu();const parts=(hash||'#/').slice(2).split('/');const kind=parts[0],id=parts[1];const doc=docs.find(d=>d.id===id),game=playlist.find(g=>g.id===id);const section=kind==='docs'?(doc?.type?'projects':'portfolio'):kind==='games'?'playlist':['analysis','design'].includes(kind)?'portfolio':kind||'about';nav.querySelectorAll('.nav-trigger').forEach(b=>b.classList.toggle('current',b.dataset.section===section));nav.querySelectorAll('a').forEach(a=>{a.hash===(hash||'#/')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');});
if(!kind){document.title='Jnhide — 캐릭터 기획';home();}
else if(kind==='about')aboutPage(id);
else if(kind==='portfolio'&&(!id||id==='spirit'))portfolioPage(id==='spirit');
else if(['analysis','design'].includes(kind))portfolioPage(true);
else if(kind==='projects')collection(kind);
else if(kind==='tools')toolsPage();
else if(kind==='docs'&&doc?.id==='character-proposal'&&parts[2]==='slides')spiritSlides(doc,parts[3]);
else if(kind==='docs'&&doc)documentPage(doc);
else if(kind==='artifacts'&&attachments.some(a=>a.id===id&&a.body))artifactPage(attachments.find(a=>a.id===id));
else if(kind==='previews'&&previews.some(p=>p.id===id))previewPage(previews.find(p=>p.id===id),parts[2]);
else if(kind==='playlist')playlistPage();
else if(kind==='games'&&game)gamePage(game);
else if(kind==='credits'){main.className='collection-main';main.innerHTML='<p class="eyebrow">IMAGE CREDITS</p><h1>이미지 출처</h1><p class="intro">게임 이미지는 각 권리자에게 저작권이 있으며, 게임 분석과 플레이 기록을 소개하기 위해 사용했습니다.</p>'+[...images,...playlistImages,...foundationImages,{title:'프로젝트 스피릿 키 비주얼',copyright:'© SHIFT UP',sourceNote:'제안서에 사용한 프로젝트 스피릿 키 비주얼 · 문서 표지 카드에 재사용'}].map(i=>'<div class="credit-row"><h2>'+E(i.title)+'</h2><p>'+E(i.copyright)+'</p>'+(i.source?'<a href="'+E(i.source)+'" target="_blank" rel="noopener">공식 이미지 출처 ↗</a>':'<p>'+E(i.sourceNote||'')+'</p>')+'</div>').join('');document.title='이미지 출처 — Jnhide';}
else{main.className='collection-main';main.innerHTML='<h1>페이지를 찾을 수 없습니다.</h1><a href="#/">메인으로 →</a>';}
window.PORTFOLIO_THEME.decorate(main,kind,id);
if(main===pageMain)window.scrollTo(0,0);else main.scrollTop=0;
}

// Keep the home DOM and its scroll position while reading in a native dialog.
const popup=document.createElement('dialog');
popup.className='content-popup';popup.setAttribute('aria-labelledby','popup-title');
popup.innerHTML='<div class="popup-toolbar"><strong id="popup-title">포트폴리오</strong><div class="popup-actions"><a class="popup-page" target="_blank" rel="noopener noreferrer">페이지로 열기 ↗</a><button type="button" class="popup-close" aria-label="팝업 닫기">닫기 <span aria-hidden="true">×</span></button></div></div><div class="popup-content" tabindex="-1"></div>';
document.body.append(popup);
const popupContent=popup.querySelector('.popup-content');
let popupTrigger=null,homeTitle='',popupSession=0,closingPopup=false;
function showPopup(path){
 if(!popup.open){popupTrigger=document.activeElement;homeTitle=document.title;popup.showModal();document.body.classList.add('popup-open');}
 main=popupContent;render(path);popupContent.classList.add('popup-content');
 popup.querySelector('#popup-title').textContent=popupContent.querySelector('h1')?.textContent||'포트폴리오';
 popup.querySelector('.popup-page').href=path;
 popupContent.scrollTop=0;popupContent.focus({preventScroll:true});
}
function hidePopup(){
 if(!popup.open)return;
 popup.close();document.body.classList.remove('popup-open');main=pageMain;document.title=homeTitle;
 popupContent.replaceChildren();
 if(popupTrigger?.isConnected)popupTrigger.focus({preventScroll:true});
}
function closePopup(){
 if(closingPopup)return;
 const depth=history.state?.portfolioPopup?.depth||0;
 hidePopup();
 if(depth){closingPopup=true;history.go(-depth);}
}
popup.querySelector('.popup-close').onclick=closePopup;
popup.addEventListener('cancel',e=>{e.preventDefault();closePopup();});
let backdropPress=false;
popup.addEventListener('pointerdown',e=>{backdropPress=e.target===popup;});
popup.addEventListener('click',e=>{if(e.target===popup&&backdropPress)closePopup();backdropPress=false;});
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#/"]');
 if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target==='_blank'||a.hasAttribute('download'))return;
 if(!pageMain.contains(a)&&!popup.contains(a))return;
 if(!popup.open&&!pageMain.classList.contains('home-main'))return;
 const path=a.getAttribute('href');
 if(path==='#/'){if(popup.open){e.preventDefault();closePopup();}return;}
 if(closingPopup)return;
 e.preventDefault();
 if(!popup.open)popupSession=Date.now();
 const depth=popup.open?(history.state?.portfolioPopup?.depth||0)+1:1;
 history.pushState({portfolioPopup:{session:popupSession,depth,path}},'',location.href);
 showPopup(path);
});
window.addEventListener('popstate',()=>{
 closingPopup=false;
 const state=history.state?.portfolioPopup;
 if(state&&pageMain.classList.contains('home-main')){popupSession=state.session;showPopup(state.path);}else hidePopup();
});
window.addEventListener('hashchange',()=>{
 hidePopup();
 if(location.hash==='#main'){pageMain.focus();return;}
 render();pageMain.focus({preventScroll:true});
});
render();
if(history.state?.portfolioPopup&&pageMain.classList.contains('home-main'))showPopup(history.state.portfolioPopup.path);

function toolsPage(){
 main.className='collection-main tools-main';
 document.title='도구 — Jnhide';
 main.innerHTML=`<p class="eyebrow">TOOLS</p><h1>도구</h1><p class="intro">캐릭터 자료를 탐색하고, 직접 편성을 바꾸며 결과를 비교하는 도구입니다.</p>
 <article class="lab-card"><div class="lab-card-visual"><span class="lab-kicker">NIKKE / COMBAT LAB</span><div class="lab-squads" aria-hidden="true"><span>A</span><b>↔</b><span>B</span></div><p>편성 · 스킬 · 보스</p></div>
 <div class="lab-card-body"><span class="badge">브라우저에서 실행</span><h2>니케 편성 실험실</h2><p>기존 캐릭터와 직접 설계한 캐릭터를 편성하고, 보스·코어 조건에 따른 대미지와 버스트 회전을 비교합니다.</p><ul><li>두 편성의 대미지·회복 기여도 비교</li><li>애장품·버스트 순서·사용자 정의 스킬 설정</li><li>보스 패턴·코어·난수 조건 설정</li></ul><a class="solid-link" href="tools/nikke/">편성 실험실 열기 →</a><p class="lab-note">설치 없이 실행 · 첫 실행 시 계산 자료를 불러옵니다.<br>보스 피격·생존 결과는 실전 검증 전인 시험 모델입니다.</p></div></article>
 <article class="lab-card atlas-card"><div class="lab-card-visual"><span class="lab-kicker">CHARACTER ATLAS</span><div class="atlas-index" aria-hidden="true"><div><i></i><span>애니</span><b></b></div><div><i></i><span>게임</span><b></b></div><div><i></i><span>속성</span><b></b></div></div><p>캐릭터 · 작품 · 모에속성</p></div>
 <div class="lab-card-body"><span class="badge">캐릭터 데이터베이스</span><h2>캐릭터 아틀라스</h2><p>애니와 모바일 서브컬처 게임의 캐릭터를 검색하고, 작품과 모에속성으로 관심 있는 캐릭터를 찾아봅니다.</p><ul><li>이름 검색과 애니·게임 탭 탐색</li><li>작품·모에속성 필터와 캐릭터 이미지</li><li>자료실에서 출처와 수집 기록 확인</li></ul><a class="solid-link" href="tools/character-atlas/">캐릭터 아틀라스 열기 →</a><p class="lab-note">설치 없이 열람 · 한국어·원문 이름 검색 지원</p></div></article>`;
}
