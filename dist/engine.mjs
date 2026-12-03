export {WEAPONS,weaponArtwork,nextArtworkLevel} from './weapons.mjs';
export const MAX_LEVEL=100;
export const DIFFICULTIES={
 easy:{name:'살살',timingWidth:30,timingPeriod:2100,reactionLimit:650,memoryLength:4,memorySpeed:700},
 normal:{name:'제대로',timingWidth:19,timingPeriod:1500,reactionLimit:430,memoryLength:6,memorySpeed:480},
 hard:{name:'미쳤다',timingWidth:11,timingPeriod:1050,reactionLimit:290,memoryLength:8,memorySpeed:320}
};
export const MISSION_ODDS={reaction:{easy:40,normal:58,hard:72},timing:{easy:52,normal:70,hard:84},memory:{easy:64,normal:82,hard:94}};
export const MILESTONES=[
 {count:3,title:'망치와 안면 튼 사이',reward:'첫 영구 칭호',kind:'title'},
 {count:5,title:'모루 VIP',reward:'황동 모루 장식',kind:'pedestal'},
 {count:10,title:'확률의 반대편',reward:'황동 문장 테두리',kind:'frame'},
 {count:20,title:'대장간 건물주',reward:'푸른 불빛 대장간',kind:'background'},
 {count:50,title:'검보다 단단한 멘탈',reward:'불운의 왕관',kind:'crown'}
];
export const weaponIndex=level=>Math.max(0,Math.min(MAX_LEVEL,Math.floor(level)));
export function initialState(){return {version:2,level:0,best:0,attempts:0,failures:0,missions:0,ticket:null,recovery:null,history:[],failStreak:0,bestFailStreak:0,unlocked:[],pendingRewards:[],activeTitle:0,failRuns:[],currentRun:null};}
const integer=(v,max=1e7)=>Number.isInteger(v)&&v>=0&&v<=max;
export function inferStreak(history){let count=0;for(const h of history){if(h.type==='success')break;if(h.type==='fail')count++;}return count;}
export function sanitizeState(value){
 const s=initialState();if(!value||typeof value!=='object')return s;
 for(const k of ['level','best'])if(integer(value[k],MAX_LEVEL))s[k]=value[k];s.best=Math.max(s.best,s.level);
 for(const k of ['attempts','failures','missions'])if(integer(value[k]))s[k]=value[k];
 const t=value.ticket;if(t&&integer(t.chance,100)&&t.chance>=1&&integer(t.level,MAX_LEVEL)&&t.level===s.level&&DIFFICULTIES[t.difficulty])s.ticket={chance:t.chance,level:t.level,difficulty:t.difficulty,game:MISSION_ODDS[t.game]?t.game:'timing'};
 const r=value.recovery;if(r&&integer(r.level,MAX_LEVEL)&&r.level>0&&s.level===0&&typeof r.id==='string')s.recovery={level:r.level,id:r.id.slice(0,80)};
 if(Array.isArray(value.history))s.history=value.history.filter(x=>x&&['success','fail','restore'].includes(x.type)&&integer(x.from,MAX_LEVEL)&&integer(x.to,MAX_LEVEL)&&Number.isFinite(x.time)).slice(0,40).map(x=>({type:x.type,from:x.from,to:x.to,time:x.time}));
 s.failStreak=integer(value.failStreak)?value.failStreak:inferStreak(s.history);
 s.bestFailStreak=Math.max(s.failStreak,integer(value.bestFailStreak)?value.bestFailStreak:0);
 s.unlocked=MILESTONES.filter(m=>s.bestFailStreak>=m.count).map(m=>m.count);
 s.pendingRewards=Array.isArray(value.pendingRewards)?[...new Set(value.pendingRewards.filter(n=>s.unlocked.includes(n)))]:[];
 s.activeTitle=s.unlocked.includes(value.activeTitle)?value.activeTitle:0;
 if(Array.isArray(value.failRuns))s.failRuns=value.failRuns.filter(r=>r&&typeof r.id==='string'&&integer(r.streak)&&r.streak>=3&&Number.isFinite(r.time)).slice(0,30).map(r=>({id:r.id.slice(0,80),streak:r.streak,time:r.time,name:typeof r.name==='string'?r.name.slice(0,16):'이름 없는 대장장이'}));
 s.currentRun=typeof value.currentRun==='string'?value.currentRun.slice(0,80):null;return s;
}
export function chanceFor(difficulty,score,level,game='timing'){
 if(!DIFFICULTIES[difficulty]||!MISSION_ODDS[game])return 0;
 return Math.max(1,Math.min(99,MISSION_ODDS[game][difficulty]+Math.round(Math.max(0,Math.min(100,score))/20)-Math.floor(level/10)*2));
}
export function grantTicket(state,difficulty,score,game='timing'){
 if(state.ticket||state.recovery||state.level>=MAX_LEVEL||!Number.isFinite(score)||score<60||!DIFFICULTIES[difficulty]||!MISSION_ODDS[game])return false;
 state.missions++;state.ticket={chance:chanceFor(difficulty,score,state.level,game),difficulty,game,level:state.level};return true;
}
export function upgrade(state,roll=Math.random(),now=Date.now()){
 if(!state.ticket||state.recovery||state.ticket.level!==state.level||state.level>=MAX_LEVEL)return null;
 const from=state.level,success=roll<state.ticket.chance/100,newRewards=[];state.ticket=null;state.attempts++;
 state.level=success?from+1:0;state.best=Math.max(state.best,state.level);
 if(success){state.failStreak=0;state.currentRun=null;}
 else{
  state.failures++;state.failStreak++;state.bestFailStreak=Math.max(state.bestFailStreak,state.failStreak);state.currentRun??=`run-${now}-${state.attempts}`;
  if(state.failStreak>=3){const existing=state.failRuns.find(r=>r.id===state.currentRun);if(existing)existing.streak=state.failStreak;else state.failRuns.push({id:state.currentRun,streak:state.failStreak,time:now,name:'이름 없는 대장장이'});state.failRuns.sort((a,b)=>b.streak-a.streak||a.time-b.time);state.failRuns=state.failRuns.slice(0,30);}
  if(from>0)state.recovery={level:from,id:`${now}-${state.attempts}`};
  for(const m of MILESTONES)if(state.failStreak>=m.count&&!state.unlocked.includes(m.count)){state.unlocked.push(m.count);state.pendingRewards.push(m.count);newRewards.push(m.count);if(!state.activeTitle)state.activeTitle=m.count;}
 }
 state.history.unshift({type:success?'success':'fail',from,to:state.level,time:now});state.history=state.history.slice(0,40);
 return {success,from,to:state.level,newRewards,failStreak:state.failStreak};
}
export function restore(state,rewardId,now=Date.now()){
 if(!state.recovery||state.recovery.id!==rewardId)return false;
 const target=state.recovery.level;state.level=target;state.recovery=null;state.ticket=null;state.history.unshift({type:'restore',from:0,to:target,time:now});state.history=state.history.slice(0,40);return true;
}
