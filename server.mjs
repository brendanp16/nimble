import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {promisify} from 'node:util'
import {gzip} from 'node:zlib'
import {handleInterpret,handleMatch} from './api.mjs'
import {renderHome} from './home.mjs'
import {pageTitles,renderInfoPage} from './site-pages.mjs'
const api={'/api/match':handleMatch,'/api/interpret':handleInterpret}
const compress=promisify(gzip)
const securityHeaders=[
 ['X-Content-Type-Options','nosniff'],
 ['Referrer-Policy','strict-origin-when-cross-origin'],
 ['Permissions-Policy','microphone=(self)'],
 ['Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"]
]
export const server=createServer(async(req,res)=>{
 for(const [key,value] of securityHeaders)res.setHeader(key,value)
 try{
 const path=req.url.split('?')[0]
 if(Object.hasOwn(api,path)){
 let body=''
 req.setEncoding('utf8')
 for await(const chunk of req){body+=chunk;if(body.length>12000)throw Error()}
 const r=await api[path](new Request('http://localhost'+path,{headers:req.headers,method:req.method,body:body||undefined}))
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return
 }
 const pagePath=new URL(path,'http://localhost').pathname.replace(/\/$/,'')||'/'
 const title=Object.hasOwn(pageTitles,pagePath)?pageTitles[pagePath]:null
 if(pagePath==='/'||pagePath==='/index.html'||title){
  const markup=title?renderInfoPage(pagePath):renderHome(await readFile(new URL('./home.html',import.meta.url),'utf8'))
  const script=title?(pagePath==='/how-it-works'?'walkthrough.js':'site-nav.js'):'home.js'
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.end(`<!doctype html><html lang="en"><head>
   <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
   <title>${title?title+' | nimble':'nimble'}</title><link rel="icon" href="/nimble.svg">
   <link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/home.css">
   ${title?'<link rel="stylesheet" href="/info.css">':''}
   </head><body><div class="welcome${title?' info-page':''}">${markup}</div><script type="module" src="/${script}"></script></body></html>`)
  return
 }
 if(path==='/finder'||path==='/finder/'){
  res.writeHead(307,{Location:'/#finder'})
  res.end()
  return
 }
 const file=path.slice(1)
 if(!/^(index\.html|site\.css|home\.css|info\.css|home\.js|site-nav\.js|walkthrough\.js|listing\.js|shared\.mjs|finder\.js|voice\.js|speech\.js|body\.js|three\.js|body\.glb|body-(?:front|side|back|cover)\.webp|icons\.svg|nimble\.svg|dm-sans\.woff2|products\/\d+\.webp)$/.test(file))throw Error()
 const content=await readFile(new URL('./public/'+file,import.meta.url))
 res.setHeader('Content-Type',({'html':'text/html; charset=utf-8','css':'text/css; charset=utf-8','js':'text/javascript; charset=utf-8','mjs':'text/javascript; charset=utf-8','svg':'image/svg+xml','webp':'image/webp','woff2':'font/woff2','glb':'model/gltf-binary'})[file.split('.').pop()])
 // Text assets shrink to about a quarter; the mesh, images and font are already packed.
 if(/\.(html|css|m?js|svg|glb)$/.test(file)&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){
  res.setHeader('Content-Encoding','gzip')
  res.setHeader('Vary','Accept-Encoding')
  res.end(await compress(content))
  return
 }
 res.end(content)
 }catch{res.writeHead(404);res.end()}
})
if(import.meta.main)server.listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'))
