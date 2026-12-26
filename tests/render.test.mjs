import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, indices, markReadings } from '../src/study.js'
import { blankLog, siteFrom, maxBlocks, maxSpots, findSpace, issues, readPlan, serialize } from '../src/site.js'

// Node fixtures exercise the string renderers without a simulated DOM.
globalThis.location={search:''}
const {swapLanguage,percent}=await import('../src/ui.js')
const {csv}=await import('../src/files.js')
const {sheetPaper,fieldHTML,summaryCheck}=await import('../src/field.js')
const {rankHTML,answer}=await import('../src/decision.js')
const {boardMarkup}=await import('../src/stage.js')
const {placePins}=await import('../src/map.js')
const data=site=>{
  const study=analyze(site)
  return {site,study,plan:study.ok?indices(study.best):[0,0],mode:'best',checks:blankLog(),minute:570}
}
test('trip distance preserves the entered rejection boundary in both languages',()=>{
  const s=siteFrom();s.limit=11.499
  const d=data(s)
  assert.deepEqual(d.plan,[0,1])
  assert.match(answer(d),/Limit&nbsp;11\.499&nbsp;m/)
  swapLanguage()
  try{assert.match(answer(d),/Límite&nbsp;11,499&nbsp;m/)}finally{swapLanguage()}
})
test('a label is text throughout, even if pasted from markup',()=>{
  const s=siteFrom()
  s.name='P & "Q"';s.spots[0].name="Ana's & Juan"
  const d=data(s)
  for (const html of [answer(d),rankHTML(s,d.study,d.plan),fieldHTML(d),boardMarkup(s,false)]){
    assert.ok(html.includes('Ana&#39;s &amp; Juan'))
    assert.ok(!html.includes("Ana's & Juan"))
  }
  assert.match(sheetPaper(d,false),/P &amp; &quot;Q&quot;/)
  assert.ok(!sheetPaper(d,false).includes('<button'))
})
test('one selected point per paper map even with close alternatives',()=>{
  const s=siteFrom()
  s.spots.push({x:16.43,y:8.5,name:'Mural 2'})
  const d=data(s)
  const html=sheetPaper(d,false)
  assert.equal((html.match(/<circle /g)||[]).length,2)
  assert.ok(!html.includes('Mural 2'))
  assert.equal((html.match(/class="writing"/g)||[]).length,10)
})
test('joint alert and entered predictions survive export',()=>{
  const s=siteFrom(),d=data(s)
  d.checks=['d??s?','?????']
  assert.match(sheetPaper(d,false),/Each mark fits separately/)
  swapLanguage()
  try{assert.match(fieldHTML(d),/Cada punto es posible por separado/)}finally{swapLanguage()}
  const log=readPlan(serialize(s,d.plan,d.checks))
  const m=[0,1].map(i=>markReadings(s,log.plan,i))
  assert.ok(summaryCheck(m,log.checks).includes('2/10'))
})
test('blocked pairs have an explanation and cannot be selected',()=>{
  const s=siteFrom()
  s.blocks.push({x:12,y:0,w:.2,d:15,h:2.5})
  const d=data(s)
  const html=rankHTML(s,d.study,d.plan)
  assert.match(html,/Straight moves blocked · 4/)
  assert.match(html,/A ↔ C · block 5/)
  assert.doesNotMatch(html,/data-pair="0,2"/)
})
test('all 12 spots × 3 scenarios match the means from the 360-minute export',()=>{
  const s=siteFrom('empty')
  s.breaks=[[480,660],[765,945]]
  s.width=45;s.depth=40
  s.spots[0]={name:'A',x:3.25,y:3}
  for(let i=1;i<maxSpots;i++)s.spots.push({name:'Spot '+i,x:3.25+(i%4)*10,y:3+Math.floor(i/4)*12})
  for(let k=0;k<maxBlocks;k++)s.blocks.push({x:1+(k%4)*10,y:2+Math.floor(k/4)*12,w:1,d:3,h:6+k/3})
  assert.equal(findSpace(s,'spot'),null)
  assert.equal(findSpace(s,'block'),null)
  assert.deepEqual(issues(s),[])
  const d=data(s)
  assert.ok(d.study.ok)
  const [header,...rows]=csv(s,d.study,d.plan).trim().split('\r\n').map(row=>row.split(','))
  assert.equal(header.length,43);assert.equal(rows.length,360)
  for(let i=0;i<2;i++){
    const active=rows.filter(row=>Number(row[3])===i+1)
    assert.equal(active.length,180)
    for(let j=0;j<maxSpots;j++)for(const [k,b] of ['low','mid','high'].entries()){
      const mean=active.reduce((n,row)=>n+Number(row[7+3*j+k]),0)/180
      assert.ok(Math.abs(mean-d.study.rows[b][j].scores[i])<1e-9)
    }
  }
})
test('night and labels near a percent boundary cannot imply certainty',()=>{
  const s=siteFrom();s.breaks=[[60,75],[840,900]]
  const d=data(s)
  assert.match(answer(d),/Too little sun to compare/)
  assert.throws(()=>csv(s,d.study,d.plan))
  assert.equal(percent(.999999),'>99.9%')
  assert.equal(percent(.000001),'<0.1%')
  assert.equal(percent(null),'—')
})
test('12 pins at the edge of a phone screen stay separate and clear of north',()=>{
  for(const [w,h,d,corner] of [[308,240,34,46],[256,240,34,46],[374,278,34,46],[625,329,38,64],[1050,475,43,69]]){
    for(const [x,y] of [[.01,.005],[.99,.003],[.95,.97],[.02,.96],[.5,.5],[.16,.07]]){
      const pins=placePins(Array.from({length:12},(_,i)=>[w*x+i*.27,y*h]),w,h,d,{right:corner,bottom:corner})
      assert.equal(pins.length,12)
      pins.forEach(([u,v],i)=>{
        assert.ok(u>corner+d/2 || v>corner+d/2)
        assert.ok(u>=d/2&&u<=w-d/2&&v>=d/2&&v<=h-d/2)
        for(const [a,b] of pins.slice(0,i))assert.ok(Math.hypot(u-a,v-b)>=d*1.12)
      })
    }
  }
})
