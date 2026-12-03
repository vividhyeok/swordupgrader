import fs from 'node:fs/promises';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);let sharp;try{sharp=require('sharp');}catch{sharp=require(path.join(process.env.SWORD_ART_NODE_MODULES??'','sharp'));}
const [source,name]=process.argv.slice(2);if(!source||!['forge-room','anvil','hammer','logo'].includes(name))throw new Error('Expected source image and known asset name');
await fs.mkdir('art/realistic',{recursive:true});await fs.copyFile(source,`art/realistic/${name}.png`);await sharp(source).webp(name==='logo'?{lossless:true}:{quality:93,effort:5}).toFile(`dist/assets/${name}.webp`);const meta=await sharp(source).metadata();console.log(JSON.stringify({name,width:meta.width,height:meta.height}));
