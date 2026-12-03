import {WEAPONS} from './weapons.mjs';
export function renderArmory({state,page,artStyle,openModal,showWeapon,$,$$}){
 const selected=armoryPage(page,state.best),start=selected*20+1;
 openModal(`<h2 class="modal-title">무기고 <span style="color:var(--gold)">${Math.min(100,state.best)}/100</span></h2><p class="modal-sub">강화할 때마다 새로운 검이 등록됩니다.</p><div class="collection-pager" role="group" aria-label="무기고 페이지">${Array.from({length:5},(_,p)=>`<button data-armory-page="${p}" class="${p===selected?'selected':''}" aria-pressed="${p===selected}">${p+1}</button>`).join('')}</div><div class="collection-grid">${Array.from({length:20},(_,i)=>{const level=start+i,w=WEAPONS[level],unlocked=level<=state.best;return `<button class="collection-card ${unlocked?'':'locked'} ${level===state.level?'current':''}" data-weapon="${level}" aria-label="${unlocked?w[0]:`미발견 검 +${level}`}"><div class="weapon-art collection-art" style="${artStyle(level)}"></div><strong>${unlocked?w[0]:'미발견'}</strong><span>+${level}${level===state.level?' · 사용 중':''}</span></button>`;}).join('')}</div>`,'무기고');
 $('#modal').classList.add('collection-modal');
 $$('[data-armory-page]').forEach(button=>button.onclick=()=>renderArmory({state,page:Number(button.dataset.armoryPage),artStyle,openModal,showWeapon,$,$$}));
 $$('[data-weapon]').forEach(button=>button.onclick=()=>showWeapon(Number(button.dataset.weapon)));
}
export function armoryPage(page,best){return Math.max(0,Math.min(4,Number.isInteger(page)?page:Math.floor(Math.max(0,best-1)/20)));}
