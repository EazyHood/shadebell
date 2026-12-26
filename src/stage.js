import { makeModel } from './model.js'
import { alphabet, utc, toHHMM } from './site.js'
import { placeIndex, frame, atBreak, checkpoint, thinnest } from './study.js'
import { placePins, overhead, planPoint, compass, closeUp } from './map.js'
import { esc, t, ico, btn, ib, num, fix, percent, day, times, by, clamp, slotName } from './ui.js'

export function boardMarkup(site, sample){
  const [b1,b2] = site.breaks
  return `<section class="board" aria-label="${t('Courtyard and local time','Patio y hora local')}">
    <header class="board-top">
      <div><button class="venue" data-a="yards">${esc(site.name)} ${ico('down',18)}</button>
      <div class="caption">${sample? t('Example','Ejemplo')+' · ':''}${esc(day(site.date))} · ${utc(site.offset)}</div></div>
      ${btn('edit','edit',t('Edit yard','Editar patio'),'lite')}
    </header>
    <div class="viewer">
      <div class="modelstage" id="stage">
        <canvas id="island" aria-hidden="true"></canvas>
        <div id="flat" hidden></div><svg id="guides" aria-hidden="true"></svg>
        <div id="pins">${site.spots.map((p,i)=>`<button type="button" class="flag" data-a="spot" data-i="${i}" title="${esc(t('Keep the table at ','Dejar la mesa en ')+alphabet[i]+' · '+p.name)}" aria-label="${esc(t('Keep the table at ','Dejar la mesa en ')+alphabet[i]+' · '+p.name)}">${alphabet[i]}</button>`).join('')}</div>
      </div>
      <div id="compass" class="needle"></div>
    </div>
    <div class="board-tools">
      <div class="viewmode" role="group" aria-label="${t('View','Vista')}">
        <button type="button" data-a="three" id="to3d">3D</button>
        <button type="button" data-a="desk" id="toDesk">${t('Table','Mesa')}</button>
        <button type="button" data-a="flat" id="toFlat">${t('Plan','Plano')}</button>
      </div>
      <span class="hint" id="sceneHint">${t('Pick a letter to stay there for both breaks.','Elige una letra para quedarte en ambos recreos.')}</span>
      <div class="rotation" id="orbit">
        ${ib('ccw','leftTurn',t('Rotate left','Girar a la izquierda'))}
        ${ib('reset','reset',t('Reset view','Restaurar vista'))}
        ${ib('cw','rightTurn',t('Rotate right','Girar a la derecha'))}
      </div>
      <div id="flatKey" hidden><span>${t('Top view','Vista superior')}</span></div>
    </div>
    <div class="time-box">
      <div class="clockbar">
        <button type="button" class="go" id="go" data-a="play" aria-label="${t('Play the day','Reproducir el día')}">${ico('play',23)}</button>
        <div><time id="now"></time><div id="timeinfo"></div></div>
        <div class="zoom" role="img" id="zoom"></div>
        <div class="instant"><strong id="fraction">—</strong><span id="what"></span></div>
      </div>
      <div class="scrub">
        <svg aria-hidden="true" viewBox="12 0 576 44" preserveAspectRatio="none" id="strip"></svg>
        <input type="range" min="${b1[0]}" max="${b2[1]-1}" step="1" id="clock" aria-label="${t('Local time','Hora local')}"/>
      </div>
      <div class="milestones">
        <button data-a="moment" data-i="0" type="button"><i></i>${times(b1)}</button>
        <button data-a="least" id="least" type="button" hidden></button>
        <button data-a="moment" data-i="1" type="button"><i></i>${times(b2)}</button>
      </div>
    </div>
  </section>`
}

function curve(site,study,chosen){
  const start=site.breaks[0][0], end=site.breaks[1][1], span=end-start-1
  const x=m=>12+(m-start)*576/span
  let cursor=0
  const bars=site.breaks.map(([a,b],i)=>{
    const base=`<rect x="${x(a)-3}" y="22" width="${x(b-1)-x(a)+6}" height="11" rx="3" fill="${study.ok?'#efb956':'#a3ada0'}"/>`
    if(!study.ok)return base
    const segs=[]
    for(let m=a;m<b;m++) {
      const shade=study.signals.low[cursor++][chosen[i]]
      const left=m===a?x(m)-3:x(m-.5)
      const right=m===b-1?x(m)+3:x(m+.5)
      if(shade)segs.push(`M${left} 33V${33-11*shade}H${right}V33Z`)
    }
    return base+`<path d="${segs.join('')}" fill="#287264"/>`
  }).join('')
  const ticks=[]
  const increment=span>600?60:span>180?30:span>50?10:5
  for(let m=Math.ceil(start/increment)*increment;m<end;m+=increment){
    ticks.push(`<path d="M${x(m)} 14v${m%60===0?19:8}" stroke="#697e6b" stroke-width="1.3"/>`)
  }
  return `<rect x="12" y="25" width="576" height="5" rx="2" fill="#d8d9c9"/>${ticks.join('')}${bars}`
}

export function makeBoard(data,announce) {
  const stage=by('stage'), clock=by('clock'), canvas=by('island'), flat=by('flat')
  const {site,study}=data
  const labels=[...by('pins').children]
  let minute=clamp(data.minute,site.breaks[0][0],site.breaks[1][1]-1)
  let model,plan=data.flat,detail=!!data.detail,broken=false,anim=0,play=0,started=0
  let nowFrame=frame(site,minute,data.scenario),off=false
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  const trip=()=>{if(broken||off)return;broken=true;queueMicrotask(()=>{
    if(off)return
    switchView(true)
    announce(t('3D is unavailable. The plan uses the same calculations.','Sin vista 3D. El plano usa los mismos cálculos.'))
  })}
  const [start,end]=[site.breaks[0][0],site.breaks[1][1]-1]
  let weakest
  function ribbon(){
    by('strip').innerHTML=curve(site,study,data.plan)
    weakest=thinnest(site,study,data.plan)
    const button=by('least')
    button.hidden=!weakest
    if(weakest){
      button.innerHTML=`${ico('sun',16)}<span>${t('Least shade','Menos sombra')}</span><b>${toHHMM(weakest.minute)}</b>`
      const info=t('Show the least shaded minute across both breaks','Mostrar el minuto con menos sombra de ambos recreos')
      button.title=info
      button.setAttribute('aria-label',info+' · '+toHHMM(weakest.minute)+' · '+percent(weakest.ratio))
    }
  }
  ribbon()
  function initModel(){
    if(model || broken)return
    try{
      model=makeModel(canvas,trip)
      if(!model)return trip()
      model.size(stage.clientWidth,stage.clientHeight)
      model.rebuild(site,data.scenario,data.art)
      model.orient(detail?data.dAngle??-16:data.angle??-25,detail?data.dTilt??50:data.tilt??41)
    }catch{trip()}
  }
  function draw(){
    if(off || !stage.clientWidth || !stage.clientHeight) return
    const w=stage.clientWidth,h=stage.clientHeight
    const which=data.plan[placeIndex(site,minute)]
    const theta=(plan?0:(model?.yaw||0))-site.heading
    let project
    if(!plan&&model&&!broken){
      try{
        model.size(w,h)
        model.rebuild(site,data.scenario,data.art)
        model.draw(nowFrame,site.spots[which],detail)
        if(detail){data.dAngle=model.yaw;data.dTilt=model.tilt}
        else{data.angle=model.yaw;data.tilt=model.tilt}
        project=(x,y,z)=>model.point(x,y,z)
      }catch{trip();return}
    } else {
      flat.innerHTML=overhead(site,{phase:nowFrame,selected:which})
      const map=planPoint(site,w*.92,h*.92)
      project=(x,y)=>map(x,y).map((v,i)=>v+.04*(i?h:w))
    }
    const points=site.spots.map((p,i)=>project(p.x,p.y,i===which?site.table.h+.05:0))
    by('compass').innerHTML=compass(theta,nowFrame.sun.az,!!nowFrame.sun.ray)
    by('compass').title=t('Sun bearing ','Rumbo solar ')+fix(nowFrame.sun.az)+'° · '+t('Elevation ','Elevación ')+fix(nowFrame.sun.alt)+'°'
    if(detail)return
    const badge=by('compass').getBoundingClientRect(),bounds=stage.getBoundingClientRect()
    const marks=placePins(points,w,h,labels[0].getBoundingClientRect().width||34,
      plan?{right:-100,bottom:-100}:{right:badge.right-bounds.left,bottom:badge.bottom-bounds.top})
    const links=[]
    labels.forEach((el,i)=>{
      const [x,y]=marks[i],[u,v]=points[i]
      el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`
      el.classList.toggle('here',i===which)
      el.setAttribute('aria-pressed',String(data.plan[0]===i&&data.plan[1]===i))
      links.push(`<g fill="none" stroke="#fff9de"><path d="M${x} ${y}L${u} ${v}" stroke-width="3.4"/><path d="M${x} ${y}L${u} ${v}" stroke="#193e35" stroke-width="1.6"/><circle cx="${u}" cy="${v}" r="3" stroke-width="1.6" fill="#173d34"/></g>`)
    })
    by('guides').innerHTML=links.join('')
  }
  function set(m){
    if(off)return
    minute=clamp(Math.round(m),start,end)
    data.minute=minute
    nowFrame=frame(site,minute,data.scenario)
    const si=atBreak(site,minute), spot=data.plan[placeIndex(site,minute)]
    const title=si<0?t('Between breaks','Entre recreos'):slotName(si)
    const reading=nowFrame.readings[spot]
    const active=reading.ratio!=null
    clock.value=String(minute)
    clock.setAttribute('aria-valuetext',`${toHHMM(minute)}, ${title}, ${alphabet[spot]}, ${active?percent(reading.ratio)+' '+t('shaded','en sombra'):t('low sun','sol bajo')}`)
    by('now').textContent=toHHMM(minute)
    by('timeinfo').textContent=title
    if(detail)by('sceneHint').textContent=alphabet[spot]+' · '+site.spots[spot].name+' · '+t('Blocks hidden, shadows kept','Bloques ocultos, sombras visibles')
    by('least').setAttribute('aria-current',String(weakest?.minute===minute))
    by('zoom').innerHTML=closeUp(reading)
    by('zoom').setAttribute('aria-label',t('Top view. Stripes show shade, yellow shows direct sun.','Vista en planta. Las rayas indican sombra y el amarillo indica sol.'))
    by('fraction').textContent=active?percent(reading.ratio):'—'
    by('what').textContent=active?t('Shade now · ','Sombra ahora · ')+alphabet[spot]:t('Low sun','Sol bajo')
    for(const el of document.querySelectorAll('[data-a=moment]'))el.setAttribute('aria-current',String(+el.dataset.i===si))
    draw()
  }
  function switchView(top,desk=false){
    cancelAnimationFrame(anim)
    if(!top)initModel()
    plan=top||broken
    detail=desk&&!plan
    data.detail=detail
    data.flat=plan
    canvas.hidden=plan;flat.hidden=!plan
    by('to3d').disabled=broken
    by('toDesk').disabled=broken
    by('toDesk').setAttribute('aria-pressed',String(detail))
    by('pins').hidden=detail
    by('guides').style.display=detail?'none':''
    by('to3d').setAttribute('aria-pressed',String(!plan&&!detail))
    if(!plan)model.orient(detail?data.dAngle??-16:data.angle??-25,detail?data.dTilt??50:data.tilt??41)
    by('toFlat').setAttribute('aria-pressed',String(plan))
    by('orbit').hidden=plan
    by('flatKey').hidden=!plan
    ;(plan?by('flatKey'):stage.parentElement).append(by('compass'))
    stage.classList.toggle('in-plan',plan)
    const hint=by('sceneHint')
    hint.textContent=t('Pick a letter to stay there for both breaks.','Elige una letra para quedarte en ambos recreos.')
    if(broken)hint.textContent=t('Plan view · 3D needs WebGL 2','Vista en plano · 3D requiere WebGL 2')
    set(minute)
  }
  function stop(){
    if(off)return
    cancelAnimationFrame(play);play=0
    by('go').innerHTML=ico('play',23)
    by('go').setAttribute('aria-label',t('Play the day','Reproducir el día'))
  }
  function toggle(){
    if(play){stop();return}
    if(minute>=end)set(start)
    const from=minute
    started=performance.now()
    by('go').innerHTML=ico('pause',22)
    by('go').setAttribute('aria-label',t('Pause','Pausa'))
    const tick=stamp=>{
      const elapsed=Math.max(0,stamp-started)
      const step=from+Math.floor(elapsed*(end-start)/18000)
      if(step!==minute)set(step)
      if(minute>=end||document.hidden){stop();return}
      play=requestAnimationFrame(tick)
    }
    play=requestAnimationFrame(tick)
  }
  function rotate(d){
    if(!model || plan)return
    cancelAnimationFrame(anim)
    const a=model.yaw,t0=model.tilt
    const delta=d||((((detail?-16:-25)-a)%360+540)%360-180)
    const st=performance.now()
    const move=ms=>{
      if(off)return
      const progress=reduced()?1:clamp((ms-st)/385,0,1)
      const blend=progress*progress*(3-2*progress)
      model.orient(a+delta*blend,d?t0:t0+((detail?50:41)-t0)*blend)
      draw()
      if(progress<1) anim=requestAnimationFrame(move)
    }
    anim=requestAnimationFrame(move)
  }
  let drag=null
  stage.addEventListener('pointerdown',e=>{
    if(plan||!model||e.button!==0||e.target.closest('button'))return
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,start:model.yaw,tilt:model.tilt}
    stage.setPointerCapture(e.pointerId)
    cancelAnimationFrame(anim)
  })
  stage.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id || plan)return
    const n=(e.clientX-drag.x)*.33
    const v=(e.clientY-drag.y)*.18
    model.orient(drag.start-n,drag.tilt+v)
    draw()
  })
  stage.addEventListener('lostpointercapture',()=>drag=null)
  clock.addEventListener('input',()=>{stop();set(Number(clock.value))})
  const observer=new ResizeObserver(()=>draw())
  observer.observe(stage)
  switchView(plan,detail)
  const hide=()=>{if(document.hidden) stop()}
  document.addEventListener('visibilitychange',hide)
  return {
    act(action,i){
      if(action==='play')toggle()
      if(action==='least'&&weakest){stop();set(weakest.minute)}
      if(action==='moment'){stop();set(checkpoint(site.breaks[i]))}
      if(action==='three'||action==='flat'||action==='desk')switchView(action==='flat',action==='desk')
      if(action==='cw'||action==='ccw'||action==='reset')rotate(action==='cw'?38:action==='ccw'?-38:0)
    },
    stop,
    refresh(){stop();ribbon();set(minute)},
    dispose(){
      stop();off=true;cancelAnimationFrame(anim);observer.disconnect()
      document.removeEventListener('visibilitychange',hide);model?.destroy()
    }
  }
}
