// Leave adUnitPath empty for the explicitly labelled demo. Use an approved Ad Manager rewarded unit in production.
export const AD_CONFIG = { adUnitPath: '' };
export function requestRewardedAd(){
  return new Promise((resolve,reject)=>{
    if(!AD_CONFIG.adUnitPath){reject(new Error('광고가 아직 연결되지 않았습니다.'));return;}
    const googletag=window.googletag=window.googletag||{cmd:[]};
    let settled=false,slot=null,granted=false,shown=false;
    const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timeout);if(slot){for(const [name,handler] of listeners)googletag.pubads().removeEventListener(name,handler);googletag.destroySlots([slot]);}error?reject(error):resolve(granted);};
    const listeners=[];
    const timeout=setTimeout(()=>{if(!shown)finish(new Error('지금은 재생 가능한 광고가 없습니다.'));},15000);
    if(!document.querySelector('script[data-rewarded]')){const script=document.createElement('script');script.src='https://securepubads.g.doubleclick.net/tag/js/gpt.js';script.async=true;script.dataset.rewarded='true';script.onerror=()=>finish(new Error('광고를 불러오지 못했습니다.'));document.head.append(script);}
    googletag.cmd.push(()=>{
      if(settled)return;
      slot=googletag.defineOutOfPageSlot(AD_CONFIG.adUnitPath,googletag.enums.OutOfPageFormat.REWARDED);
      if(!slot){finish(new Error('이 브라우저에서 보상형 광고를 지원하지 않습니다.'));return;}
      slot.addService(googletag.pubads());
      const on=(name,handler)=>{listeners.push([name,handler]);googletag.pubads().addEventListener(name,handler);};
      on('rewardedSlotReady',event=>{if(event.slot===slot){shown=true;clearTimeout(timeout);event.makeRewardedVisible();}});
      on('rewardedSlotGranted',event=>{if(event.slot===slot)granted=true;});
      on('rewardedSlotClosed',event=>{if(event.slot===slot)finish();});
      on('slotRenderEnded',event=>{if(event.slot===slot&&event.isEmpty)finish(new Error('지금은 재생 가능한 광고가 없습니다.'));});
      googletag.enableServices();googletag.display(slot);
    });
  });
}
