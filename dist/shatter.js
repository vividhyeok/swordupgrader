// Rasterize irregular pieces once, then animate only the small textures on a single canvas.
export function fractureMesh(random=Math.random){
 const cols=4,rows=7,end=.62,points=[];
 for(let y=0;y<=rows;y++){const row=[];for(let x=0;x<=cols;x++)row.push({x:x===0?0:x===cols?1:x/cols+(random()-.5)*.08,y:y===0?0:y===rows?end:y/rows*end+(random()-.5)*.035});points.push(row);}
 const polygons=[];for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const a=points[y][x],b=points[y][x+1],c=points[y+1][x+1],d=points[y+1][x];if((x+y)%2)polygons.push([a,b,d],[b,c,d]);else polygons.push([a,b,c],[a,c,d]);}
 polygons.push([...points[rows],{x:1,y:1},{x:0,y:1}]);return polygons;
}
export async function shatterSword({canvas,weapon,scene,imageUrl,onBounce}){
 const image=new Image();image.src=imageUrl;try{await image.decode();}catch{return;}
 const rect=scene.getBoundingClientRect(),box=weapon.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const size=512,ratio=Math.min(2,window.devicePixelRatio||1),scale=weapon.offsetWidth/size;
 canvas.width=Math.ceil(rect.width*ratio);canvas.height=Math.ceil(rect.height*ratio);canvas.hidden=false;
 const ctx=canvas.getContext('2d');if(!ctx){canvas.hidden=true;return;}
 const matrix=new DOMMatrixReadOnly(getComputedStyle(weapon).transform),angle=Math.atan2(matrix.b,matrix.a),cos=Math.cos(angle),sin=Math.sin(angle);
 const center={x:(box.left+box.right)/2-rect.left,y:(box.top+box.bottom)/2-rect.top};
 const anvil=scene.querySelector('.anvil')?.getBoundingClientRect(),floor=anvil?anvil.top-rect.top+anvil.height*.16:rect.height*.82;
 const pieces=[];
 for(const [index,polygon] of fractureMesh().entries()){
  const minX=Math.floor(Math.min(...polygon.map(p=>p.x))*size),minY=Math.floor(Math.min(...polygon.map(p=>p.y))*size),maxX=Math.ceil(Math.max(...polygon.map(p=>p.x))*size),maxY=Math.ceil(Math.max(...polygon.map(p=>p.y))*size);
  const texture=document.createElement('canvas');texture.width=Math.max(1,maxX-minX);texture.height=Math.max(1,maxY-minY);const t=texture.getContext('2d',{willReadFrequently:true});
  t.beginPath();polygon.forEach((p,i)=>{const x=p.x*size-minX,y=p.y*size-minY;i?t.lineTo(x,y):t.moveTo(x,y);});t.closePath();t.clip();t.drawImage(image,-minX,-minY,size,size);
  const pixels=t.getImageData(0,0,texture.width,texture.height).data;let solid=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>80)solid++;if(solid<10)continue;
  const localX=((minX+maxX)/2-size/2)*scale,localY=((minY+maxY)/2-size/2)*scale,x=center.x+localX*cos-localY*sin,y=center.y+localX*sin+localY*cos,heavy=index===56;
  pieces.push({texture,x,y,vx:(Math.random()-.5)*(heavy?65:170),vy:heavy?-25:-45-Math.random()*100,angle,spin:(Math.random()-.5)*(heavy?1.7:7),floor:Math.max(floor,y+24),bounces:0,heavy});
 }
 let frame,previous=performance.now(),start=previous,bounced=false;
 try{await new Promise(resolve=>{const draw=now=>{const elapsed=now-start,dt=Math.min(.035,(now-previous)/1000);previous=now;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,rect.width,rect.height);
   for(const p of pieces){p.vy+=1050*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;if(p.y>p.floor&&p.vy>0&&p.bounces<2){p.y=p.floor;p.vy*=-.2;p.vx*=.66;p.spin*=.45;p.bounces++;if(!bounced&&elapsed>130){bounced=true;onBounce?.();}}ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=Math.max(0,Math.min(1,(1120-elapsed)/300));ctx.drawImage(p.texture,-p.texture.width*scale/2,-p.texture.height*scale/2,p.texture.width*scale,p.texture.height*scale);ctx.restore();}
   if(elapsed<1120)frame=requestAnimationFrame(draw);else resolve();};frame=requestAnimationFrame(draw);});
 }finally{cancelAnimationFrame(frame);ctx.clearRect(0,0,canvas.width,canvas.height);canvas.hidden=true;for(const p of pieces){p.texture.width=1;p.texture.height=1;}}
}
