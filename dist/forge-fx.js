// Native Web Animations API; only transform/opacity animate, with no render loop or external library.
// https://developer.mozilla.org/en-US/docs/Web/API/Element/animate
// https://web.dev/articles/animations-guide
export async function playForgeFX({root,scene,weapon,heat,halo,ring,flash,particles,top,bottom,success,reducedMotion,onReveal,onPhase,sound,haptic}){
  const running=new Set(),nodes=new Set();
  const animate=(element,frames,duration,options={})=>{
    const animation=element.animate(frames,{duration,easing:'ease-out',fill:'both',...options});running.add(animation);
    return animation.finished.catch(()=>{}).finally(()=>{running.delete(animation);animation.cancel();});
  };
  const sparks=(count,color='#ffcc7d')=>{for(let i=0;i<count;i++){
    const p=document.createElement('i');p.className='spark';p.style.background=color;particles.append(p);nodes.add(p);
    const angle=Math.random()*Math.PI*2,distance=35+Math.random()*140,dx=Math.cos(angle)*distance,dy=Math.sin(angle)*distance;
    void animate(p,[{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx}px,${dy+40}px) rotate(${angle*180/Math.PI}deg) scale(.15)`,opacity:0}],420+Math.random()*250).finally(()=>{p.remove();nodes.delete(p);});
  }};
  const shake=(power=3)=>animate(scene,[{transform:'translate(0,0)'},{transform:`translate(${-power}px,${power/2}px)`},{transform:`translate(${power}px,${-power/2}px)`},{transform:'translate(0,0)'}],180);
  let revealed=false;const reveal=()=>{if(!revealed){revealed=true;onReveal();}};
  root.classList.add('is-forging');
  try{
    onPhase('강화 중');
    if(reducedMotion){await animate(heat,[{opacity:0},{opacity:.25},{opacity:0}],360);reveal();onPhase(success?'강화 성공':'강화 실패');sound(success?'success':'break');await animate(weapon,[{opacity:.4},{opacity:1}],180);return;}
    await Promise.all([animate(weapon,[{transform:'translateY(0) scale(1)'},{transform:'translateY(-10px) scale(1.04)'}],400),animate(heat,[{opacity:0},{opacity:.5}],400),animate(halo,[{opacity:0,transform:'scale(.8)'},{opacity:.55,transform:'scale(1.1)'}],400)]);
    heat.style.opacity='.5';halo.style.opacity='.45';
    for(let strike=0;strike<3;strike++){
      sound('strike',strike);haptic?.(12+strike*8);sparks(10+strike*5);
      await Promise.all([shake(2+strike*2),animate(weapon,[{transform:'translateY(-7px) rotate(-1deg)'},{transform:'translateY(4px) rotate(1.5deg)',offset:.18},{transform:'translateY(-4px) rotate(0)'}],260),animate(heat,[{opacity:.85},{opacity:.35+strike*.15}],260)]);
    }
    onPhase('…');
    await Promise.all([animate(weapon,[{transform:'scale(1)'},{transform:'scale(.96)'}],350,{easing:'ease-in'}),animate(halo,[{opacity:.45,transform:'scale(1.1)'},{opacity:.9,transform:'scale(.7)'}],350)]);
    sound(success?'success':'break');haptic?.(success?[20,40,45]:[70,30,90]);
    if(success){
      await animate(flash,[{opacity:0},{opacity:.65,offset:.25},{opacity:0}],190);
      reveal();onPhase('강화 성공');sparks(32,'#eaf6b3');
      await Promise.all([animate(weapon,[{transform:'scale(.82)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.5},{transform:'scale(1)',opacity:1}],650),animate(ring,[{transform:'scale(.25)',opacity:.8},{transform:'scale(2)',opacity:0}],650),animate(halo,[{opacity:.8,transform:'scale(.7)'},{opacity:0,transform:'scale(1.6)'}],650)]);
    }else{
      weapon.style.opacity='0';top.style.opacity=bottom.style.opacity='1';onPhase('강화 실패');sparks(20,'#d99e86');
      await Promise.all([shake(9),animate(top,[{transform:'translate(0,0) rotate(0)',opacity:1},{transform:'translate(-55px,40px) rotate(-18deg)',opacity:0}],600),animate(bottom,[{transform:'translate(0,0) rotate(0)',opacity:1},{transform:'translate(40px,80px) rotate(13deg)',opacity:0}],600),animate(halo,[{opacity:.45},{opacity:0}],500)]);
      reveal();weapon.style.opacity='';await animate(weapon,[{opacity:0},{opacity:1}],300);
    }
  }finally{
    reveal();for(const animation of running)animation.cancel();for(const node of nodes)node.remove();
    for(const el of [weapon,heat,halo,ring,flash,top,bottom,scene]){el.style.opacity='';el.style.transform='';}root.classList.remove('is-forging');
  }
}
