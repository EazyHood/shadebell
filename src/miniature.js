// The scene is built in metres. Every ornament is made from colored geometry.
// The solid building envelopes, not their decorative trim, define the study.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry,
  Float32BufferAttribute, Matrix3, Matrix4, Quaternion, Euler, Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const tau = Math.PI*2
const palette = {
  chalk:0xfff4d9, ink:0x20413e, fir:0x185552, coral:0xe16b4a, yellow:0xf9b83f,
  cream:0xefd49f, turquoise:0x42a799, terracotta:0xbe553c, navy:0x285158
}
function seeded(seed) {
  return ()=>{seed = (Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}

// One draw call per static model, even when the school has hundreds of windows.
function workshop() {
  const positions=[],normals=[],colors=[],ids=[]
  const basic=new BoxGeometry(1,1,1), leaf=new DodecahedronGeometry(1,0)
  const cylinder=new CylinderGeometry(.5,.5,1,12)
  const vase=new CylinderGeometry(.5,.36,1,12)
  const v=new Vector3(), q=new Quaternion(), m=new Matrix4(), n=new Matrix3()
  const e=new Euler(),scale=new Vector3(),p=new Vector3(),color=new Color()
  let id=-1
  function add(g,x,h,y,w,t,d,hex,rz=0,ry=0,rx=0) {
    if(w<=0||t<=0||d<=0) return
    m.compose(p.set(x,h,y),q.setFromEuler(e.set(rx,ry,rz)),scale.set(w,t,d))
    n.getNormalMatrix(m)
    color.setHex(hex).convertLinearToSRGB()
    const a=g.getAttribute('position'),b=g.getAttribute('normal')
    const count=g.index?g.index.count:a.count
    for(let i=0;i<count;i++){
      const k=g.index?g.index.getX(i):i
      v.fromBufferAttribute(a,k).applyMatrix4(m)
      positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(b,k).applyNormalMatrix(n)
      normals.push(v.x,v.y,v.z)
      colors.push(color.r,color.g,color.b)
      ids.push(id)
    }
  }
  const box=(...args)=>add(basic,...args)
  function soft(x,h,y,w,t,d,r,hex) {
    const g=new RoundedBoxGeometry(w,t,d,1,r)
    add(g,x,h,y,1,1,1,hex)
    g.dispose()
  }
  function finish() {
    const g=new BufferGeometry()
    for(const [name,array,size] of [['position',positions,3],['normal',normals,3],['ink',colors,3],['owner',ids,1]]) {
      g.setAttribute(name,new Float32BufferAttribute(array,size))
    }
    g.computeBoundingSphere()
    for(const part of [basic,leaf,cylinder,vase]) part.dispose()
    return g
  }
  return {box,soft,finish,setId(x){id=x},
    round:(...a)=>add(cylinder,...a), plant:(...a)=>add(leaf,...a), pot:(...a)=>add(vase,...a)}
}

function stripeSet(kit,x,y,w,d,h) {
  const {box}=kit
  const border=.025
  box(x,h,y-d/2,w,.004,border,0xfff0c4)
  box(x,h,y+d/2,w,.004,border,0xfff0c4)
  box(x-w/2,h,y,border,.004,d,0xfff0c4)
  box(x+w/2,h,y,border,.004,d,0xfff0c4)
}

function schoolyard(kit,site,illustrate) {
  const {box,soft,round}=kit
  const W=site.width,D=site.depth, cx=W/2, cy=D/2
  kit.setId(-2)
  const slab=Math.min(W,D)*.048
  soft(cx,-slab*.64,cy,W+.08,slab*.75,D+.08,slab*.11,0x6e9083)
  soft(cx,-slab*.25,cy,W+.045,slab*.45,D+.045,slab*.08,0xb4ab8e)
  // The drawn paving, inlaid dots and court paint never cast shadows.
  kit.setId(-3)
  soft(cx,-slab*.106,cy,W,slab*.21,D,.035,0xe4c99e)
  if(!illustrate) return
  const c=0xdb9066
  box(cx,.003,D*.585,W*.38,.012,D*.496,c)
  box(cx,.013,D*.585,W*.35,.009,D*.46,0xd58259)
  const r=Math.min(W,D)*.127
  stripeSet(kit,cx,D*.585,W*.347,D*.449,.023)
  for(const direction of [-1,1]){
    const x=cx+W*.1735*direction
    box(x-W*.036*direction,.026,D*.585,W*.071,.008,D*.19,0xc5734c)
    stripeSet(kit,x-W*.036*direction,D*.585,W*.071,D*.19,.033)
  }
  round(cx,.027,D*.585,r*2,.009,r*2,0xea9969)
  for(let i=0;i<52;i++){
    const t=(i+.5)*tau/52
    box(cx+r*Math.sin(t),.034,D*.585+r*Math.cos(t),r*tau/52+.012,.006,.043,0xffebc2,0,t)
  }
  box(cx,.038,D*.585,.037,.004,D*.449,0xffebc2)
  round(cx,.04,D*.585,.22,.005,.22,0xffedc6)
  for (const side of [-1,1]) {
    for(let k=0;k<11;k++){
      const x=cx+(k-5)*.63
      box(x,.006,D*(side<0?.25:.933),.38,.016,.11,0xfff1ca)
    }
  }
}

function potOfLeaves(kit,x,y,size,seed) {
  const {round,pot,plant}=kit,rng=seeded(seed)
  pot(x,size*.23,y,size*.68,size*.46,size*.68,0xc96a48)
  round(x,size*.46,y,size*.73,.07,size*.73,0xf5a475)
  round(x,size*.506,y,size*.6,.018,size*.6,0x594733)
  const greens=[0x286444,0x669646,0x387954,0x94af50,0x167160]
  for(let i=0;i<12;i++){
    const a=i*2.4, r=(.075+.15*rng())*size
    const h=(.21+.22*rng())*size
    plant(x+Math.cos(a)*r,.48*size+h*.52,y+Math.sin(a)*r,.092*size,h,.115*size,greens[i%5],-.72+rng()*.33,-a)
  }
}

// A facade is laid out in its own local coordinate system.
// length goes to the right as one faces the building from outside.
function facade(kit,b,axis,sign,skin,style,rand) {
  const {box}=kit
  const length=axis?b.w:b.d, cx=b.x+b.w/2, cy=b.y+b.d/2, height=b.h
  const outside=axis?b.d/2:b.w/2
  const tile=(s,h,offset,w,t,d,hex)=>{
    if(axis) box(cx+sign*s,h,cy+sign*(outside+offset),w,t,d,hex)
    else box(cx+sign*(outside+offset),h,cy-sign*s,d,t,w,hex)
  }
  if(length<.45 || height<.4) return
  tile(0,height*.065,.008,length*.989,height*.127,.025,skin.base)
  tile(0,height-.13,.052,length*.99,.075,.14,skin.eave)
  if(length < 1.1 || height <1.25) return
  const floors=Math.max(1,Math.min(6,Math.floor(height/2.6)))
  const cols=Math.max(1,Math.min(12,Math.floor(length/1.72)))
  const bay=(length-.24)/cols
  const story=(height-.26)/floors
  if(style==='paint') {
    tile(0,height*.50,.024,length*.85,height*.70,.026,0xffbc51)
    const sw=length*.086
    for(let i=0;i<8;i++) {
      const r=Math.sqrt(Math.max(0,1-((i-3.5)/4)**2))
      tile((i-3.5)*sw,height*(.315+r*.135),.049,sw+.001,r*height*.27,.024,0xe56c48)
    }
    tile(0,height*.34,.065,length*.86,height*.15,.023,0x2f9987)
    tile(0,height*.198,.066,length*.86,height*.105,.018,0x205752)
    return
  }
  for(let i=0;i<cols;i++){
    const s=-length/2+.12+bay*(i+.5)
    for(let j=0;j<floors;j++) {
      const door=style!=='wall' && j===0 && i===Math.floor(cols*.49)
      const sill=door?.025:story*(.26+.04*(style==='wall'))
      const t=story*.88-sill, w=bay*(door?.68:.75), h=story*j+t*.5+sill
      tile(s,h,.012,w+.12,t+.12,.04,skin.frame)
      tile(s,h,.045,w,t,.055,0x223c3b)
      const paint=door?skin.door:rand()>.6?0x446965:0x345958
      tile(s,h-.03,.076,w*.925,t*.865,.018,paint)
      if(!door){
        tile(s,h+t*.17,.087,w*.924,t*.31,.013,rand()>.58?0x6c948a:0x587d77)
        tile(s,h+t*.29,.095,w,.039,.025,skin.frame)
        tile(s,h,.092,.038,t,.041,skin.frame)
        if(bay>2.42)for(const side of [-1,1])tile(s+side*.24*w,h,.092,.029,t,.036,skin.frame)
        tile(s,h-t*.5-.045,.084,w*1.14,.06,.21,skin.frame)
      } else {
        tile(s,h+t*.2,.09,w*.81,t*.37,.028,0x305052)
        tile(s,h,.118,.033,t*.9,.024,skin.frame)
        tile(s+w*.14,h-.1,.13,.034,.19,.055,0xffd06f)
      }
      if(style==='shutters' || door || j>0) {
        tile(s,h+.51*t+.07,.14,w+.21,.075,.32,skin.eave)
        tile(s,h+.51*t+.034,.288,w+.215,.08,.05,skin.cap)
      }
    }
  }
  if(length>1.6){
    for(let i=0;i<=cols;i++)tile(-length*.5+.12+i*bay,(height-.22)*.5,.091,.084,height-.22,.17,skin.trim)
  }
}

const skins = [
  {body:0xffdf9f,roof:0xd5734d,trim:0xf3ca86,cap:0xa95439,eave:0xb85437,door:0x197365,base:0xe9b567,frame:0xffebc1},
  {body:0xa9cbb1,roof:0x268775,trim:0x91b597,cap:0x145c52,eave:0x205e57,door:0xdb723d,base:0x6aa489,frame:0xf3e6c3},
  {body:0xe49068,roof:0xe39945,trim:0xe07959,cap:0xb36a36,eave:0x99523a,door:0x28766d,base:0xc66142,frame:0xffdf9e},
  {body:0xf1d0a1,roof:0xbe6544,trim:0xf9e1b6,cap:0xa4523c,eave:0xab5139,door:0xde8441,base:0xecaf71,frame:0xffedd3}
]

function building(kit,b,i,illustrate) {
  if (b.h<=0) return
  const {x,y,w,d,h}=b, {box,soft}=kit
  const skin=skins[i%skins.length], rng=seeded(30+i*127)
  const cx=x+w/2, cy=y+d/2
  kit.setId(i)
  const plain=w<.5 || d<.5 || h<.6
  const trim=Math.min(.13,w*.1,d*.1,h*.13)
  soft(cx,(h-trim)/2,cy,w,h-trim,d,plain?.018:.042,skin.body)
  soft(cx,h-trim/2,cy,w+.03,trim,d+.03,.02,skin.roof)
  if(plain)return
  for(const axis of [0,1])for(const side of [-1,1]){
    const style=illustrate && i===2 && axis===1 && side===1 ? 'paint' :
      axis === Number(w>d) ? i%2?'shutters':'glass' : 'wall'
    facade(kit,b,axis,side,skin,style,rng)
  }
  // Ceramic seams and a low parapet, all under the measured top plane.
  const across=w>d?w:d, run=w>d?d:w
  const tiles=Math.min(66,Math.floor(across/.235))
  for(let k=1;k<tiles;k++){
    const s=k*across/tiles-across*.5
    box(cx+(w>d?s:0),h+.001,cy+(w>d?0:s),w>d?.026:run-.05,.013,w>d?run-.05:.026,skin.cap)
  }
  for(const side of [-1,1]){
    box(cx+side*(w/2-.04),h-.003,cy,.09,.05,d,skin.cap)
    box(cx,h-.002,cy+side*(d/2-.04),w,.05,.09,skin.cap)
  }
  if (w>2.1 && d>1.7 && i%2===1) {
    for(let k=0;k<Math.min(5,Math.floor(w/1.8));k++){
      const px=x+.92+k*1.68
      box(px,h+.023,cy,1.51,.032,1.21,0xf0e5c5)
      for(const step of [-1,1])for(let m=-1;m<=1;m++){
        box(px+m*.479,h+.049,cy+step*.278,.459,.025,.534,0x2d565c)
      }
    }
  }
}

export function buildGround(site,blocks,illustrate) {
  const kit=workshop()
  schoolyard(kit,site,illustrate)
  blocks.forEach((b,i)=>building(kit,b,i,illustrate))
  if(illustrate && site.width===22 && site.depth===15){
    kit.setId(-4)
    let seed=33
    for(const [x,y] of [[3.55,3.88],[3.57,6.03],[3.62,11.75],[6,3.69],[14.5,3.13],[15.95,2.77],[17.97,5.8],[17.95,11.57]]) {
      potOfLeaves(kit,x,y,.84,seed++)
    }
  }
  return kit.finish()
}

export function buildDesk(table) {
  const kit=workshop(),{box,soft,round}=kit
  const {w,d,h}=table, f=Math.min(w/1.8,d/.8,1.6)
  kit.setId(-5)
  const top=Math.min(.10*f,Math.max(h*.18,.014))
  soft(0,h-top*.5,0,w,top,d,.023*f,0xffb43e)
  if(h>top+.035){
    for(const sign of [-1,1]){
      for(const edge of [-1,1]){
        round(sign*w*.416,(h-top)*.5,edge*d*.369,.09*f,h-top,.09*f,0x304c43)
        round(sign*w*.416,.028,edge*d*.369,.12*f,.057,.12*f,0x203b3b)
      }
      box(sign*w*.416,h*.38,0,.054*f,.052*f,d*.74,0x297663)
    }
    box(0,h-top*1.22,0,w*.93,top*.53,d*.83,0xcf612c)
  }
  if (h<.12)return kit.finish()
  // Open paperback, ribbon, three bound books and a pencil holder.
  for(const s of [-1,1]){
    box(s*f*.12,h+.014*f,.07*f,.248*f,.018*f,.326*f,0x26594c)
    box(s*f*.116,h+.045*f,.07*f,.222*f,.045*f,.311*f,0xfff2d2,.09*s)
    for(let i=0;i<5;i++)box(s*f*.114,h+.072*f,f*(-.015+i*.038),f*.14,.004*f,.008*f,0x907d64, .09*s)
  }
  box(.018*f,h+.061*f,.106*f,.018*f,.008*f,.335*f,0xe5543d)
  for(let j=0;j<3;j++){
    const xx=-w*.298,h0=h+j*f*.065
    box(xx,h0+f*.025,0,.256*f,.05*f,.34*f,palette.chalk,0,(j-1)*.11)
    box(xx,h0+f*.057,0,.284*f,.018*f,.355*f,[palette.coral,palette.fir,palette.coral][j],0,(j-1)*.11)
  }
  round(w*.27,h+.094*f,-.07*f,.15*f,.19*f,.15*f,0x268373)
  for(let j=-1;j<2;j++)round(w*.27+j*.029*f,h+.198*f,-.07*f,.02*f,.235*f,.02*f,[palette.ink,palette.coral,palette.chalk][j+1],-.16*j)
  return kit.finish()
}
