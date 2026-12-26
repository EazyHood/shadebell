// Optional, exhaustive check of ten ternary observations in each of 10 scenarios.
// Keep the application solar model. Replace its ray/interval solver with a
// finite set of coverage masks from point-in-polygon tests on projected blocks.
import assert from 'node:assert/strict'
import { siteFrom,tableAt } from '../src/site.js'
import { sampleSun } from '../src/sun.js'
import { footprint } from '../src/shape.js'
import { markReadings,reconcile } from '../src/study.js'
import { barriers } from '../src/carry.js'

function contains(ring,x,y) {
  if (!ring.length) return false
  let pos=false, neg=false
  for (let k=0;k<ring.length;k++) {
    const [u,v]=ring[k], [w,z]=ring[(k+1)%ring.length]
    const cross=(w-u)*(y-v)-(z-v)*(x-u)
    if(cross>1e-12)pos=true
    if(cross< -1e-12)neg=true
  }
  return !(pos && neg)
}
function predictedMasks(site,pair) {
  const tests=[]
  for(let i=0;i<2;i++){
    const [a,b]=site.breaks[i]
    const {ray}=sampleSun(site,Math.floor((a+b)/2))
    const {x,y,w,d,h}=tableAt(site,site.spots[pair[i]])
    for (const [u,v] of [[.12,.12],[.88,.12],[.5,.5],[.12,.88],[.88,.88]]) {
      tests.push((block,top)=>contains(footprint({...block,h:top},h,ray),x+u*w,y+v*d))
    }
  }
  let masks=new Set([0])
  for(const block of site.blocks){
    const lower=Math.max(0,block.h-site.margin), upper=block.h+site.margin
    const cut=[lower,upper]
    for(const inShade of tests) {
      if(inShade(block,lower) || !inShade(block,upper))continue
      let lo=lower,hi=upper
      for(let j=0;j<52;j++) {
        const h=(lo+hi)/2
        if(inShade(block,h))hi=h
        else lo=h
      }
      cut.push(hi)
    }
    cut.sort((a,b)=>a-b)
    const heights=[lower,upper]
    for(let i=1;i<cut.length;i++) if(cut[i]-cut[i-1]>1e-9) heights.push((cut[i]+cut[i-1])/2)
    const next=new Set()
    for(const h of heights) {
      const covered=tests.reduce((m,probe,k)=>probe(block,h)?m|(1<<k):m,0)
      for(const existing of masks) next.add(existing|covered)
    }
    masks=next
  }
  return [...masks]
}

let ledgers=0, possible=0, jointOnly=0, witnessPoints=0
for(const [kind,angle,budget,first,second] of [
  ['coast',0,.3,0,2], ['coast',0,.3,0,0], ['coast',0,2,1,1],
  ['coast',23,2,0,1], ['coast',326,.75,2,0], ['coast',180,4.2,2,0],
  ['fixed',180,.3,1,1], ['fixed',90,3,2,2], ['fixed',255,4.2,0,1],
  ['empty',0,0,0,0]
]) {
  const pair=[first,second]
  const site={...siteFrom(kind),heading:angle,margin:budget}
  const markup=pair.map((_,i)=>markReadings(site,pair,i))
  const masks=predictedMasks(site,pair)
  const always=masks.reduce((a,b)=>a&b),sometimes=masks.reduce((a,b)=>a|b)
  for(let record=0;record<3**10;record++) {
    let v=record,shade=0,sun=0,log=''
    for(let k=0;k<10;k++){
      const c=v%3
      if(c===1)shade|=1<<k
      if(c===2)sun|=1<<k
      log+='?ds'[c]
      v=Math.floor(v/3)
    }
    const expected=masks.some(m=>(m&shade)===shade&&(m&sun)===0)
    const actual=reconcile(markup,[log.slice(0,5),log.slice(5)])
    assert.equal(actual.possible,expected,kind+' '+angle+' '+log)
    ledgers++
    if (expected) {
      possible++
      const heights=actual.witness
      for(let j=0;j<heights.length;j++){
        assert.ok(heights[j]>=markup[0].lo[j] && heights[j]<=markup[0].hi[j])
      }
      for(let k=0;k<10;k++) if(log[k]!=='?') {
        const thresholds=markup[k<5?0:1].marks[k%5].heights
        assert.equal(heights.some((h,j)=>h>=thresholds[j]),log[k]==='d')
        witnessPoints++
      }
    } else {
      assert.equal(actual.witness,null)
      if((shade & sometimes)===shade && (sun & always)===0)jointOnly++
    }
  }
}

// A different check of straight carries. Compare projections of the swept
// rectangle and a single obstacle on each possible separating axis.
function sweptHits(a,b,t,r) {
  for(const [x,y] of [[1,0],[0,1],[a.y-b.y,b.x-a.x]]) {
    const p=a.x*x+a.y*y, q=b.x*x+b.y*y
    const center=(r.x+r.w/2)*x+(r.y+r.d/2)*y
    const pad=(Math.abs(x)*(t.w+r.w)+Math.abs(y)*(t.d+r.d))/2
    if(center<Math.min(p,q)-pad-1e-7||center>Math.max(p,q)+pad+1e-7)return false
  }
  return true
}
let state=26051226, hits=0, grazes=0
const draw=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0) / 4294967296)
const point=()=>({x:1+draw()*19,y:1+draw()*12})
for(let i=0;i<50000;i++) {
  const a=point(),b=point(),table={w:.4+2*draw(),d:.5+draw()}
  const r={...point(),w:.1+draw()*6,d:.2+draw()*2}
  if(i%8===0) {
    a.x=2;b.x=19;b.y=a.y;r.x=10;r.y=a.y+table.d/2;grazes++
  }
  const expected=sweptHits(a,b,table,r)
  const result=barriers({table,spots:[a,b],blocks:[r]})
  if(expected)hits++
  assert.equal(result[0][1]===0,expected,'forward '+i)
  assert.equal(result[1][0]===0,expected,'return '+i)
}
assert.equal(ledgers,590490)
assert.ok(jointOnly>0)
console.log({ledgers,possible,jointOnly,witnessPoints,sweeps:50000,hits,grazes})
