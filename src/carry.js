import { solvePairs } from './plan.js'

// Translate the whole table without turning. Equivalently, intersect the
// center segment with each footprint padded by half the table per side.
// Even a grazing contact excludes a carry. Stationary spots are separate.
export function barriers(site) {
  const {table,spots,blocks}=site
  return spots.map((a,i)=>spots.map((b,j)=>{
    if(i===j)return -1
    return blocks.findIndex(box=>{
      let enter=0, exit=1
      for(const [axis,len] of [['x','w'],['y','d']]){
        const delta=b[axis]-a[axis]
        const half=table[len]/2+1e-9
        const low=box[axis]-half, high=box[axis]+box[len]+half
        if(delta===0){
          if(a[axis]<low || a[axis]>high)return false
        }else{
          const u=(low-a[axis])/delta, v=(high-a[axis])/delta
          enter=Math.max(enter,Math.min(u,v))
          exit=Math.min(exit,Math.max(u,v))
          if(enter>exit)return false
        }
      }
      return true
    })
  }))
}

export function rankPlans(rows,limit,blocked) {
  const choices=solvePairs(rows,limit)
  const all=[],obstructed=[]
  for(const item of choices.all){
    if(blocked[item.a][item.b]===-1) all.push(item)
    else obstructed.push({...item,block:blocked[item.a][item.b]})
  }
  return {all,best:all[0],fixed:choices.fixed,obstructed}
}
