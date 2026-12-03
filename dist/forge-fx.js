// Browser-native, composited effects: temporary nodes and animations are cleaned on every exit.
export async function playForgeFX({root,scene,weapon,heat,halo,ring,flash,particles,top,bottom,fragments=[top,bottom],hammer,crack,beam,shatter,grade=0,color='#ffd28b',success,reducedMotion,onReveal,onPhase,sound,haptic}){
 const running=new Set(),nodes=new Set();let revealed=false;
 const reveal=()=>{if(!revealed){revealed=true;onReveal();}};
 const pose=(x=0,y=0,angle=-24,scale=1)=>`translate(${x}px,${y}px) rotate(${angle}deg) scale(${scale})`;
 const animate=(element,frames,duration,options={})=>{
  if(!element)return Promise.resolve();
  const animation=element.animate(frames,{duration,easing:'ease-out',fill:'both',...options});running.add(animation);
  return animation.finished.catch(()=>{}).finally(()=>{running.delete(animation);animation.cancel();});
 };
 const sparks=(count,tint=color,shards=false)=>{
  for(let i=0;i<count;i++){
   const p=document.createElement('i');p.className='spark';p.style.background=tint;
   if(shards){p.style.width=`${3+Math.random()*5}px`;p.style.height=`${7+Math.random()*10}px`;p.style.clipPath='polygon(0 0,100% 35%,60% 100%)';}
   particles.append(p);nodes.add(p);const angle=Math.random()*Math.PI*2,distance=45+Math.random()*145,dx=Math.cos(angle)*distance,dy=Math.sin(angle)*distance;
   void animate(p,[{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx}px,${dy+75}px) rotate(${angle*210}deg) scale(.15)`,opacity:0}],480+Math.random()*350).finally(()=>{p.remove();nodes.delete(p);});
  }
 };
 const shake=power=>animate(scene,[{transform:'translate(0,0)'},{transform:`translate(${-power}px,${power*.5}px)`},{transform:`translate(${power}px,${-power*.4}px)`},{transform:'translate(0,0)'}],190);
 const echoRings=()=>{for(let i=0;i<grade;i++){const echo=document.createElement('i');echo.className='forge-echo';echo.style.borderColor=color;particles.append(echo);nodes.add(echo);void animate(echo,[{opacity:.65,transform:'translate(-50%,-50%) scale(.2)'},{opacity:0,transform:`translate(-50%,-50%) scale(${1.5+i*.45})`}],540+i*100,{delay:i*65}).finally(()=>{echo.remove();nodes.delete(echo);});}};
 root.classList.add('is-forging');
 try{
  onPhase('강화 중');
  if(reducedMotion){await animate(heat,[{opacity:0},{opacity:.2},{opacity:0}],360);reveal();onPhase(success?'강화 성공':'강화 실패');sound(success?'success':'break');await animate(weapon,[{opacity:.4},{opacity:1}],180);return;}
  await Promise.all([animate(weapon,[{transform:pose()},{transform:pose(0,-6,-24,1.03)}],420),animate(heat,[{opacity:0},{opacity:.6}],420),animate(halo,[{opacity:0,transform:'scale(.8)'},{opacity:.6,transform:'scale(1.1)'}],420)]);
  heat.style.opacity='.5';halo.style.opacity='.5';
  for(let strike=0;strike<3;strike++){
   if(hammer){hammer.style.opacity='1';await animate(hammer,[{transform:'translate(0,0) rotate(15deg)'},{transform:'translate(22px,-25px) rotate(43deg)'}],100);hammer.style.transform='translate(22px,-25px) rotate(43deg)';await animate(hammer,[{transform:hammer.style.transform},{transform:'translate(-42px,62px) rotate(-42deg)'}],85,{easing:'cubic-bezier(.65,0,1,1)'});hammer.style.transform='translate(-42px,62px) rotate(-42deg)';}
   sound('strike',strike+grade*.35);haptic?.(18+strike*10);sparks(13+strike*7+grade*4);if(grade>=2&&strike===2)echoRings();
   await Promise.all([shake(3+strike*2),animate(weapon,[{transform:pose(0,-3)},{transform:pose(2,5,-22,1.02),offset:.14},{transform:pose()}],210),animate(heat,[{opacity:.95},{opacity:.45+strike*.13}],210),animate(beam,[{opacity:0,transform:'rotate(-24deg) scaleX(.1)'},{opacity:.75,transform:'rotate(-24deg) scaleX(.65)',offset:.25},{opacity:0,transform:'rotate(-24deg) scaleX(1)'}],200),animate(hammer,[{transform:'translate(-42px,62px) rotate(-42deg)',opacity:1},{transform:'translate(8px,-4px) rotate(12deg)',opacity:.8}],210)]);
  }
  if(hammer)hammer.style.opacity='0';onPhase('…');
  await Promise.all([animate(weapon,[{transform:pose()},{transform:pose(0,0,-24,.97)}],260,{easing:'ease-in'}),animate(halo,[{opacity:.5,transform:'scale(1.1)'},{opacity:.85,transform:'scale(.65)'}],260)]);
  if(success){
   sound('success');haptic?.([25,35,50]);
   await animate(flash,[{opacity:0},{opacity:.7,offset:.25},{opacity:0}],170);
   reveal();onPhase('강화 성공');sparks(35+grade*12,color);echoRings();
   await Promise.all([animate(weapon,[{transform:pose(0,20,-24,.76),opacity:0},{transform:pose(0,-9,-24,1.09),opacity:1,offset:.5},{transform:pose(),opacity:1}],760,{easing:'cubic-bezier(.16,1,.3,1)'}),animate(ring,[{transform:'scale(.1)',opacity:.95},{transform:'scale(2.5)',opacity:0}],710),animate(halo,[{opacity:.9,transform:'scale(.55)'},{opacity:0,transform:'scale(1.8)'}],800),animate(beam,[{opacity:0,transform:'translate(-20px,-40px) rotate(-24deg) scaleX(.2)'},{opacity:1,transform:'translate(0,0) rotate(-24deg) scaleX(1)',offset:.4},{opacity:0,transform:'translate(20px,50px) rotate(-24deg) scaleX(.3)'}],600)]);
  }else{
   sound('break');haptic?.([65,35,95]);onPhase('강화 실패');
   await Promise.all([animate(crack,[{opacity:0},{opacity:1,offset:.4},{opacity:1}],180),shake(8)]);
   weapon.style.opacity='0';sparks(16,'#bdc0c5',true);
   if(shatter)await Promise.all([shatter(),shake(8),animate(halo,[{opacity:.5},{opacity:0}],700)]);
   else{for(const piece of fragments)piece.style.opacity='1';await Promise.all([shake(12),...fragments.map((piece,i)=>{const side=i%2?-1:1,dx=side*(42+i*14),dy=20+i*27;return animate(piece,[{transform:pose(),opacity:1},{transform:pose(dx,dy,-24+side*(20+i*5),.97),opacity:.9,offset:.5},{transform:pose(dx*1.3,dy+70,-24+side*(35+i*6),.85),opacity:0}],730+i*20,{easing:'cubic-bezier(.35,0,.8,.65)'});}),animate(halo,[{opacity:.5},{opacity:0}],700)]);}
   for(const piece of fragments)piece.style.opacity='0';if(crack)crack.style.opacity='0';reveal();weapon.style.opacity='';await animate(weapon,[{opacity:0,transform:pose(0,8)},{opacity:1,transform:pose()}],260);
  }
 }finally{
  reveal();for(const animation of running)animation.cancel();for(const node of nodes)node.remove();
  for(const element of [weapon,heat,halo,ring,flash,...fragments,scene,hammer,crack,beam])if(element){element.style.opacity='';element.style.transform='';}
  root.classList.remove('is-forging');
 }
}
