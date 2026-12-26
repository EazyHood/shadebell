import test from 'node:test'
import assert from 'node:assert/strict'
import { siteFrom, presets, tableAt, findSpace, serialize, readPlan, blankLog,
  issues, parseHHMM, toHHMM, utc, checkPlan } from '../src/site.js'
import { covered, footprint, unionArea, corners } from '../src/shape.js'
import { midnight, shadowRay, sampleSun } from '../src/sun.js'
import { solvePairs } from '../src/plan.js'
import { analyze, frame, markReadings, indices, countChecks, evaluatePlan, bounds, shadowAt,
  atBreak, placeIndex } from '../src/study.js'

const near=(x,y,tol=1e-10)=>assert.ok(Math.abs(x-y)<tol,`${x} != ${y}`)
const desk={x:2,y:1,w:2,d:1,h:1}
const wall={x:0,y:1,w:1,d:1,h:3}, right={x:1,y:0}
test('wall projects from the height of the reading surface',()=>{
  near(covered(desk,[wall],right),.5)
  near(covered({...desk,h:0},[wall],right),1)
  near(covered(desk,[{...wall,h:1}],right),0)
  near(covered(desk,[wall],{x:-1,y:0}),0)
  near(covered(desk,[wall],{x:0,y:0}),0)
  assert.equal(footprint({...wall,h:0},1,right).length,0)
})
test('repeated wall and coincident edges count only once',()=>{
  near(covered(desk,[wall,wall,wall],right),.5)
  near(covered(desk,[wall,{...wall,y:.5}],right),.5)
  near(covered(desk,[{...wall,y:0}],right),0)
})
test('two slanted strips need an edge crossing cut',()=>{
  const a=[[0,0],[1,0],[0,1]], b=[[0,0],[1,0],[1,1]]
  near(unionArea([a,b]),.75)
  near(unionArea([b,a]),.75)
  near(unionArea([a,b,[[0,1],[1,0],[1,1]]]),1)
})
test('separated intervals and a shared edge',()=>{
  const a=corners({x:2,y:3,w:5,d:4})
  near(unionArea([a,corners({x:2,y:7,w:5,d:1})]),25)
  near(unionArea([a,corners({x:2,y:9,w:5,d:1})]),25)
})
test('a glancing ray meets the boundary and the next point misses it',()=>{
  assert.equal(shadowAt(3,1.5,1,[wall],right),true)
  assert.equal(shadowAt(3.00001,1.5,1,[wall],right),false)
  assert.equal(shadowAt(2.5,2.01,1,[wall],right),false)
  assert.equal(shadowAt(2.5,1.5,1,[wall],null),null)
})
test('up bearing changes the grid, not the site clock',()=>{
  const w={east:-.6,north:0,up:.8,alt:53}
  const duel=shadowRay(w,0),rot=shadowRay(w,90)
  near(duel.x,.75);near(duel.y,0)
  near(rot.x,0);near(rot.y,-.75)
  assert.equal(shadowRay({...w,alt:4.9999}),null)
})
test('offset crosses month and leap boundaries independent of host',()=>{
  assert.equal(new Date(midnight('2028-03-01',345)).toISOString(),'2028-02-29T18:15:00.000Z')
  assert.equal(new Date(midnight('2029-12-31',-720)).toISOString(),'2029-12-31T12:00:00.000Z')
  assert.throws(()=>midnight('2029-02-29',0))
  assert.equal(utc(345),'UTC+05:45')
  assert.equal(utc(-210),'UTC−03:30')
  assert.ok(Number.isNaN(parseHHMM('10:60')))
  for(let i=0;i<1440;i++) assert.equal(parseHHMM(toHHMM(i)),i)
})
test('each sample represents exactly one minute of local wall time',()=>{
  const a=siteFrom()
  assert.equal(new Date(sampleSun(a,540).time).toISOString(),'2027-05-25T14:00:30.000Z')
  assert.equal(atBreak(a,540),0);assert.equal(atBreak(a,600),-1)
  assert.equal(atBreak(a,840),1);assert.equal(placeIndex(a,839),0)
  assert.equal(placeIndex(a,840),1)
})
test('reference yard gives a single conditional move and an alternative',()=>{
  const s=siteFrom(), res=analyze(s)
  assert.deepEqual(indices(res.fixed),[1,1])
  near(res.fixed.worst,.373040089166695)
  near(res.best.worst,.756827723296096)
  near(res.best.mean,.822195438833404)
  assert.deepEqual(indices(res.best),[0,2])
  near(res.best.dist,11.5)
  assert.equal(res.records.length,120)
  near(evaluatePlan(res,[0,0]).worst,0)
  assert.equal(res.all.length,9)
})
test('11.49 metres rules out A to C, 11.5 admits it',()=>{
  const s=siteFrom()
  s.limit=11.49
  assert.deepEqual(indices(analyze(s).best),[0,1])
  assert.equal(checkPlan(s,[0,2]),false)
  s.limit=11.5
  assert.deepEqual(indices(analyze(s).best),[0,2])
})
test('zero budget prevents switching even at high ambient shade',()=>{
  const s=siteFrom()
  s.limit=0
  const r=analyze(s)
  assert.deepEqual(r.best,r.fixed)
  assert.equal(r.all.length,s.spots.length)
})
test('no gain for either objective selects the stationary option',()=>{
  const s=siteFrom('fixed'), r=analyze(s)
  assert.deepEqual(indices(r.best),[1,1])
  near(r.best.worst,1)
  near(r.best.dist,0)
})
test('one spot and no obstructions never promises shade',()=>{
  const s=siteFrom('empty'), r=analyze(s)
  assert.equal(r.all.length,1);near(r.best.mean,0)
  assert.equal(r.all[0].a,0)
})
test('distance and sparse array regressions',()=>{
  const s=[{x:0,y:0,scores:[1,0]},{x:153,y:104,scores:[0,1]}]
  assert.equal(solvePairs(s,184.999999999).best.worst,1)
  assert.throws(()=>solvePairs([{x:0,y:0,scores:[,1]}],2))
  assert.throws(()=>solvePairs(Array(2),2))
})
test('using mean alone can sacrifice the second group',()=>{
  const r=solvePairs([{x:0,y:0,scores:[.64,.64]},{x:10,y:0,scores:[1,.10]},{x:12,y:0,scores:[.2,.40]}],2)
  assert.deepEqual(indices(r.best),[0,0])
  near(r.best.mean,.64);near(Math.max(...r.all.map(o=>o.mean)),.7)
})
test('low scenario is the lower height envelope for occupied minutes',()=>{
  for (const id of ['coast','fixed']) {
    const s=siteFrom(id), r=analyze(s)
    r.signals.mid.forEach((row,j)=>row.forEach((f,k)=>{
      assert.ok(r.signals.low[j][k] <= f+1e-10)
      assert.ok(f <= r.signals.high[j][k]+1e-10)
    }))
  }
})
test('the robust answer can differ from the nominal answer',()=>{
  const s=siteFrom();s.spots[1].y=3.7
  const r=analyze(s)
  assert.deepEqual(indices(r.best),[0,2])
  assert.deepEqual(indices(r.solutions.mid.best),[1,2])
  near(r.solutions.mid.best.worst,r.solutions.mid.fixed.worst)
  assert.ok(r.solutions.mid.best.mean>r.solutions.mid.fixed.mean)
  assert.ok(r.best.worst > r.fixed.worst && r.best.worst-r.fixed.worst<.01)
})
test('zero height tolerance collapses all three scenarios',()=>{
  const s=siteFrom();s.margin=0;const r=analyze(s)
  assert.deepEqual(r.rows.low,r.rows.mid);assert.deepEqual(r.rows.mid,r.rows.high)
})
test('the stage agrees with each displayed time sample',()=>{
  const s=siteFrom(),r=analyze(s)
  for (const k of bounds) for (const [i,pos] of r.records.entries()) {
    const f=frame(s,pos.minute,k)
    r.signals[k][i].forEach((n,j)=>near(n,f.readings[j].ratio))
  }
})
test('one unusable minute prevents ranking, even if the other break is clear',()=>{
  const s=siteFrom()
  s.breaks[0]=[1,2]
  const r=analyze(s)
  assert.equal(r.ok,false);assert.equal(r.invalid,1)
  assert.equal(r.best,undefined);assert.equal(evaluatePlan(r,[0,0]),null)
  assert.equal(markReadings(s,[0,0],0),null)
  assert.equal(frame(s,1).readings[0].ratio,null)
})
test('the field sheet uses five separate points and never fills in a visit',()=>{
  const s=siteFrom(), m=[0,1].map(i=>markReadings(s,[0,2],i))
  assert.equal(m[0].minute,570);assert.equal(m[1].minute,870)
  assert.deepEqual(countChecks(m,blankLog()),{noted:0,match:0,outside:0,uncertain:0})
  const logs=m.map(q=>q.marks.map(p=>p.code).join(''))
  const same=countChecks(m,logs)
  assert.equal(same.match,10)
  assert.equal(same.outside,0)
  assert.equal(countChecks(m,['?????','sssss']).outside,5)
  assert.equal(countChecks(m,['d????','?????']).uncertain,1)
})
test('plan round trip retains coordinates, status and all question marks',()=>{
  const site=siteFrom()
  const checks=['?s?d?','?d??s']
  const obj=readPlan(serialize(site,[0,2],checks))
  assert.deepEqual(obj.site,site)
  assert.deepEqual(obj.checks,checks)
  assert.deepEqual(obj.plan,[0,2])
  assert.throws(()=>serialize(site,[1,3],blankLog()))
  assert.throws(()=>serialize(site,[1,1],['d???s','hello']))
  assert.throws(()=>readPlan('{"site":null}'))
  assert.throws(()=>readPlan(' '.repeat(40001)))
})
test('reject imported unexpected keys, wrong dates and malformed input',()=>{
  for(const patch of [{name:'<svg>'},{date:'2027-02-29'},{lat:91},{lon:NaN},{offset:341},
    {blocks:[null]},{spots:[2]},{width:'9'},{heading:360},{table:null},{breaks:[[],[]]},
    {table:{w:1,d:2,h:NaN}},{constructor:'bad'},{name:'=5'},{name:'abc\u202Edef'}]){
    const s=Object.assign(siteFrom(),patch)
    assert.ok(issues(s).length)
    assert.throws(()=>serialize(s,[0,0],blankLog()))
  }
})
test('invalid overlap, copy of place, no time gap and outside place all fail',()=>{
  const s=siteFrom()
  s.spots[0].x=2.0;assert.match(issues(s)[0],/^hit/)
  s.spots[0].x=.1;assert.match(issues(s)[0],/^out/)
  s.spots[0]={...s.spots[2]};assert.match(issues(s)[0],/^same/)
  s.breaks=[[540,600],[600,620]];assert.deepEqual(issues(s),['breaks'])
})
test('a new place and block both fit without changing existing sites',()=>{
  for(const key of Object.keys(presets)) {
    const s=siteFrom(key)
    assert.deepEqual(issues(s),[])
    s.spots.push(findSpace(s,'spot')); assert.deepEqual(issues(s),[])
    s.blocks.push(findSpace(s,'block')); assert.deepEqual(issues(s),[])
    assert.equal(siteFrom(key).spots.length,s.spots.length-1)
  }
  assert.deepEqual(tableAt(siteFrom('empty'),{x:2,y:3}),{x:1.1,y:2.6,w:1.8,d:.8,h:.75})
})
