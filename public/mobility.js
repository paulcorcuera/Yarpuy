// One person per interval. An unobserved destination is never a labor-market state.
const pair = y => `${y}–${Number(y)+1}`;
const bands = [0,5,10,20,40,60,80];
const stateKeys = ['0','1','2','3','4','5'];

function profileView({l,fmt},data,flow,isEpen,area) {
  const paid=flow.startsWith('wage'),toFormal=flow==='if'||flow==='wageIF';
  const initial=toFormal?l('informal','informal'):l('formal','formal');
  const final=toFormal?l('formal','formal'):l('informal','informal');
  const movers=l('Pasan al empleo '+final,'Move to '+final+' work');
  const stayers=l('Siguen en el empleo '+initial,'Stay in '+initial+' work');
  const group=paid?l('Asalariados en ambas entrevistas','Wage employees at both interviews'):
    l('Ocupados en ambas entrevistas, incluidos independientes y trabajadores sin pago',
      'Employed at both interviews, including self-employed and unpaid workers');
  const title=l('Perfil inicial de quienes cambian o permanecen','Baseline profiles of movers and stayers');
  const header=`<h2>${title}</h2><p>${group}. ${l(
    `En 2024 ambos grupos tenían un empleo ${initial}. Se distinguen por la formalidad de su ocupación principal en 2025. Pueden haber cambiado de empleador.`,
    `Both groups had ${initial} jobs in 2024. They differ by the formality of their main job in 2025. Either group may have changed employers.`)}</p>`;
  const support=l('Cada comparación requiere al menos 100 personas, 30 conglomerados y 50 observaciones efectivas por grupo. Se evalúa cada indicador por separado.',
                  'Each comparison requires at least 100 people, 30 clusters and 50 effective observations per group. Each indicator is assessed separately.');
  if(!data)return {html:header+`<p class="routeNotice" role="status">${l(
    'Muestra insuficiente para este perfil. Pruebe otro grupo de origen.',
    'Too few observations for this profile. Try another baseline group.')} ${support}</p>`,method:support};
  const fields={
    ingreso:l('Ingreso mensual mediano (S/)','Median monthly earnings (S/)'),
    horas_pri:l('Horas semanales','Weekly hours'),
    edad:l('Edad (años)','Age (years)'),school:l('Escolaridad (años)','Schooling (years)'),
    experience:l('Experiencia potencial (años)','Potential experience (years)'),
    tenure:l('Antigüedad (años)','Job tenure (years)'),
    sexo:l('Mujeres (%)','Women (%)'),area:l('Residentes rurales (%)','Rural residents (%)')
  };
  if(isEpen)delete fields.tenure;
  if(['men','women'].includes(area))delete fields.sexo;
  if(['urban','rural'].includes(area))delete fields.area;
  const rows=Object.keys(fields).map(k=>[k,data.stats[k]??[null,null]]),model=data.model;
  const count=n=>'n = '+fmt(n,0);
  const cell=(k,stat,total)=>stat?`<td>${fmt(stat.value,k==='ingreso'?0:1)}${stat.n!==total?`<small>${count(stat.n)}</small>`:''}</td>`:
    `<td aria-label="${l('Base insuficiente','Insufficient sample')}">—</td>`;
  const delta=v=>(v>0?'+':'')+fmt(v,1)+'%';
  const raw=l('Sin controles','Unadjusted'),adj=l('Con controles','Adjusted');
  const ci=l('IC del 95%','95% CI');
  const contrast=l('Diferencia de ingresos en 2024','Earnings difference in 2024');
  const controls=l('Horas semanales, escolaridad','Weekly hours, schooling')+
    (fields.sexo?l(', sexo',', sex'):'')+(fields.area?l(', área',', area'):'')+
    l(' y experiencia potencial con su cuadrado',' and potential experience and its square')+
    (isEpen?'':l(', más antigüedad y su cuadrado',', plus job tenure and its square'));
  const outcome=l('Diferencia porcentual entre medias geométricas del ingreso mensual de 2024. El grupo que permanece es la referencia. Ambas cifras usan las mismas personas.',
    'Percentage difference in geometric mean monthly earnings in 2024. Stayers are the reference. Both figures use the same people.');
  const modelBlock=model?`<p>${outcome}</p>
    <dl class="profileGaps"><div><dt>${raw}</dt><dd>${delta(model.raw)}</dd></div>
    <div><dt>${adj}</dt><dd>${delta(model.adjusted)}</dd></div>
    <div><dt>${ci} (${adj})</dt><dd>${delta(model.low)} – ${delta(model.high)}</dd></div></dl>
    ${model.low<=0&&model.high>=0?`<p>${l('El intervalo incluye cero. Los datos no permiten distinguir con precisión una diferencia de ingresos tras el ajuste.',
      'The interval includes zero. The data do not clearly distinguish an adjusted earnings difference from zero.')}</p>`:''}
    <p class="studyHint">${l(
      `Se comparan ${fmt(model.movers,0)} personas que cambian con ${fmt(model.stayers,0)} que permanecen. La brecha precede a la transición y no mide su efecto.`,
      `The comparison covers ${fmt(model.movers,0)} movers and ${fmt(model.stayers,0)} stayers. The gap predates the transition and does not estimate its effect.`)}</p>
    <p class="studyHint">${controls}. ${isEpen?l('EPEN no permite observar la antigüedad.','Job tenure is unavailable in EPEN.'):''}</p>`:
    `<p class="studyHint">${l('Casos completos insuficientes para el ajuste.','Insufficient complete cases for adjustment.')}</p>`;
  const metric=l('Características en 2024','Characteristics in 2024');
  const html=`<section class="mobilityProfile">${header}
    <table aria-label="${title}"><thead><tr><th scope="col">${metric}</th>
      <th scope="col">${movers}<small>${count(data.movers)}</small></th>
      <th scope="col">${stayers}<small>${count(data.stayers)}</small></th></tr></thead>
      <tbody>${rows.map(([k,[a,b]])=>`<tr><th scope="row">${fields[k]}</th>${cell(k,a,data.movers)}${cell(k,b,data.stayers)}</tr>`).join('')}</tbody></table>
    <p class="studyHint">${l(
      'Ingreso mensual positivo en soles corrientes y horas positivas de la ocupación principal. Se muestran promedios ponderados salvo la mediana y los porcentajes. La base de cada columna se indica de nuevo cuando cambia.',
      'Positive monthly earnings in current soles and positive hours in the main job. Figures are weighted means except for the median and percentages. Column counts are repeated where they change.')}
      ${rows.some(([,stats])=>!stats[0])?l('Las rayas indican falta de muestra suficiente.','Dashes indicate insufficient sample support.'):''}</p>
    <h2>${contrast}</h2>${modelBlock}</section>`;
  const method=[support,l('Los perfiles excluyen a quienes salen del empleo o carecen de clasificación en alguno de los dos años. Cada indicador utiliza sus propios datos válidos. La experiencia potencial es la edad menos la escolaridad y seis años, con mínimo cero. Aproxima el tiempo desde la salida de la escuela.',
    'Profiles exclude exits from employment and missing classifications in either year. Each measure uses its own valid responses. Potential experience is age minus schooling minus six, floored at zero. It approximates time since leaving school.'),
    isEpen?l('Se toma INGTOTP de EPEN para el ingreso principal.','EPEN main-job earnings use INGTOTP.'):
      l('ENAHO usa remuneración monetaria mensualizada o ganancia neta independiente. La antigüedad mide el tiempo declarado en la ocupación principal.',
        'ENAHO uses monthly cash pay or net self-employment income. Tenure measures reported time in the main occupation.'),
    l('Se ajusta el logaritmo del ingreso inicial mediante mínimos cuadrados ponderados en los casos completos, omitiendo los controles constantes. El porcentaje es 100 × (exp(β) − 1) para el coeficiente de cambio. Intervalo aproximado con errores agrupados por conglomerado inicial y corrección por grados de libertad. El ajuste no elimina la selección por características no observadas.',
      'The model fits baseline log earnings by weighted least squares using complete cases and excluding constant controls. The percentage is 100 × (exp(β) − 1) for the mover coefficient. The approximate interval uses standard errors clustered at the baseline sampling unit with a degrees-of-freedom correction. Adjustment does not remove selection on unobserved characteristics.')];
  const csv=rows.map(([k,[a,b]])=>[fields[k],a?.value,a?.n,b?.value,b?.n]);
  if(model)csv.push([contrast+' ('+raw+')',null,model.movers,null,model.stayers,model.raw],
                    [contrast+' ('+adj+')',null,model.movers,null,model.stayers,model.adjusted,model.low,model.high,model.clusters,controls]);
  return {html,method:method.join('</p><p>'),csv,headers:[metric,movers,'n',stayers,'n',
    l('Brecha geométrica (%)','Geometric gap (%)'),ci+' (−)',ci+' (+)',l('Conglomerados','Clusters'),l('Controles','Controls')]};
}

export function mobilityPanel(deps) {
  const {root,payload,l,fmt,controls,download,heading,notes,rerender,session,chartBlock,drawPlot}=deps;
  const sources = {enaho:'ENAHO',epen:'EPEN'};
  const domains = {
    total:l('Nacional','National'),urban:l('Área urbana','Urban'),rural:l('Área rural','Rural'),
    men:l('Hombres','Men'),women:l('Mujeres','Women'),young:l('14–24 años','Ages 14–24'),
    prime:l('25–54 años','Ages 25–54'),older:l('55 años o más','Ages 55+')
  };
  const intervals = {quarter:l('Mismo trimestre (10–14 meses)','Same quarter (10–14 months)'),
    month:l('Mismo mes, un año después','Same month a year later'),
    waves:l('Olas anuales consecutivas','Consecutive annual waves')};
  const flows = {
    if:l('Ocupados (informal → formal)','All workers (informal → formal)'),
    fi:l('Ocupados (formal → informal)','All workers (formal → informal)'),
    wageIF:l('Asalariados (informal → formal)','Employees (informal → formal)'),
    wageFI:l('Asalariados (formal → informal)','Employees (formal → informal)')
  };
  if(!session.mobility){
    const [,source,year,area,i,j,horizon,mode,piura,flow]=location.hash.split('/');
    session.mobility={
      mobilitySource:Object.hasOwn(sources,source)?source:'enaho',
      mobilityYear:year,mobilityArea:Object.hasOwn(domains,area)?area:'total',
      mobilityOrigin:stateKeys.includes(i)?i:'1', mobilityDestination:stateKeys.includes(j)?j:'0',
      mobilityInterval:Object.hasOwn(intervals,horizon)?horizon:'quarter',
      view:['matrix','table','profiles'].includes(mode)?mode:'bars',
      piura:['epen','enaho','pooled'].includes(piura)?piura:'epen',
      mobilityFlow:Object.hasOwn(flows,flow)?flow:'if'
    };
  }
  const s=session.mobility;
  const {mobilitySource:source,mobilityArea:area,mobilityOrigin:i,mobilityDestination:j,view}=s;
  const numeric=view==='table',profiles=view==='profiles',flow=s.mobilityFlow;
  const annual=payload[source], years=Object.keys(annual), isEpen=source==='epen';
  const missingYear=!Object.hasOwn(annual,s.mobilityYear);
  if((missingYear&&s.mobilityYear)||(isEpen&&s.mobilityInterval==='waves'))session.adjusted=true;
  if(missingYear)s.mobilityYear=years.at(-1);
  if(isEpen&&s.mobilityInterval==='waves')s.mobilityInterval='quarter';
  if(isEpen)intervals.quarter=l('Mismo trimestre (todos a 12 meses)','Same quarter (all 12 months apart)');
  const {mobilityYear:year,mobilityInterval:horizon}=s;
  const get=y=>annual[y][horizon][area];
  const {rows,n,linked,base}=get(year);
  const selected=profiles&&get(year).profiles;
  const profile=selected&&profileView(deps,selected[flow],flow,isEpen,area);
  const hash=['#mobility',source,year,area,i,j,horizon];
  if(view!=='bars'||s.piura!=='epen'||flow!=='if')hash.push(view);
  if(s.piura!=='epen'||flow!=='if')hash.push(s.piura);
  if(flow!=='if')hash.push(flow);
  history.replaceState(null,'',hash.join('/'));
  const states = [
    l('Asalariado formal','Formal wage employee'), l('Asalariado informal','Informal wage employee'),
    l('Independiente','Self-employed'), isEpen?l('Trabajo sin pago','Unpaid work'):l('Familiar sin pago','Unpaid family worker'),
    l('Desempleo','Unemployment'),l('Inactividad','Out of labor force')
  ];
  const pct=v=>v==null?'—':fmt(v,2)+'%';
  const flag=(r,k)=>r?.thin.includes(+k)??false;
  const rate=(r,k)=>r?.rates[k]??null;
  const pooled=rows.some(row=>row?.pooled);
  const combined=l('Agrupados','Pooled');
  const origin=l('Origen','Origin'),destination=l('Destino','Destination');
  const controlsTop=`<div class="tools mobilityTools">
    ${controls('mobilitySource',l('Encuesta','Survey'),sources,source)}
    ${selected?'':controls('mobilityYear',l('Periodo','Period'),Object.fromEntries(years.map(y=>[y,pair(y)])),year)}
    ${controls('mobilityArea',l('Grupo de origen','Baseline group'),domains,area)}
    ${isEpen?`<span class="studyHint">${intervals[horizon]}</span>`:controls('mobilityInterval',l('Intervalo','Interval'),intervals,horizon)}
    <div class="studyActions">

      <button data-tool="csv" data-mobility="csv" ${profiles&&!profile?.csv?'disabled':''}
        title="${profiles?l('Perfil seleccionado','Selected profile'):l('Todos los periodos del grupo elegido','All periods for the selected group')}">${l('Descargar CSV','Download CSV')}</button>
    </div>
  </div>`;
  const title=l('Destino según situación inicial','Destination by initial status');
  const hint=l('Cada fila suma 100% antes del redondeo. Seleccione una celda para ver su evolución.',
               'Each row totals 100% before rounding. Select a cell to see how the rate changes over time.');
  function cell(r,a,b) {
    const v=rate(r,b),value=pct(v)+(flag(r,b)?' *':'');
    const active=String(a)===i&&String(b)===j;
    const label=`${states[a]} → ${states[b]} (${value})`;
    const shade=numeric||v==null?'':`heat${bands.findLastIndex(min=>v>=min)}`;
    return `<td class="${shade}"><button id="mob-${a}-${b}" data-cell="${a}${b}" aria-pressed="${active}"
      aria-label="${label}" title="${label}">${value}</button></td>`;
  }
  const matrix=`<section class="mobilityMatrix">
    <div class="lineHead"><h2>${title} (%)</h2><span>${year} → ${+year+1}</span></div>
    <p class="studyHint">${hint} <span class="scrollHelp">${l('Deslice la matriz para ver los demás destinos.','Scroll across to see all destinations.')}</span></p>
    <div class="mobilityScroll" role="region" tabindex="0" aria-label="${title}">
      <table aria-label="${title} (%)">
        <thead><tr><th scope="col">${origin} ↓<br>${destination} →</th>
        ${states.map(name=>`<th scope="col">${name}</th>`).join('')}
        ${pooled?`<th scope="col">${combined}</th>`:''}</tr></thead>
        <tbody>${rows.map((row,a)=>`<tr><th scope="row">${states[a]}
          <small>${row?'n = '+fmt(row.n,0):l('Base insuficiente','Insufficient data')}</small></th>
          ${states.map((_,b)=>cell(row,a,b)).join('')}
          ${pooled?`<td class="pooled">${row?pct(row.pooled):'—'}</td>`:''}</tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${numeric?'':`<div class="mobilityScale">${bands.map((v,k)=>`<span class="heat${k}">${v}–${bands[k+1]??100}</span>`).join('')}</div>`}
    ${pooled?`<p class="studyHint">${l('«Agrupados» suma los destinos que no se muestran por separado en esa fila.',
      '“Pooled” combines destinations withheld within that row.')}</p>`:''}
    <p class="studyHint">${l('* Menos de 20 casos en la celda. La raya indica datos insuficientes o agrupados.',
      '* Fewer than 20 cases in the cell. A dash indicates insufficient or pooled data.')}</p>
  </section>`;
  const coverage=`<p class="mobilityCoverage">${l(
    `De ${fmt(base,0)} personas en la muestra inicial, ${fmt(linked,0)} tienen un enlace válido (${pct(100*linked/base)}). Se conoce la situación laboral de ${fmt(n,0)} en ambos periodos.`,
    `Of ${fmt(base,0)} people at baseline, ${fmt(linked,0)} have a valid match (${pct(100*linked/base)}). Both labor market states are known for ${fmt(n,0)}.`
  )}</p>`;
  const row=rows[i],valid=k=>rate(row,k)!=null&&!flag(row,k);
  const switches=`<div class="originTools tools">${profiles?
    controls('mobilityFlow',l('Transición a comparar','Transition to compare'),flows,flow):
    controls('mobilityOrigin',l('Situación inicial','Starting status'),states,i)}
    <div class="viewSwitch">
    <button id="mobilityBars" data-view="bars" aria-pressed="${view==='bars'}">${l('Destinos','Destinations')}</button>
    <button id="mobilityMatrix" data-view="matrix" aria-pressed="${view==='matrix'}">${l('Matriz','Matrix')}</button>
    <button id="mobilityMode" data-view="table" aria-pressed="${numeric}">${l('Tabla','Table')}</button>
    <button id="mobilityProfiles" data-view="profiles" aria-pressed="${profiles}">${l('Perfiles','Profiles')}${year!=='2024'?' 2024–25':''}</button>
    </div></div>`;
  const bar=(label,v,thin,k,active=false)=>`<${active?'button':'div'} class="destination status${k}" ${active?'data-to="'+k+'" aria-pressed="'+(String(k)===j)+'" id="to-'+k+'"':''}>
    <span>${label}</span><svg viewBox="0 0 100 10" aria-hidden="true" preserveAspectRatio="none"><rect width="${v??0}" height="10"/></svg>
    <b>${pct(v)}${thin?' *':''}</b></${active?'button':'div'}>`;
  const bars=`<section class="destinations">
    <div class="lineHead"><h2>${horizon==='waves'?l('Situación en la siguiente ola','Status at the next wave'):
      horizon==='quarter'?l('Situación en el mismo trimestre','Status in the same quarter'):l('Situación un año después','Status one year later')} (${+year+1})</h2>
      <span>${row?'n = '+fmt(row.n,0):l('Base insuficiente','Insufficient sample')}</span></div>
    ${row?states.map((label,k)=>bar(label,rate(row,k),flag(row,k),k,true)).join('')+(row.pooled?bar(combined,row.pooled,false,6):''):''}
    <p class="studyHint">${row?l('Porcentaje ponderado de los enlaces con este origen. Elija un destino para ver la serie.','Weighted share of matches from this starting status. Choose a destination to see its trend.'):l('No se publica esta fila. Pruebe otro origen o grupo.','This row is withheld. Try a different starting status or group.')}
    ${row?.thin.length?l('* Menos de 20 casos.','* Fewer than 20 observations.'):''}
    ${row?.pooled?l('La raya indica destinos incluidos en Agrupados.','Dashes mark destinations included in Pooled.'):''}</p></section>`;
  const prev=get(years[years.indexOf(year)-1]??year).rows[i];
  const diff=rate(row,j)-rate(prev,j);
  const comparison=year!==years[0]&&valid(j)&&rate(prev,j)!=null&&!flag(prev,j);
  const facts=comparison?`<section class="findings"><h2>${states[i]} → ${states[j]}</h2><p>${l(
    `La proporción pasó de ${pct(rate(prev,j))} en ${pair(year-1)} a ${pct(rate(row,j))} en ${pair(year)} (${diff>0?'+':''}${fmt(diff,2)} p.p.).`,
    `The share changed from ${pct(rate(prev,j))} in ${pair(year-1)} to ${pct(rate(row,j))} in ${pair(year)} (${diff>0?'+':''}${fmt(diff,2)} pp).`)}</p></section>`:'';
  const options={epen:'EPEN 2024–2025',enaho:'ENAHO 2023–2024',pooled:'ENAHO 2022–2023 + 2023–2024'};
  const reference=deps.shapes[s.piura]['2'],ep=s.piura==='epen';
  const self=l('Independiente informal','Informal self-employed');
  const destinations=ep?[l('Empleo formal','Formal employment'),states[1],self,l('Sin pago','Unpaid'),
    l('Desempleo abierto y oculto','Open and hidden unemployment'),states[5],l('Otro o sin clasificar','Other or unclassified')]:
    [states[0],states[1],l('Independiente formal','Formal self-employed'),self,l('Familiar sin pago','Unpaid family worker'),
    l('Otros','Other'),states[4],states[5]];
  const piura=`<details class="piura" ${root.querySelector('.piura')?.open?'open':''}>
    <summary>${l('Piura | Destinos de los asalariados informales','Piura | Destinations of informal wage employees')}</summary>
    <div class="tools">${controls('piuraPair',l('Réplica del estudio de Piura','Piura study replication'),options,s.piura)}
      <button id="piuraCSV">CSV</button></div>
    <p>${ep?l('799 enlaces a doce meses de 660 personas en Piura. Empleo formal incluye a independientes formales.',
      '799 twelve-month matches for 660 individuals in Piura. Formal jobs include formal self-employment.'):
      l('Olas sucesivas en Piura. Los meses de entrevista pueden diferir.','Consecutive waves in Piura. Interview months may differ.')} n = ${fmt(reference.n,0)}.</p>
    ${destinations.map((name,k)=>bar(name,reference.rates[k],reference.thin.includes(k),(ep?[0,1,2,3,4,5,6]:[0,1,2,2,3,6,4,5])[k])).join('')}
    <p class="studyHint">${l('Residencia inicial en Piura, 14 años o más. Factor anual de origen, todos los destinos. Los independientes incluyen empleadores. La clasificación y los enlaces difieren de la serie nacional. * Menos de 20 casos.',
      'Piura residents at baseline, ages 14+. Baseline annual weights, all destinations. Self-employment includes employers. Categories and matching differ from the national series. * Fewer than 20 cases.')}</p>
  </details>`;
  const plot={
    title:l('Evolución de la transición','Transition over time'),
    periods:years,labels:years.map(y=>String(+y+1)),selected:years.indexOf(year),
    stamp:pair(year),tipLabels:years.map(pair),xTitle:l('Año de destino','Destination year'),
    series:[{name:states[i]+' → '+states[j],values:years.map(y=>rate(get(y).rows[i],j)),
             flags:years.map(y=>flag(get(y).rows[i],j))}],
    unit:'%',format:pct,floor:0
  };
  const trend=`<div class="tools mobilityTrend">
    ${controls('mobilityDestination',destination,states,j)}
    <button id="mobilityHistory">${session.table?l('Ver gráfico','Show chart'):l('Ver serie en tabla','Show series as table')}</button>
  </div>${chartBlock(deps,plot)}`;
  const weighting=isEpen?l('Factor anual de origen','Baseline annual weight'):l('Factor longitudinal del par','Pair-specific longitudinal weight');
  const sourceNote=l(
    `Cálculos propios con ${sources[source]} del INEI. ${weighting}. Las tasas describen a las personas enlazadas. La falta de seguimiento no cuenta como inactividad.`,
    `Estimates from INEI’s ${sources[source]}. ${weighting}. Rates describe linked individuals. Missing follow-up does not count as inactivity.`
  );
  const method=[
    ...(profile?[profile.method]:[]),
    l('El mismo trimestre compara enero–marzo con enero–marzo del año siguiente y así sucesivamente. Se reúnen los cuatro trimestres. La separación posible es de 10 a 14 meses.',
      'The same-quarter window compares January–March with January–March of the following year, and so on, pooling all four quarters. Interviews can be 10 to 14 months apart.'),
    l('Residentes desde los 14 años. Para cada situación inicial, se divide la suma de pesos de quienes llegan al destino por la de todos los que tienen un destino conocido. El área, el sexo y la edad corresponden al inicio y se consultan por separado. La cobertura sin ponderar refleja también la rotación de la muestra y los filtros de identidad.',
      'Residents aged 14 or older. Each probability divides the weight reaching a destination by total weight in the origin state with a known destination. Area, sex and age are separate baseline groups. Unweighted linkage coverage also reflects sample rotation and identity checks.'),
    isEpen?l('EPEN usa la primera entrevista de cada persona en el año inicial. En los tres pares disponibles, todos los enlaces del mismo trimestre coinciden también en el mes. Se exige coincidencia del código de persona, sexo y fecha de nacimiento, con aumento de edad de cero o un año. Se excluyen identidades contradictorias. No se dispone de un factor longitudinal. El factor anual de origen no corrige la pérdida de seguimiento.',
      'EPEN uses the first interview in the baseline year. For all three available year pairs, every same-quarter match is also a same-month match. The panel person code, sex and date of birth must agree, with an age increase of zero or one year. Conflicting identities are excluded. No longitudinal weight is available. The baseline annual weight does not adjust for attrition.')
      :l('ENAHO usa el enlace oficial de personas, sexo coincidente y aumento de edad de cero a dos años. El corte del mismo mes conserva intervalos de doce meses. Las olas consecutivas incluyen entrevistas en meses distintos y pueden cambiar la composición de la muestra. El factor del par no se recalibra al restringir el mes o trimestre.',
      'ENAHO uses official person links, consistent sex and an age increase of zero to two years. The same-month sample keeps twelve-month intervals. Consecutive waves also include interviews in different months and can change sample composition. Pair weights are not recalibrated for month or quarter restrictions.'),
    l('La situación corresponde al empleo principal. Independientes incluye a quienes trabajan por cuenta propia y a los empleadores. Se distingue el desempleo abierto de la inactividad. ',
      'Employment status refers to the main job. Self-employment covers own-account workers and employers. Open unemployment is distinguished from inactivity. ')+
    (isEpen?l('La inactividad incluye el desempleo oculto. El trabajo sin pago incluye ayuda familiar y prácticas no remuneradas.',
      'Hidden unemployment is included outside the labor force. Unpaid work includes family helpers and unpaid trainees.')
      :l('La condición de actividad se reconstruye con preguntas sobre trabajo, búsqueda y disponibilidad. El trabajo familiar sin pago exige al menos 15 horas por semana.',
      'Activity status is reconstructed from work, search and availability responses. Unpaid family work requires at least 15 hours per week.')),
    profiles?l('El CSV contiene el perfil elegido.','The CSV contains the selected profile.'):
      l('Cada fila exige al menos 100 personas, 30 conglomerados y tamaño efectivo de Kish de 50. Los destinos con uno a cuatro casos se agrupan con otros de la misma fila. El CSV incluye todos los pares del grupo e intervalo seleccionados.',
        'Rows require at least 100 people, 30 survey clusters and a Kish effective sample size of 50. Destinations with one to four observations are pooled with others in the same row. The CSV includes all year pairs for the selected group and interval.')
  ].map(text=>`<p>${text}</p>`).join('');
  const scrollLeft=root.querySelector('.mobilityScroll')?.scrollLeft||0;
  const content=profiles?(profile?.html??`<p class="routeNotice" role="status">${l(
      'Los perfiles solo están disponibles para 2024–2025. Seleccione ese periodo para consultarlos.',
      'Profiles are only available for 2024–2025. Select that period to see them.')}</p>`):
    (view==='bars'?bars:matrix)+facts+trend+coverage;
  root.innerHTML=heading(l('Transiciones laborales','Labor-market transitions'),sources[source]+' ('+pair(year)+')')
    +controlsTop+switches+content+notes(sourceNote,method)+piura;
  if(profiles){
    for(const option of root.querySelectorAll('#mobilityYear option'))option.disabled=option.value!=='2024';
    if(selected){
      for(const option of root.querySelectorAll('#mobilityArea option,#mobilityFlow option')){
        const available=option.parentElement.id==='mobilityArea'?
          annual[year][horizon][option.value].profiles[flow]:selected[option.value];
        if(!available){
          option.disabled=true;
          option.title=l('Muestra insuficiente','Insufficient sample');
        }
      }
    }
  }
  if(numeric||view==='matrix')root.querySelector('.mobilityScroll').scrollLeft=scrollLeft;
  if(!profiles)drawPlot(deps,plot);
  root.querySelectorAll('.mobilityTools select,.mobilityTrend select,.originTools select').forEach(el=>{
    el.onchange=()=>{session.adjusted=false;s[el.id]=el.value;rerender()};
  });
  root.querySelectorAll('[data-cell]').forEach(el=>{
    el.onclick=()=>{[s.mobilityOrigin,s.mobilityDestination]=el.dataset.cell;rerender()};
  });
  root.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{
    s.view=el.dataset.view;
    if(s.view==='profiles'){
      s.mobilityYear='2024';
      session.adjusted=false;
    }
    rerender();
  });
  root.querySelectorAll('[data-to]').forEach(el=>el.onclick=()=>{s.mobilityDestination=el.dataset.to;rerender()});
  root.querySelector('#piuraPair').onchange=e=>{s.piura=e.target.value;rerender()};
  root.querySelector('#piuraCSV').onclick=()=>download('Piura_'+s.piura,[
    [l('Región','Region'),l('Estudio','Study'),origin,destination,'n',l('Porcentaje','Percent'),l('Menos de 20 casos','Fewer than 20 cases')],
    ...destinations.map((name,k)=>['Piura',options[s.piura],states[1],name,reference.n,reference.rates[k],reference.thin.includes(k)?1:0])
  ]);
  if(!profiles)root.querySelector('#mobilityHistory').onclick=()=>{session.table=!session.table;rerender()};
  root.querySelector('[data-mobility="csv"]').onclick=()=>{
    if(profiles){
      if(!profile?.csv)return;
      const headers=[l('Encuesta','Survey'),l('Periodo','Period'),l('Grupo de origen','Baseline group'),
        l('Intervalo','Interval'),l('Ponderación','Weight'),l('Transición','Transition'),...profile.headers];
      const data=profile.csv.map(values=>{
        const row=[sources[source],pair(year),domains[area],intervals[horizon],weighting,flows[flow],...values];
        return row.concat(Array(headers.length-row.length).fill(null));
      });
      return download(`${sources[source]}_2024_2025_${area}_${horizon}_${flow}_profiles`,[headers,...data]);
    }
    const output=[[l('Encuesta','Survey'),l('Periodo','Period'),l('Grupo de origen','Baseline group'),
      l('Intervalo','Interval'),l('Ponderación','Weight'),l('Muestra inicial','Baseline n'),
      l('Enlaces válidos','Valid matches'),l('Ambos estados conocidos','Both states known'),
      origin,destination,l('N de origen','Origin n'),l('Suma de pesos de origen','Origin weight sum'),
      l('Probabilidad (%)','Probability (%)'),l('Precisión','Precision')]];
    for(const y of years){
      const data=get(y);
      data.rows.forEach((r,a)=>{
        const add=(name,v,quality)=>output.push([sources[source],pair(y),domains[area],intervals[horizon],
          weighting,data.base,data.linked,data.n,states[a],name,r?.n,r?.weight,v,quality]);
        states.forEach((name,b)=>add(name,rate(r,b),!r?l('Base insuficiente','Insufficient support'):
          rate(r,b)==null?combined:flag(r,b)?l('Menos de 20 casos','Fewer than 20 cases'):''));
        if(r?.pooled)add(combined,r.pooled,combined);
      });
    }
    download(`${sources[source]}_${area}_${horizon}_transitions`,output);
  };
}
