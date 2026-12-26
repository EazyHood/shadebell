import { alphabet,toHHMM,utc,serialize,siteFrom } from './site.js'
import { placeIndex, atBreak } from './study.js'
import { t,esc,ico,btn,num,day,top,download } from './ui.js'

export function csv(site,study,plan){
  if(!study.ok)throw new RangeError('disabled')
  const meta=['date','clock_local','offset_minutes','break','placed','sun_alt_deg','sun_az_deg']
  const columns=site.spots.flatMap((_,k)=>['low','mid','high'].map(q=>alphabet[k]+'_'+q+'_fraction'))
  return [[...meta,...columns].join(','),...study.records.map((pos,i)=>{
    const row=[
      site.date,toHHMM(pos.minute)+':30',site.offset,atBreak(site,pos.minute)+1,
      alphabet[plan[placeIndex(site,pos.minute)]],pos.alt.toFixed(8),pos.az.toFixed(8)
    ]
    const vals=site.spots.flatMap((_,k)=>['low','mid','high'].map(q=>study.signals[q][i][k].toFixed(10)))
    return [...row,...vals].join(',')
  })].join('\r\n')+'\r\n'
}

export function save(data,what){
  const {site,study,plan,checks}=data
  if(what==='save')download(serialize(site,plan,checks),`shadebell-${site.date}.json`,'application/json')
  else if(what==='csv'&&study.ok)download(csv(site,study,plan),`shadebell-${site.date}.csv`,'text/csv;charset=utf-8')
}

function fileRow(a,icon,title,explain,extra=''){
  return `<button class="file-row" type="button" data-a="${a}" ${extra}>
    ${ico(icon,25)}<span><strong>${title}</strong><small>${explain}</small></span>${ico('right',20)}
  </button>`
}

export function filesHTML(data) {
  return `${top(t('Your files','Tus archivos'))}<div class="dialog-body">
    <p>${t('This page keeps the plan in memory. Save a copy before leaving, then open it here to continue.','La página mantiene el plano en memoria. Guarda una copia antes de salir y ábrela aquí para continuar.')}</p>
    ${fileRow('save','save',t('Save plan','Guardar plano'),t('JSON with the date, coordinates, geometry, chosen pair and field marks.','JSON con fecha, coordenadas, geometría, plan elegido y observaciones.'))}
    ${fileRow('open','load',t('Open a saved plan','Abrir un plano guardado'),t('Choose a Shadebell JSON file up to 40 KB.','Elige un archivo JSON de Shadebell de hasta 40 kB.'))}
    ${data.study.ok?fileRow('csv','list',t('Export every minute','Exportar cada minuto'),t('CSV for both breaks and every spot, with all three heights.','CSV de ambos recreos para todos los lugares y las tres alturas.')):''}
    ${data.study.ok?fileRow('field','sheet',t('View field sheet','Ver ficha de campo'),t('Compare predictions with your observations and print.','Contrasta las predicciones con lo que observas e imprime.')):''}
    <p class="caption">${t('Your files can contain precise location data. Use generic place names. Check the contents before sharing.','Los archivos pueden incluir ubicaciones precisas. Usa nombres genéricos. Revisa el contenido antes de compartirlo.')}</p>
    <p role="status" id="file-note"></p>
  </div>`
}

export function yardsHTML(){
  return `${top(t('Choose a courtyard','Elige un patio'))}<div class="dialog-body">
    <p>${t('Try an example or start with an empty rectangle. Both layouts are fictional. The city coordinates and date drive the Sun.','Prueba un ejemplo o empieza con un rectángulo vacío. Ambos diseños son ficticios. Las coordenadas de la ciudad y la fecha determinan el sol.')}</p>
    ${fileRow('preset','sun','Santa Marta',t('A morning table in full sun by the second break.','Una mesa que queda a pleno sol al llegar el segundo recreo.'),'data-preset="coast"')}
    ${fileRow('preset','shade','Toronto',t('One spot works for both groups. The plan faces south.','El mismo lugar sirve a los dos grupos. El plano apunta al sur.'),'data-preset="fixed"')}
    ${fileRow('preset','plus',t('Start an empty yard','Crear un patio vacío'),t('Set the coordinates, draw blocks and add approved spots.','Indica las coordenadas, sitúa bloques y añade lugares permitidos.'),'data-preset="empty"')}
    ${fileRow('open','load',t('Open plan','Abrir plano'),t('Continue from a saved JSON file.','Continúa con un archivo JSON guardado.'))}
    <p role="status" id="file-note"></p>
  </div>`
}

export function helpHTML(){
  const sources=['Three.js','DM Sans','Fraunces']
  return `${top(t('Reading the shade','Interpretar la sombra'))}
    <div class="dialog-body guide">
    <h3>${t('Try a sun check','Prueba el cambio de luz')}</h3>
    <p>${t('In Santa Marta, pick A on the model. Tap 14:00–15:00. At a spot that worked in the morning, the books are now in direct sun. Choose “Up to one move” and the table appears at C instead.','En Santa Marta, elige A en el modelo. Pulsa 14:00–15:00. Donde antes había sombra ahora da el sol. Elige «Hasta un traslado» y la mesa pasa a C.')}</p>
    <p>${t('Drag the scene to rotate. Switch to the plan if a wall hides the table. The striped rectangle shows the tabletop from above, stretched to fit. Yellow is direct sunlight. The gold dot on the compass follows the Sun.','Arrastra la escena para girarla. Usa el plano si una pared tapa la mesa. El rectángulo rayado muestra su superficie desde arriba, adaptada al recuadro. El amarillo representa el sol directo. El punto dorado de la brújula sigue al sol.')}</p>
    <p>${t('Read the time strip from left to right. Green shows the shaded fraction, gold the sunlit fraction and gray the gap. Tap Least shade to jump to the earliest minimum across the two breaks. It can be much lower than either average.','Lee la línea de tiempo de izquierda a derecha. Verde es la fracción en sombra, dorado el sol y gris el intervalo. Pulsa Menos sombra para ir al primer minuto de menor cobertura entre los dos recreos. Puede ser muy inferior a las medias.')}</p>
    <p>${t('Choose Table to inspect the moving shadow. This cutaway hides the buildings while keeping their shadows. The book, pencils, trim and court markings are illustrations. Only the blocks enter the calculation.','Elige Mesa para observar el paso de la sombra. Esta vista oculta los edificios y conserva sus sombras. Los libros, lápices, adornos y marcas de la cancha son ilustraciones. El cálculo solo incluye los bloques.')}</p>
    <h3>${t('Use your own yard','Usa tu patio')}</h3>
    <p>${t('Enter the date, local UTC offset on that day and the true bearing of the top of your sketch. Measure the yard in metres. Add a rectangle for each solid building or wall, and a center point for each spot where the table can go. Check permissions, paths, clearances and moving time yourself.','Introduce la fecha, el desfase UTC de ese día y el rumbo real de la parte superior del plano. Mide el patio en metros. Añade un rectángulo por edificio o pared y el centro de cada lugar permitido para la mesa. Comprueba permisos, rutas, espacio libre y tiempo de traslado.')}</p>
    <h3>${t('How the score works','Cómo se puntúa')}</h3>
    <p>${t('Every minute is represented by its midpoint, 30 seconds after the time shown. The model calculates how much of a horizontal tabletop is in shadow. Overlapping shadows only count once. Each break gets its own average, even if one break lasts longer. We try every permitted pair and maximize the smaller average.','Cada minuto se representa por su punto medio, 30 segundos después de la hora mostrada. Se calcula la fracción en sombra de una mesa horizontal. Los solapamientos se cuentan una sola vez. Cada recreo tiene su media, incluso si dura más que el otro. Probamos cada par permitido y maximizamos la menor de las dos medias.')}</p>
    <p>${t('Shown scores and shadows use the entered heights minus the margin, floored at zero. Shortening a solid block can only reduce its shadow. Compare plans also shows the entered and taller blocks. These differences cover height alone. The model keeps the table at the first spot during the gap and switches at the second break.','Las cifras y las sombras usan las alturas menos el margen, sin bajar de cero. Acortar un bloque macizo solo puede reducir su sombra. La comparación también muestra las alturas indicadas y las mayores. El margen solo afecta a la altura. Durante el intervalo, el modelo mantiene la mesa donde estaba y cambia al empezar el segundo recreo.')}</p>
    <h3>${t('Can the table get there?','¿Puede pasar la mesa?')}</h3>
    <p>${t('The limit is the straight distance between centers. The table keeps its orientation for the whole move. If even a corner touches a block on that segment, we skip the move. A table can stay still beside a wall. We do not find detours or allow for the people carrying it. Check actual clearance, access and time.','El límite es la distancia recta entre centros. La mesa conserva su orientación durante todo el traslado. Si hasta una esquina toca un bloque en ese segmento, descartamos el traslado. La mesa puede quedarse quieta junto a una pared. No buscamos desvíos ni sumamos el espacio que necesitan las personas para moverla. Revisa el paso, el acceso y el tiempo.')}</p>
    <h3>${t('Check it outdoors','Compruébalo en el patio')}</h3>
    <p>${t('A star marks a spot where the height margin could flip the prediction. All observations must share one height per block, even between breaks. A sun mark limits how high each block can be. If those limits prevent any block from shading another mark, the field sheet flags the conflict. Agreement does not verify your measurements.','El asterisco marca un punto en el que el margen de altura puede cambiar el resultado. Cada bloque mantiene la misma altura para ambos recreos. Una marca de sol limita la altura de cada bloque. Si así ningún bloque puede proyectar la sombra anotada en otro punto, la ficha indica el conflicto. Una coincidencia no verifica tus medidas.')}</p>
    <p>${t('Use the field sheet at the indicated local time. Shadows use the geometric center of the Sun. Small errors matter more near the horizon. A break with any sample below 5° is not ranked. The calculation assumes level ground, opaque blocks and clear direct light. It omits trees, clouds, windows, decorative trim, objects on the desk and changing clocks.','Usa la ficha a la hora local indicada. Las sombras usan el centro geométrico del sol. Los errores crecen cerca del horizonte. Si una muestra está por debajo de 5°, no hay clasificación. El cálculo supone terreno plano, bloques opacos y luz directa. Omite árboles, nubes, ventanas, adornos, objetos sobre la mesa y cambios de hora.')}</p>
    <p>${t('Shadebell estimates table area only. It does not measure heat, UV exposure or the safety of a place for people.','Shadebell solo estima la superficie de la mesa. No mide el calor, la exposición ultravioleta ni la seguridad de un lugar para las personas.')}</p>
    <p>${t('The two sample layouts are fictional. The solar calculation follows the US Naval Observatory approximation. This copy runs locally and makes no application network requests.','Los dos patios de ejemplo son ficticios. El cálculo solar usa la aproximación del Observatorio Naval de EE. UU. Esta copia funciona localmente y la aplicación no hace solicitudes de red.')}</p>
    <details><summary>${t('Sources and tests','Fuentes y pruebas')}</summary>
      <p><a href="https://aa.usno.navy.mil/faq/sun_approx" target="_blank" rel="noreferrer">US Naval Observatory</a> · <a href="https://github.com/EazyHood/shadebell/blob/main/guide/solar-check.md" target="_blank" rel="noreferrer">${t('Measured shadows','Sombras medidas')}</a> · <a href="https://github.com/EazyHood/shadebell" target="_blank" rel="noreferrer">${t('Source code','Código')}</a></p>
      <p>Shadebell 1.0 · MIT · EazyHood · GenHacks. ${t('Built with help from OpenAI Codex.','Desarrollado con ayuda de OpenAI Codex.')}</p>
    </details>
    <details><summary>${t('Third-party licenses','Licencias de terceros')}</summary>
      ${THIRD_PARTY.map((s,i)=>`<h3>${sources[i]}</h3><pre>${esc(s)}</pre>`).join('')}
    </details></div>`
}
