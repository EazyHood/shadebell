import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const read = (path, enc='utf8') => readFile(new URL(path,import.meta.url),enc)
const font=name=>read(`node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`,'base64')
const css=(await read('src/style.css')).replaceAll('{{DM}}',await font('dm-sans')).replaceAll('{{FRAUNCES}}',await font('fraunces'))
const emblem=(await read('src/emblem.svg')).trim()
const notes=await Promise.all(['three','dm-sans','fraunces'].map(k=>read(`licenses/${k}.txt`)))
const file=await build({
  entryPoints:['src/app.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',
  minify:true,write:false,legalComments:'inline',charset:'utf8',define:{
    EMBLEM:JSON.stringify(emblem), THIRD_PARTY:JSON.stringify(notes.map(s=>s.replaceAll('\r\n','\n')))
  }
})
const script=file.outputFiles[0].text
const hash=createHash('sha256').update(script).digest('base64')
const html=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#f5f2e7">
<meta name="description" content="Find a shaded place for a school reading table across two breaks. Model a courtyard, compare staying put with moving once and take a field sheet offline.">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>Shadebell · Schoolyard shade planner</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(emblem)}">
<style>${css}</style>
</head><body><div id="app"></div><noscript>Shadebell needs JavaScript for its local calculations. Activa JavaScript para calcular la sombra.</noscript>
<script>${script}</script></body></html>
`
if(script.toLowerCase().includes('</script') || /[\r]/.test(script)) throw Error('Inline script boundary')
await writeFile(new URL('docs/index.html',import.meta.url),html)
console.log(`Shadebell · ${Buffer.byteLength(html).toLocaleString('en')} bytes · ${createHash('sha256').update(html).digest('hex')}`)
