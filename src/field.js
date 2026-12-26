import { utc, alphabet, toHHMM } from './site.js'
import { countChecks, markReadings, frame, evaluatePlan, reconcile, thinnest } from './study.js'
import { overhead } from './map.js'
import { t, language, esc, ico, btn, day, times, num, measure, slotName, percent, fix, by, top, download } from './ui.js'

export function meaning(code) {
  return ({d:t('Shade','Sombra'),s:t('Sun','Sol'),'?':t('Unmarked','Sin anotar')})[code]
}
export function summaryCheck(measures,checks) {
  const n=countChecks(measures,checks)
  if(!n.noted) return t('No observations recorded. Predictions use the entered heights.','Sin observaciones. Las predicciones usan las alturas indicadas.')
  const str=t(`${n.noted}/10 recorded · ${n.match} ${n.match===1?'match':'matches'} at entered heights.`,
    `${n.noted}/10 anotados · ${n.match} ${n.match===1?'coincidencia':'coincidencias'} con las alturas indicadas.`)
  const result=reconcile(measures,checks)
  if(result.possible)return str+t(' A single set of heights in range could explain all marks.',' Un mismo conjunto de alturas dentro del margen podría explicar todas las marcas.')
  const issue=n.outside?t(` ${n.outside} outside the height range individually.`,` ${n.outside} fuera del margen por separado.`):
    t(' Each mark fits separately, but no set of heights in range fits them together.',' Cada punto es posible por separado, pero ningún conjunto de alturas dentro del margen explica todos a la vez.')
  return str+issue+t(' Recheck the clock, layout and missing obstacles.',' Revisa la hora, el plano y los obstáculos omitidos.')
}

export function fieldData({site,plan}) {
  return [0,1].map(i=>markReadings(site,plan,i))
}
function drawMarks(m,i,checks,interactive) {
  const header=`<div class="observation obs-head"><b>${t('Mark','Punto')}</b><b>${t('Expected','Previsto')}</b><b>${t('Observed','Observado')}</b></div>`
  return header+m.marks.map((p,k)=>{
    const code=checks[i][k]
    const short=meaning(code)
    const label=t(`Break ${i+1}, mark ${k+1}. Observed ${short}. Change observation.`,`Recreo ${i+1}, punto ${k+1}. ${short}. Cambiar observación.`)
    const control=interactive?
      `<button type="button" data-a="observed" data-index="${i}" data-k="${k}" class="mark ${code==='?'?'blank':code}" aria-label="${label}">${code==='?'?t('Record','Anotar'):short} ${ico(code==='?'?'plus':'reset',14)}</button>`:
      `<span class="writing">${code==='?'?'':short}</span>`
    return `<div class="observation"><b>${k+1}</b><span>${meaning(p.code)}${p.uncertain?' *':''}</span>${control}</div>`
  }).join('')
}
export function sheetPaper(data,interactive){
  const {site,study,checks,plan}=data
  const {w,d,h}=site.table
  const measures=fieldData(data),chosen=evaluatePlan(study,plan)
  const text=check=>check?' · '+t('Example layout','Plano de ejemplo'):''
  return `<article class="sheet-paper">
   <div class="paper-title"><h3>${esc(site.name)}</h3><strong>Shadebell</strong></div>
   <p class="detail">${day(site.date)} · ${utc(site.offset)}${text(data.example)} · ${t('Grid up','Arriba')} ${num(site.heading)}° ${t('from true north, clockwise','desde el norte real, sentido horario')}</p>
   <div class="site-meta">
     <span>${t('Yard','Patio')} <b>${measure(site.width)} × ${measure(site.depth)} m</b></span>
     <span>${t('Table','Mesa')} <b>${measure(w)} × ${measure(d)} × ${measure(h)} m</b></span>
     <span>${t('Center distance','Entre centros')} <b>${num(chosen.dist,3)} m</b></span>
   </div>
   <p class="detail">${t('Measure from the upper left, X right and Y down. Allow time between breaks and check the actual path.','Mide desde arriba a la izquierda. X a la derecha e Y hacia abajo. Reserva tiempo entre recreos y comprueba el trayecto real.')}</p>
   <div class="paper-grid">
      ${measures.map((m,i)=>{
       const p=site.spots[plan[i]], f=frame(site,m.minute,'mid')
       const ray=m.sun.ray,least=thinnest(site,study,plan,i)
       return `<section>
        <h4>${slotName(i)} · ${times(site.breaks[i])}</h4>
        <p class="target"><b>${alphabet[plan[i]]} · ${esc(p.name)}</b> <span>X ${measure(p.x)} m · Y ${measure(p.y)} m</span></p>
        <div class="sheet-map">${overhead(site,{phase:f,selected:plan[i],activeOnly:true,labels:true,id:'field-'+i})}</div>
        <p class="detail">${t('Lower estimate for this break','Cota inferior del recreo')} · <b>${percent(chosen.scores[i])}</b></p>
        <p class="detail">${t('Least shade','Menos sombra')} · ${toHHMM(least.minute)}:30 · <b>${percent(least.ratio)}</b></p>
        <div class="inspection">
          <div><h5>${t('Check at','Verificar a las')}</h5><strong>${toHHMM(m.minute)}:30</strong></div>
          <div class="dots" aria-hidden="true">${m.marks.map((p,k)=>`<b style="left:${p.u*100}%;top:${p.v*100}%">${k+1}</b>`).join('')}</div>
        </div>
        <div class="marks" id="marks-${i}">${drawMarks(m,i,checks,interactive)}</div>
        <p class="detail pole">${t('A vertical 1 m stick casts','Una vara vertical de 1 m proyecta')} <b>${fix(Math.hypot(ray.x,ray.y),2)} m</b> ${t('at bearing','con rumbo')} ${num((m.sun.az+180)%360,1)}°.</p>
       </section>`
      }).join('')}
   </div>
   <p class="instructions">${t('Align table width with the X axis of the plan. Check the four points 12% in from each edge and the center. Read across the top, then center, then across the bottom. Leave uncertain observations blank.','Alinea el ancho de la mesa con el eje X. Comprueba los cuatro puntos al 12 % de los bordes y el centro. Lee de izquierda a derecha arriba, centro y abajo. Deja en blanco las observaciones dudosas.')}</p>
   <p class="detail">* ${t('A prediction can flip within the height margin','La predicción puede cambiar dentro del margen de altura')} (±${num(site.margin)} m). ${t('The maps and marks use entered heights. The break averages use the lowest heights. Five marks check one moment and cannot establish the average.','Mapas y puntos usan las alturas indicadas. Las medias usan las menores. Cinco puntos en un instante no determinan la media.')}</p>
   <p id="obs-summary" class="${reconcile(measures,checks).possible?'':'conflict'}" role="status">${summaryCheck(measures,checks)}</p>
   <p class="detail paper-end">${t('Model of direct light on a level tabletop. Check site conditions. Clouds, trees, heat and UV are outside the model.','Modelo de luz directa en mesa horizontal. Comprueba el patio. No incluye nubes, árboles, calor ni radiación UV.')}</p>
  </article>`
}

export function fieldHTML(data){
  return `${top(t('Field sheet','Ficha de campo'))}<div class="dialog-body field-body">
    <p class="intro">${t('At the listed local times, tap each observation to cycle through shade, sun and blank. Save a plan to keep editable marks.','A la hora local de cada control, pulsa para alternar entre sombra, sol y sin marcar. Guarda el plano para conservar los datos editables.')}</p>
    ${sheetPaper(data,true)}
  </div>
  <div id="field-flash" role="status"></div><footer class="dialog-foot paper-tools">
    ${btn('save','save',t('Save plan','Guardar plano'),'lite')}
    ${btn('paper','paper',t('Offline sheet','Ficha sin red'),'lite')}
    ${btn('print','print',t('Print','Imprimir'),'primary')}
  </footer>`
}
export function toggleObservation(data,i,k){
  const obs=data.checks[i].split('')
  obs[k]=({'?':'d',d:'s',s:'?'})[obs[k]]
  data.checks[i]=obs.join('')
  const measures=fieldData(data)
  by('marks-'+i).innerHTML=drawMarks(measures[i],i,data.checks,true)
  by('marks-'+i).querySelector(`[data-k="${k}"]`).focus({preventScroll:true})
  by('obs-summary').textContent=summaryCheck(measures,data.checks)
  by('obs-summary').classList.toggle('conflict',!reconcile(measures,data.checks).possible)
}

export function downloadPaper(data){
  const style=document.querySelector('head style').textContent
  const name=t('Field sheet','Ficha de campo')
  const body=sheetPaper(data,false)
  const text=`<!doctype html><html lang="${language}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'">
    <title>Shadebell · ${name} · ${esc(data.site.name)}</title><style>${style}</style>
    <body class="standalone">${body}</body></html>`
  download(text,`shadebell-${data.site.date}-${t('field','campo')}.html`,'text/html;charset=utf-8')
}
