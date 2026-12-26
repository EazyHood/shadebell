import { alphabet, toHHMM } from './site.js'
import { indices, equals, evaluatePlan, bounds } from './study.js'
import { t, esc, ico, btn, ib, percent, num, measure, fix, times, briefLocation, route, siteTag, top, by } from './ui.js'

export function lowerLabel(site){
  return site.margin>0 ?
    t(`With blocks ${measure(site.margin)} m shorter`,`Con bloques ${measure(site.margin)} m más bajos`):
    t('At entered block heights','Con las alturas indicadas')
}
export const optionName=key=>({
  low:t('Shorter','Menor'), mid:t('Entered','Indicada'),high:t('Taller','Mayor')
})[key]
export const stopped=study=>t(
  `The Sun is below 5° at ${toHHMM(study.firstInvalid)}. ${study.invalid} of ${study.records.length} minutes cannot be scored. Check the date, position, UTC offset and break times.`,
  `A las ${toHHMM(study.firstInvalid)} el sol está por debajo de 5°. No se pueden evaluar ${study.invalid} de ${study.records.length} minutos. Revisa la fecha, las coordenadas, el desfase UTC y los recreos.`)
export const summary=(site,p)=>p.a===p.b?
  t(`Stay at ${alphabet[p.a]} for both breaks.`,`Deja la mesa en ${alphabet[p.a]} para ambos recreos.`):
  t(`Straight move · ${num(p.dist,3)} m between centers.`,`En línea recta · ${num(p.dist,3)} m entre centros.`)
function motionText(site,study,p){
  if(p.a===p.b){
    if (study.all.length===1)return t('Only one placement is available.','Solo hay una ubicación disponible.')
    if (equals(study.best,indices(p))){
      if (study.all.length===site.spots.length)return t('No straight move fits the layout and limit.','Ningún traslado recto cabe con este límite y plano.')
      return t('Moving does not improve this plan.','Mover la mesa no mejora este plan.')
    }
    return t(`Both breaks at ${alphabet[p.a]}.`,`Ambos recreos en ${alphabet[p.a]}.`)
  }
  return summary(site,p)
}

export function answer(data){
  const {site,study:r,plan,mode,scenario}=data
  if(!r.ok)return `<div class="blocked">${ico('alert',40)}<h1>${t('Too little sun to compare','Sol demasiado bajo')}</h1>
    <p>${stopped(r)}</p>${btn('edit','edit',t('Check site and hours','Revisar datos y horas'),'primary')}</div>`
  const score=evaluatePlan(r,plan)
  const custom=mode==='picked',noResult=r.best.mean<1e-9
  const tie=score.a!==score.b&&Math.round(score.worst*1e9)===Math.round(r.fixed.worst*1e9)
  const planButton=(key,p,label)=>`<button class="planbtn" type="button" data-a="option" data-mode="${key}" aria-pressed="${mode===key}">
    <span>${label}</span><strong>${percent(p.worst)}</strong>
    ${mode===key?ico('check',16):''}
  </button>`
  return `<div class="slip">
    <h1>${t('Where should the reading table go?','¿Dónde ponemos la mesa de lectura?')}</h1>
    <div class="choices" role="group" aria-label="${t('Optimize for the break with less shade','Optimizar el recreo con menos sombra')}">
      ${planButton('fixed',r.fixed,t('Best fixed spot','Mejor lugar fijo'))}
      ${planButton('best',r.best,t('Up to one move','Hasta un traslado'))}
    </div>
    <p class="basis">${t('Average table shade in the less shaded break.','Sombra media sobre la mesa en el recreo con menos sombra.')}</p>
    <div class="pair" aria-label="${t('Selected plan','Plan elegido')}">
      ${plan.map((n,i)=>`<button type="button" class="moment" data-a="moment" data-i="${i}" aria-current="${data.minute>=site.breaks[i][0]&&data.minute<site.breaks[i][1]}">
        ${siteTag(n)}
        <span class="break"><span>${times(site.breaks[i])}</span><strong>${briefLocation(site,n)}</strong></span>
        <span class="amount">${percent(score.scores[i])}<span class="bar"><i style="width:${score.scores[i]*100}%"></i></span></span>
      </button>`).join('')}
    </div>
    <div class="decision">
      <p>${ico(score.a===score.b?'pin':'move',18)}<strong>${motionText(site,r,score)}</strong></p>
      ${score.a!==score.b?`<p class="small">${t('Check the path and time before moving.','Comprueba el trayecto y el tiempo antes de moverla.')}</p>`:''}
      ${custom?`<p class="small">${t('Selected minimum','Mínimo elegido')} · ${percent(score.worst)}</p>`:''}
      ${noResult?`<p class="warn">${t('No shade at these heights. Check for other obstructions or try other spots.','No hay sombra con estas alturas. Revisa los obstáculos o prueba otros lugares.')}</p>`:
      r.best.worst===0?`<p class="warn">${t('One break receives no modeled shade at these heights.','Un recreo queda sin sombra con estas alturas.')}</p>`:
      tie?`<p class="small">${t('Same minimum as the best fixed spot. Check the two-break mean before moving.','El mínimo empata con la mejor opción fija. Revisa la media de ambos recreos antes de moverla.')}</p>`:''}
      ${r.minimum<15?`<p class="warn">${t('Low sun magnifies small errors. Check the yard.','El sol bajo amplifica los errores. Comprueba el patio.')}</p>`:''}
    </div>
    <div class="actionbar">
      ${btn('compare','list',t(`Compare ${r.all.length} plans`,`Ver planes (${r.all.length})`),'text-btn')}
      ${btn('field','sheet',t('Field sheet','Ficha de campo'),'primary')}
    </div>
    <button type="button" class="assume" data-a="compare">${ico('info',17)}
      <span>${lowerLabel(site)} · ${t('Limit','Límite')}&nbsp;${measure(site.limit)}&nbsp;m</span>
    </button>
  </div>`
}

export function compareHTML(data) {
  const {site}=data
  return `${top(t('Compare placements','Comparar ubicaciones'))}
    <div class="dialog-body compare">
      <p>${t('Each row places the table for two breaks. The first priority is to improve the less shaded break. Average shade breaks a tie, then staying put, a shorter move and finally letter order.','Cada fila sitúa la mesa en los dos recreos. Prima mejorar el recreo con menos sombra. Desempatan la media de los dos, quedarse, la menor distancia y el orden de las letras.')}</p>
      <div class="lim"><label>${t('Maximum move (m)','Traslado máximo (m)')}<input id="walk" type="number" step="any" min="0" max="200" required value="${site.limit}" inputmode="decimal"></label>
        <p>${t('Up to 200 m between centers. The entire table must clear all blocks in a straight move.','Hasta 200 m entre centros. Toda la mesa debe poder pasar en línea recta sin tocar ningún bloque.')}</p>
      </div>
      <div id="ranking"></div>
    </div>
    <footer class="dialog-foot">${btn('close',null,t('Cancel','Cancelar'))}${btn('useChoice','check',t('Use this plan','Usar este plan'),'primary','id="useChoice"')}</footer>`
}

export function rankHTML(s,r,preview){
  const blocked=r.obstructed.filter(p=>p.a<p.b)
  const group=site=>site.spots.map((p,i)=>`<span>${siteTag(i)} ${esc(p.name)}</span>`).join('')
  return `<div class="where">${group(s)}</div>
    ${blocked.length?`<details class="detours"><summary>${t('Straight moves blocked','Traslados rectos bloqueados')} · ${blocked.length*2}</summary>
      <p>${t('Within the distance limit, but the table would touch a block. Both directions are excluded. First blocker found for each pair.','Cumplen la distancia pero la mesa tocaría un bloque. Se excluyen ambos sentidos. Se indica el primer obstáculo de la lista para cada par.')}</p>
      <div>${blocked.map(p=>`<span>${alphabet[p.a]} ↔ ${alphabet[p.b]} · ${t('block','bloque')} ${p.block+1}</span>`).join('')}</div></details>`:''}
    <p class="caption"><b>${r.all.length} ${t('plans','planes')}.</b> ${lowerLabel(s)}. ${t('Percentages show mean tabletop shade per break. Tap a row to preview.','Porcentajes de sombra media por recreo sobre la mesa. Selecciona una fila.')}</p>
    <div class="rank-scroll" tabindex="0" role="region" aria-label="${t('Feasible pairs','Pares posibles')}">
    <table class="rank"><thead><tr>
    <th scope="col">${t('Plan','Plan')}</th><th scope="col" title="${times(s.breaks[0])}">${t('First','Primero')}</th><th scope="col" title="${times(s.breaks[1])}">${t('Second','Segundo')}</th>
    <th scope="col">${t('Lower','Menor')}</th><th scope="col">${t('Mean','Media')}</th><th scope="col">m</th>
    </tr></thead><tbody>${r.all.map(p=>{
      const a=r.rows.low[p.a].scores[0],b=r.rows.low[p.b].scores[1]
      const title=t(`First ${alphabet[p.a]}, second ${alphabet[p.b]}`,`Primero ${alphabet[p.a]}, segundo ${alphabet[p.b]}`)
      return `<tr class="${equals(p,preview)?'on':''}" data-pair="${p.a},${p.b}"><th scope="row">
        <button type="button" data-a="candidate" aria-label="${title}" aria-pressed="${equals(p,preview)}" data-pair="${p.a},${p.b}">${route(p.a,p.b)}</button></th>
        <td>${percent(a)}</td><td>${percent(b)}</td><td><b>${percent(p.worst)}</b></td><td>${percent(p.mean)}</td><td>${num(p.dist,3)}</td></tr>`
    }).join('')}</tbody></table></div>
    <div class="tolerance" id="tolerance">${boundsHTML(s,r,preview)}</div>`
}

export function boundsHTML(s,r,preview){
  const changed=!equals(r.solutions.mid.best,indices(r.best))
  const score=evaluatePlan(r,preview)
  const noImprovement=Math.abs(r.fixed.worst-score.worst)<1e-9&&score.dist>0
  return `<h3>${t('If heights change','Si cambian las alturas')} · ${route(...preview)}</h3>
    <p>${t('Lower break average for the same placement at each set of heights. The row order above uses the shorter blocks.','Media del recreo con menos sombra para el mismo plan y varias alturas. La tabla se ordena con los bloques más bajos.')}</p>
    <div class="brackets">${bounds.map((k,i)=>{
      const v=evaluatePlan(r,preview,k)
      return `<div><span>${optionName(k)} ${i===1?'':(i===0?'−':'+')+measure(s.margin)+' m'}</span><strong>${percent(v.worst)}</strong><span>${t('Best','Mejor')} · ${route(...indices(r.solutions[k].best))}</span></div>`
    }).join('')}</div>
    ${changed?`<p class="warn">${t('The winning pair changes at the entered heights. Measure the blocks before deciding.','Con las alturas indicadas cambia el mejor par. Mide los bloques antes de elegir.')}</p>`:''}
    ${noImprovement?`<p class="warn">${t('The minimum ties a fixed option. Check whether the mean justifies moving.','El mínimo empata con una opción fija. Comprueba si la media justifica el traslado.')}</p>`:''}
    <p class="caption">${t('Only block height varies. The average can hide a sunny minute. A change of position in the plan happens at the second break. Allow enough time during the gap.','Solo varía la altura de los bloques. La media puede ocultar un minuto soleado. La mesa aparece en su segunda posición al empezar el segundo recreo. Reserva tiempo para el traslado entre ambos.')}</p>`
}
