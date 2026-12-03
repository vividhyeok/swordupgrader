import {shatterSword} from './shatter.js';
import {FAMILIES,familyIndex,nextFamilyLevel,forgeGrade,FORGE_GRADES} from './weapons.mjs';
import {renderArmory} from './armory.js';
import {DIFFICULTIES,WEAPONS,MAX_LEVEL,weaponIndex,weaponArtwork,nextArtworkLevel,MILESTONES,initialState,sanitizeState,chanceFor,grantTicket,upgrade,restore} from './engine.mjs';
import {AD_CONFIG,requestRewardedAd} from './ads.js';
import {playForgeFX} from './forge-fx.js';
import {runMission} from './mission-games.js';

const $=selector=>document.querySelector(selector), $$=selector=>[...document.querySelectorAll(selector)];
const STORAGE='sword-life-v1',PREFS='sword-life-settings';
let state=initialState(),prefs={sound:true,vibration:true},difficulty='normal',busy=false,cleanup=null,modalLocked=false,lastFocus=null,backAction=null,audio,announcementTimer;
try{state=sanitizeState(JSON.parse(localStorage.getItem(STORAGE)));const stored=JSON.parse(localStorage.getItem(PREFS));if(typeof stored?.nickname==='string')prefs.nickname=stored.nickname.slice(0,16);if(typeof stored?.sound==='boolean')prefs.sound=stored.sound;if(typeof stored?.vibration==='boolean')prefs.vibration=stored.vibration;}catch{}
const icons={timing:'M3 12h18M8 6v12M16 8v8',reaction:'m13 2-9 12h7l-1 8 10-13h-7Z',memory:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',chevron:'m9 5 7 7-7 7'};
const icon=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state));}catch{toast('이 기기에 기록을 저장하지 못했어요.');}}
function savePrefs(){try{localStorage.setItem(PREFS,JSON.stringify(prefs));}catch{}}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('visible'),2400);}
function initAudio(){if(!prefs.sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();void audio.resume();}catch{}}
function beep(freq=550,duration=.09,volume=.035,delay=0,type='sine'){
  if(!prefs.sound)return;initAudio();if(!audio)return;
  const start=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,start);g.gain.setValueAtTime(volume,start);g.gain.exponentialRampToValueAtTime(.001,start+duration);o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+duration);
}
function forgeSound(type,step=0){
  if(type==='strike'){impactNoise(.08+step*.02,1300+step*300);beep(135+step*25,.18,.045,0,'triangle');beep(1280+step*260,.13,.02,.015);beep(2180,.08,.01,.01);}
  else if(type==='chip'){beep(920,.12,.015);beep(540,.16,.009,.045);}
  else if(type==='success'){[523.25,659.25,783.99,1046.5].forEach((f,i)=>beep(f,.5,.035,i*.085));}
  else {impactNoise(.32,2700);beep(110,.5,.06,0,'triangle');beep(277,.3,.025);beep(146,.4,.025,.06,'sawtooth');}
}
function impactNoise(duration,frequency){if(!prefs.sound)return;initAudio();if(!audio)return;const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.6;gain.gain.setValueAtTime(.09,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);source.connect(filter);filter.connect(gain);gain.connect(audio.destination);source.start();}
function vibrate(pattern){if(prefs.vibration&&navigator.vibrate)navigator.vibrate(pattern);}
function artStyle(index){const art=weaponArtwork(index);return `--weapon-cutout:brightness(1);background-image:url('${art.url}');background-size:${art.size};background-position:${art.position}`;}
function cleanGame(){if(cleanup){cleanup();cleanup=null;}}
function openModal(html,tag='',locked=false,back=null){
  cleanGame();if(!$('#modal').open)lastFocus=document.activeElement;
  $('#modal').className='';$('#modal-content').innerHTML=html;$('#modal-tag').textContent=tag;modalLocked=locked;backAction=back;
  $('#modal-close').hidden=locked;$('#modal-back').hidden=!back||locked;if(!$('#modal').open)$('#modal').showModal();
  $('#modal-content').scrollTop=0;$('#modal').scrollTop=0;
}
function closeModal(){if(modalLocked)return;cleanGame();$('#modal').close();backAction=null;lastFocus?.focus();}
$('#modal-close').onclick=closeModal;$('#modal-back').onclick=()=>backAction?.();
$('#modal').addEventListener('cancel',event=>{event.preventDefault();closeModal();});
function render(){
  const index=weaponIndex(state.level),weapon=WEAPONS[index];
  for(const el of [$('#weapon'),$('#heated-art'),...$$('.fragment')]){const art=weaponArtwork(index);el.style.setProperty('--weapon-cutout','brightness(1)');el.style.backgroundImage=`url('${art.url}')`;el.style.backgroundSize=art.size;el.style.backgroundPosition=art.position;}
  $('#weapon').setAttribute('aria-label',weapon[0]);$('#level').textContent=`+${state.level}`;$('#weapon-name').textContent=weapon[0];$('#tier').textContent=weapon[1];$('#weapon-summary').textContent=weapon[2];$('#best-stat').textContent=`+${state.best}`;$('#collection-count').textContent=`${Math.min(100,state.best)}/100`;
  $('#progress-level').textContent=state.level;$('#level-fill').style.width=`${state.level}%`;$('#arena-tap').setAttribute('aria-label',state.ticket?'검을 두드려 강화하기':'검을 두드려 강화 준비');
  const target=nextFamilyLevel(state.level),nextFamily=FAMILIES[familyIndex(target)],grade=FORGE_GRADES[forgeGrade(state.level)];
  $('#weapon-trait').textContent=weapon[3];$('#game').style.setProperty('--weapon-growth',String(.78+Math.min(100,state.level)*.0042));$('#game').dataset.grade=forgeGrade(state.level);$('#game').style.setProperty('--forge-color',grade.color);
  $('#evolution-goal').disabled=busy||state.level>=MAX_LEVEL;$('#evolution-label').textContent=state.level>=MAX_LEVEL?'다음 설계도 준비 중':`${target===100?'계열 완성':'다음 계열'} +${target} · ${state.level<1?'첫 날을 벼려 보자':nextFamily.trait.split(' · ')[0]}`;
  $('#evolution-dots').innerHTML=Array.from({length:5},(_,i)=>`<i class="${state.level>0&&i<(state.level-1)%5+1?'filled':''}"></i>`).join('');
  $('.control-label span').textContent=`${grade.name} · 단조 ${forgeGrade(state.level)+1}`;
  const next=nextArtworkLevel(index),unlock=next;$('#next-art').style.cssText=artStyle(next);
  $('#next-unlock').textContent=index>=MAX_LEVEL?'새로운 단조법 준비 중':WEAPONS[next][0];$('.next-label').textContent=index>=MAX_LEVEL?'현재 강화 한도':`다음 형태 · +${unlock}`;
  $('#ticket-status').textContent=state.ticket?'강화권 1':'강화권 0';$('#chance-status').textContent=state.level>=MAX_LEVEL?'100 / 100 수집':state.ticket?`성공 ${state.ticket.chance}%`:'미션으로 획득';
  $('#upgrade .upgrade-text').textContent=busy?'강화 중…':state.recovery?'검 복구 선택':state.level>=MAX_LEVEL?'+100 · 강화 한도':state.ticket?`+${state.level+1} 강화하기`:'강화 준비';
  $('#risk').textContent=state.level>=MAX_LEVEL?'현재 강화 한도 +100':state.ticket?'실패 시 +0 · 복구 선택 가능':'성공 +1 · 실패 +0';
  $('#upgrade').disabled=busy||state.level>=MAX_LEVEL;
  for(const button of $$('.hud button,.game-menu button,#next-weapon,#streak-status,#arena-tap'))button.disabled=busy;
  renderRewards();
  $('#next-weapon').disabled=busy||state.level>=MAX_LEVEL;
  if(state.level<MAX_LEVEL){const image=new Image();image.src=weaponArtwork(state.level+1).url;}
}
function clearAnnouncement(){clearTimeout(announcementTimer);for(const a of $('#announcement').getAnimations())a.cancel();$('#announcement').style.opacity='0';$('#announcement').className='result-announcement';delete $('#game').dataset.outcome;}
function announce(label,level,kind='working'){
  $('#announcement').className=`result-announcement ${kind}`;$('#result-label').textContent=label;$('#result-level').textContent=level;
  $('#announcement').style.opacity='1';$('#announcement').style.transform='translateY(0)';
  if(kind!=='working'){$('#game').dataset.outcome=kind;$('#result-detail').textContent=kind==='success'?'새로운 검으로 담금질 완료':'파손된 검은 복구할 수 있습니다';if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)$('#announcement').animate([{transform:'translateY(8px) scale(.8)',opacity:0},{transform:'translateY(0) scale(1.06)',opacity:1,offset:.55},{transform:'translateY(0) scale(1)',opacity:1}],{duration:480,easing:'ease-out'});}else $('#result-detail').textContent='';
}
function showMissionSelect(){
  if(busy)return;if(state.recovery){showRecovery();return;}if(state.level>=MAX_LEVEL){toast('현재 강화 한도는 +100입니다.');return;}
  if(state.ticket){toast('강화권을 먼저 사용하세요.');return;}clearAnnouncement();initAudio();
  const missions=[['reaction','반응속도','초록불이 켜지면 탭'],['timing','타이밍','초록 구간에서 멈추기'],['memory','기억력','숫자 없이 위치와 순서 기억']];
  openModal(`<h2 class="modal-title">강화권 획득</h2><p class="modal-sub">미션 하나를 통과하세요.</p><div class="difficulty" role="group" aria-label="미션 난이도">${Object.entries(DIFFICULTIES).map(([key,cfg])=>`<button data-difficulty="${key}" class="${key===difficulty?'selected':''}" aria-pressed="${key===difficulty}">${cfg.name}<span>${key==='easy'?'쉬움':key==='normal'?'보통':'어려움'}</span></button>`).join('')}</div><div class="mission-list">${missions.map(([key,name,desc])=>`<button class="mission-card" data-game="${key}">${icon(key)}<span><strong>${name}</strong><small>${desc}</small></span><b class="mission-chance" data-mission-chance="${key}"></b></button>`).join('')}</div>`,'미션 선택');
  const update=()=>{$$('[data-mission-chance]').forEach(el=>{const game=el.dataset.missionChance;el.textContent=`${chanceFor(difficulty,60,state.level,game)}–${chanceFor(difficulty,100,state.level,game)}%`;});};update();
  $$('[data-difficulty]').forEach(button=>button.onclick=()=>{difficulty=button.dataset.difficulty;$$('[data-difficulty]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',b===button);});beep(460,.04);update();});
  $$('[data-game]').forEach(button=>button.onclick=()=>startGame(button.dataset.game));
}
let activeMission='timing';
function startGame(type){
  if(busy||state.ticket||state.recovery||state.level>=MAX_LEVEL)return;activeMission=type;
  const titles={timing:'초록 구간에서 멈추기',reaction:'초록불이 켜지면 탭',memory:'순서를 기억하세요'};
  const details={timing:'흰 선이 초록 구간에 왔을 때 한 번 탭.',reaction:`초록불을 보고 ${DIFFICULTIES[difficulty].reactionLimit}ms 안에 탭.`,memory:`${DIFFICULTIES[difficulty].memoryLength}번 반짝인 순서대로 누르세요.`};
  openModal(`<div class="mission-heading"><h2 class="modal-title">${titles[type]}</h2><p class="modal-sub">${details[type]}</p><div class="mission-odds">${DIFFICULTIES[difficulty].name} · 성공률 <strong>${chanceFor(difficulty,60,state.level,type)}–${chanceFor(difficulty,100,state.level,type)}%</strong></div></div><button class="game-pad mission-start" id="start-test">수련 시작<small>이 자리가 그대로 탭 영역이 됩니다</small></button><p class="game-hint">통과 60점 · 검은 실패해도 그대로</p>`,'수련',false,showMissionSelect);
  $('#modal').classList.add('mission-modal');
  $('#start-test').onclick=()=>{initAudio();runMission(type,{$,$$,DIFFICULTIES,difficulty,openModal,beep,finishGame,setCleanup:fn=>{cleanup=fn;}});};
}
function finishGame(score,comment){
  score=Math.round(Math.max(0,Math.min(100,score)));cleanGame();const passed=grantTicket(state,difficulty,score,activeMission);if(passed){save();beep(880,.15);}else beep(170,.2);render();
  openModal(`<div class="mission-heading"><h2 class="modal-title">${passed?'강화권 획득':'다시 한 번?'}</h2><p class="modal-sub">${passed?`강화 성공률 ${state.ticket.chance}%`:'검은 그대로입니다.'}</p><div class="mission-odds">이번 수련 <strong>${score}점</strong></div></div><button class="game-pad mission-start" id="result-ok">${passed?'바로 강화하기':'다시 도전'}<small>${passed?'새로운 검을 만들어 보세요':'같은 자리에서 바로 다시 시작'}</small></button><div class="game-hint">${passed?'강화권 1장 획득':'<button class="retry-change" id="change-mission">다른 수련 선택</button>'}</div>`,'수련 결과',false,passed?null:showMissionSelect);
  $('#modal').classList.add('mission-modal');
  $('#result-ok').onclick=passed?()=>{closeModal();void performUpgrade();}:()=>{initAudio();runMission(activeMission,{$,$$,DIFFICULTIES,difficulty,openModal,beep,finishGame,setCleanup:fn=>{cleanup=fn;}});};
  if(!passed)$('#change-mission').onclick=showMissionSelect;
}
async function performUpgrade(){
  if(busy||state.level>=MAX_LEVEL)return;if(state.recovery){showRecovery();return;}if(!state.ticket){showMissionSelect();return;}
  clearAnnouncement();initAudio();busy=true;render();
  const result=upgrade(state);nameCurrentRun();save(); // Save before animation: refreshing never rerolls an outcome.
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let revealed=false;
  const reveal=()=>{if(revealed)return;revealed=true;render();};
  try{
    await playForgeFX({root:$('#game'),scene:$('#sword-scene'),weapon:$('#weapon-wrap'),heat:$('#heated-art'),halo:$('#forge-halo'),ring:$('#impact-ring'),flash:$('#impact-flash'),particles:$('#particles'),top:$('#fragment-top'),bottom:$('#fragment-bottom'),fragments:[$('#fragment-top'),$('#fragment-left'),$('#fragment-right'),$('#fragment-bottom')],hammer:$('#forge-hammer'),crack:$('#blade-crack'),beam:$('#strike-beam'),grade:forgeGrade(result.from+1),color:FORGE_GRADES[forgeGrade(result.from+1)].color,shatter:()=>shatterSword({canvas:$('#break-canvas'),weapon:$('#weapon-wrap'),scene:$('#sword-scene'),imageUrl:weaponArtwork(result.from).url,onBounce:()=>forgeSound('chip')}),success:result.success,reducedMotion,onReveal:reveal,onPhase:phase=>{
      if(phase==='강화 성공'){const discovered=result.to===1||familyIndex(result.to)!==familyIndex(result.from);announce(discovered?'새로운 계열 발견':'강화 성공',`+${result.to}`,'success');$('#result-detail').textContent=`${WEAPONS[result.to][0]} · ${WEAPONS[result.to][3]}`;if(FORGE_GRADES.some(g=>g.at>0&&g.at===result.to))$('#result-detail').textContent=`${FORGE_GRADES[forgeGrade(result.to)].name} 연출 해금 · ${WEAPONS[result.to][0]}`;}
      else if(phase==='강화 실패'){announce('강화 실패',`+${result.from} → +0`,'failed');$('#result-detail').textContent=`${state.failStreak}연속 실패 · 파손된 검은 복구할 수 있습니다`;}
      else announce(phase,`+${result.from} · +${result.from+1}`,'working');
    },sound:forgeSound,haptic:vibrate});
  }catch(error){console.error('Forge animation failed',error);reveal();announce(result.success?'강화 성공':'강화 실패',`+${result.to}`,result.success?'success':'failed');}
  finally{busy=false;render();}
  if(state.pendingRewards.length){announcementTimer=setTimeout(showPendingReward,700);}
  else if(!result.success&&state.recovery){announcementTimer=setTimeout(()=>showRecovery(),850);}
  else{announcementTimer=setTimeout(()=>{if(!busy)clearAnnouncement();},3500);}
}
$('#upgrade').onclick=()=>void performUpgrade();$('#arena-tap').onclick=()=>void performUpgrade();$('#missions-button').onclick=showMissionSelect;
function showCollection(page=null){if(busy)return;clearTimeout(announcementTimer);renderArmory({state,page,artStyle,openModal,showWeapon,$,$$});}
function showWeapon(index){
  const unlocked=index<=weaponIndex(state.best),w=WEAPONS[index],required=index;
  openModal(`<div class="weapon-art modal-art" style="${artStyle(index)}${unlocked?'':';filter:var(--weapon-cutout,url(#weapon-cutout)) brightness(.3)'}"></div><h2 class="modal-title center">${unlocked?w[0]:'미발견 검'}</h2><p class="modal-sub center">${unlocked?`${w[3]}<br>${w[2]}`:`+${required} 강화에 도달하면 해금`}</p><button class="primary-button" id="weapon-ok">${unlocked?'확인':'강화하러 가기'}</button>`,'검',false,showCollection);$('#weapon-ok').onclick=closeModal;
}
$('#next-weapon').onclick=()=>{if(!busy)showWeapon(nextArtworkLevel(state.level));};$('#collection-button').onclick=showCollection;
$('#evolution-goal').onclick=()=>{if(busy||state.level>=MAX_LEVEL)return;const target=nextFamilyLevel(state.level),f=FAMILIES[familyIndex(target)],known=target<=state.best;openModal(`<div class="weapon-art modal-art mystery-art" style="${artStyle(target)}${known?'':';filter:brightness(.12)'}"></div><h2 class="modal-title">${known?f.name:`+${target} · 다음 검 계열`}</h2><p class="modal-sub">${f.hint}</p><div class="result-box"><span>${f.trait}</span><strong>+${target}</strong></div><button class="primary-button" id="goal-ok">${known?'다시 벼리러 가기':'이 검을 만나러 가기'}</button>`,'다음 설계도');$('#goal-ok').onclick=closeModal;};
function showRecords(){
  if(busy)return;clearTimeout(announcementTimer);
  openModal(`<h2 class="modal-title">내 기록</h2><div class="record-summary"><div>최고 강화<strong>+${state.best}</strong></div><div>강화 시도<strong>${state.attempts}</strong></div><div>최대 연패<strong>${state.bestFailStreak}</strong></div></div>${state.history.length?state.history.map(h=>`<div class="history-row ${h.type}"><strong>${h.type==='success'?`성공 +${h.from} → +${h.to}`:h.type==='restore'?`복구 +${h.to}`:`실패 +${h.from} → +0`}</strong><span>${new Date(h.time).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})}</span></div>`).join(''):'<p class="empty-history">첫 강화를 기다리는 중</p>'}<p class="disclosure">이 기기에 저장된 기록</p>`,'기록');
}
$('#records-button').onclick=showHall;
function showSettings(){
  if(busy)return;clearTimeout(announcementTimer);
  openModal(`<h2 class="modal-title">설정</h2><div class="setting-row"><span>효과음</span><button class="setting-toggle" id="sound-toggle" aria-label="효과음" aria-pressed="${prefs.sound}"></button></div><div class="setting-row"><span>진동</span><button class="setting-toggle" id="vibration-toggle" aria-label="진동" aria-pressed="${prefs.vibration}"></button></div><button class="text-button" id="help">게임 방법</button>`,'설정');
  $('#sound-toggle').onclick=()=>{prefs.sound=!prefs.sound;savePrefs();$('#sound-toggle').setAttribute('aria-pressed',prefs.sound);beep();};$('#vibration-toggle').onclick=()=>{prefs.vibration=!prefs.vibration;savePrefs();$('#vibration-toggle').setAttribute('aria-pressed',prefs.vibration);vibrate(20);};$('#help').onclick=showHelp;
}
$('#settings').onclick=showSettings;
function showHelp(){openModal(`<h2 class="modal-title">게임 방법</h2><ol class="help-list"><li>미션을 통과하면 강화권 1장.</li><li>어려운 미션과 높은 점수는 더 높은 확률.</li><li>강화 성공 +1, 실패 +0.</li><li>실패 직전 검은 광고 복구 선택 가능.</li></ol><p class="disclosure">미션·난이도별 기본 확률 + 점수 3~5%p.<br>반응속도 &lt; 타이밍 &lt; 기억력 순으로 높은 확률.<br>10강마다 −2%p. 연속 실패는 확률에 영향을 주지 않습니다.<br>현재 광고는 체험용이며 수익은 발생하지 않습니다.<br>브라우저 데이터를 지우면 기록도 초기화됩니다.</p>`,'게임 방법',false,showSettings);}
function showRecovery(){
  if(!state.recovery||busy)return;clearTimeout(announcementTimer);const previous=state.recovery.level;
  openModal(`<div class="result-score bad">+0</div><h2 class="modal-title center">검이 초심을 되찾았습니다.</h2><p class="modal-sub center">실패 직전 +${previous} 검을 복구할까요?<br><span class="streak-note">${state.failStreak}연속 실패 · 복구해도 기록 유지</span></p><button class="primary-button" id="recover">${AD_CONFIG.adUnitPath?`광고 보고 +${previous} 복구`:`복구 체험 · +${previous} 되찾기`}</button><button class="secondary-button" id="abandon">+0부터 다시 시작</button><p class="disclosure">${AD_CONFIG.adUnitPath?'광고 보상 조건 완료 시 복구됩니다.':'체험 버전 · 실제 광고 및 수익 없음'}</p>`,'검 복구',true);
  $('#abandon').onclick=()=>{state.recovery=null;save();render();modalLocked=false;closeModal();clearAnnouncement();};$('#recover').onclick=()=>AD_CONFIG.adUnitPath?realAd():demoAd();
}
async function realAd(){const rewardId=state.recovery?.id;if(!rewardId)return;$('#recover').disabled=true;$('#recover').textContent='광고 준비 중…';try{const granted=await requestRewardedAd();if(granted)completeRecovery(rewardId);else{showRecovery();toast('시청이 완료되지 않았어요.');}}catch(error){showRecovery();toast(error.message);}}
function demoAd(){
  const rewardId=state.recovery?.id;
  openModal('<h2 class="modal-title">복구 체험</h2><div class="demo-ad"><span>실제 광고 아님</span><div class="demo-count" id="ad-count">5</div></div><button class="primary-button" id="demo-complete" disabled>체험 진행 중…</button><button class="secondary-button" id="cancel-demo">취소</button>','복구 체험',true);
  let remaining=5,last=performance.now();const timer=setInterval(()=>{const now=performance.now();if(document.visibilityState==='visible')remaining-=(now-last)/1000;last=now;$('#ad-count').textContent=Math.max(0,Math.ceil(remaining));if(remaining<=0){clearInterval(timer);$('#demo-complete').disabled=false;$('#demo-complete').textContent='검 복구하기';}},150);
  cleanup=()=>clearInterval(timer);$('#cancel-demo').onclick=showRecovery;$('#demo-complete').onclick=()=>{if(remaining<=0)completeRecovery(rewardId);};
}
function completeRecovery(rewardId){if(!restore(state,rewardId)){toast('이미 처리된 복구입니다.');return;}save();render();modalLocked=false;closeModal();forgeSound('success');clearAnnouncement();announce('복구 완료',`+${state.level}`,'success');announcementTimer=setTimeout(clearAnnouncement,2800);}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('#modal').open&&!modalLocked&&cleanup){cleanGame();openModal('<h2 class="modal-title">미션 중단</h2><p class="modal-sub">검은 그대로입니다.</p><button class="primary-button" id="pause-ok">다시 선택</button>','미션');$('#pause-ok').onclick=showMissionSelect;}});
render();if(state.pendingRewards.length)showPendingReward();else if(state.recovery)showRecovery();

function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function nameCurrentRun(){const run=state.failRuns.find(r=>r.id===state.currentRun);if(run&&prefs.nickname)run.name=prefs.nickname;}
function renderRewards(){
 const title=MILESTONES.find(m=>m.count===state.activeTitle);$('#equipped-title').textContent=title?.title??'';$('#equipped-title').hidden=!title;$('.honor-status').hidden=!title&&state.failStreak===0;
 $('#streak-status').textContent=`${state.failStreak}연속 실패`;$('#streak-status').hidden=state.failStreak===0;$('#streak-status').onclick=showHall;
 $('#game').classList.toggle('reward-pedestal',state.unlocked.includes(5));$('#game').classList.toggle('reward-frame',state.unlocked.includes(10));$('#game').classList.toggle('reward-background',state.unlocked.includes(20));$('#game').classList.toggle('reward-crown',state.unlocked.includes(50));
}
function showPendingReward(){
 clearTimeout(announcementTimer);if(!state.pendingRewards.length){if(state.recovery)showRecovery();return;}
 const count=state.pendingRewards[0],reward=MILESTONES.find(m=>m.count===count);if(!reward)return;
 openModal(`<div class="reward-medal">${count}<small>연속 실패</small></div><h2 class="modal-title center">${reward.title}</h2><p class="modal-sub center">${reward.reward} 획득</p><button class="primary-button" id="claim-reward">보상 받기</button><p class="disclosure">영구 수집 보상 · 강화 확률은 그대로</p>`,'새로운 명예',true);
 $('#claim-reward').onclick=()=>{state.pendingRewards.shift();state.activeTitle=count;save();render();forgeSound('success');modalLocked=false;closeModal();if(state.pendingRewards.length)showPendingReward();else if(state.recovery)showRecovery();};
}
function showHall(){
 if(busy)return;clearTimeout(announcementTimer);const next=MILESTONES.find(m=>m.count>state.bestFailStreak);
 openModal(`<h2 class="modal-title">불운의 명예 전당</h2><p class="modal-sub">성공은 검을, 실패는 이름을 남깁니다.</p><div class="record-summary"><div>현재 연패<strong>${state.failStreak}</strong></div><div>최대 연패<strong>${state.bestFailStreak}</strong></div><div>획득 칭호<strong>${state.unlocked.length}/5</strong></div></div><form id="nickname-form" class="nickname-form"><input id="nickname" aria-label="명예 전당 닉네임" placeholder="닉네임" maxlength="16" value="${escapeHtml(prefs.nickname??'')}"><button type="submit">이름 등록</button></form><div class="hall-ranking">${state.failRuns.length?state.failRuns.slice(0,10).map((r,i)=>`<div class="hall-row"><span class="hall-rank">${i+1}</span><span>${escapeHtml(r.name)}<small>${new Date(r.time).toLocaleDateString('ko-KR')}</small></span><strong>${r.streak}연패</strong></div>`).join(''):'<p class="empty-history">3연속 실패부터 이름이 남습니다.</p>'}</div><h3 class="rewards-heading">실패 수집 보상</h3><div class="reward-list">${MILESTONES.map(m=>`<button data-equip="${m.count}" class="reward-item ${state.unlocked.includes(m.count)?'unlocked':''}" ${state.unlocked.includes(m.count)?'':'disabled'}><span class="reward-count">${m.count}</span><span><strong>${m.title}</strong><small>${m.reward}</small></span><span class="reward-equip">${state.activeTitle===m.count?'장착':state.unlocked.includes(m.count)?'장착하기':'잠김'}</span></button>`).join('')}</div><p class="disclosure">${next?`다음 목표: ${next.count}연속 실패`:'모든 실패 보상 수집 완료'}<br>복구는 연패 유지 · 강화 성공 시 연패 종료<br>이 기기에 저장된 개인 명예 전당입니다.</p><button class="secondary-button" id="view-records">강화 기록 보기</button>`,'명예 전당');
 $('#nickname-form').onsubmit=event=>{event.preventDefault();const name=$('#nickname').value.trim();if(!name){toast('닉네임을 입력하세요.');return;}prefs.nickname=name.slice(0,16);savePrefs();for(const r of state.failRuns)if(r.name==='이름 없는 대장장이'||r.id===state.currentRun)r.name=prefs.nickname;save();showHall();toast('이름을 기록했습니다.');};
 $$('[data-equip]').forEach(button=>button.onclick=()=>{state.activeTitle=Number(button.dataset.equip);save();render();showHall();});$('#view-records').onclick=showRecords;
}

document.addEventListener('keydown',event=>{if(event.ctrlKey||event.altKey||event.metaKey||event.repeat||$('#modal').open||busy)return;const tag=document.activeElement?.tagName;if(['INPUT','TEXTAREA','BUTTON','SELECT'].includes(tag))return;if(event.code==='Space'){event.preventDefault();void performUpgrade();}else if(event.code==='KeyI')showCollection();else if(event.code==='KeyM')showMissionSelect();else if(event.code==='KeyH')showHall();});
