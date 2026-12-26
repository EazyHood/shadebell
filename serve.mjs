import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const port=Number(process.argv[2] || 7262)
const file=new URL('./docs/index.html',import.meta.url)
const host='127.0.0.1'
const origin=`http://${host}:${port}`
createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405); res.end();return}
  if(req.headers.host!==origin.slice(7)|| !['/','/index.html'].includes(path)){res.writeHead(404);res.end();return}
  try {
    const bytes=await readFile(file)
    res.writeHead(200,{'Content-Type':'text/html; charset=UTF-8','Content-Length':bytes.length,
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
    res.end(req.method==='HEAD'?undefined:bytes)
  }catch{
    res.writeHead(503);res.end('Run npm run build first.')
  }
}).listen(port,host,()=>console.log(`Shadebell: ${origin}`))
