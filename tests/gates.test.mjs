import test from 'node:test'
import assert from 'node:assert/strict'
import { readPlan, siteFrom, issues, findSpace, checkPlan, layoutOrigin, serialize, blankLog } from '../src/site.js'
import { analyze, indices, markReadings, countChecks, reconcile, shadowAt, thinnest } from '../src/study.js'
import { barriers } from '../src/carry.js'

function small(){
  return {...siteFrom('empty'),width:4,depth:4,table:{w:2,d:1.25,h:.75},
    spots:[{x:2,y:2,name:'A'}],blocks:[{x:0,y:0,w:4,d:1,h:1}]}
}
test('the least shaded minute belongs to the selected pair, excluding the gap',()=>{
  const s=siteFrom(),r=analyze(s)
  const a=thinnest(s,r,[0,2])
  assert.equal(a.minute,599)
  assert.ok(Math.abs(a.ratio-.3990171209017985)<1e-10)
  assert.equal(thinnest(s,r,[0,2],1).minute,840)
  assert.equal(thinnest(s,r,[0,0]).minute,840)
  assert.equal(thinnest(s,r,[2,2]).minute,540)
  assert.equal(thinnest(s,r,[1,1]).minute,599)
})
test('the automatic place fits even when only the exact edge center is legal',()=>{
  const s=small()
  const first=findSpace(s,'spot')
  assert.deepEqual(issues({...s,spots:[...s.spots,first]}),[])
  s.spots[0].y=2.125
  const b=findSpace(s,'spot')
  assert.equal(b.y,3.375)
  s.spots.push(b)
  assert.deepEqual(issues(s),[])
})
test('overlapping alternatives are legal, but they cannot be duplicates',()=>{
  const s=small()
  s.blocks=[];s.table={w:3,d:3,h:.75}
  s.spots.push(findSpace(s,'spot'))
  assert.deepEqual(issues(s),[])
  const t=siteFrom('empty')
  t.spots.push({x:9.1,y:6,name:'B'})
  assert.deepEqual(issues(t),[])
  t.spots[1].x=9.099
  assert.deepEqual(issues(t),['same:1:0'])
})
test('sample layout provenance survives a changed budget, date and key order',()=>{
  for(const k of ['coast','fixed']){
    const s=siteFrom(k)
    s.limit=0;s.date='2028-01-30'
    s.blocks=s.blocks.map(r=>Object.fromEntries(Object.entries(r).reverse()))
    const {site}=readPlan(serialize(s,[0,0],blankLog()))
    assert.equal(layoutOrigin(site),k)
    site.blocks[0].d-=.2
    assert.equal(layoutOrigin(site),null)
  }
})
test('even the corner of a moving tabletop hitting a wall matters',()=>{
  const s=siteFrom()
  const block={x:12,y:8.9,w:.2,d:1,h:.5}
  s.blocks.push(block)
  assert.deepEqual(issues(s),[])
  assert.equal(barriers(s)[0][2],4)
  assert.equal(barriers(s)[2][0],4)
  assert.equal(barriers(s)[1][1],-1)
  assert.equal(checkPlan(s,[0,2]),false)
  assert.throws(()=>serialize(s,[0,2],blankLog()))
  block.y+=.00001
  assert.equal(checkPlan(s,[0,2]),true)
})
test('a wall across the entire yard cannot yield a move through that wall',()=>{
  const s=siteFrom()
  s.blocks.push({x:12,y:0,w:.2,d:15,h:2.5})
  const r=analyze(s)
  assert.equal(r.obstructed.length,4)
  for(const p of r.all)assert.ok(checkPlan(s,indices(p)))
  for(const p of r.obstructed)assert.equal(p.block,4)
  assert.equal(r.best.a===r.best.b||Math.max(s.spots[r.best.a].x,s.spots[r.best.b].x)<12,true)
})
test('straight rectangular sweeps versus the separating axis theorem',()=>{
  let seed=15361
  const unit=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>0)/2**32
  const corners=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]
  let blocked=0
  for(let n=0;n<20000;n++){
    const [a,b]=[0,1].map(()=>({x:unit()*16+2,y:unit()*16+2}))
    if(n%5===0)a.x=b.x
    if(n%7===0)a.y=b.y
    const table={w:.5+unit()*2,d:.4+unit()*2}
    const box={x:unit()*17,y:unit()*17,w:unit()*3+.2,d:unit()*3+.2}
    const sweep=[a,b].flatMap(p=>corners(p.x-table.w/2,p.y-table.d/2,table.w,table.d))
    const other=corners(box.x,box.y,box.w,box.d)
    const hit=[[1,0],[0,1],[a.y-b.y,b.x-a.x]].every(([u,v])=>{
      const dot=([x,y])=>x*u+y*v
      const m=sweep.map(dot),q=other.map(dot)
      return Math.max(...m)>=Math.min(...q)&&Math.max(...q)>=Math.min(...m)
    })
    const actual=barriers({table,spots:[a,b],blocks:[box]})
    if(hit)blocked++
    assert.equal(actual[0][1]===0,hit)
    assert.equal(actual[1][0]===0,hit)
  }
  assert.ok(blocked>1500&&blocked<17500)
})
test('two individually attainable marks may still conflict',()=>{
  const s=siteFrom(),measures=[0,1].map(i=>markReadings(s,[0,2],i))
  const slots=['d??s?','?????']
  assert.equal(countChecks(measures,slots).outside,0)
  assert.equal(reconcile(measures,slots).possible,false)
  assert.equal(reconcile(measures,['d??d?','?????']).possible,true)
  assert.equal(reconcile(measures,['s??s?','?????']).possible,true)
  const witness=reconcile(measures,['d??d?','?????']).witness
  assert.ok(Math.abs(witness[2]-5.1132382175)<1e-9)
  const blocks=s.blocks.map((b,k)=>({...b,h:witness[k]}))
  for(const k of [0,3]){
    const {x,y}=measures[0].marks[k]
    assert.equal(shadowAt(x,y,s.table.h,blocks,measures[0].sun.ray),true)
  }
})

test('joint feasibility of all 59,049 possible visit logs vs explicit height enumeration',()=>{
  // Two blocks. Thresholds include ties and an unachievable mark.
  const samples=[
    [[1,3],[1,4],[2,3],[4,0],[4,Infinity]],
    [[2,2],[1,1],[0,3],[3,4],[1,3]]
  ]
  const checks=samples.map(rows=>({lo:[0,0],hi:[3,3],marks:rows.map(heights=>({heights}))}))
  // Every integer threshold is included, so flooring a witness preserves
  // all its comparisons. Sixteen complete logs suffice for this fixture.
  const actual=new Set()
  for(let x=0;x<4;x++)for(let y=0;y<4;y++){
    const log=samples.flat().map(([a,b])=>x>=a||y>=b?'d':'s')
    for(let mask=0;mask<1024;mask++)actual.add(log.map((c,k)=>mask>>k&1?c:'?').join(''))
  }
  for(let n=0;n<3**10;n++){
    const text=n.toString(3).padStart(10,'0').replace(/[012]/g,x=>'?ds'[+x])
    const result=reconcile(checks,[text.slice(0,5),text.slice(5)])
    assert.equal(result.possible,actual.has(text),text)
    if(result.possible){
      const [x,y]=result.witness
      assert.ok(samples.flat().every(([a,b],k)=>text[k]==='?'||text[k]===(x>=a||y>=b?'d':'s')))
    }
  }
})
