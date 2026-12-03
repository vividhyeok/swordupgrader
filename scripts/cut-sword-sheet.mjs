import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let sharp;try{sharp=require('sharp');}catch{sharp=require(path.join(process.env.SWORD_ART_NODE_MODULES??'', 'sharp'));}
const [source,batchText]=process.argv.slice(2),batch=Number(batchText);
if(!source||!Number.isInteger(batch)||batch<0||batch>9)throw new Error('Usage: node scripts/cut-sword-sheet.mjs <sheet.png> <batch 0-9>');
const out=path.resolve('dist/assets/collection');await fs.mkdir(out,{recursive:true});
const meta=await sharp(source).metadata();if(!meta.width||!meta.height)throw new Error('Image dimensions missing');
const files=[];
for(let cell=0;cell<10;cell++){
 const col=cell%5,row=Math.floor(cell/5),left=Math.round(col*meta.width/5),top=Math.round(row*meta.height/2);
 const width=Math.round((col+1)*meta.width/5)-left,height=Math.round((row+1)*meta.height/2)-top;
 const level=batch*10+cell+1,name=String(level).padStart(3,'0')+'.webp';
 await sharp(source).extract({left,top,width,height}).resize(512,512,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).webp({quality:93,effort:5}).toFile(path.join(out,name));files.push(name);
}
console.log(JSON.stringify({batch,width:meta.width,height:meta.height,files}));
