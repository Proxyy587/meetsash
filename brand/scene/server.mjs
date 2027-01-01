// Serves the painter at http://localhost:4186 and saves what it paints to out/.
import http from "node:http"; import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs"; import {dirname,extname,join} from "node:path"; import {fileURLToPath} from "node:url";
const T={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".png":"image/png",".svg":"image/svg+xml",".webp":"image/webp"};
const here=dirname(fileURLToPath(import.meta.url)); mkdirSync(join(here,"out"),{recursive:true});
http.createServer((q,r)=>{const u=new URL(q.url,"http://x");
 if(q.method==="POST"){const n=u.searchParams.get("n").replace(/[^\w.-]/g,"");const b=[];q.on("data",d=>b.push(d));q.on("end",()=>{writeFileSync(join(here,"out",n),Buffer.concat(b));r.end("ok")});return}
 const f=here+(u.pathname==="/"?"/index.html":u.pathname).replace(/\.\./g,"");if(!existsSync(f)){r.statusCode=404;return r.end()}r.setHeader("content-type",T[extname(f)]||"text/plain");r.setHeader("cache-control","no-store");r.end(readFileSync(f))}).listen(4186,"127.0.0.1");
