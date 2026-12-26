import { alphabet, toHHMM } from './site.js'
export let language = new URLSearchParams(location.search).get('lang') === 'es' ? 'es' : 'en'
export const t = (en,es) => language==='es'?es:en
export function swapLanguage(){language=t('es','en')}
export const locale = ()=>t('en-GB','es-CO')
export const esc = s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
export const clamp = (n,a,b)=>Math.max(a,Math.min(n,b))
export const measure = n=>String(n).replace('.',t('.',','))
export const num = (n,dp=2)=>Number(n.toFixed(dp)).toString().replace('.',t('.',','))
export const fix = (n,dp=1)=>n.toFixed(dp).replace('.',t('.',','))
export function percent(x,dp=1) {
  if (x==null || !Number.isFinite(x)) return '—'
  if (x>0 && x<.01/(10**dp)) return '<'+num(1/(10**dp),dp)+'%'
  if (x<1 && x>1-.01/(10**dp)) return '>'+num(100-1/(10**dp),dp)+'%'
  return (x===0?'0':x===1?'100':fix(x*100,dp))+'%'
}
export const day = iso =>new Date(iso+'T12:00:00Z').toLocaleDateString(locale(),{
  year:'numeric',month:'short',day:'numeric',timeZone:'UTC'
})
export const times=b=>b.map(toHHMM).join('–')
export const slotName=i=>t(`Break ${i+1}`,`Recreo ${i+1}`)
export const siteTag=i=>`<b class="token">${alphabet[i]}</b>`
export const locationName=(s,i)=>`${alphabet[i]} · ${esc(s.spots[i].name)}`
export const route=(a,b)=>a===b?alphabet[a]:alphabet[a]+' → '+alphabet[b]
export const briefLocation=(s,i)=>s.spots[i].name===alphabet[i]?alphabet[i]:esc(s.spots[i].name)
export const by=id=>document.getElementById(id)

const strokes={
  yard:'<path d="M3 19V8l6-4 6 4 6-4v13l-6 4-6-4-6 4v-2ZM9 4v13m6-9v13"/>',
  files:'<path d="M3 18V5h6l2.5 3H21v11H3zm0-7h18"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 10a3 3 0 1 1 4.6 2.55c-1 .55-1.65 1-1.65 2.25M12 17.3v.1"/>',
  print:'<path d="M7 8V3h10v5M6 17H3V8h18v9h-3M7 14h10v7H7zM17 11h1"/>',
  sheet:'<rect x="5" y="4.5" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="5" rx="1" fill="var(--paper, white)"/><path d="m8.5 12 1.5 1.5 3-3M9 17h6"/>',
  edit:'<path d="M4 20l1-5L16.7 3.3a1.7 1.7 0 0 1 2.4 0l1.6 1.6a1.7 1.7 0 0 1 0 2.4L9 19Zm10.5-14.5 4 4M13 20h8"/>',
  right:'<path d="M5 12h14m-5-6 6 6-6 6"/>',
  left:'<path d="M19 12H5m5-6-6 6 6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  up:'<path d="M5 10l7-6 7 6m-7-6v16"/>',
  cross:'<path d="m6 6 12 12M6 18 18 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  trash:'<path d="M3 6h18m-13 0 1-3h6l1 3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l3 2"/>',
  play:'<path fill="currentColor" stroke="none" d="M7 4.3c0-.8.8-1.1 1.5-.7l12 7.5c.6.4.6 1.4 0 1.8l-12 7.5c-.7.4-1.5 0-1.5-.8Z"/>',
  pause:'<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',
  back:'<path d="M4 10h10a6 6 0 1 1 0 12h-3M10 4l-6 6 6 6" transform="translate(0 -1)"/>',
  leftTurn:'<path d="M6 9H2V5m0 4c1.6-4.6 15.6-5.4 19 0 3.2 5.2-6 8-11 7m2 4-4-4 4-4"/>',
  rightTurn:'<path d="M18 9h4V5m0 4C20.4 4.4 6.4 3.6 3 9c-3.2 5.2 6 8 11 7m-2 4 4-4-4-4"/>',
  reset:'<path d="M4 4v6h6m-6 0a8 8 0 1 1 1 7"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  load:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  check:'<path d="m4.5 12 5.1 5L20 6.5"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.25M4 12h.25M4 18h.25"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2m-10-10h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  shade:'<circle cx="12" cy="12" r="9"/><path d="M11 3C1 5 1 19 11 21Z" fill="currentColor"/><path d="m12 9 4-4m-4 10 7-7m-7 13 8-8" stroke-width="1.2"/>',
  move:'<path d="M3 12h18M7 8l-4 4 4 4m10-8 4 4-4 4"/>',
  tune:'<path d="M3 7h5m4 0h9M3 17h9m5 0h4"/><circle cx="10" cy="7" r="2.6"/><circle cx="14.5" cy="17" r="2.6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.2"/>',
  alert:'<path d="M12 3 22 21H2zM12 10v5m0 3v.1"/>',
  paper:'<path d="M6 2h8l5 5v15H6zm8 0v6h5m-10 4h7m-7 4h7"/>',
  door:'<path d="M7 21V4h11v17M4 21h16M10 13h.3"/>',
  pin:'<path d="M12 21c-3-3-7-7.7-7-11a7 7 0 0 1 14 0c0 3.3-4 8-7 11Z"/><circle cx="12" cy="10" r="2.5"/>'
}
export const ico = (id,w=19) => `<svg class="ico" aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${strokes[id]||''}</svg>`

export const ib = (act,icon,text,extra='')=>`<button type="button" class="icon-btn" data-a="${act}" aria-label="${esc(text)}" title="${esc(text)}" ${extra}>${ico(icon)}</button>`
export const btn=(act,icon,caption,cls='plain',extra='')=>`<button type="button" class="${cls}" data-a="${act}" ${extra}>${icon?ico(icon):''}<span>${caption}</span></button>`
export const top = title=>`<header class="dialog-h"><h2 id="dialog-title" tabindex="-1">${title}</h2>${ib('close','cross',t('Close','Cerrar'))}</header>`

export function errorText(code) {
  const [key,i,j] = code.split(':')
  const spot=alphabet[+i],block=1+Number(i)
  return ({
    format:t('Choose a valid Shadebell plan (.json).','Elige un plano válido de Shadebell (.json).'),
    large:t('This file exceeds 40 KB. Choose a smaller Shadebell JSON plan.','El archivo supera 40 kB. Elige un plano JSON de Shadebell más pequeño.'),
    name:t('Give the site a short name without markup or formula prefixes.','Pon un nombre corto al patio, sin etiquetas ni prefijos de fórmula.'),
    date:t('Use a real date between 2000 and 2099.','Usa una fecha válida entre 2000 y 2099.'),
    coord:t('Use latitude −90 to 90, longitude −180 to 180 and a bearing from 0 to 359.99°.','Latitud de −90 a 90, longitud de −180 a 180 y orientación de 0 a 359,99°.'),
    offset:t('Choose the local UTC offset.','Elige el desfase horario local respecto a UTC.'),
    size:t('Each side of the site must be 4 to 100 m.','Cada lado del patio debe medir de 4 a 100 m.'),
    limits:t('Set the height margin to 0–5 m and the move limit to 0–200 m.','Usa un margen de altura de 0 a 5 m y un límite de traslado de 0 a 200 m.'),
    breaks:t('Set two breaks of 1–180 minutes on the same day, in order, with a gap of at least one minute.','Define dos recreos del mismo día, de 1 a 180 min cada uno y un intervalo mínimo de un minuto.'),
    table:t('Each side of the table must be 0.3–8 m. Use 0–2 m for height.','Cada lado de la mesa debe medir de 0,3 a 8 m. Usa de 0 a 2 m de altura.'),
    count:t('Keep 1–12 spots and up to 12 blocks.','Usa entre 1 y 12 lugares y hasta 12 bloques.'),
    block:t(`Check block ${block}. It must fit inside the site. Its sides must be at least 0.1 m and its height 0.1–40 m.`,`Revisa el bloque ${block}. Debe caber en el patio, con lados de 0,1 m o más y altura de 0,1 a 40 m.`),
    spot:t(`Check the name and coordinates for ${spot}. Use up to 18 characters without markup or formula prefixes.`,`Revisa el nombre y las coordenadas de ${spot}. Usa hasta 18 caracteres sin etiquetas ni prefijos de fórmula.`),
    out:t(`The table at ${spot} crosses the edge of the site.`,`En ${spot}, la mesa se sale del patio.`),
    hit:t(`The table at ${spot} overlaps block ${+j+1}. Move one of them.`,`La mesa de ${spot} se superpone al bloque ${+j+1}. Mueve uno de los dos.`),
    same:t(`Place ${spot} at least 10 cm from ${alphabet[+j]}.`,`Separa ${spot} al menos 10 cm de ${alphabet[+j]}.`),
    space:t('No empty area found. Move an object or enlarge the site first.','No encontré espacio. Mueve un objeto o amplía el patio.'),
    disabled:t('Some minutes fall below 5° solar elevation. Change the date, position or break times.','En algunos minutos el sol queda por debajo de 5°. Cambia la fecha, el lugar o los horarios.')
  })[key] || t('Check the plan and try again.','Revisa los datos del plano.')
}

export function download(data,name,type) {
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a')
  a.href=url; a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),45000)
}
