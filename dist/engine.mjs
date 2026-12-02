export const MAX_LEVEL = 99;
export const DIFFICULTIES = {
  easy: { name:'살살', base:52, timingWidth:30, timingPeriod:2100, reactionLimit:650, memoryLength:3, memorySpeed:750 },
  normal: { name:'제대로', base:76, timingWidth:19, timingPeriod:1500, reactionLimit:430, memoryLength:5, memorySpeed:540 },
  hard: { name:'미쳤다', base:94, timingWidth:11, timingPeriod:1050, reactionLimit:290, memoryLength:7, memorySpeed:370 }
};
export const WEAPONS = [
  ['주워 온 나무검','생활용품','나무도 억울할 수 있습니다.','일단 검이라고 우겨봅니다.'],
  ['당근에서 산 철검','중고품','교환·환불·책임 전부 안 됩니다.','전 주인이 급처한 이유가 있다.'],
  ['제법 검 같은 검','보통','이제 오이는 확실하게 썹니다.','드디어 검이라고 불러도 된다.'],
  ['기사식당 단골검','숙련','기사 자격증은 없지만 단골입니다.','돈가스는 이미 베었다.'],
  ['퇴사 사유서','희귀','칼날보다 날카로운 퇴사 의지.','사직서는 양손으로 냅니다.'],
  ['흑역사 절단기','희귀','과거는 못 자릅니다. 안타깝게도.','중2 때 닉네임은 잊어줘.'],
  ['옥같은 내 월급','영웅','아름답지만 통장을 스쳐 지나갑니다.','이거 팔면 월세 가능?'],
  ['용용 죽겠지','영웅','용이 직접 작명하고 후회했습니다.','이름 빼고 전부 완벽하다.'],
  ['사파이어 할부검','영웅','무이자 36개월. 용사는 24개월 계약직.','이번 달도 카드값이 이겼다.'],
  ['왕의 과일깎이','전설','왕도 사과 껍질은 얇게 깝니다.','왕실 납품. 식세기 불가.'],
  ['지옥의 에어프라이어','전설','겉바속촉의 경지를 베었습니다.','180도에 15분.'],
  ['냉동실의 지배자','신화','3년 된 만두가 이 검을 두려워합니다.','성에 제거 기능 없음.'],
  ['달빛 야근수당','신화','밤을 베어도 야근은 끝나지 않습니다.','수당은 검으로 지급됩니다.'],
  ['천사의 층간소음','초월','천상에서 의자가 끌리는 소리가 납니다.','윗집이 신이었다.'],
  ['우주적 현타','초월','우주는 넓고 내 방은 좁습니다.','은하를 베고 월요일에 출근.'],
  ['이걸 진짜 만드네','절대','대장장이도 잠깐 말을 잃었습니다.','이제 폰 내려놔도 됩니다.']
];
export function weaponIndex(level) { return Math.min(15, Math.floor(level * 16 / 100)); }
export function initialState(){return {level:0,best:0,attempts:0,failures:0,missions:0,ticket:null,recovery:null,history:[]};}
const integer=(v,max=1e7)=>Number.isInteger(v)&&v>=0&&v<=max;
export function sanitizeState(value){
  const s=initialState();if(!value||typeof value!=='object')return s;
  for(const k of ['level','best'])if(integer(value[k],99))s[k]=value[k];
  s.best=Math.max(s.best,s.level);
  for(const k of ['attempts','failures','missions'])if(integer(value[k]))s[k]=value[k];
  const t=value.ticket;if(t&&integer(t.chance,100)&&t.chance>=1&&integer(t.level,99)&&t.level===s.level&&DIFFICULTIES[t.difficulty])s.ticket={chance:t.chance,level:t.level,difficulty:t.difficulty};
  const r=value.recovery;if(r&&integer(r.level,99)&&r.level>0&&s.level===0&&typeof r.id==='string')s.recovery={level:r.level,id:r.id.slice(0,80)};
  if(Array.isArray(value.history))s.history=value.history.filter(x=>x&&['success','fail','restore'].includes(x.type)&&integer(x.from,99)&&integer(x.to,99)&&Number.isFinite(x.time)).slice(0,40).map(x=>({type:x.type,from:x.from,to:x.to,time:x.time}));
  return s;
}
export function chanceFor(difficulty,score,level){return Math.min(99,DIFFICULTIES[difficulty].base+Math.round(Math.max(0,Math.min(100,score))/20)-Math.floor(level/10)*2);}
export function grantTicket(state,difficulty,score){if(state.ticket||state.recovery||state.level>=MAX_LEVEL||score<60||!DIFFICULTIES[difficulty])return false;state.missions++;state.ticket={chance:chanceFor(difficulty,score,state.level),difficulty,level:state.level};return true;}
export function upgrade(state,roll=Math.random(),now=Date.now()){
  if(!state.ticket||state.recovery||state.ticket.level!==state.level||state.level>=MAX_LEVEL)return null;
  const from=state.level;const success=roll<state.ticket.chance/100;state.ticket=null;state.attempts++;
  state.level=success?from+1:0;state.best=Math.max(state.best,state.level);
  if(!success){state.failures++;if(from>0)state.recovery={level:from,id:`${now}-${state.attempts}`};}
  state.history.unshift({type:success?'success':'fail',from,to:state.level,time:now});state.history=state.history.slice(0,40);
  return {success,from,to:state.level};
}
export function restore(state,rewardId,now=Date.now()){
  if(!state.recovery||state.recovery.id!==rewardId)return false;
  const target=state.recovery.level;state.level=target;state.recovery=null;state.ticket=null;state.history.unshift({type:'restore',from:0,to:target,time:now});state.history=state.history.slice(0,40);return true;
}
