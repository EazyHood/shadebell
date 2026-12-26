import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { Script } from 'node:vm'
import assert from 'node:assert/strict'
const html=await readFile(new URL('../docs/index.html',import.meta.url),'utf8')
const digest=(s,enc='hex')=>createHash('sha256').update(s).digest(enc)
const tag=[...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)]
assert.equal(tag.length,1)
const source=tag[0][1]
assert.ok(html.includes("script-src 'sha256-"+digest(source,'base64')+"'"))
assert.ok(html.includes("connect-src 'none'"))
assert.ok(!source.includes('\r'))
assert.equal((html.match(/data:font\/woff2;base64,/g)||[]).length,2)
assert.ok(!/\{\{(?:DM|FRAUNCES)\}\}/.test(html))
assert.ok(!/<(?:img|link|script|iframe) [^>]*(?:href|src)="https?:/i.test(html))
assert.ok(!/(?:[cd]:[\\/](?:users|ia)[\\/]|127\.0\.0\.1:)/i.test(html))
assert.ok(Buffer.byteLength(html)<1_000_000)
for(const text of ['DM Sans','Fraunces','Three.js','SIL OPEN FONT LICENSE','Permission is hereby granted',
  'Where should the reading table go?','¿Dónde ponemos la mesa de lectura?']) assert.ok(html.toLowerCase().includes(text.toLowerCase()),text)
new Script(source)
console.log('One local document · '+Buffer.byteLength(html)+' bytes · SHA-256 '+digest(html))
