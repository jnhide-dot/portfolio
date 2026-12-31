// Reader artwork is kept separate from the source archive and research tools.
export const artwork = ['atlas-jua.woff2','atlas-jua-OFL.txt','atlas-mascot.webp'];
const paths = {
 anime:'M8 3l4 4 4-4 M4 7h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V9q0-2 2-2 M10 11l5 3-5 3z',
 game:'M8 6h8c4 0 5 4 6 11 0 3-3 3-5 1l-2-2H9l-2 2c-2 2-5 2-5-1C3 10 4 6 8 6z M6 11h4m-2-2v4m7-1h.1m2-2h.1',
 all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 saved:'M12 2l3 6.4 7 1-5 5 .99 7-5.99-3.3-6 3.3 1-7-5-5 7-1z',
 taxonomy:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 library:'M4 4h4v16H4zM11 4v16m3-15 4-1 4 15-4 1z',
 back:'M15 5l-7 7 7 7',
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0zM16 16l5 5',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 1 6',
 table:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13'
};
const icon = key => '<svg aria-hidden="true" class="atlas-icon" viewBox="0 0 24 24"><path d="'+paths[key]+'"/></svg>';
const emblem = `<svg aria-hidden="true" viewBox="0 0 52 50" width="49" height="48">
 <path d="M4 13Q3 9 7 8L27 2Q31 1 32 5L41 35Q42 39 38 40L16 46Q12 47 11 43Z" fill="#7656dc"/>
 <rect x="13" y="5" width="31" height="40" rx="6" fill="#ff538e" stroke="white" stroke-width="2" transform="rotate(11 29 25)"/>
 <path fill="#fff" d="M30 12q0 12 10 14-11 0-14 12 0-12-10-14 11 0 14-12"/>
 <path fill="#ffca39" stroke="white" stroke-width="1.4" d="m42 1 3 6 6 2-6 3-3 6-2-6-7-3 7-2Z"/></svg>`;
const sparkles = `<svg class="screentone" viewBox="0 0 1280 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><pattern id="pips" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="#fff" opacity=".72"/></pattern>
 <path id="shine" d="M0-26Q4-4 21 0 4 4 0 26-4 4-21 0-4-4 0-26Z"/>
 <path id="twinkle" d="M0-25 8-8 26-6 13 7 16 25 0 16-16 25-13 7-26-6-8-8Z"/></defs>
 <g fill="url(#pips)"><path d="M0 0h152L0 150ZM435 190 792 0h488v190Z"/></g>
 <path d="m536 190 202-190h40L576 190ZM598 190 800 0h7L605 190ZM1000 190 1202 0h78v190Z" fill="#fff" opacity=".4"/>
 <g fill="none" stroke="white" stroke-width="4" opacity=".83"><ellipse cx="915" cy="92" rx="361" ry="89" transform="rotate(-12 915 92)"/><ellipse cx="936" cy="145" rx="310" ry="131" transform="rotate(17 936 145)"/></g>
 <g fill="#fff598" stroke="#fff" stroke-width="4" stroke-linejoin="round"><use href="#twinkle" transform="translate(632 58) rotate(-18) scale(.84)"/><use href="#twinkle" transform="translate(1180 115) rotate(15) scale(1.13)"/></g>
 <g fill="white"><use href="#shine" transform="translate(552 108) scale(.62)"/><use href="#shine" transform="translate(706 142) scale(.8)"/><use href="#shine" transform="translate(1215 63) scale(.65)"/><use href="#shine" transform="translate(507 33) scale(.39)"/></g>
 <use href="#shine" fill="#ff70a4" transform="translate(568 83) scale(.39)"/>
 <path d="M0 163Q18 145 45 184Q79 174 90 190H0M1280 130Q1244 125 1236 163Q1208 149 1192 190H1280" fill="#fff" opacity=".8"/></svg>`;

export function decorate(html,version){
 const replace=(pattern,markup)=>{
    const result=html.replace(pattern,markup);
    if(result===html)throw Error('Missing Atlas element '+pattern);
    html=result;
 };
 replace('</head>','<link rel="stylesheet" href="atlas-fandom.css?v='+version+'"></head>');
 replace(/>캐<span>캐릭터<br>아틀라스<\/span>/,'>'+emblem+'<span>캐릭터 <em>아틀라스</em></span>');
 const short={anime:'애니',game:'모바일 게임',all:'전체',saved:'보관함',taxonomy:'속성 사전'};
 for(const [key,label] of Object.entries(short))replace('data-tab="'+key+'">','data-short="'+label+'" data-tab="'+key+'">'+icon(key));
 replace('← 포트폴리오 도구',icon('back')+'포트폴리오 도구');
 replace('출처·조사 자료실 ↗',icon('library')+'자료실');
 replace('<section class="hero">','$&'+sparkles+'<img class="mascot" alt="" src="atlas-mascot.webp?v='+version+'" fetchpriority="high" width="1120" height="630"><div class="cover">');
 replace(/<\/div><\/section>\s*<div id="collection">/, '</div></div></section>\n<div id="collection">');
 replace(/<span(?: aria-hidden="true")?>⌕<\/span>/g,icon('search'));
 replace('목록 내려받기',icon('download')+'<span>목록 내려받기</span>');
 replace('초기화 ↺',icon('reset')+'초기화');
 replace('<summary>상세 필터','<summary>'+icon('filter')+'상세 필터');
 replace('▦',icon('all'));
 replace('☷',icon('table'));
 replace('id="export"','id="export" title="목록 내려받기" aria-label="목록 내려받기"');
 // Keep focus order aligned with the two visible rows of filters.
 const take=pattern=>{const match=html.match(pattern)[0];replace(pattern,'');return match;};
 const quick=take(/<nav id="context-menu".*?<\/nav>/);
 const exportButton=take(/<button id="export".*?<\/button>/);
 const reset=take(/<button id="reset".*?<\/button>/);
 const confirm=take(/<label class="trait-confirm".*?<\/label>/);
 replace('<section class="search-box">','<div class="finder"><section class="search-box">');
 replace('<details id="advanced-filters"', exportButton+'</section></div><section class="quick-row">'+quick+confirm+reset+'<details id="advanced-filters"');
 return html;
}
