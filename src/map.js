import { alphabet,tableAt } from './site.js'
import { clamp } from './ui.js'
const pts = p=>p.map(([x,y])=>x.toFixed(6)+','+y.toFixed(6)).join(' ')
export const ring=(r,attr='')=>`<polygon points="${pts(r)}" ${attr}/>`
export const rect=(r,attr='')=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.d}" ${attr}/>`

/** Unit-square mapping preserves the proportions of the protected area
 * even in the compact table detail. No sampling is used on the display. */
export function closeUp(reading,k='now'){
  const {w,d,x,y,patches,ratio}=reading
  return `<svg viewBox="0 0 128 62" aria-hidden="true" class="close-up">
    <defs>
      <pattern id="line-${k}" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(32)">
        <rect width="8" height="8" fill="#12574f"/><path d="M2 0V8" stroke="#42867a" stroke-width="2"/>
      </pattern>
      <clipPath id="edge-${k}"><rect x="2" y="2" width="124" height="58" rx="5"/></clipPath>
    </defs>
    <rect x="2" y="2" width="124" height="58" rx="5" fill="${ratio===null?'#dad6ca':'#ffcb64'}"/>
    <g clip-path="url(#edge-${k})" fill="url(#line-${k})">
      ${patches.map(p=>ring(p.map(([u,v])=>[2+(u-x)/w*124,2+(v-y)/d*58]))).join('')}
    </g>
    <rect x="2" y="2" width="124" height="58" rx="5" fill="none" stroke="#174a40" stroke-width="2"/>
  </svg>`
}

export function overhead(site,{phase,focus,selected=-1,id='map',labels=false,edit=false,activeOnly=false}={}) {
  const W=site.width, D=site.depth
  const s=Math.max(W,D)
  const scale=Math.min(Math.min(W,D)*.091, s*(edit?.029:.034))
  const grid=s>48?5:s>25?2:1
  const style='font-family="DM Sans, sans-serif" font-weight="750" text-anchor="middle" dominant-baseline="central"'
  const shadows=phase?phase.floor.map(p=>ring(p)).join(''):''
  const {blocks,spots}=site
  const buildings = blocks.map((r,k)=>{
    const chosen=focus?.kind==='block' && focus.i===k
    const attr=edit?`data-grip="block:${k}"`:''
    const col = phase && !phase.blocks[k].h ? '#c9c8ba' : '#316459'
    const size=Math.min(scale*1.36,r.d*.83,r.w*.64)
    const text=labels?`<text ${style} x="${r.x+r.w*.5}" y="${r.y+r.d*.5}" font-size="${Math.max(s*.017,size)}" fill="#fffbed" stroke="#264d44" stroke-width="${s*.003}" paint-order="stroke">${k+1}</text>`:''
    return `<g ${attr}>${rect(r,`fill="${col}" stroke="${chosen?'#f19c33':'#163e35'}" stroke-width="${s*(chosen?.009:.0027)}"`)}${rect(r,`fill="url(#brick-${id})"`)}${text}</g>`
  }).join('')
  const front=focus?.kind==='spot'?focus.i:selected
  const order=spots.map((_,i)=>i).filter(i=>!activeOnly||i===front).sort((a,b)=>Number(a===front)-Number(b===front))
  const pins=order.map(i=>{
    const p=spots[i], selectedHere=front===i
    const r=tableAt(site,p)
    const attr=edit?`data-grip="spot:${i}"`:''
    const outline=selectedHere?'#a63b15':'#153b34'
    const areas=phase&&phase.sun.ray?phase.readings[i].patches.map(g=>ring(g,'fill="#17574c"')).join(''):''
    return `<g ${attr}>
      ${rect(r,`fill="${selectedHere?'#fcca59':'#fff5cc'}"`)}
      ${areas}
      ${rect(r,`fill="none" stroke="${outline}" stroke-width="${s*(selectedHere?.004:.002)}"${selectedHere?'':` stroke-dasharray="${s*.006} ${s*.004}"`}`)}
      ${labels?`<circle cx="${p.x}" cy="${p.y}" r="${scale}" fill="${selectedHere?'#ffca61':'#fff9e9'}" stroke="${outline}" stroke-width="${s*.0035}"/>
      <text ${style} x="${p.x}" y="${p.y}" font-size="${scale*1.22}" fill="#133f34">${alphabet[i]}</text>`:''}
    </g>`
  }).join('')
  const pad=labels?s*.042:0
  return `<svg viewBox="${-pad} ${-pad} ${W+pad*2} ${D+pad*2}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" class="yard-map">
    <defs>
      <pattern id="floors-${id}" width="${grid}" height="${grid}" patternUnits="userSpaceOnUse">
        <path d="M0 ${grid}V0H${grid}" fill="none" stroke="#a58650" stroke-width="${s*.0017}" opacity=".53"/>
      </pattern>
      <pattern id="brick-${id}" patternUnits="userSpaceOnUse" width="${s*.017}" height="${s*.017}" patternTransform="rotate(35)">
        <path d="M0 0V${s*.017}" stroke="#bbceac" stroke-width="${s*.004}" opacity=".38"/>
      </pattern>
    </defs>
    <rect width="${W}" height="${D}" fill="${phase?'#f8d892':'#f7ecd2'}" stroke="#275b50" stroke-width="${s*.003}"/>
    <g fill="#94b5a7">${shadows}</g>
    <rect width="${W}" height="${D}" fill="url(#floors-${id})"/>
    ${buildings}${pins}
  </svg>`
}

export function planPoint(site,w,h) {
  const scale=Math.min(w/site.width,h/site.depth)
  return (x,y)=>[w*.5+(x-site.width/2)*scale,h*.5+(y-site.depth/2)*scale]
}
export function placePins(points,width,height,d,compass={right:width*.01+56,bottom:height*.06+56}) {
  const slots=[]
  // Reserve the compass and separate the hit targets, even if a set of
  // full-size tables projects to a few pixels near the edge of a large yard.
  const inset=.58*d, step=1.14*d
  const spotOK=(px,py)=>!(px<compass.right+inset && py<compass.bottom+inset)
  const free=(px,py)=>spotOK(px,py)&&slots.every(([a,b])=>(px-a)**2+(py-b)**2>=step*step)
  for(const [x,y] of points) {
    const base=[x,y-d*.97]
    let best,least=Infinity
    function offer(px,py) {
      if(!free(px,py))return
      let cost=Math.hypot(base[0]-px,base[1]-py)
      if(cost>=least)return
      for(const [a,b] of points)cost+=Math.max(0,d*.63-Math.hypot(px-a,py-b))*3
      if (cost<least){best=[px,py];least=cost}
    }
    for(let i=-1;i<72;i++) {
      const angle=i*Math.PI/6, r=i<0?0:d*.5*(1+Math.floor(i/12))
      offer(clamp(base[0]+r*Math.cos(angle),inset,width-inset),
        clamp(base[1]+r*Math.sin(angle),inset,height-inset))
      if(!least)break
    }
    if(!best||least>2.5*d){
      const nx=Math.ceil((width-2*inset)/(.52*d)),ny=Math.ceil((height-2*inset)/(.52*d))
      for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)
        offer(inset+(width-2*inset)*i/nx,inset+(height-2*inset)*j/ny)
    }
    if(!best){
      // If a greedy placement boxed us in, repack all points together.
      const cells=[]
      for(let v=inset;v<=height-inset;v+=step+.02)
        for(let u=inset;u<=width-inset;u+=step+.02)if(spotOK(u,v))cells.push([u,v])
      return points.map(([a,b])=>{
        const distance=([u,v])=>(a-u)**2+(b-v)**2
        cells.sort((p,q)=>distance(p)-distance(q))
        return cells.shift()??[a,b]
      })
    }
    slots.push(best)
  }
  return slots
}

export function compass(theta,az,ok) {
  // Labels follow true north. The gold dot is the Sun's horizontal bearing.
  const ticks=Array.from({length:16},(_,j)=>
    `<path transform="rotate(${j*22.5} 28 28)" d="M28 6v${j%4===0?4:2}" stroke="#53706a" stroke-width="1.1"/>`).join('')
  return `<svg aria-hidden="true" width="56" height="56" viewBox="0 0 56 56">
   <circle cx="28" cy="28" r="25" fill="#fffdf1" stroke="#c5cbb9"/>
   <g transform="rotate(${theta} 28 28)">${ticks}
     <path d="M28 20 33 32 28 30 23 32Z" fill="#164b41"/>
     <path d="M28 38 23 32 28 30 33 32Z" fill="#93ab9e"/>
     <text x="28" y="17.6" font-size="9.5" font-weight="800" fill="#164b41" text-anchor="middle">N</text>
   </g>
   ${ok?`<g transform="rotate(${theta+az} 28 28)"><circle cx="28" cy="5" r="4.3" fill="#ffa318" stroke="#894927" stroke-width=".75"/></g>`:''}
  </svg>`
}
