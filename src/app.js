import { siteFrom, readPlan, blankLog, layoutOrigin } from './site.js'
import { analyze, indices, equals, checkpoint } from './study.js'
import { rankPlans } from './carry.js'
import { makeBoard,boardMarkup } from './stage.js'
import { answer, compareHTML, rankHTML, boundsHTML } from './decision.js'
import { t,esc,ico,btn,ib,by,language,swapLanguage,errorText,percent,route,top } from './ui.js'
import { save,filesHTML,yardsHTML,helpHTML } from './files.js'
import { fieldHTML, toggleObservation, downloadPaper } from './field.js'
import { activateEditor, editShell } from './editor.js'

const app=by('app')
let data={}, board=null, modal='', editor, ranking, previousFocus, changed=false
let clearNote=0
let actionOnConfirm=null,undoConfirm=null
const live=document.createElement('div')
live.setAttribute('role','status')
live.className='toast'
document.body.append(live)
const dialog=document.createElement('dialog')
dialog.setAttribute('aria-labelledby','dialog-title')
document.body.append(dialog)
const fileInput=document.createElement('input')
fileInput.type='file';fileInput.accept='.json,application/json';fileInput.hidden=true;document.body.append(fileInput)
const sceneActions=['ccw','cw','reset','three','desk','flat','play','moment','least']
function announce(msg){
  clearTimeout(clearNote);live.textContent=msg
  clearNote=setTimeout(()=>{live.textContent=''},2400)
}

function setSite(site,chosen,checks){
  const study=analyze(site)
  const plan=chosen|| (study.ok?indices(study.best):[0,0])
  const mode=equals(study.best,plan)?'best':equals(study.fixed,plan)?'fixed':'picked'
  const basis=siteFrom('coast')
  const origin=layoutOrigin(site)
  const art=origin==='coast'&&site.blocks.every((b,i)=>basis.blocks[i].h===b.h)&&
    basis.spots.every((p,i)=>site.spots[i]?.x===p.x&&site.spots[i]?.y===p.y)&&
    site.spots.length===3&&site.table.w===basis.table.w&&site.table.d===basis.table.d
  data={site,study,plan,mode,minute:checkpoint(site.breaks[0]),scenario:'low',
    checks:checks||blankLog(),flat:data.flat??false,example:!!origin,art}
}

function render(){
  board?.dispose()
  document.documentElement.lang=language
  document.title=t('Shadebell · Schoolyard shade planner','Shadebell · Sombra en el patio')
  app.innerHTML=`<header class="nav">
      <div class="brand">${EMBLEM}<div>Shadebell</div></div>
      <span class="subtitle">${t('Schoolyard shade planner','Sombra en el patio escolar')}</span>
      <nav aria-label="${t('Tools','Herramientas')}">
        ${btn('yards','yard',t('Yards','Patios'),'navbtn')}
        ${btn('files','files',t('Files','Archivos'),'navbtn')}
        ${ib('help','help',t('How it works','Cómo funciona'))}
        <button class="switch-lang" type="button" data-a="lang" aria-label="${t('Cambiar a español','Switch to English')}" lang="${t('es','en')}">${t('ES','EN')}</button>
      </nav>
    </header>
    <main>${boardMarkup(data.site,data.example)}
      <section aria-label="${t('Placement decision','Elección de lugar')}" id="answer">${answer(data)}</section>
    </main>
    <footer class="notes"><span>${t('Direct sunlight on the table only. Check your yard before using the plan.','Solo luz directa sobre la mesa. Comprueba el patio antes de usar el plano.')}</span>
      <button type="button" data-a="help">${t('Assumptions & limits','Supuestos y límites')} ${ico('right',16)}</button></footer>`
  board=makeBoard(data,announce)
}
function showDecision(){
  by('answer').innerHTML=answer(data)
  board.refresh()
}
function dismiss(focus=true){
  if(!dialog.open)return
  dialog.close()
  if(focus&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true})
  document.body.classList.remove('with-pop','printing')
  modal=''
  dialog.replaceChildren()
  editor=null;actionOnConfirm=null;undoConfirm=null;ranking=null
}
function showPanel(which,html){
  board.stop()
  clearTimeout(clearNote);live.textContent=''
  if(!dialog.open)previousFocus=document.activeElement
  modal=which
  dialog.className='pop pop-'+which
  dialog.innerHTML=html
  document.body.classList.add('with-pop')
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  by('dialog-title')?.focus({preventScroll:true})
}
function closePanel(){
  if(modal==='confirm'&&undoConfirm){undoConfirm();return}
  if(modal==='edit'&&editor?.hasChanges()) {
    confirmReplace(t('The new measurements will be lost. Return to the editor to keep working.','Se perderán las nuevas medidas. Vuelve al editor para seguir trabajando.'),()=>dismiss(),false)
    return
  }
  dismiss()
}
function confirmReplace(message,next,canSave=true) {
  if(dialog.open) {
    // Keep the real controls and their listeners. Back returns to the same
    // edited draft or ranking even after choosing to download a copy.
    const old=modal, where=document.activeElement, nodes=[...dialog.childNodes]
    const scrolling=[...dialog.querySelectorAll('.dialog-body,.rank-scroll,#fields,.editor')].map(x=>[x,x.scrollTop])
    undoConfirm=()=>{
      dialog.className='pop pop-'+old
      dialog.replaceChildren(...nodes)
      modal=old;actionOnConfirm=null;undoConfirm=null
      for(const [x,y] of scrolling)x.scrollTop=y
      if(where?.isConnected&&dialog.contains(where))where.focus({preventScroll:true})
      else by('dialog-title').focus({preventScroll:true})
    }
  }
  showPanel('confirm',`${top(canSave?t('Keep a copy first?','¿Quieres guardar una copia?'):t('Discard edits?','¿Descartar cambios?'))}
   <div class="dialog-body"><p>${message}</p>
    ${canSave?btn('save','save',t('Save current plan','Guardar plano actual'),'lite'):''}
    <p id="file-note" role="status"></p>
   </div>
   <footer class="dialog-foot">${btn('close',null,t('Go back','Volver'))}${btn('proceed',null,canSave?t('Continue','Continuar'):t('Discard','Descartar'),'primary')}</footer>`)
  actionOnConfirm=next
}
function recorded(){return data.checks.some(s=>s!=='?????')}
function updated(site,choice,marks,editNew=false,fromFile=false) {
  const revising=modal==='edit'
  function next(){
    dismiss(false)
    setSite(site,choice,marks)
    render()
    changed=revising
    window.scrollTo(0,0)
    if(editNew)edit()
    else{
      by('app').querySelector('.venue').focus({preventScroll:true})
      announce(fromFile?t('Opened saved plan.','Plano abierto.'):t('Updated the yard and recomputed both breaks.','Patio actualizado y recreos recalculados.'))
    }
  }
  if((changed&&!revising)||recorded()) confirmReplace(t('Continuing replaces the current yard and any observations. Save the current plan first if you need them.','Al continuar se sustituyen el patio y sus observaciones. Guarda el plano actual si quieres conservarlos.'),next)
  else next()
}
function choose(choice,mode,limit=data.site.limit){
  const same=choice[0]===data.plan[0]&&choice[1]===data.plan[1]
  function next(){
    const src=modal
    dismiss(false)
    if(data.site.limit!==limit){
      changed=true
      data.site.limit=limit
      data.study=analyze(data.site)
    }
    data.plan=choice;data.mode=mode
    if(!same)data.checks=blankLog()
    showDecision()
    const p=data.study.rows.low
    const fraction=Math.min(p[choice[0]].scores[0],p[choice[1]].scores[1])
    announce(route(...choice)+' · '+t('Lower break mean ','Recreo con menos sombra ')+percent(fraction))
    let target=document.querySelector(`[data-mode="${mode}"]`)
    if(!target)target=document.querySelector('.moment')
    if(target && (src || mode!=='picked')){
      target.focus({preventScroll:true})
      if(src && matchMedia('(max-width:980px)').matches)target.scrollIntoView({block:'nearest'})
    }
  }
  if(!same&&recorded())confirmReplace(t('A different pair clears the current field marks. Save the plan first to keep your visit.','Otro par borra las observaciones. Guarda el plano antes para conservar la visita.'),next)
  else next()
}

function edit(start='yard'){
  showPanel('edit',editShell())
  editor=activateEditor(data.site,site=>{
    if(JSON.stringify(data.site)===JSON.stringify(site)){dismiss();return}
    updated(site,null,null)
  },start)
}

function makeComparison(){
  if(!data.study.ok)return
  showPanel('compare',compareHTML(data))
  const input=by('walk'),container=by('ranking')
  const update=()=>{
    const limit=input.valueAsNumber
    const valid=Number.isFinite(limit)&&limit>=0&&limit<=200
    by('useChoice').disabled=!valid
    if(!valid) {
      ranking=null
      container.innerHTML=`<p class="warn" role="alert">${t('Enter a distance between 0 and 200 m.','Indica una distancia de 0 a 200 m.')}</p>`
      return
    }
    const sol=Object.fromEntries(['low','mid','high'].map(k=>[k,rankPlans(data.study.rows[k],limit,data.study.blocked)]))
    const r={...data.study,solutions:sol,...sol.low}
    const useOld=limit===data.site.limit&&r.all.some(p=>equals(p,data.plan))
    const preview=useOld?data.plan:indices(r.best)
    ranking={limit,r,preview}
    container.innerHTML=rankHTML(data.site,r,preview)
    const picked=container.querySelector('tr.on')
    if (picked && picked.offsetTop>picked.closest('.rank-scroll').clientHeight-50)
      picked.closest('.rank-scroll').scrollTop=Math.max(0,picked.offsetTop-60)
  }
  input.addEventListener('input',update)
  update()
}
function previewRow(el){
  if(!ranking)return
  ranking.preview=el.dataset.pair.split(',').map(Number)
  for(const tr of dialog.querySelectorAll('tr[data-pair]')){
    const sel=tr.dataset.pair===el.dataset.pair
    tr.classList.toggle('on',sel)
    tr.querySelector('button').setAttribute('aria-pressed',String(sel))
  }
  by('tolerance').innerHTML=boundsHTML(data.site,ranking.r,ranking.preview)
}
function saveAs(act){
  save(data,act)
  const msg=t('Download requested. Check your browser downloads.','Descarga solicitada. Revisa las descargas del navegador.')
  if(by('file-note'))by('file-note').textContent=msg
  else if(modal==='field') by('field-flash').textContent=msg
  else announce(msg)
}
function interact(el){
  const a=el.dataset.a,d=el.dataset,i=Number(d.i)
  if(a==='close'){closePanel();return}
  if(a==='proceed'){actionOnConfirm?.();return}
  if(modal==='edit'){editor.action(a,el);return}
  if(sceneActions.includes(a)){
    board.act(a,i)
    if(a==='moment' && el.classList.contains('moment') && matchMedia('(max-width:980px)').matches){
      by('stage').closest('.board').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
      by('clock').focus({preventScroll:true})
    }
    return
  }
  if(a==='option'&&data.study.ok){choose(indices(data.study[d.mode]),d.mode);return}
  if(a==='spot'){
    if(data.study.ok)choose([i,i],'picked')
    else {data.plan=[i,i];board.refresh()}
    return
  }
  if(a==='lang'){
    swapLanguage();render()
    document.querySelector('[data-a=lang]').focus({preventScroll:true})
  }
  if(a==='edit')edit()
  if(a==='yards')showPanel('yards',yardsHTML())
  if(a==='files')showPanel('files',filesHTML(data))
  if(a==='help')showPanel('help',helpHTML())
  if(a==='preset')updated(siteFrom(d.preset),null,null,d.preset==='empty')
  if(a==='open')fileInput.click()
  if(a==='save'||a==='csv')saveAs(a)
  if(a==='compare')makeComparison()
  if(a==='candidate')previewRow(el)
  if(a==='useChoice'&&ranking) {
    const {preview,r,limit}=ranking
    const mode=equals(r.best,preview)?'best':equals(r.fixed,preview)?'fixed':'picked'
    choose(preview,mode,limit)
  }
  if(a==='field'&&data.study.ok)showPanel('field',fieldHTML(data))
  if(a==='observed'){toggleObservation(data,+d.index,+d.k);changed=true;by('field-flash').textContent=''}
  if(a==='paper'){downloadPaper(data);by('field-flash').textContent=t('Offline field sheet requested.','Ficha sin conexión solicitada.')}
  if(a==='print'){
    document.body.classList.add('printing')
    window.print()
  }
}

fileInput.addEventListener('change',async()=>{
  const file=fileInput.files[0]
  if(!file)return
  fileInput.value=''
  try{
    if(file.size>40000)throw new RangeError('large')
    const {site,plan,checks}=readPlan(await file.text())
    const check=analyze(site)
    if(!check.ok&&checks.join('').replaceAll('?',''))throw new RangeError('format')
    updated(site,plan,checks,false,true)
  }catch(e){
    const msg=errorText(e instanceof RangeError?e.message:'format')
    const target=by('file-note')
    if(target)target.textContent=msg
    else announce(msg)
  }
})

document.addEventListener('click',e=>{
  const element=e.target.closest('button[data-a]')
  if(element&&!element.disabled){interact(element);return}
  const row=e.target.closest('tr[data-pair]')
  if(modal==='compare' && row)previewRow(row)
})
dialog.addEventListener('cancel',e=>{e.preventDefault();closePanel()})
window.addEventListener('afterprint',()=>document.body.classList.remove('printing'))
setSite(siteFrom(),null,null)
render()
