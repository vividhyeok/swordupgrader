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
  if(type==='strike'){beep(135+step*25,.18,.045,0,'triangle');beep(1280+step*260,.13,.02,.015);beep(2180,.08,.01,.01);}
  else if(type==='success'){[523.25,659.25,783.99,1046.5].forEach((f,i)=>beep(f,.5,.035,i*.085));}
  else {beep(110,.5,.06,0,'triangle');beep(277,.3,.025);beep(146,.4,.025,.06,'sawtooth');}
}
function vibrate(pattern){if(prefs.vibration&&navigator.vibrate)navigator.vibrate(pattern);}
function artStyle(index){const art=weaponArtwork(index);return `--weapon-cutout:${index<18?'brightness(1)':'url(#weapon-cutout)'};background-image:url('${art.url}');background-size:${art.size};background-position:${art.position}`;}
function cleanGame(){if(cleanup){cleanup();cleanup=null;}}
function openModal(html,tag='',locked=false,back=null){
  cleanGame();if(!$('#modal').open)lastFocus=document.activeElement;
  $('#modal-content').innerHTML=html;$('#modal-tag').textContent=tag;modalLocked=locked;backAction=back;
  $('#modal-close').hidden=locked;$('#modal-back').hidden=!back||locked;if(!$('#modal').open)$('#modal').showModal();
  $('#modal-content').scrollTop=0;$('#modal').scrollTop=0;
}
function closeModal(){if(modalLocked)return;cleanGame();$('#modal').close();backAction=null;lastFocus?.focus();}
$('#modal-close').onclick=closeModal;$('#modal-back').onclick=()=>backAction?.();
$('#modal').addEventListener('cancel',event=>{event.preventDefault();closeModal();});
function render(){
  const index=weaponIndex(state.level),weapon=WEAPONS[index];
  for(const el of [$('#weapon'),$('#heated-art'),$('#fragment-top'),$('#fragment-bottom')]){const art=weaponArtwork(index);el.style.setProperty('--weapon-cutout',index<18?'brightness(1)':'url(#weapon-cutout)');el.style.backgroundImage=`url('${art.url}')`;el.style.backgroundSize=art.size;el.style.backgroundPosition=art.position;}
  $('#weapon').setAttribute('aria-label',weapon[0]);$('#level').textContent=`+${state.level}`;$('#weapon-name').textContent=weapon[0];$('#tier').textContent=weapon[1];$('#best-stat').textContent=`+${state.best}`;$('#collection-count').textContent=`${weaponIndex(state.best)+1}/100`;
  const next=nextArtworkLevel(index),unlock=next;$('#next-art').style.cssText=artStyle(next);
  $('#next-unlock').textContent=index===99?(state.level===99?'+99 완성':'+99 최종 강화'):`+${unlock}에서 해금`;
  $('#ticket-status').textContent=state.ticket?'강화권 1':'강화권 0';$('#chance-status').textContent=state.ticket?`성공 ${state.ticket.chance}%`:'미션으로 획득';
  $('#upgrade .upgrade-text').textContent=busy?'강화 중…':state.recovery?'검 복구 선택':state.level===99?'최종 강화 완료':state.ticket?`+${state.level+1} 강화하기`:'강화 준비';
  $('#risk').textContent=state.level===99?'100단계 완성':state.ticket?'실패 시 +0 · 복구 선택 가능':'성공 +1 · 실패 +0';
  $('#upgrade').disabled=busy||state.level===99;
  for(const button of $$('.hud button,.game-menu button,#next-weapon,#streak-status'))button.disabled=busy;
  renderRewards();
  if(state.level<99){const image=new Image();image.src=weaponArtwork(state.level+1).url;}
}
function clearAnnouncement(){clearTimeout(announcementTimer);for(const a of $('#announcement').getAnimations())a.cancel();$('#announcement').style.opacity='0';$('#announcement').className='result-announcement';}
function announce(label,level,kind='working'){
  $('#announcement').className=`result-announcement ${kind}`;$('#result-label').textContent=label;$('#result-level').textContent=level;
  $('#announcement').style.opacity='1';$('#announcement').style.transform='translateY(0)';
}
function showMissionSelect(){
  if(busy)return;if(state.recovery){showRecovery();return;}if(state.level===99){toast('최종 강화를 완료했습니다.');return;}
  if(state.ticket){toast('강화권을 먼저 사용하세요.');return;}clearAnnouncement();initAudio();
  const missions=[['reaction','반응속도','초록불이 켜지면 탭'],['timing','타이밍','초록 구간에서 멈추기'],['memory','기억력','숫자 없이 위치와 순서 기억']];
  openModal(`<h2 class="modal-title">강화권 획득</h2><p class="modal-sub">미션 하나를 통과하세요.</p><div class="difficulty" role="group" aria-label="미션 난이도">${Object.entries(DIFFICULTIES).map(([key,cfg])=>`<button data-difficulty="${key}" class="${key===difficulty?'selected':''}" aria-pressed="${key===difficulty}">${cfg.name}<span>${key==='easy'?'쉬움':key==='normal'?'보통':'어려움'}</span></button>`).join('')}</div><div class="mission-list">${missions.map(([key,name,desc])=>`<button class="mission-card" data-game="${key}">${icon(key)}<span><strong>${name}</strong><small>${desc}</small></span><b class="mission-chance" data-mission-chance="${key}"></b></button>`).join('')}</div>`,'미션 선택');
  const update=()=>{$$('[data-mission-chance]').forEach(el=>{const game=el.dataset.missionChance;el.textContent=`${chanceFor(difficulty,60,state.level,game)}–${chanceFor(difficulty,100,state.level,game)}%`;});};update();
  $$('[data-difficulty]').forEach(button=>button.onclick=()=>{difficulty=button.dataset.difficulty;$$('[data-difficulty]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',b===button);});beep(460,.04);update();});
  $$('[data-game]').forEach(button=>button.onclick=()=>startGame(button.dataset.game));
}
let activeMission='timing';
function startGame(type){
  if(busy||state.ticket||state.recovery||state.level===99)return;activeMission=type;
  const titles={timing:'초록 구간에서 멈추기',reaction:'초록불이 켜지면 탭',memory:'순서를 기억하세요'};
  const details={timing:'흰 선이 초록 구간에 왔을 때 한 번 탭.',reaction:`초록불을 보고 ${DIFFICULTIES[difficulty].reactionLimit}ms 안에 탭.`,memory:`${DIFFICULTIES[difficulty].memoryLength}번 반짝인 순서대로 누르세요.`};
  openModal(`<h2 class="modal-title">${titles[type]}</h2><p class="modal-sub">${details[type]}</p><div class="result-box"><span>${DIFFICULTIES[difficulty].name} · 통과 60점</span><strong>${chanceFor(difficulty,60,state.level,type)}–${chanceFor(difficulty,100,state.level,type)}%</strong></div><button class="primary-button" id="start-test">시작</button>`,'미션',false,showMissionSelect);
  $('#start-test').onclick=()=>{initAudio();runMission(type,{$,$$,DIFFICULTIES,difficulty,openModal,beep,finishGame,setCleanup:fn=>{cleanup=fn;}});};
}
function finishGame(score,comment){
  score=Math.round(Math.max(0,Math.min(100,score)));cleanGame();const passed=grantTicket(state,difficulty,score,activeMission);if(passed){save();beep(880,.15);}else beep(170,.2);render();
  openModal(`<div class="result-score ${passed?'':'bad'}">${score}<small>점</small></div><h2 class="modal-title center">${passed?'강화권 획득':'미션 실패'}</h2><p class="modal-sub center">${passed?`강화 성공률 ${state.ticket.chance}%`:'검은 그대로입니다.'}</p><button class="primary-button" id="result-ok">${passed?'바로 강화하기':'다시 도전'}</button>${passed?'':'<button class="secondary-button" id="change-mission">다른 미션 선택</button>'}`,'미션 결과',false,passed?null:showMissionSelect);
  $('#result-ok').onclick=passed?()=>{closeModal();void performUpgrade();}:()=>startGame(activeMission);
  if(!passed)$('#change-mission').onclick=showMissionSelect;
}
async function performUpgrade(){
  if(busy||state.level===99)return;if(state.recovery){showRecovery();return;}if(!state.ticket){showMissionSelect();return;}
  clearAnnouncement();initAudio();busy=true;render();
  const result=upgrade(state);nameCurrentRun();save(); // Save before animation: refreshing never rerolls an outcome.
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let revealed=false;
  const reveal=()=>{if(revealed)return;revealed=true;render();};
  try{
    await playForgeFX({root:$('#game'),scene:$('#sword-scene'),weapon:$('#weapon-wrap'),heat:$('#heated-art'),halo:$('#forge-halo'),ring:$('#impact-ring'),flash:$('#impact-flash'),particles:$('#particles'),top:$('#fragment-top'),bottom:$('#fragment-bottom'),success:result.success,reducedMotion,onReveal:reveal,onPhase:phase=>{
      if(phase==='강화 성공')announce('강화 성공',`+${result.to}`,'success');
      else if(phase==='강화 실패')announce(`${state.failStreak}연속 실패`,`+${result.from} → +0`,'failed');
      else announce(phase,`+${result.from} · +${result.from+1}`,'working');
    },sound:forgeSound,haptic:vibrate});
  }catch(error){console.error('Forge animation failed',error);reveal();announce(result.success?'강화 성공':'강화 실패',`+${result.to}`,result.success?'success':'failed');}
  finally{busy=false;render();}
  if(state.pendingRewards.length){announcementTimer=setTimeout(showPendingReward,700);}
  else if(!result.success&&state.recovery){announcementTimer=setTimeout(()=>showRecovery(),850);}
  else{announcementTimer=setTimeout(()=>{if(!busy)clearAnnouncement();},3500);}
}
$('#upgrade').onclick=()=>void performUpgrade();$('#missions-button').onclick=showMissionSelect;
function showCollection(){
  if(busy)return;clearTimeout(announcementTimer);const best=weaponIndex(state.best),current=weaponIndex(state.level);
  openModal(`<h2 class="modal-title">검 도감 <span style="color:var(--green)">${best+1}/100</span></h2><p class="modal-sub">도달한 검은 영구 보관됩니다.</p><div class="collection-grid">${WEAPONS.map((w,i)=>`<button class="collection-card ${i>best?'locked':''} ${i===current?'current':''}" data-weapon="${i}" aria-label="${i<=best?w[0]:`미발견 검 +${i}`}"><div class="weapon-art collection-art" style="${artStyle(i)}"></div><strong>${i<=best?w[0]:'미발견'}</strong><span>+${i}${i===current?' · 장착 중':''}</span></button>`).join('')}</div>`,'도감');
  $$('[data-weapon]').forEach(button=>button.onclick=()=>showWeapon(Number(button.dataset.weapon)));
}
function showWeapon(index){
  const unlocked=index<=weaponIndex(state.best),w=WEAPONS[index],required=index;
  openModal(`<div class="weapon-art modal-art" style="${artStyle(index)}${unlocked?'':';filter:var(--weapon-cutout,url(#weapon-cutout)) brightness(.3)'}"></div><h2 class="modal-title center">${unlocked?w[0]:'미발견 검'}</h2><p class="modal-sub center">${unlocked?w[2]:`+${required} 강화에 도달하면 해금`}</p><button class="primary-button" id="weapon-ok">${unlocked?'확인':'강화하러 가기'}</button>`,'검',false,showCollection);$('#weapon-ok').onclick=closeModal;
}
$('#next-weapon').onclick=()=>{if(!busy)showWeapon(nextArtworkLevel(state.level));};$('#collection-button').onclick=showCollection;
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
