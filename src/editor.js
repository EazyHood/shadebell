import {
  alphabet, toHHMM, parseHHMM, issues, inSite, tableAt, maxBlocks, maxSpots, utc,
  findSpace, round2
} from './site.js'
import { overhead } from './map.js'
import { esc,t,ico,ib,btn,by,top,num,clamp,errorText } from './ui.js'

const nameOf = tab=>({
  yard:t('Place & time','Lugar y hora'),
  spot:t('Spots','Lugares'),
  block:t('Blocks','Bloques'),
  table:t('Table & move','Mesa y traslado')
})[tab]
const pageFor = code=>({
  block:'block', spot:'spot',hit:'spot',out:'spot',same:'spot',table:'table',limits:'table'
})[code.split(':')[0]]||'yard'
const get=(root,path)=>path.split('.').reduce((a,k)=>a[k],root)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const unit=t0=>t0+' (m)'

export function editShell() {
  return `${top(t('Edit courtyard','Editar patio'))}
    <div class="editor" id="editor">
      <div class="edit-graphic">
        <div class="map-top"><strong id="map-label"></strong>${btn('undo','back',t('Undo','Deshacer'),'plain','id="undo" disabled')}</div>
        <div class="edit-map" id="draft-map"></div>
        <p class="caption" id="map-key"></p>
      </div>
      <div class="edit-list">
        <div class="edit-tabs" role="group" aria-label="${t('Edit section','Sección')}">
          ${['yard','spot','block','table'].map(k=>`<button type="button" data-a="section" data-tab="${k}">${nameOf(k)}</button>`).join('')}
        </div>
        <div id="fields"></div>
      </div>
    </div>
    <p id="error" role="alert" tabindex="-1" hidden></p>
    <footer class="dialog-foot">${btn('close',null,t('Cancel','Cancelar'))}${btn('apply','check',t('Compare breaks','Comparar recreos'),'primary')}</footer>`
}

function input(s,path,label,kind='number',attr='') {
  const raw=get(s,path)
  const value=kind==='time' ? Number.isFinite(raw)?toHHMM(raw):'' : typeof raw==='number'&&!Number.isFinite(raw)?'':raw
  return `<label><span>${label}</span><input type="${kind}" value="${esc(value)}" data-path="${path}" ${kind==='number'?'step="any" inputmode="decimal"':''} ${attr} required autocomplete="off"></label>`
}
function signedInput(s,key,label) {
  const alt=key==='lat'?t('Reverse latitude sign','Cambiar signo de latitud'):t('Reverse longitude sign','Cambiar signo de longitud')
  return `<div class="axis-field">${input(s,key,label)}<button type="button" aria-label="${alt}" title="${alt}" data-a="sign" data-axis="${key}">±</button></div>`
}
function yardFields(s) {
  const offsets=Array.from({length:105},(_,i)=>i*15-720)
  return `<div class="two">
    ${input(s,'name',t('Place name','Nombre'),'text','maxlength="36"')}
    ${input(s,'date',t('Date','Fecha'),'date','min="2000-01-01" max="2099-12-31"')}
    ${signedInput(s,'lat',t('Latitude °','Latitud °'))}
    ${signedInput(s,'lon',t('Longitude °','Longitud °'))}
    <label>${t('Offset on that date','Desfase de ese día')}<select data-path="offset">${offsets.map(n=>`<option value="${n}" ${n===s.offset?'selected':''}>${utc(n)}</option>`).join('')}</select></label>
    ${input(s,'heading',t('Grid bearing °','Rumbo del plano °'))}
    </div><p class="caption">${t('South and west are negative. Enter the angle of grid up from true north, clockwise. Use 0° for north. Check daylight saving for this date.','Sur y oeste son negativos. Mide el rumbo de la parte superior desde el norte real, en sentido horario. Usa 0° para norte. Confirma el horario de verano de la fecha.')}</p>
    <div class="two">
      ${[0,1].map(i=>`${input(s,'breaks.'+i+'.0',t('Break '+(i+1)+' starts','Inicio '+(i+1)),'time')}
      ${input(s,'breaks.'+i+'.1',t('Break '+(i+1)+' ends','Final '+(i+1)),'time')}`).join('')}
    </div>
    <p class="caption">${t('Use local times, 1–180 minutes per break and a gap between them.','Usa hora local, de 1 a 180 min por recreo y un intervalo entre ambos.')}</p>
    <div class="two">
      ${input(s,'width',unit(t('Yard width','Ancho del patio')))}
      ${input(s,'depth',unit(t('Yard depth','Fondo del patio')))}
    </div>
    <p class="caption">${t('4–100 m each. Start with an empty yard from the site menu to sketch a new layout.','De 4 a 100 m por lado. Puedes empezar con un patio vacío desde el menú del lugar.')}</p>`
}

function tableFields(s) {
  return `<h3>${t('One reading table','Una mesa de lectura')}</h3>
    <p class="caption">${t('Width follows X, depth follows Y. The horizontal top keeps the same orientation at every spot.','El ancho sigue el eje X y el fondo el eje Y. La superficie horizontal mantiene la orientación en cada lugar.')}</p>
    <div class="two">
      ${input(s,'table.w',unit(t('Width','Ancho')))}
      ${input(s,'table.d',unit(t('Depth','Fondo')))}
      ${input(s,'table.h',unit(t('Height','Altura')))}
    </div>
    <p class="caption">${t('Width and depth 0.3–8 m. Height 0–2 m, with zero for ground level.','Ancho y fondo de 0,3 a 8 m. Altura de 0 a 2 m. Cero corresponde al suelo.')}</p>
    <h3>${t('Between breaks','Entre recreos')}</h3>
    ${input(s,'limit',unit(t('Maximum center distance','Distancia máxima entre centros')))}
    <p class="caption">${t('Choose 0–200 m. Zero keeps the table fixed. Check the route, permissions and travel time before moving.','Elige de 0 a 200 m. Cero deja la mesa fija. Comprueba la ruta, los permisos y el tiempo antes de moverla.')}</p>
    ${input(s,'margin',unit(t('Block height margin ±','Margen de altura de bloques ±')))}
    <p class="caption">${t('Set 0–5 m for every block. The planner ranks spots using the shortest possible blocks, with a minimum height of zero.','Usa de 0 a 5 m para todos los bloques. Se ordenan los lugares usando la menor altura posible de los bloques, con un mínimo de cero.')}</p>`
}

function objectFields(s,tab,i) {
  const spot=tab==='spot',array=spot?s.spots:s.blocks
  const path=tab+'s.'+i+'.'
  const title=spot?t('Table center','Centro de la mesa'):t('Upper left of block','Esquina superior izquierda')
  const max=spot?maxSpots:maxBlocks
  const intro=spot?t('Use approved locations only. Alternatives may overlap. Change the table size under Table & move.','Usa solo lugares permitidos. Las alternativas pueden superponerse. Ajusta el tamaño en Mesa y traslado.'):
    t('Use opaque rectangles from the ground up. Join several to model a corner. Trees, windows and overhangs need a field check.','Usa rectángulos opacos desde el suelo. Combínalos para formar esquinas. Revisa árboles, ventanas y aleros en el patio.')
  return `<div class="obj-bar"><b>${array.length} / ${max}</b>
    ${btn('add','plus',spot?t('Add spot','Añadir lugar'):t('Add block','Añadir bloque'),'lite',array.length>=max?'disabled':'')}</div>
    <div class="obj-pick">${array.map((item,k)=>`<button data-a="selectObj" data-i="${k}" aria-pressed="${i===k}" type="button">${spot?alphabet[k]:k+1}</button>`).join('')}</div>
    ${array.length?`<div class="obj-bar"><h3>${title} ${spot?alphabet[i]:i+1}</h3>
      ${ib('remove','trash',spot?t('Remove this spot','Quitar lugar'):t('Remove this block','Quitar bloque'),spot&&array.length===1?'disabled':'')}</div>
      ${spot?input(s,path+'name',t('Spot name','Nombre del lugar'),'text','maxlength="18"'):''}
      <div class="two">
        ${input(s,path+'x','X (m)')}${input(s,path+'y','Y (m)')}
        ${spot?'':`
          ${input(s,path+'w',unit(t('Width','Ancho')))}
          ${input(s,path+'d',unit(t('Depth','Fondo')))}
          ${input(s,path+'h',unit(t('Height','Altura')))}`}
      </div>`:''}
    <p class="caption">${intro}</p>
    <p class="caption">${t('Drag an item on the drawing or edit the coordinates. New items go into a free part of the yard.','Arrastra un elemento del plano o edita las coordenadas. Los nuevos se sitúan en una zona libre.')}</p>`
}

export function activateEditor(source,apply,initial='yard') {
  let draft=structuredClone(source), tab=initial, active={spot:0,block:0}
  let drag=null, before=null
  const editor=by('editor'),fields=by('fields'),map=by('draft-map'),undo=[]
  function note(message) {
    by('error').textContent=message
    by('error').hidden=!message
  }
  function save(old) {
    if(!old || same(old,draft))return
    undo.push(old)
    if(undo.length>40)undo.shift()
    by('undo').disabled=false
  }
  function paint(){
    const errors=issues(draft)
    const label=by('map-label')
    const unsafe=errors.some(k=>/^(size|block:|spot:|table$|format|count)/.test(k)) ||
      ![draft.width,draft.depth,draft.table.w,draft.table.d,...draft.blocks.flatMap(b=>[b.x,b.y,b.w,b.d]),
        ...draft.spots.flatMap(p=>[p.x,p.y])].every(v=>Number.isFinite(v)&&Math.abs(v)<=100) ||
      draft.width<4 || draft.depth<4 || draft.table.w<.3 || draft.table.d<.3 ||
      draft.blocks.some(b=>b.w<.1||b.d<.1)
    note(errors.length?errorText(errors[0]):'')
    label.textContent=unsafe?t('Check dimensions','Revisa dimensiones'):`${num(draft.width)} × ${num(draft.depth)} m`
    if (unsafe) {
      map.classList.add('frozen')
      by('map-key').textContent=t('Finish the fields to refresh the drawing.','Completa los datos para actualizar el plano.')
      return
    }
    const size=Math.max(draft.width,draft.depth)
    by('map-key').textContent=t('Origin at top left · X right · Y down · Grid ','Origen arriba a la izquierda · X derecha · Y abajo · Cuadrícula ')+(size>48?5:size>25?2:1)+' m'
    map.classList.remove('frozen')
    map.innerHTML=overhead(draft,{focus:{kind:tab,i:active[tab]},labels:true,id:'draft',edit:true})
  }
  function makeFields() {
    before=null
    for(const el of editor.querySelectorAll('[data-tab]'))el.setAttribute('aria-pressed',String(el.dataset.tab===tab))
    fields.innerHTML=tab==='yard'?yardFields(draft):tab==='table'?tableFields(draft):objectFields(draft,tab,active[tab])
    fields.scrollTop=0
  }
  function switchTo(k,i){
    tab=k
    if(i!=null&&k in active)active[k]=clamp(i,0,Math.max(0,draft[k+'s'].length-1))
    makeFields()
    paint()
  }
  function pick(id){
    const el=fields.querySelector(`[data-path="${id}"]`)
    el?.focus()
  }
  fields.addEventListener('focusin',e=>{
    if(e.target.dataset.path)before=structuredClone(draft)
  })
  fields.addEventListener('focusout',e=>{if(e.target.dataset.path){save(before);before=null}})
  fields.addEventListener('input',e=>{
    const el=e.target,id=el.dataset.path
    if(!id)return
    const keys=id.split('.'), key=keys.pop()
    const obj=keys.length?get(draft,keys.join('.')):draft
    obj[key]=el.type==='time'?parseHHMM(el.value):el.type==='number'?el.valueAsNumber:
      el.tagName==='SELECT'?Number(el.value):el.value.trim()
    paint()
  })
  function action(act,el){
    if(act==='sign'){
      const axis=el.dataset.axis
      if(Number.isFinite(draft[axis])&&draft[axis]!==0){
        const old=structuredClone(draft)
        draft[axis]*=-1
        fields.querySelector(`[data-path="${axis}"]`).value=String(draft[axis])
        save(old)
        paint()
      }
      pick(axis)
      return
    }
    if(act==='section'){
      const list=editor.querySelector('.edit-list')
      const dy=list.getBoundingClientRect().top-editor.getBoundingClientRect().top
      if(dy<0)editor.scrollTop+=dy
      switchTo(el.dataset.tab)
      return
    }
    if(act==='selectObj'){switchTo(tab,+el.dataset.i);pick(tab+'s.'+active[tab]+(tab==='spot'?'.name':'.x'));return}
    if(act==='add'){
      if(issues(draft).length){by('error').focus();return}
      const collection=draft[tab+'s']
      if(collection.length>=(tab==='spot'?maxSpots:maxBlocks))return
      const item=findSpace(draft,tab)
      if(!item){note(errorText('space'));return}
      const old=structuredClone(draft)
      collection.push(item);save(old);switchTo(tab,collection.length-1)
      pick(tab+'s.'+active[tab]+(tab==='spot'?'.name':'.x'))
    }
    if(act==='remove'){
      const collection=draft[tab+'s']
      if(!collection || (tab==='spot' && collection.length===1))return
      const old=structuredClone(draft)
      collection.splice(active[tab],1);save(old);switchTo(tab,active[tab])
      fields.querySelector('[data-a=add]')?.focus()
    }
    if(act==='undo'&&undo.length){
      draft=undo.pop()
      active.spot=clamp(active.spot,0,draft.spots.length-1)
      active.block=clamp(active.block,0,Math.max(0,draft.blocks.length-1))
      by('undo').disabled=!undo.length
      switchTo(tab)
    }
    if(act==='apply'){
      const [error]=issues(draft)
      if(error){
        switchTo(pageFor(error),error.includes(':')?Number(error.split(':')[1]):0)
        by('error').focus()
        return
      }
      apply(structuredClone(draft))
    }
  }
  function localPoint(e) {
    const svg=map.querySelector('svg')
    const p=new DOMPoint(e.clientX,e.clientY)
    const matrix=svg?.getScreenCTM()
    return matrix?p.matrixTransform(matrix.inverse()):null
  }
  map.addEventListener('pointerdown',e=>{
    const part=e.target.closest('[data-grip]')
    if(!part||drag||e.button!==0||map.classList.contains('frozen'))return
    e.preventDefault()
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
    const p=localPoint(e)
    if(!p)return
    const [kind,index]=part.dataset.grip.split(':')
    const target=draft[kind+'s'][Number(index)]
    drag={kind,i:+index,id:e.pointerId,dx:target.x-p.x,dy:target.y-p.y,start:structuredClone(draft)}
    map.setPointerCapture(e.pointerId)
    switchTo(kind,+index)
  })
  map.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId)return
    const pos=localPoint(e)
    if(!pos)return
    const obj=draft[drag.kind+'s'][drag.i]
    const spot=drag.kind==='spot'
    const minx=spot?draft.table.w/2:0, miny=spot?draft.table.d/2:0
    const maxx=draft.width-(spot?minx:obj.w), maxy=draft.depth-(spot?miny:obj.d)
    if(minx>maxx || miny>maxy)return
    obj.x=clamp(round2(pos.x+drag.dx),minx,maxx)
    obj.y=clamp(round2(pos.y+drag.dy),miny,maxy)
    for(const k of ['x','y'])fields.querySelector(`[data-path="${drag.kind}s.${drag.i}.${k}"]`).value=obj[k]
    paint()
  })
  map.addEventListener('pointercancel',()=>{
    if(drag){draft=drag.start;drag=null;switchTo(tab)}
  })
  map.addEventListener('lostpointercapture',()=>{if(drag){save(drag.start);drag=null}})
  switchTo(tab)
  return {action,hasChanges:()=>!same(draft,source)}
}
