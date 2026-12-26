// Regenerate the examples or compare them byte for byte with the app output.
import { readFile,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { siteFrom, blankLog, serialize, readPlan } from './src/site.js'
import { analyze, indices, thinnest, markReadings, reconcile } from './src/study.js'
globalThis.location = {search:''}
const { csv } = await import('./src/files.js')
const { swapLanguage } = await import('./src/ui.js')
const { sheetPaper } = await import('./src/field.js')
const checking = process.argv.includes('--check')
const output = async (name,data)=>{
  const path = new URL('./examples/'+name,import.meta.url)
  if (checking) assert.equal(await readFile(path,'utf8'),data,name)
  else await writeFile(path,data)
}
const html = await readFile(new URL('./docs/index.html',import.meta.url),'utf8')
const style = html.match(/<style>([\s\S]+?)<\/style>/)[1]
const sample = async (name,site,checks=blankLog())=>{
  const study = analyze(site)
  const plan = study.ok ? indices(study.best) : [0,0]
  const text = serialize(site,plan,checks)
  assert.deepEqual(readPlan(text).site, site)
  await output(name+'.json', text)
  return {site,study,plan,checks,example:true}
}
const yard=siteFrom()
const morning = await sample('courtyard',yard)
assert.deepEqual(morning.plan,[0,2])
assert.equal(thinnest(yard,morning.study,morning.plan).minute,599)
const rows = csv(yard,morning.study,morning.plan)
assert.equal(rows.trim().split('\r\n').length,121)
await output('minutes.csv',rows)
for (const language of ['en','es']) {
  if (language==='es') swapLanguage()
  const name=language==='es'?'Ficha de campo':'Field sheet'
  const page=`<!doctype html><html lang="${language}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'">
    <title>Shadebell · ${name} · Santa Marta</title><style>${style}</style>
    <body class="standalone">${sheetPaper(morning,false)}</body></html>`
  assert.ok(!page.toLowerCase().includes('<script'))
  await output('field-'+language+'.html',page)
}
const marks = await sample('practice-marks',yard,['d??s?','?????'])
const pointSets = [0,1].map(i=>markReadings(yard,marks.plan,i))
assert.ok(!reconcile(pointSets,marks.checks).possible)
assert.ok(reconcile(pointSets,['d??d?','?????']).possible)
const wall = siteFrom()
wall.blocks.push({x:12,y:0,w:.2,d:15,h:2.5})
wall.name='Wall test'
const blocked = await sample('wall',wall)
assert.equal(blocked.study.obstructed.length,4)
assert.deepEqual(blocked.plan,[1,2])
const close = siteFrom()
close.name='Closer to the atrium'
close.spots[1].y=3.7
const sensitive=await sample('height-margin',close)
assert.deepEqual(sensitive.plan,[0,2])
assert.deepEqual(indices(sensitive.study.solutions.mid.best),[1,2])
const night=siteFrom('fixed')
const library=await sample('library',night)
assert.deepEqual(library.plan,[1,1])
assert.equal(library.study.best.worst,1)
night.name='Before sunrise'
night.breaks=[[60,75],[800,845]]
assert.equal((await sample('night',night)).study.invalid,15)
console.log(checking?'Examples agree with the release.':'Wrote 6 plans, 2 blank field sheets and 1 minute table.')
