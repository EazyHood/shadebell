import { tableAt, issues, checkPlan } from './site.js'
import { sampleSun } from './sun.js'
import { crop, projections, tabletop } from './shape.js'
import { pair } from './plan.js'
import { barriers, rankPlans } from './carry.js'

export const bounds = ['low','mid','high']
export const dots = [[.12,.12],[.88,.12],[.5,.5],[.12,.88],[.88,.88]]
export const checkpoint = ([start,end]) => Math.floor((start+end)/2)
export const placeIndex = ({breaks},m) => m<breaks[1][0] ? 0:1
export const span = site => site.breaks[1][1]-site.breaks[0][0]
export const atBreak = (site,m) => site.breaks.findIndex(([start,end])=>m>=start && m<end)

export function shifted(site, which) {
  if (which === 'mid' || !site.margin) return site.blocks
  const delta = which==='high' ? site.margin : -site.margin
  return site.blocks.map(b=>({...b, h: Math.max(0,b.h+delta)}))
}
export function analyze(site) {
  const err = issues(site)
  if (err.length) throw new RangeError(err[0])
  const tables = site.spots.map(s=>tableAt(site,s))
  const scenarios = Object.fromEntries(bounds.map(k=>[k,shifted(site,k)]))
  const records=[]
  let minimum=90, invalid=0, firstInvalid=null
  const signals = {}
  const rows = {}
  for(const key of bounds){
    signals[key]=[]
    rows[key]=site.spots.map(s=>({...s,scores:[0,0]}))
  }
  for (const [i, [start,end]] of site.breaks.entries()) {
    for (let m=start; m<end; m++) {
      const pos=sampleSun(site,m)
      records.push(pos)
      minimum=Math.min(minimum,pos.alt)
      if (!pos.ray) {invalid++; firstInvalid ??= m;continue}
      for (const name of bounds) {
        const polys = projections(scenarios[name],site.table.h,pos.ray)
        const fractions = tables.map(table=>tabletop(table,polys))
        signals[name].push(fractions)
        fractions.forEach((f,k)=>{rows[name][k].scores[i]+=f})
      }
    }
  }
  if (invalid) return {ok:false,invalid,minimum,firstInvalid,records}
  for (const name of bounds) {
    for (const row of rows[name]) {
      row.scores=row.scores.map((sum,i)=>Math.max(0,Math.min(1,sum/(site.breaks[i][1]-site.breaks[i][0]))))
    }
  }
  const blocked=barriers(site)
  const solutions=Object.fromEntries(bounds.map(k=>[k,rankPlans(rows[k],site.limit,blocked)]))
  return {ok:true,rows,blocked,solutions,signals,minimum,records, ...solutions.low}
}
export const indices = p => [p.a,p.b]
export const equals = (p,chosen)=>!!p && p.a===chosen[0] && p.b===chosen[1]

// Inspect the most sunlit sample, separately from the two break averages.
// The gap is absent from records. Earliest wins an exact tie.
export function thinnest(site,study,chosen,slot=null) {
  if(!study.ok)return null
  let worst=null
  for(const [j,{minute}] of study.records.entries()) {
    const i=atBreak(site,minute)
    if(slot!==null && i!==slot)continue
    const ratio=study.signals.low[j][chosen[i]]
    if(!worst || ratio<worst.ratio)worst={minute,ratio,i}
  }
  return worst
}

export function evaluatePlan(result,chosen,key='low') {
  if(!result.ok)return null
  const rows=result.rows[key], [i,j]=chosen
  return {...pair(rows,i,j),scores:[rows[i].scores[0],rows[j].scores[1]]}
}

export function frame(site,m,which='low'){
  const sun=sampleSun(site,m)
  const blocks=shifted(site,which)
  const polys=sun.ray?projections(blocks,site.table.h,sun.ray):[]
  const floor=sun.ray?projections(blocks,0,sun.ray).map(p=>
    crop(p.ring,{x:0,y:0,w:site.width,d:site.depth})).filter(r=>r.length):[]
  const readings=site.spots.map(p=>{
    const t=tableAt(site,p)
    return { ...t, ratio:sun.ray?tabletop(t,polys):null,
      patches:polys.map(v=>crop(v.ring,t)).filter(r=>r.length)}
  })
  return {sun,blocks,polys,floor,readings}
}

// Trace each point towards the Sun independently of the area integral.
// The parameter of the ray is vertical rise. A grazing ray counts as shade.
export function threshold(x,y,z,block,ray) {
  let start=0,end=Infinity
  for(const [p,speed,lower,upper] of [
    [x,-ray.x,block.x,block.x+block.w],[y,-ray.y,block.y,block.y+block.d]
  ]) {
    if(Math.abs(speed)<1e-14) {
      if(p<lower || p>upper)return Infinity
    }else{
      const u=(lower-p)/speed,v=(upper-p)/speed
      start=Math.max(start,Math.min(u,v))
      end=Math.min(end,Math.max(u,v))
    }
  }
  return start<=end?z+start:Infinity
}

export function shadowAt(x,y,z,blocks,ray) {
  if(!ray)return null
  return blocks.some(b=>b.h>z && b.h>=threshold(x,y,z,b,ray))
}

export function markReadings(site,chosen,i) {
  if(!checkPlan(site,chosen)) throw new RangeError('plan')
  const minute=checkpoint(site.breaks[i])
  const sun=sampleSun(site,minute)
  if (!sun.ray) return null
  const table=tableAt(site,site.spots[chosen[i]])
  const lo=shifted(site,'low'),hi=shifted(site,'high')
  const marks=dots.map(([u,v])=>{
    const x=table.x+u*table.w, y=table.y+v*table.d
    const heights=site.blocks.map(b=>threshold(x,y,table.h,b,sun.ray))
    const shadow=list=>list.some((b,j)=>b.h>=heights[j])
    return {x,y,u,v,heights,code:shadow(site.blocks)?'d':'s', uncertain:shadow(lo)!==shadow(hi)}
  })
  return {minute, table, sun, marks, lo:lo.map(b=>b.h), hi:hi.map(b=>b.h)}
}

export function countChecks(markup, slots) {
  const r = {noted:0,match:0,outside:0,uncertain:0}
  markup.forEach(({marks},i)=>marks.forEach((mark,k)=>{
    const seen = slots[i][k]
    if (seen==='?') return
    r.noted++
    if(seen===mark.code) r.match++
    if(mark.uncertain) r.uncertain++
    else if(seen!==mark.code) r.outside++
  }))
  return r
}

// Is there a SINGLE set of block heights explaining all marks in both breaks?
// Sun imposes strict upper bounds for every block on its line of sight.
// Shade needs any one reachable block. Raising any admissible block can only
// add shade, so all individually reachable shade marks can coexist. Reuse the
// largest required threshold for each block as a concrete witness.
export function reconcile(markup,slots) {
  const {lo,hi}=markup[0]
  const observations=[]
  markup.forEach(({marks},i)=>marks.forEach((m,k)=>{
    const code=slots[i][k]
    if(code!=='?')observations.push({i,k,code,heights:m.heights})
  }))
  const sun=observations.filter(o=>o.code==='s')
  const tops=lo.map((_,j)=>Math.min(...sun.map(o=>o.heights[j])))
  const failed=sun.filter(o=>lo.some((height,j)=>height>=o.heights[j]))
  const witness=lo.slice()
  for(const o of observations) {
    if(o.code!=='d')continue
    const j=hi.findIndex((height,k)=>o.heights[k]<=height && o.heights[k]<tops[k])
    if(j<0)failed.push(o)
    else witness[j]=Math.max(witness[j],o.heights[j])
  }
  return {possible:!failed.length,failed:failed.map(({i,k})=>[i,k]),witness:failed.length?null:witness}
}
