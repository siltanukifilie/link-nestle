import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, extname, sep } from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'web');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1:8082').pathname;
 if(path==='/desktop-health'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({app:'OrganizeMe Desktop'}));}
 if(path.startsWith('/api/')){
  const upstream=http.request({hostname:'127.0.0.1',port:8787,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:8787'}},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res);});
  upstream.on('error',()=>{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Local database server unavailable.'}));});req.pipe(upstream);return;
 }
 try{const decoded=decodeURIComponent(path);let file=resolve(root,'.'+decoded);if(!file.startsWith(root+sep)&&file!==root){res.writeHead(403);return res.end();}
 if(!extname(file))file=resolve(root,'index.html');
 const content=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(content);
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(8082,'127.0.0.1',()=>console.log('OrganizeMe Desktop ready at http://127.0.0.1:8082'));
