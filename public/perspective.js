const number = x => x.toLocaleString('en-US', {maximumFractionDigits:2});
const soles = cut => 'S/ ' + number(cut.cents / 100);

function cents(raw) {
  // Accept local decimal keyboards, with or without correctly grouped thousands.
  let text = raw.trim().replace(/^S\/\s*/i, '');
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(text)) text = text.replaceAll(',', '');
  else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(text)) text = text.replaceAll('.', '');
  else if (/^\d{1,3}( \d{3})+([.,]\d{1,2})?$/.test(text)) text = text.replaceAll(' ', '');
  if (!/^\d+([.,]\d{1,2})?$/.test(text)) return null;
  const [whole, fraction=''] = text.split(/[.,]/);
  const value = Number(whole) * 100 + Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}


// Weighted deciles are computed from all eligible observations, not the plot.
// An income may be the cut for several deciles in a small domain.
function position(value,cuts,l){
  const i=cuts.findIndex(c=>value<=c.cents);
  if(i<0)return [9,l('Por encima del percentil 90','Above the 90th percentile'),
    l('El '+cuts[8].through.toFixed(1)+' % ganó hasta ',cuts[8].through.toFixed(1)+'% earned at most ')+soles(cuts[8])+'.'];
  const cut=cuts[i], p=(i+1)*10;
  if(cut.cents===value){
    const last=10*(cuts.findLastIndex(c=>c.cents===value)+1);
    const mass=cut.through-cut.below,below=cut.below.toFixed(1);
    const share=mass<.1?l('menos del 0.1 %','less than 0.1%'):l('el '+mass.toFixed(1)+' %',mass.toFixed(1)+'%');
    return [i,last===p?l('Coincide con el percentil '+p,'At percentile '+p):
      l('Coincide con los cortes P','At the thresholds P')+p+'–P'+last,
      l('El '+below+' % ganó menos y '+share+' declaró ese monto.',below+'% earned less and '+share+' reported the same amount.')];
  }
  if(!i)return [0,l('Por debajo del percentil 10','Below the 10th percentile'),
    l('El primer decil llega hasta ','The first decile ends at ')+soles(cut)+'.'];
  return [i,l('Entre los percentiles ','Between percentiles ')+(p-10)+l(' y ',' and ')+p,
    l('Este tramo va de ','This band runs from ')+soles(cuts[i-1])+l(' a ',' to ')+soles(cut)+'.'];
}

const decimal=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const cash=v=>'S/ '+decimal(v);
const options=choices=>Object.entries(choices).map(([key,label])=>`<option value="${key}">${label}</option>`).join('');
const field=(id,name,choices)=>`<label><span>${name}</span><select id="${id}" autocomplete="off">${options(choices)}</select></label>`;
const region=(c,epen,l)=>c==='00'?l('Perú','Peru'):c==='07'?'Callao':c==='15'?
  (epen?l('Lima y Callao','Lima and Callao'):'Lima'):window.territorialData.regions[c].name;

function comparisonPlot(el,l,row,view,amount,limits,concept){
  if(view==='table'){
    el.innerHTML=`<div class="atlasScroll" tabindex="0"><table><thead><tr><th>${l('Percentil','Percentile')}</th>
      <th>${l('Corte mensual','Monthly cut')}</th><th>${l('Por debajo','Below')}</th>
      <th>${l('Hasta el corte','At or below')}</th></tr></thead><tbody>${row.cuts.map((cut,i)=>
      `<tr><th scope="row">P${(i+1)*10}</th><td>${soles(cut)}</td><td>${cut.below.toFixed(1)} %</td><td>${cut.through.toFixed(1)} %</td></tr>`).join('')}</tbody></table></div>`;
    return;
  }
  const hist=view==='hist',density=view==='density';
  const w=Math.max(260,Math.floor(el.clientWidth)),h=w<430?224:269;
  const left=w<430?38:46,right=w-19,top=15,bottom=h-31;
  // Keep secondary earnings visible when most observations lie near zero.
  // Extend the displayed range up to the last published grid point if needed.
  const target=Math.max(2000,1.5*row.cuts[8].cents/100,amount||0,...limits);
  const limit=hist?5000:density&&concept==='secondary'?Math.min(6000,1000*Math.ceil(target/1000)):6000;
  const ymax=density?Math.max(5,Math.ceil(Math.max(...row.density)/5)*5):hist?Math.max(5,Math.ceil(Math.max(...row.bins.slice(0,20))/5)*5):100;
  const x=v=>left+(right-left)*v/limit,y=v=>top+(bottom-top)*(1-v/ymax);
  const lines=hist||density?5:4;
  let body='';
  for(let i=0;i<=lines;i++){
    const v=ymax*i/lines;
    body+=`<path d="M${left},${y(v)}H${right}" stroke="var(--line)"/><text x="${left-6}" y="${y(v)+4}" text-anchor="end">${v}%</text>`;
  }
  const spacing=limit<=3000&&w>=480?500:limit>4000&&w<480?2000:1000;
  const xticks=limit===5000&&w<480?[0,1500,3000,5000]:Array.from({length:limit/spacing+1},(_,i)=>spacing*i);
  for(const v of xticks)body+=`<text x="${x(v)}" y="${bottom+21}" text-anchor="middle">${number(v)}</text>`;
  if(limits.length>1)body+=`<rect x="${x(limits[0])}" y="${top}" width="${x(limits.at(-1))-x(limits[0])}" height="${bottom-top}" fill="#e7ad85" opacity=".35"/>`;
  if(density){
    const points=row.density.slice(0,limit/100+1).map((v,i)=>[x(100*i),y(v)]);
    const path=points.map(([a,b],i)=>(i?'L':'M')+a+','+b).join('');
    body+=`<path d="${path}V${bottom}H${left}Z" fill="var(--blue)" opacity=".13"/>
      <path class="earningsDensity" d="${path}" fill="none" stroke="var(--blue)" stroke-width="2.7" stroke-linejoin="round"/>`;
  }else if(hist){
    for(const [i,share] of row.bins.slice(0,20).entries()){
      const label='S/ '+number(i*250)+'–'+number((i+1)*250)+', '+share.toFixed(1)+' %';
      body+=`<rect x="${x(i*250)+1}" y="${y(share)}" width="${(right-left)/20-2}" height="${bottom-y(share)}" fill="#6293b4"><title>${label}</title></rect>`;
    }
  }else{
    // Only draw through published grid points. Never estimate an exact rank between them.
    const points=row.cdf.flatMap((pct,i)=>pct==null?[]:[[100*i,pct]]);
    const path=points.map(([v,pct],i)=>(i?'L':'M')+x(v)+','+y(pct)).join('');
    body+=`<path d="${path}" fill="none" stroke="var(--blue)" stroke-width="2.7" stroke-linejoin="round"/>`;
    for(const [v,pct] of points)body+=`<circle cx="${x(v)}" cy="${y(pct)}" r="2" fill="var(--blue)"><title>S/ ${number(v)}, ${pct.toFixed(1)} %</title></circle>`;
  }
  const marker=(v,kind,title)=>`<path class="${kind}" d="M${x(v)},${top}V${bottom}" fill="none"><title>${title}</title></path>`;
  const median=row.cuts[4].cents/100;
  if(median<=limit)body+=marker(median,'medianRule',l('Mediana','Median'));
  if(limits.length){
    body+=marker(limits[0],'imrRule','IMR');
    if(limits.length>1)body+=marker(limits.at(-1),'imrRule','IMR');
  }
  if(amount!=null&&amount<=limit)body+=marker(amount,'ownRule',l('Mi ingreso','My earnings'));
  const title=density?l('Densidad de ingresos (% por S/ 100)','Earnings density (% per S/ 100)'):hist?l('Porcentaje del grupo en cada tramo de S/ 250','Share of the group in each S/ 250 band'):
    l('Porcentaje que gana hasta cada monto','Share earning up to each amount');
  el.innerHTML=`<p class="axisLabel">${title}</p>
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}. ${l('Mediana','Median')} ${soles(row.cuts[4])}"><g>${body}</g></svg>
    <p class="axisMoney">${l('Ingreso mensual (S/)','Monthly earnings (S/)')}</p>
    ${amount>limit?`<p class="incomeWarning">${l('Su ingreso supera el eje del gráfico. El cálculo de su posición incluye la cola superior.','Your earnings exceed the axis range. The rank includes the full upper tail.')}</p>`:''}
    ${hist?`<p class="axisLabel">${l('El '+row.bins[20].toFixed(1)+' % gana más de S/ 5,000.',row.bins[20].toFixed(1)+'% earn over S/ 5,000.')}</p>`:''}`;
}

function assess(l,amount,limits,zones,hours,available,year='2024'){
  // Reproduce the observed hierarchy in the annual supplement for positive earnings.
  if(hours==='short'&&available==='yes'&&amount!==null)return [
    l('Compatible con subempleo por horas','Consistent with hours-related underemployment'),
    l('Trabajó menos de 35 horas y quería y podía trabajar más. Esta condición tiene prioridad sobre el ingreso.',
      'You worked fewer than 35 hours and wanted and were available to work more. This takes priority over earnings.')];
  if(amount==null)return [l('Ingrese su ingreso mensual','Enter your monthly earnings'),
    l('Use el total de sus empleos en '+year+'.','Use your total earnings from all jobs in '+year+'.')];
  if(!limits.length)return [l('IMR no disponible','IMR unavailable'),l('Revise el lugar de residencia.','Check the area of residence.')];
  const below=amount<limits[0], above=amount>=limits.at(-1);
  const comparison=below?l('Por debajo del IMR','Below the IMR'):above?l('Alcanza el IMR','At or above the IMR'):
    l('Depende de la zona de residencia','Depends on your area of residence');
  if(!hours||hours==='short'&&!available)return [comparison,l('Falta indicar la jornada y, si corresponde, si deseaba y podía trabajar más.',
    'Specify your hours and, where relevant, whether you wanted and were available to work more.')];
  if(below)return [l('Compatible con subempleo por ingresos','Consistent with income-related underemployment'),
    l('El monto es inferior a la referencia aplicable y no se cumple el criterio de subempleo por horas.',
      'Earnings fall below the applicable threshold and the hours-related criterion is not met.')];
  if(!above)return [comparison,l('Su ingreso supera algunas referencias y queda por debajo de otras. Elija el área y la zona del IMR.',
    'Your earnings meet some thresholds but fall below others. Choose your area and IMR zone.')];
  if(zones.includes('g'))return [year==='2024'?l('Alcanza la referencia del anexo','At or above the supplement threshold'):
    l('Alcanza el IMR estimado','At or above the estimated IMR'),
    zones.length===1?l('El umbral trimestral por sí solo no permite determinar empleo adecuado en Lima Metropolitana y Callao.',
      'The quarterly threshold alone cannot establish adequate employment in Metropolitan Lima and Callao.'):
      l('El resultado es compatible con empleo adecuado fuera de Lima Metropolitana y Callao. Elija una zona para precisar la comparación.',
        'Consistent with adequate employment outside Metropolitan Lima and Callao. Select a zone for a more specific comparison.')];
  return [l('Compatible con empleo adecuado','Consistent with adequate employment'),
    l('Su ingreso alcanza la referencia de '+year+' y su jornada no reúne las condiciones de subempleo por horas.',
      'Your earnings meet the '+year+' threshold and your reported hours do not meet the hours-related underemployment criteria.')];
}

export function perspective(root,l,data,imr,session={},download){
  const sources={
    epen2025:'EPEN 2025',epen2024:'EPEN 2024',enaho2025:'ENAHO 2025',enaho2024:'ENAHO 2024'
  };
  const isEpen=source=>source.startsWith('epen');
  const references={[imr.year]:imr,...imr.estimates};
  const concepts={
    main:l('Ocupación principal','Main job'),secondary:l('Ocupación secundaria','Secondary job'),
    both:l('Ambas ocupaciones','All jobs')
  };
  const areas={total:l('Todas','All areas'),urban:l('Urbana','Urban'),rural:l('Rural','Rural')};
  const groups={all:l('Todos los ocupados','All workers'),formal:l('Asalariados formales','Formal employees'),
    informal:l('Asalariados informales','Informal employees'),independent:l('Independientes y empleadores','Self-employed and employers')};
  const names={a:l('Costa rural','Rural coast'),b:l('Sierra urbana','Urban highlands'),c:l('Sierra rural','Rural highlands'),
    d:l('Costa urbana','Urban coast'),e:l('Selva urbana','Urban rainforest'),f:l('Selva rural','Rural rainforest'),
    g:l('Lima Metropolitana y Callao','Metropolitan Lima and Callao')};
  const periods=['Ene–mar','Abr–jun','Jul–sep','Oct–dic'].map((s,i)=>l(s,['Jan–Mar','Apr–Jun','Jul–Sep','Oct–Dec'][i]));
  const quarters=year=>Object.fromEntries(periods.map((p,i)=>[String(i+1),p+' '+year]));
  const views={density:l('Densidad','Density'),cdf:l('Acumulada','Cumulative'),hist:l('Histograma','Histogram'),table:l('Deciles','Deciles')};
  const [,dataset,code,area,group,q,z,view,concept]=location.hash.split('/');
  let adjusted=false;
  const safe=(v,choices,fallback)=>{
    if(!v)return fallback;
    if(Object.hasOwn(choices,v))return v;
    adjusted=true;
    return fallback;
  };
  const source=safe(dataset,sources,'epen2025');
  // Legacy shared EPEN views referred to income from all jobs.
  const initial=safe(concept,concepts,source==='epen2024'&&['cdf','hist','table'].includes(view)?'both':'main');
  const datasetFor=(v,key)=>data[v.slice(0,-4)][v.slice(-4)][key];
  const domainNames=v=>Object.fromEntries(Object.keys(datasetFor(v,state.concept)).map(c=>[c,region(c,isEpen(v),l)]));
  const state={
    source,concept:initial,code:safe(code,datasetFor(source,initial),'00'),area:safe(area,areas,'total'),group:safe(group,groups,'all'),
    quarter:safe(q,quarters(source.slice(-4)),'4'),zone:z||'auto',view:safe(view,views,'density')
  };
  root.innerHTML=`<div class="pageTitle"><h1>${l('Mi ingreso laboral en perspectiva','My earnings in perspective')}</h1>
      <p id="compareSource" class="dataOrigin"></p></div>
    <p id="compareNotice" class="routeNotice" role="status" hidden></p>
    <div class="tools incomeFilters">
      ${field('perspectiveDataset',l('Encuesta','Survey'),sources)}
      ${field('perspectiveConcept',l('Ingreso mensual','Monthly earnings'),concepts)}
      ${field('perspectiveRegion',l('Región de residencia','Region of residence'),{})}
      ${field('perspectiveArea',l('Área','Area'),areas)}
      ${field('perspectiveGroup',l('Grupo de comparación','Comparison group'),groups)}
    </div>
    <div class="compareIncome" data-private>
      <section class="incomeEntry">
        <div class="amountHead"><label for="perspectiveAmount">${l('Mi ingreso mensual (S/)','My monthly earnings (S/)')}</label>
          <button id="perspectiveClear">${l('Borrar','Clear')}</button></div>
        <input id="perspectiveAmount" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="22"
          autocorrect="off" translate="no" aria-describedby="amountHelp perspectivePrivacy" placeholder="${l('Ej. 1500','e.g. 1500')}">
        <p id="amountHelp"></p>
        <p class="localIncome">${l('El monto no se guarda ni se envía.','Your entry is never saved or sent.')}</p>
        <output id="perspectiveResult" aria-live="polite" aria-atomic="true" for="perspectiveAmount perspectiveGroup"></output>
        <div class="decileScale" aria-hidden="true">${Array.from({length:10},(_,i)=>'<span>'+(i+1)+'</span>').join('')}</div>
      </section>
      <section class="incomeDisplay">
        <div class="incomeHead"><h2>${l('Distribución anual de ingresos','Annual earnings distribution')}</h2>
          <select id="incomeView" aria-label="${l('Visualización','Display')}">${options(views)}</select></div>
        <div id="incomeLegend"></div><div id="incomeFigure"></div>
        <p id="incomeBase" class="perspectiveBase"></p>
      </section>
      <section class="incomeEntry compareIMR">
        <div id="imrControl">
          <h2>${l('Ingreso mínimo referencial','Reference income')} (IMR)</h2>
          <p id="imrOrigin"></p>
          <div class="tools imrTools">
            ${field('imrQuarter',l('Trimestre de entrevista','Interview quarter'),{})}
            ${field('imrZone',l('Zona del IMR','IMR zone'),{})}
          </div>
          <p id="imrValue"></p>
        </div>
        <p id="switchNote" hidden>${l('Para comparar con el IMR, use el ingreso total según la EPEN.',
          'Use EPEN total earnings for the IMR comparison.')}
        <button id="useIMR"></button></p>
      </section>
    </div>
    <aside class="relatedStudy" id="totalNeeded">
      <span>${l('El IMR se compara con el ingreso de todos los empleos y se interpreta junto con la jornada laboral.',
        'The IMR applies to earnings across all jobs and must be considered alongside working hours.')}</span>
      <button id="useTotal">${l('Evaluar con mi ingreso total','Check my total earnings')} →</button>
    </aside>
    <section id="employmentTest" data-private>
      <h2>${l('¿Correspondería a un empleo adecuado?','Would this count as adequate employment?')}</h2>
      <p id="imrCaution" class="incomeWarning" hidden>${l('Esta evaluación es orientativa. Usamos el IMR estimado por Yarpuy porque falta el anexo del INEI de 2025.',
        'This assessment is indicative. We use Yarpuy’s estimated IMR because the 2025 INEI supplement is unavailable to us.')}</p>
      <div class="hoursLine">
        <div class="tools">
          ${field('weeklyHours',l('Horas semanales en todos sus empleos','Weekly hours across all jobs'),{
            '':l('Indique su jornada','Select your hours'),full:l('35 horas o más','35 hours or more'),short:l('Menos de 35 horas','Under 35 hours')})}
          ${field('moreHours',l('¿Deseaba y podía trabajar más horas?','Did you want and were you able to work more?'),{
            '':l('Elija una respuesta','Select an answer'),yes:l('Sí, ambas condiciones','Yes, both'),no:l('No','No')})}
        </div>
        <output id="jobResult" for="perspectiveAmount weeklyHours moreHours" aria-live="polite"></output>
      </div>
      <p id="limaWarning" class="incomeWarning"></p>
      <section id="monthlyCheck" hidden>
        <h3>${l('Verificación mensual para Lima Metropolitana y Callao','Monthly check for Metropolitan Lima and Callao')}</h3>
        <p>${l('Para esta zona, la comparación con el IMR mensual del BCRP utiliza el ingreso sin pagos extraordinarios. La gráfica conserva el total y la referencia trimestral del INEI.',
          'For this zone, compare the BCRP monthly threshold with earnings excluding irregular payments. The chart retains total earnings and the quarterly INEI benchmark.')}</p>
        <div class="tools">
          ${field('metroMonth',l('Mes de entrevista','Interview month'),{})}
          <label><span>${l('Ingreso sin extraordinarios (S/)','Earnings excluding irregular pay (S/)')}</span>
            <input id="metroMoney" type="text" inputmode="decimal" maxlength="22" autocomplete="off" spellcheck="false" translate="no"></label>
          <output id="metroResult" for="metroMonth metroMoney" aria-live="polite"></output>
        </div>
      </section>
    </section>
    <details id="imrSchedule" hidden>
      <summary></summary>
      <div class="imrScheduleHead"><p></p><button type="button" id="imrCSV" data-tool="csv">${l('Descargar CSV','Download CSV')}</button></div>
      <div class="atlasScroll" tabindex="0"><table></table></div>
    </details>
    <p id="perspectivePrivacy">${l('El monto y las respuestas se procesan solo en este dispositivo. Se borran al salir o cambiar de idioma y quedan fuera del enlace compartido.',
      'Earnings and answers stay on this device. They are cleared on leaving or changing language and are excluded from shared links.')}</p>
    <footer id="incomeSource"></footer>
    <details><summary>${l('Cómo se calcula','How this works')}</summary><div class="studyMethod" id="incomeMethod"></div></details>
    <div class="relatedStudy" id="incomeLinks"></div>`;
  const get=id=>root.querySelector('#'+id);
  const input=get('perspectiveAmount'),clear=get('perspectiveClear'),result=get('perspectiveResult'),
    hours=get('weeklyHours'),available=get('moreHours'),figure=get('incomeFigure'),zone=get('imrZone');
  const bands=root.querySelectorAll('.decileScale span');
  const month=get('metroMonth'),ordinary=get('metroMoney');
  const months=l('Enero Febrero Marzo Abril Mayo Junio Julio Agosto Setiembre Octubre Noviembre Diciembre',
    'January February March April May June July August September October November December').split(' ');
  const schedule=get('imrSchedule');
  const zoneOrder=['d','a','b','c','e','f','g'];
  function renderSchedule(reference,origin){
    const {year,levels}=reference;
    const title=l('IMR por zona y trimestre','IMR by zone and quarter')+' ('+year+')';
    schedule.querySelector('summary').textContent=title;
    schedule.querySelector('p').textContent=origin+'. '+l('Soles mensuales. Se resaltan las referencias de su selección.',
      'Monthly soles. Highlighted figures match your selection.');
    const table=schedule.querySelector('table');
    table.setAttribute('aria-label',title+', '+origin);
    table.innerHTML=`<thead><tr><th scope="col">${l('Zona','Zone')}</th>${periods.map(p=>`<th scope="col">${p}</th>`).join('')}</tr></thead>
      <tbody>${zoneOrder.map(k=>`<tr><th scope="row">${names[k]}</th>${levels[k].map((v,i)=>
        `<td class="${zones.includes(k)&&i===+state.quarter-1?'imrSelected':''}" data-period="${periods[i]}">${decimal(v)}</td>`
      ).join('')}</tr>`).join('')}</tbody>`;
    get('imrCSV').onclick=()=>download('IMR_'+year+'_'+(reference.geographyYear?'Yarpuy':'INEI'),[
      [l('Año','Year'),l('Trimestre','Quarter'),l('Zona','Zone'),'IMR (S/)',l('Fuente','Source')],
      ...zoneOrder.flatMap(k=>levels[k].map((v,i)=>[year,i+1,names[k],v,origin]))
    ]);
  }
  function clearMetro(){
    ordinary.value=month.value='';
    ordinary.removeAttribute('aria-invalid');
    get('metroResult').replaceChildren();
  }
  function checkMetro(value){
    const section=get('monthlyCheck');
    section.hidden=!reference?.limaMonthly||state.concept!=='both'||zones.length!==1||zones[0]!=='g'||value===null||
      !(hours.value==='full'||hours.value==='short'&&available.value==='no');
    if(section.hidden){clearMetro();return;}
    const monthly=reference.limaMonthly[month.value],answer=get('metroResult');
    ordinary.closest('label').hidden=!monthly;
    if(!monthly){
      ordinary.value='';
      answer.textContent=month.value?l('Sin IMR mensual verificado para este mes. Se mantiene la comparación trimestral.',
        'No verified monthly IMR for this month. The quarterly comparison still applies.'):'';
      return;
    }
    const net=cents(ordinary.value);
    const error=ordinary.value.trim()!==''&&(net===null||net>value);
    ordinary.setAttribute('aria-invalid',String(error));
    const conclusion=error?l('Use un ingreso positivo que no supere el total ingresado.','Enter positive earnings no greater than the total above.'):
      net===null?l('Ingrese el monto mensual de todos sus empleos sin pagos extraordinarios.','Enter earnings across all jobs excluding irregular payments.'):
      net<Math.round(monthly*100)?l('Compatible con subempleo por ingresos.','Consistent with income-related underemployment.'):
        l('Compatible con empleo adecuado.','Consistent with adequate employment.');
    write(answer,['IMR '+months[+month.value-1]+' '+reference.year+' ≈ '+cash(monthly),conclusion]);
  }
  const controls={perspectiveDataset:'source',perspectiveConcept:'concept',perspectiveRegion:'code',perspectiveArea:'area',
    perspectiveGroup:'group',imrQuarter:'quarter',imrZone:'zone',incomeView:'view'};
  let promptAmount=false;
  const notice=(msg,prompt=false)=>{
    promptAmount=prompt;
    get('compareNotice').textContent=msg;
    get('compareNotice').hidden=!msg;
  };
  const write=(el,[title,detail])=>{
    const lead=document.createElement('strong');
    lead.textContent=title;
    el.replaceChildren(lead,detail);
  };
  let row,epen,reference,limits=[],zones=[];
  const plot=()=>{
    const v=cents(input.value);
    if(row)comparisonPlot(figure,l,row,state.view,v===null?null:v/100,limits,state.concept);
  };
  function update(){
    const value=cents(input.value),empty=!input.value.trim(),amount=value===null?null:value/100;
    clear.disabled=!input.value&&!hours.value;
    input.setAttribute('aria-invalid',String(!empty&&value===null));
    const [index,...description]=!empty&&value===null?[-1,l('Revise el monto','Check the amount'),
        l('Use un número positivo con hasta dos decimales.','Use a positive number with up to two decimal places.')]:
      !row?[-1,l('Sin posición estimable','Rank unavailable'),l('Muestra insuficiente para este grupo.','Insufficient sample for this group.')]:
      empty?[-1,l('Mediana del grupo','Group median')+' — '+soles(row.cuts[4]),
        l('Ingrese un monto para identificar su decil.','Enter an amount to find your decile.')]:position(value,row.cuts,l);
    write(result,description);
    bands.forEach((band,i)=>band.classList.toggle('selected',i===index||
      (index>=0&&row.cuts[i]?.cents===value)));
    const own=get('ownLegend');
    if(own)own.hidden=value===null;
    available.closest('label').hidden=hours.value!=='short';
    if(epen&&state.concept==='both')write(get('jobResult'),assess(l,amount,limits,zones,hours.value,available.value,String(reference.year)));
    checkMetro(value);
    plot();
  }

  function configure(){
    const {source,code,area,group,quarter,concept}=state;
    epen=isEpen(source);
    const year=source.slice(-4),namesByCode=domainNames(source);
    reference=epen?references[year]:null;
    const estimated=epen&&year!==String(imr.year);
    const origin=estimated?l('Estimación propia de Yarpuy','Yarpuy estimate'):l('Anexo del INEI','INEI supplement');
    get('imrQuarter').innerHTML=options(quarters(year));
    // Keep the national comparator and its threshold separate from one another.
    const domains=epen?reference.domains[code][area][+quarter-1]:[];
    const ordered=domains.slice().sort((a,b)=>reference.levels[a][+quarter-1]-reference.levels[b][+quarter-1]);
    const choices=Object.fromEntries(ordered.map(k=>[k,names[k]]));
    if(state.zone!=='auto'&&!ordered.includes(state.zone)){adjusted=true;state.zone='auto';}
    zones=state.zone==='auto'?ordered:[state.zone];
    if(month.dataset.quarter!==quarter){
      clearMetro();
      const start=3*(+quarter-1);
      month.innerHTML=`<option value="">${l('Elegir mes','Choose month')}</option>`+
        months.slice(start,start+3).map((m,i)=>`<option value="${start+i+1}">${m}</option>`).join('');
      month.dataset.quarter=quarter;
    }
    limits=zones.map(k=>reference.levels[k][+quarter-1]);
    get('perspectiveRegion').innerHTML=Object.entries(namesByCode)
      .sort(([c,a],[d,b])=>c==='00'?-1:d==='00'?1:a.localeCompare(b,'es'))
      .map(([c,name])=>`<option value="${c}">${name}</option>`).join('');
    zone.innerHTML=options(ordered.length===1?{auto:names[ordered[0]]}:
      {auto:l('Todas las zonas','All zones'),...choices});
    zone.disabled=ordered.length<=1;
    if(ordered.length===1)state.zone='auto';
    row=datasetFor(source,concept)[code][area][group];
    const histReady=row&&row.bins.every(v=>v!=null);
    if(state.view==='hist'&&!histReady){
      notice(l('El histograma contiene tramos reservados. Se muestra la distribución acumulada.',
        'Some histogram bands are withheld. Showing the cumulative distribution.'));
      state.view='cdf';
    }
    if(!row)state.view='density';
    get('incomeView').querySelector('[value=hist]').disabled=!histReady;
    get('incomeView').hidden=!row;
    for(const [id,key] of Object.entries(controls))get(id).value=state[key];
    if(adjusted)notice(l('Selección no disponible. Revise los filtros que se muestran.',
      'Selection unavailable. Please check the displayed filters.'));
    adjusted=false;
    session.table=state.view==='table';
    const route=['#perspective',source,code,area,group,epen?quarter:'4',epen?state.zone:'auto',state.view,concept].join('/');
    if(location.hash!==route)history.replaceState(null,'',route);
    get('compareSource').textContent=(epen?'EPEN':'ENAHO')+' ('+year+')';
    const job=concept==='both'?l('todos sus empleos','all jobs'):concept==='main'?l('su empleo principal','your main job'):l('sus empleos secundarios','your secondary jobs');
    get('amountHelp').textContent=l('Soles de '+year+'. Incluya el ingreso de '+job+'. ','Use '+year+' soles. Enter earnings from '+job+'. ')+
      (epen?l('Sume los pagos en especie y el autoconsumo.','Include in-kind pay and own consumption.')+
        (concept==='both'?l(' Añada los pagos extraordinarios mensualizados.',' Include the monthly share of irregular payments.'):''):
        l('Use el pago en dinero o la ganancia neta.','Use cash pay or net profits.'));
    get('imrControl').hidden=!epen;
    get('imrOrigin').textContent=origin;
    get('imrOrigin').classList.toggle('estimated',estimated);
    get('imrCaution').hidden=!estimated;
    schedule.hidden=!epen;
    if(epen)renderSchedule(reference,origin);
    get('employmentTest').hidden=!epen||concept!=='both';
    get('totalNeeded').hidden=!epen||concept==='both';
    get('switchNote').hidden=epen;
    get('useIMR').textContent=l('Comparar con el IMR de ','Compare with the IMR for ')+year+' →';
    const threshold=!limits.length?'—':limits.length>1?cash(limits[0])+' – '+cash(limits.at(-1)):cash(limits[0]);
    get('imrValue').innerHTML=`<strong>≈ ${threshold}</strong>${limits.length>1?l('Elija una zona para ver una sola línea.','Pick a zone for a single threshold.'):
      l('Umbral mensual de la zona elegida.','Monthly threshold for the selected zone.')}`;
    if(epen&&concept!=='both')get('imrValue').append(l(' Referencia para el ingreso total.',' Reference for total earnings.'));
    if(concept==='both'&&limits.length===1&&Number(limits[0].toFixed(2))<limits[0]){
      get('imrValue').append(l(' Con céntimos se alcanza desde ',' With cent amounts, the first qualifying amount is ')+cash(Math.ceil(100*limits[0])/100)+'.');
    }
    const warn=get('limaWarning');
    warn.hidden=!zones.includes('g');
    warn.textContent=estimated?l('En Lima Metropolitana y Callao, el umbral mensual puede diferir de la estimación trimestral. Alcanzar esta línea no permite concluir que el empleo sea adecuado.',
      'In Metropolitan Lima and Callao the monthly threshold can differ from this quarterly estimate. Meeting it alone cannot establish adequate employment.'):
      l('En Lima Metropolitana y Callao, algunos ingresos que alcanzan el IMR trimestral figuran como subempleo en la EPEN. La línea es solo una referencia para esa zona.',
      'In Metropolitan Lima and Callao, EPEN records some workers at or above the quarterly threshold as underemployed. Treat the line as a reference in that zone.');
    if(reference?.limaMonthly&&zones.includes('g')&&zones.length>1)warn.append(l(' Si vive allí, seleccione esa zona para consultar el contraste mensual.',' If you live there, choose that zone to access the monthly check.'));
    const legend=get('incomeLegend');
    legend.hidden=!row||session.table;
    legend.innerHTML=row?`<span class="medianSample">${l('Mediana','Median')} ${soles(row.cuts[4])}</span>
      ${epen?`<span class="imrSample">${estimated?l('IMR estimado','Estimated IMR'):limits.length>1?l('Rango de IMR','IMR range'):'IMR'} ≈ ${threshold}</span>`:''}
      <span id="ownLegend">${l('Mi ingreso','My earnings')}</span>`:'';
    root.querySelector('.decileScale').hidden=!row;

    const base=get('incomeBase');
    base.textContent=namesByCode[code]+' ('+areas[area].toLowerCase()+'). '+groups[group]+
      (concept==='secondary'?l(' con ingresos secundarios positivos.',' with positive secondary earnings.'):l(' con ingreso positivo.',' with positive earnings.'))+(row?' n = '+number(row.n)+'.':'')+
      (concept==='secondary'?l(' El grupo corresponde a la ocupación principal.',' Groups reflect the main job.'):
       concept==='both'?l(' Incluye a quienes tienen un solo empleo.',' Includes single-job workers.'):'')+
      (row?.flag?l(' Estimación referencial por precisión limitada.',' Interpret cautiously due to limited precision.'):'')+
      (row&&!histReady?l(' Se omite el histograma por tramos con pocas observaciones.',' Histogram withheld because some bands have few observations.'):'')+
      (epen?l(' El trimestre y la zona solo cambian el IMR.',' Quarter and zone only change the IMR.'):'');
    if(!row)figure.innerHTML=`<p class="incomeUnavailable">${l('No hay suficientes observaciones para mostrar esta distribución. Pruebe con otra área o grupo.',
      'There are too few observations to show this distribution. Try another area or group.')}</p>`;
    const sourceLabel=sources[source];
    get('incomeSource').textContent=l('Cálculos de Yarpuy con '+sourceLabel+' del INEI. Ocupados de 14 años o más con ingreso individual mensual positivo. El grupo laboral corresponde al empleo principal.',
      'Yarpuy calculations using INEI’s '+sourceLabel+'. Workers aged 14 or older with positive monthly individual earnings. Worker groups refer to the main job.')+
      (estimated?l(' Yarpuy estima el IMR trimestral de 2025 con ENAHO e IPC del INEI. Las zonas posibles corresponden a las observadas en la EPEN de 2024.',
        'Yarpuy estimates the 2025 quarterly IMR using ENAHO and INEI consumer prices. Zone options reflect those observed in the 2024 EPEN.'):
      epen?l(' El IMR del anexo de subempleo varía con la zona y el trimestre de entrevista. La distribución es anual.',
        'The IMR in the underemployment supplement varies by zone and interview quarter. The distribution is annual.'):'');
    get('incomeMethod').innerHTML=`<p>${l(
      'Un decil reúne aproximadamente una décima parte del grupo. Para cada corte tomamos el primer monto en céntimos que alcanza la fracción correspondiente del peso anual de la encuesta. Los empates pueden abarcar varios cortes. El cálculo incluye los ingresos que superan el eje del gráfico. Se excluyen ceros y faltantes.',
      'Each decile represents roughly a tenth of the group. Each threshold is the first amount in cents reaching that share of the annual survey weight. Ties may span several thresholds. Earnings above the visible range are included. Zeros and missing amounts are excluded.')}</p>
      <p>${l('La densidad muestra dónde se concentran los ingresos. Su área representa una proporción del grupo. Se estima con un núcleo gaussiano ponderado, ancho de S/ 150 y reflexión en cero. La acumulada une puntos publicados. El histograma, cuando está disponible, muestra intervalos de S/ 250 que incluyen el extremo superior. La posición se obtiene con los deciles ponderados, sin interpolar a partir del dibujo.',
        'Density shows where earnings cluster. The area under the curve represents a share of the group. We use a weighted Gaussian kernel with a S/ 150 bandwidth and reflection at zero. The cumulative view connects published points. When available, the histogram uses S/ 250 bands including their upper endpoints. Your band comes from weighted deciles, without interpolation from the plot.')}</p>
      ${epen?`<p>${l('La evaluación es orientativa para personas ocupadas. Se compara el ingreso mensual de todas las ocupaciones (INGTRABW) con el IMR sin redondear. Mostramos el umbral aproximado a céntimos. El IMR es una referencia estadística distinta del salario mínimo legal. El trimestre y la zona modifican solo la referencia.',
        'This is an indicative assessment for employed people. Monthly earnings across jobs (INGTRABW) are compared with the unrounded IMR. Displayed thresholds are rounded to cents. The IMR is a statistical benchmark distinct from the legal minimum wage. Quarter and zone affect only the benchmark.')}</p>
        ${estimated?`<p>${l('Para 2025 Yarpuy actualizó por separado los componentes alimentario y no alimentario de las líneas de pobreza de ENAHO 2024 con los precios de cada trimestre. Luego ponderó las líneas por dominio con los factores trimestrales de ENAHO 2025 y aplicó la relación entre miembros y perceptores de 2019. Al probar el método en 2024, la diferencia absoluta media con los 28 umbrales del INEI fue S/ 0.38.',
          'For 2025 Yarpuy updated the food and nonfood components of the 2024 ENAHO poverty lines using quarterly prices. It then averaged the lines by zone using 2025 quarterly ENAHO weights and applied the 2019 ratio of household members to earners. In a 2024 check, the mean absolute difference across INEI’s 28 thresholds was S/ 0.38.')}</p>
          <p>${l('La EPEN de 2025 no identifica la zona del IMR. Para cada departamento y área se ofrecen todas las zonas observadas durante 2024. Si hay varias, la banda abarca los cortes mínimo y máximo. La serie oficial de subempleo llega a 2024.',
          'The 2025 EPEN does not identify the IMR zone. Each department and area offers all zones observed there in 2024. Where several apply, the band spans the lowest and highest thresholds. The official underemployment series shown ends in 2024.')}</p>`:''}
        <p>${l('Con menos de 35 horas semanales, se identifica primero a quien deseaba y podía trabajar más. Para los demás se aplica el criterio de ingreso del anexo de 2024. En ese año, con los umbrales del INEI, esta regla reproduce los casos con ingreso positivo fuera de Lima Metropolitana y Callao. Dentro de ese ámbito hay 1,324 excepciones en 23,280 registros.',
        'Below 35 weekly hours, willingness and availability for additional hours take priority. Everyone else is assessed using the earnings rule from the 2024 supplement. With INEI thresholds it matched positive earners outside Metropolitan Lima and Callao that year. Within that area there were 1,324 exceptions in 23,280 records.')}</p>`:
        `<p>${l('La ENAHO mide aquí ingresos monetarios. Se consideran las ocupaciones secundarias identificadas tras las repreguntas P515. Para contrastar el IMR se requiere el ingreso de todas las ocupaciones de la EPEN del mismo año.',
          'This ENAHO series measures cash earnings. It includes secondary jobs identified through follow-up questions P515. The IMR comparison requires all-job earnings under the EPEN definition for the same year.')}</p>`}`;
    const jobs='#tendencias/'+code+'/'+(area==='rural'?'total':area)+'/secundaria/'+(epen?'annual':'history')+'/level/nominal/'+year;
    const related=epen?'#underemployment/'+code+'/'+(area==='rural'?'total':area)+'/2024/rate':
      '#distribution/'+code+'/'+(area==='rural'?'total':area)+'/'+year+'/nominal/density/level/'+group;
    get('incomeLinks').innerHTML=`<a href="${related}">${epen?l('Subempleo en la EPEN 2022–2024','EPEN underemployment 2022–2024'):l('Ingreso principal en la ENAHO','ENAHO main-job earnings')}${area==='rural'?l(' (área total)',' (all areas)'):''} →</a>
      <a href="${jobs}">${epen?l('Ocupados con horas en otra ocupación','Workers reporting hours in another job'):l('Ocupados con empleo secundario','Workers with a second job')}${area==='rural'?l(' (área total)',' (all areas)'):''} →</a>`;
    update();
  }
  function resetPrivate(){
    input.value=hours.value=available.value='';
    clearMetro();
    update();
  }
  root.onchange=e=>{
    e.stopPropagation();
    const key=controls[e.target.id];
    if(!key){
      if(e.target===hours)available.value='';
      update();
      return;
    }
    notice('');
    const surveyChanged=key==='source'&&isEpen(state.source)!==isEpen(e.target.value);
    state[key]=e.target.value;
    if(['source','concept','quarter','zone','area','code'].includes(key))clearMetro();
    if(key==='concept'||key==='source'){
      const hadAmount=!!input.value;
      input.value=hours.value=available.value='';
      get('jobResult').replaceChildren();
      if(hadAmount)notice(l('Cambió el concepto de ingreso. Ingrese el monto correspondiente.',
        'The earnings definition changed. Enter the corresponding amount.'),true);
    }
    if(key==='source'){
      if(surveyChanged)state.zone='auto';
      if(surveyChanged&&['07','15'].includes(state.code)){
        state.code=isEpen(state.source)?'15':state.code;
        notice(l('La EPEN reúne Lima y Callao. La ENAHO los separa. Verifique la región y vuelva a ingresar el monto con la nueva definición.',
          'EPEN combines Lima and Callao. ENAHO separates them. Check the region and enter the amount using the new definition.'));
      }else notice(l('Cambió la referencia. Vuelva a ingresar el monto con la definición y el año elegidos.',
        'The reference changed. Enter your earnings for the selected year and definition.'),true);
    }
    if(key==='code'||key==='area')state.zone='auto';
    configure();
  };
  root.oninput=e=>{
    e.stopPropagation();
    if(e.target===input){
      ordinary.value='';
      if(promptAmount&&cents(input.value)!==null)notice('');
      update();
    }
    if(e.target===ordinary)checkMetro(cents(input.value));
  };
  clear.onclick=()=>{resetPrivate();input.focus();};
  get('useTotal').onclick=()=>{
    const select=get('perspectiveConcept');
    select.value='both';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    input.focus();
  };
  get('useIMR').onclick=()=>{
    state.concept='both';
    const select=get('perspectiveDataset');
    select.value='epen'+state.source.slice(-4);
    select.dispatchEvent(new Event('change',{bubbles:true}));
    input.focus();
  };
  configure();
  let width=figure.clientWidth;
  session.observer=new ResizeObserver(()=>{
    if(figure.clientWidth!==width){width=figure.clientWidth;plot();}
  });
  session.observer.observe(figure);
  window.addEventListener('pagehide',resetPrivate);
  session.dispose=()=>{
    window.removeEventListener('pagehide',resetPrivate);
    input.value=hours.value=available.value='';
    clearMetro();
    root.onchange=root.oninput=null;
  };
}
