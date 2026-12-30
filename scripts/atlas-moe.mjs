// Casting, kinship, RPG alignments and profile hobbies are preserved as setting facts.
// A role recorded in a cast list does not demonstrate a personality or costume trope.
const visualCategories=new Set(['헤어','머리색','외형','복장','말투']);
const personality=new Set('츤데레 쿨데레 얀데레 메가데레 천연 덜렁이 열혈 치유계 과묵 능글 마이페이스 독설가 오죠사마 중2병 허당 귀차니즘 부끄럼쟁이 4차원 하라구로 철벽 쑥맥 울보 길치 보이시'.split(' ').concat('갭 모에'));
const habits=new Set(['책벌레','식탐','요리치','기계치','잠꾸러기']);
export function isMoeTerm(term){
  if(!term)return false;
  if(visualCategories.has(term.category))return term.name!=='사복';
  if(term.category==='성격·행동')return personality.has(term.name);
  return term.category==='취향·습관'&&habits.has(term.name);
}
