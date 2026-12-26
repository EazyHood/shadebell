import { barriers } from './carry.js'

// User-authored geometry has only numbers, labels and two local intervals.
// No files, URLs, geolocation requests or HTML are part of a courtyard.
export const maxBlocks = 12
export const maxSpots = 12
export const version = 'shadebell/1'
export const alphabet = 'ABCDEFGHIJKL'
export const sampleDate = '2027-05-25'
export const blankLog = () => ['?????','?????']

export const presets = {
  coast: {
    name:'Santa Marta', date:sampleDate, lat:11.24, lon:-74.20, offset:-300, heading:0,
    width:22, depth:15, margin:.3, limit:12, breaks:[[540,600],[840,900]],
    table:{w:1.8,d:.8,h:.75},
    blocks:[
      {x:0,y:1.2,w:2.8,d:11.9,h:5.2},
      {x:2.8,y:.3,w:11.6,d:2.8,h:4.2},
      {x:18.8,y:2.1,w:3.2,d:10.5,h:5.1},
      {x:14.4,y:.3,w:2.8,d:1.8,h:2.45}
    ],
    spots:[{name:'Mural',x:16.55,y:8.5},{name:'Atrio',x:10.3,y:4},{name:'Café',x:5.05,y:8.5}]
  },
  fixed: {
    name:'Toronto',date:'2027-09-17',lat:43.65,lon:-79.38,offset:-240,heading:180,
    width:20,depth:14,margin:.3,limit:16,breaks:[[600,635],[800,845]],
    table:{w:2,d:1,h:.74},
    blocks:[
      {x:.6,y:.5,w:15.6,d:2.6,h:6.5},
      {x:16.2,y:.5,w:3.8,d:8,h:3.7},
      {x:0,y:7.8,w:3,d:5,h:2.6}
    ],
    spots:[{name:'Court',x:12.4,y:10},{name:'Library',x:9,y:5.3},{name:'Gate',x:6.2,y:11.9}]
  },
  empty: {
    name:'Patio',date:sampleDate,lat:11.24,lon:-74.20,offset:-300,heading:0,
    width:18,depth:12,margin:.25,limit:14,breaks:[[540,590],[850,900]],
    table:{w:1.8,d:.8,h:.75},blocks:[],spots:[{name:'A',x:9,y:6}]
  }
}

export function siteFrom(id='coast') {
  if (!Object.hasOwn(presets,id)) throw new RangeError('preset')
  return structuredClone(presets[id])
}

export function tableAt(site,spot) {
  const {w,d,h} = site.table
  return {x:spot.x - w/2, y:spot.y - d/2, w, d, h}
}
export const overlaps = (a,b) => a.x < b.x+b.w-1e-9 && b.x < a.x+a.w-1e-9 &&
  a.y < b.y+b.d-1e-9 && b.y < a.y+a.d-1e-9

export function inSite({width,depth},r) {
  return r.x >= -1e-9 && r.y >= -1e-9 && r.x+r.w <= width+1e-9 && r.y+r.d <= depth+1e-9
}

export const bounded = (n,min,max) => Number.isFinite(n) && n>=min && n<=max
function plain(x, keys) {
  return !!x && typeof x==='object' && !Array.isArray(x) &&
    Object.keys(x).length===keys.length && keys.every(k=>Object.hasOwn(x,k))
}
export function labelOK(s,limit) {
  return typeof s==='string' && s.trim()===s && s.length>0 && s.length<=limit &&
    !/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2066-\u2069<>]/u.test(s) &&
    !/^[=+@\-\s]/.test(s) && !/[\uD800-\uDFFF]/u.test(s)
}
function rectFields(o,keys) {
  return plain(o,keys) && bounded(o.x,0,100) && bounded(o.y,0,100)
}

/** Return stable error identifiers for the two language packs. */
export function issues(s) {
  if (!plain(s,['name','date','lat','lon','offset','heading','width','depth','margin','limit','breaks','table','blocks','spots'])) return ['format']
  const errors=[]
  if (!labelOK(s.name,36)) errors.push('name')
  if (typeof s.date!=='string' || !/^20\d\d-\d\d-\d\d$/.test(s.date) ||
      !Number.isFinite(Date.parse(s.date)) || new Date(s.date).toISOString().slice(0,10)!==s.date) errors.push('date')
  if (!bounded(s.lat,-90,90) || !bounded(s.lon,-180,180) || !bounded(s.heading,0,359.99)) errors.push('coord')
  if (!Number.isInteger(s.offset) || s.offset%15!==0 || !bounded(s.offset,-720,840)) errors.push('offset')
  if (!bounded(s.width,4,100) || !bounded(s.depth,4,100)) errors.push('size')
  if (!bounded(s.margin,0,5) || !bounded(s.limit,0,200)) errors.push('limits')
  if (!Array.isArray(s.breaks) || s.breaks.length!==2 || !Array.from(s.breaks).every(b=>
    Array.isArray(b)&& b.length===2 && Array.from(b).every(n=>Number.isInteger(n)&&n>=0&&n<1440) &&
    b[1]>b[0] && b[1]-b[0]<=180) || s.breaks[0][1]>=s.breaks[1][0]) errors.push('breaks')
  if (!plain(s.table,['w','d','h']) || !bounded(s.table.w,.3,8) || !bounded(s.table.d,.3,8) ||
      !bounded(s.table.h,0,2)) errors.push('table')
  if (!Array.isArray(s.blocks) || s.blocks.length>maxBlocks || !Array.isArray(s.spots) ||
      s.spots.length<1 || s.spots.length>maxSpots) return ['count']
  if (errors.length) return errors
  for (const [i,b] of s.blocks.entries()) {
    if (!rectFields(b,['x','y','w','d','h']) || !bounded(b.w,.1,100) ||
        !bounded(b.d,.1,100) || !bounded(b.h,.1,40) || !inSite(s,b)) return ['block:'+i]
  }
  for (const [i,spot] of s.spots.entries()) {
    if (!rectFields(spot,['x','y','name']) || !labelOK(spot.name,18)) return ['spot:'+i]
    const r=tableAt(s,spot)
    if (!inSite(s,r)) return ['out:'+i]
    const bad = s.blocks.findIndex(b=>overlaps(r,b))
    if (bad>=0) return ['hit:'+i+':'+bad]
    const prior=s.spots.slice(0,i).findIndex(p=>Math.hypot(p.x-spot.x,p.y-spot.y)<.1-1e-9)
    if (prior>=0) return ['same:'+i+':'+prior]
  }
  return []
}

export function checkPlan(site, pair) {
  if (!Array.isArray(pair) || pair.length!==2 || !Array.from(pair).every(i=>
      Number.isInteger(i) && i>=0 && i<site.spots.length)) return false
  const [a,b] = pair.map(i=>site.spots[i])
  return Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2) <= site.limit+1e-9 && barriers(site)[pair[0]][pair[1]]===-1
}

export function readPlan(text) {
  if (typeof text!=='string'||text.length>40000) throw new RangeError('format')
  const o=JSON.parse(text)
  if (!plain(o,['format','site','plan','checks']) || o.format!==version) throw new RangeError('format')
  const err=issues(o.site)
  if (err.length) throw new RangeError(err[0])
  if (!checkPlan(o.site,o.plan) || !Array.isArray(o.checks) || o.checks.length!==2 ||
      !o.checks.every(v=>typeof v==='string' && /^[?ds]{5}$/.test(v))) throw new RangeError('format')
  return o
}

export function serialize(site,plan,checks) {
  const out = JSON.stringify({format:version,site,plan,checks},null,2)+'\n'
  readPlan(out)
  return out
}
export function toHHMM(m) {
  const n=Math.floor(m)
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
export function parseHHMM(str) {
  if (typeof str !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(str)) return NaN
  return Number(str.slice(0,2))*60+Number(str.slice(3))
}
export function utc(offset) {
  return 'UTC'+(offset<0?'−':'+')+toHHMM(Math.abs(offset))
}
export const round2=n=>Math.round(n*100)/100

// Test alignments at the yard edges and beside each object as well as the
// middle. With rectangular footprints, even a narrow slot has such a corner.
export function findSpace(site,kind) {
  const spot=kind==='spot'
  if(spot?site.spots.length>=maxSpots:site.blocks.length>=maxBlocks)return null
  const tables=site.spots.map(p=>tableAt(site,p))
  const all=site.blocks.concat(tables)
  function attempt(w,d,share=false){
    function axis(dim,pos,key,len){
      const hi=dim-len
      const anchors=new Set([0,hi,hi/2])
      for(const obj of all) {
        anchors.add(obj[pos]+obj[key])
        anchors.add(obj[pos]-len)
        anchors.add(obj[pos]+obj[key]+.25)
        anchors.add(obj[pos]-len-.25)
      }
      if(share)for(const p of site.spots) {
        anchors.add(p[pos]-len/2+.1)
        anchors.add(p[pos]-len/2-.1)
      }
      return [...anchors].filter(v=>v>=-1e-9 && v<=hi+1e-9)
    }
    const xs=axis(site.width,'x','w',w),ys=axis(site.depth,'y','d',d)
    let best, merit=Infinity
    const valid=item=>{
      const r=spot ? tableAt(site,item) : item
      if(!inSite(site,r) || (share?site.blocks:all).some(b=>overlaps(r,b)))return false
      return !spot || site.spots.every(p=>Math.hypot(p.x-item.x,p.y-item.y)>=.1-1e-9)
    }
    for(const y of ys)for(const x of xs) {
      const score=(x+w/2-site.width/2)**2+(y+d/2-(spot?site.depth/2:0))**2
      if(score>=merit)continue
      const exact=spot?{x:x+w/2,y:y+d/2,name:alphabet[site.spots.length]}:{x,y,w,d,h:3}
      const close={...exact,x:round2(exact.x),y:round2(exact.y)}
      const item=valid(close)?close:exact
      if(valid(item)){best=item;merit=score}
    }
    return best??null
  }
  if(spot)return attempt(site.table.w,site.table.d)||attempt(site.table.w,site.table.d,true)
  return attempt(round2(Math.min(3,site.width/3)),1)||attempt(1,1)||attempt(.25,.25)||attempt(.1,.1)
}

export function layoutOrigin(site) {
  const match=(a,b)=>a.x===b.x&&a.y===b.y&&a.w===b.w&&a.d===b.d
  return ['coast','fixed'].find(k=>{
    const s=presets[k]
    return site.width===s.width&&site.depth===s.depth&&site.blocks.length===s.blocks.length&&
      site.blocks.every((r,i)=>match(r,s.blocks[i]))
  }) ?? null
}
