import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry,
  ShaderMaterial, Vector2, Vector3, Vector4
} from 'three'
import { buildGround, buildDesk } from './miniature.js'
import { shifted } from './study.js'

const vertexShader=`
  attribute vec3 ink;
  attribute float owner;
  varying vec3 paint, point, surface;
  varying float object;
  void main() {
    vec4 pos = modelMatrix * vec4(position, 1.);
    surface = normalize(mat3(modelMatrix)*normal);
    object = owner;
    paint = ink;
    point = pos.xyz;
    gl_Position = projectionMatrix * viewMatrix * pos;
  }
`
const fragmentShader=`
  varying vec3 paint, point, surface;
  varying float object;
  uniform vec3 sun;
  uniform vec4 solids[12];
  uniform float heights[12];
  uniform int count;
  uniform vec4 desk;
  uniform float deskH;
  uniform float shadowOn;
  uniform float tileSize;
  float grain(vec2 uv) {
    vec3 v=fract(vec3(uv.xyx)*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z)-.5;
  }
  void main() {
    vec3 n=normalize(surface);
    vec2 p=point.xz;
    vec3 base=paint;
    float sky=.87+.13*n.y;
    float visibility=1., contact=1.;
    vec2 v=sun.xz;
    if(abs(v.x)<.00001)v.x=.00001;
    if(abs(v.y)<.00001)v.y=.00001;
    vec2 inv=1./v;
    float ny=max(.0001,sun.y);
    for(int i=0;i<12;i++) {
      if(i>=count)break;
      if(abs(object-float(i))<.5 || heights[i]<=0.)continue;
      vec4 r=solids[i];
      float dh=heights[i]-point.y;
      vec2 toWall=max(max(r.xy-p,p-r.zw),vec2(0.));
      float edge=length(toWall);
      contact *= 1.-.26*exp(-edge*2.9)*smoothstep(0.,.95,dh);
      if(dh<=0.)continue;
      // Intersect the ray from a fragment towards the sun with a vertical prism.
      vec2 u=(r.xy-p)*inv;
      vec2 w=(r.zw-p)*inv;
      vec2 lower=min(u,w);
      vec2 upper=max(u,w);
      float reach=min(min(upper.x,upper.y),dh/ny)-max(max(lower.x,lower.y),.0001);
      float feather=.016+.004*dh/ny;
      float soft=1.-smoothstep(-feather,feather,reach);
      visibility=min(visibility,soft);
    }
    if(abs(object+3.)<.45) {
      // Inlaid joints, speckled stone and the movable table's soft contact.
      vec2 a=p/tileSize;
      vec2 grid=abs(fract(a+.5)-.5);
      float line=1.-smoothstep(.003,.014,min(grid.x,grid.y));
      float tile=grain(floor(a));
      if(point.y < .002) base*=1.-line*.077+tile*.038;
      vec2 gap=abs(p-desk.xy)-desk.zw;
      float fromTable=length(max(gap,0.));
      contact *= 1.-.22*exp(-5.*fromTable);
      vec2 q=abs(p-desk.xy+v*(deskH/ny))-desk.zw;
      float d=max(q.x,q.y);
      visibility=min(visibility,.16+.84*smoothstep(-.025,.035,d));
    }
    if(abs(object+5.)<.45) {
      contact*=.79+.21*smoothstep(.0,.25,point.y);
      float f=min(min(desk.z/.9,desk.w/.4),1.6);
      vec2 uv=(p-desk.xy)/f;
      if(deskH>=.12 && abs(point.y-deskH)<.001 && n.y>.8){
        float openBook=length(max(abs(uv-vec2(0.,.056))-vec2(.254,.178),0.));
        float stack=length(max(abs(uv+vec2(.596*desk.z/f,0.))-vec2(.133,.168),0.));
        float pencil=max(0.,length(uv-vec2(.58*desk.z/f,-.089))-.071);
        contact*=1.-.33*exp(-min(openBook,min(stack,pencil))*74.);
        base*=1.+.014*sin(uv.y*266.+1.8*sin(uv.x*11.+uv.y*17.));
      }
      if(point.y<deskH-.055*f) {
        contact*=.95-.33*exp(-max(0.,deskH-point.y)*6.);
      }
    }
    if(abs(object+2.)<.45)contact*=.88;
    visibility=mix(.24,visibility,shadowOn);
    vec3 amb = vec3(.566,.668,.756)*sky;
    float incidence=max(0.,dot(n,sun));
    float strength=.23*sqrt(incidence)+.77*incidence;
    vec3 light=amb+visibility*strength*vec3(.55,.425,.28);
    light+=vec3(.063,.041,.019)*(1.-max(n.y,0.));
    light+=vec3(.025,.033,.016)*max(0.,n.z);
    vec3 rgb=base*light*contact;
    float fleck=grain(floor(point.xz*57.+point.y*vec2(29.,53.)));
    rgb+=.016*fleck+.022*grain(gl_FragCoord.xy);
    gl_FragColor=vec4(rgb,1.);
  }
`

// A feathered cut-paper contact below the edge of the model.
function baseShadow(W,D) {
  const geom = new PlaneGeometry(W*1.9,D*1.9)
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{scale:{value:new Vector2(W,D)},edge:{value:Math.min(W,D)}},
    vertexShader:`varying vec2 at;
      void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec2 scale; uniform float edge; varying vec2 at;
      void main(){
        vec2 v=max(abs(at)-scale*.478,vec2(0.));
        float d=length(v)/edge;
        float a=.19*exp(-30.*d)+.12*exp(-12.*d);
        gl_FragColor=vec4(vec3(.091,.184,.142),a);
      }`
  })
  const m=new Mesh(geom,mat)
  m.rotation.x=-Math.PI/2
  m.position.set(W/2,-Math.min(W,D)*.050,D/2)
  return m
}

const v=new Vector3()
const radians=a=>a*Math.PI/180
export function makeModel(canvas,onFailure) {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false})
  if(!context) return null
  const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setClearColor(0x000000,0)
  renderer.debug.onShaderError = ()=>onFailure()
  canvas.addEventListener('webglcontextlost',()=>onFailure())
  const scene=new Scene()
  const camera=new OrthographicCamera(-1,1,1,-1,.05,1000)
  const uniforms={
    solids:{value:Array.from({length:12},()=>new Vector4())},
    heights:{value:new Float32Array(12)},count:{value:0},
    sun:{value:new Vector3()},desk:{value:new Vector4()},deskH:{value:0},
    shadowOn:{value:1},tileSize:{value:1}
  }
  const material=new ShaderMaterial({uniforms, vertexShader,fragmentShader})
  let yard,shade,desk,shadow,site,blocks,mode,illustrate,yaw=-25,tilt=41
  let focus=null,detailEdges=[]
  let width=0,height=0,corners=[], zoom=1,offsetX=0,offsetY=0
  function rebuild(next,scenario,example) {
    const changed=next!==site
    if(!changed && mode===scenario && illustrate===example) return
    if (yard) {
      yard.geometry.dispose()
      scene.remove(yard)
    }
    site=next
    mode=scenario
    illustrate=example
    const {width:W,depth:D,table}=site
    blocks=shifted(site,mode)
    blocks.forEach((b,i)=>{
      uniforms.solids.value[i].set(b.x,b.y,b.x+b.w,b.y+b.d)
      uniforms.heights.value[i]=b.h
    })
    uniforms.count.value=blocks.length
    uniforms.tileSize.value=Math.max(.5,Math.round(Math.min(W,D)/10)*.5)
    uniforms.deskH.value=table.h
    yard=new Mesh(buildGround(site,blocks,illustrate),material)
    scene.add(yard)
    if(changed) {
      if(shade){
        shade.geometry.dispose();shade.material.dispose()
        shadow.geometry.dispose();shadow.material.dispose()
        desk.geometry.dispose()
        scene.remove(shade,desk,shadow)
      }
      shade=baseShadow(W,D)
      shadow=baseShadow(table.w*.92,table.d*.92)
      desk=new Mesh(buildDesk(table),material)
      scene.add(shade,desk,shadow)
      detailEdges=[]
      desk.geometry.computeBoundingBox()
      const {min,max}=desk.geometry.boundingBox
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])
        detailEdges.push(new Vector3(x,y,z))
    }
    // Frame all heights at the upper bound to keep the camera steady.
    corners=[]
    const include=(x,y,h,w,d)=>{
      for(let dx of [0,w])for(let dy of [0,d])corners.push(new Vector3(x+dx,h,y+dy))
    }
    include(0,0,-Math.min(W,D)*.052,W,D)
    include(0,0,table.h+.24,W,D)
    for(const b of site.blocks) include(b.x,b.y,b.h+site.margin+.13,b.w,b.d)
    orient(yaw,tilt)
  }

  function orient(angle,elevation=tilt) {
    yaw=angle
    tilt=Math.max(21,Math.min(80,elevation))
    if(!site || !width || !height) return
    const center=focus?new Vector3(focus.x,0,focus.y):new Vector3(site.width/2,0,site.depth/2)
    const a=radians(yaw),t=radians(tilt)
    const direction=new Vector3(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t))
    camera.position.copy(center).addScaledVector(direction,focus?20:360)
    camera.far=focus?45:1000
    camera.lookAt(center)
    camera.updateMatrixWorld()
    const points=focus?detailEdges.map(c=>c.clone().add(center).applyMatrix4(camera.matrixWorldInverse)):
      corners.map(c=>c.clone().applyMatrix4(camera.matrixWorldInverse))
    const extents=k=>{
      const values=points.map(p=>p[k])
      return [Math.min(...values),Math.max(...values)]
    }
    const [left,right]=extents('x'), [bottom,top]=extents('y')
    const aspect=width/height
    const halfHeight=Math.max((right-left)/aspect,top-bottom)*(focus?.59:.548)/zoom
    const midX=(left+right)*.5+offsetX,midY=(top+bottom)*.5+offsetY
    Object.assign(camera,{
      left:midX-halfHeight*aspect,right:midX+halfHeight*aspect,
      top:midY+halfHeight,bottom:midY-halfHeight
    })
    camera.updateProjectionMatrix()
  }
  function size(w,h) {
    if(w<=0||h<=0) return
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3_900_000/(w*h)))
    if(width===w && height===h && Math.abs(ratio-renderer.getPixelRatio())<.005)return
    width=w;height=h
    renderer.setPixelRatio(ratio)
    renderer.setSize(w,h,false)
    orient(yaw,tilt)
  }
  function point(x,y,h) {
    const q=v.set(x,h,y).project(camera)
    return [(q.x+1)*width/2,(1-q.y)*height/2]
  }
  function draw(sample,spot,detail=false){
    if(!site || !width || !height)return
    const {table}=site
    const subject=detail?spot:null
    if(focus!==subject){focus=subject;orient(yaw,tilt)}
    shade.visible=yard.visible=!detail
    shadow.visible=detail
    shadow.position.set(spot.x,-.003,spot.y)
    desk.position.set(spot.x,0,spot.y)
    uniforms.desk.value.set(spot.x,spot.y,table.w/2,table.d/2)
    const ray=sample.sun.ray
    uniforms.shadowOn.value=ray?1:0
    if(ray) uniforms.sun.value.set(-ray.x,1,-ray.y).normalize()
    else uniforms.sun.value.set(0,1,0)
    renderer.render(scene,camera)
  }
  return {
    destroy(){
      yard?.geometry.dispose();desk?.geometry.dispose()
      shade?.geometry.dispose();shade?.material.dispose()
      shadow?.geometry.dispose();shadow?.material.dispose();material.dispose()
      renderer.dispose();renderer.forceContextLoss()
    },
    rebuild,orient,size,draw,point,get yaw(){return yaw},get tilt(){return tilt},
    reset(){zoom=1;offsetX=offsetY=0;orient(-25,41)},
    get stats(){return {triangles:renderer.info.render.triangles,calls:renderer.info.render.calls}}
  }
}
