import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {initialState,grantTicket,upgrade,restore} from './dist/engine.mjs';
const root=path.resolve(import.meta.dirname,'dist');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
  // Local developer fixtures only. This server is never included in the deployed static site.
  if(['/__qa__/ticket','/__qa__/failure','/__qa__/recovery','/__qa__/reset','/__qa__/honor'].includes(pathname)){
    const fixture=initialState();if(pathname!='/__qa__/reset'){fixture.level=fixture.best=pathname==='/__qa__/ticket'?6:35;grantTicket(fixture,'hard',100);if(pathname==='/__qa__/recovery')upgrade(fixture,1);else fixture.ticket.chance=pathname==='/__qa__/failure'?1:100;}
    if(pathname==='/__qa__/honor'){fixture.ticket=null;fixture.recovery=null;fixture.level=fixture.best=11;for(let n=1;n<=5;n++){grantTicket(fixture,'easy',100,'reaction');upgrade(fixture,1,Date.now()+n);if(n<5){restore(fixture,fixture.recovery.id);fixture.pendingRewards=[];}}}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(`<html lang="ko"><title>Local QA fixture</title><body><h1>Local test fixture</h1><p>Loading ${pathname}</p><script>localStorage.setItem('sword-life-v1',${JSON.stringify(JSON.stringify(fixture))});location.replace('/');</script></body></html>`);return;
  }
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
server.listen(4173,'0.0.0.0',()=>console.log('Local: http://localhost:4173'));
