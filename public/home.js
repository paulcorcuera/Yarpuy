import {labels,topics} from './labels.js';
import {payrollSource} from './methods.js';

// Both entry points use the same levels, periods and year-over-year comparisons.
function nationalOverview({annual,market,release},l,fmt){
  const peru=annual.data['00'],total=peru.total;
  const earnings=market.earnings,pay=release.datasets.payroll;
  const national=l('Nacional','National'),urban=l('Área urbana','Urban');
  const series=(name,values,color=0)=>({name,values,color});
  const annualSeries=(id,title,base,count=false)=>({
    id,title,base,count,source:'EPEN',periods:annual.periods,
    lines:[series(national,total[id].map(r=>r[0])),series(urban,peru.urban[id].map(r=>r[0]),2)],
    detail:'#tendencias/00/total/'+id+'/annual/level/nominal/'+annual.periods.at(-1)
  });
  const employed=l('Ocupados de 14 años o más','Employed people aged 14+');
  const nationalCPI=earnings.groups.nacional.national_median;
  const first=nationalCPI.findIndex(Boolean);
  const metrics=[
    annualSeries('empleados',l('Población ocupada','Employed people'),l('Personas de 14 años o más','People aged 14+'),true),
    annualSeries('ocupacion',l('Tasa de empleo','Employment rate'),l('Población de 14 años o más','Population aged 14+')),
    annualSeries('informal',l('Empleo informal','Informal employment'),employed),
    annualSeries('cuenta',l('Trabajo por cuenta propia','Own-account work'),employed),
    {id:'earnings',title:l('Ingreso mediano real','Median real earnings'),source:'ENAHO',money:true,
      base:l('Ingreso mensual positivo del trabajo principal, 14+. Soles de diciembre de 2025, IPC nacional','Positive monthly main-job earnings, ages 14+. December 2025 soles, national CPI'),
      periods:earnings.periods.slice(first),lines:[series(national,nationalCPI.slice(first).map(r=>r[3]))],detail:'#earnings?concept=mainPay&stat=median&group=nacional&mode=national&category=allPaid&transform=level&from='+earnings.periods[first]+'&to='+earnings.periods.at(-1)},
    {id:'payroll',title:l('Puestos formales privados','Formal private jobs'),source:l('Planilla','Payroll'),count:true,monthly:true,
      base:l('Puestos registrados, incluidas personas con más de un puesto','Registered jobs, including multiple jobs held by the same person'),
      periods:pay.periods,lines:[series(national,pay.groups.nacional.raw.map(r=>r[0]))],detail:'#payroll?group=nacional&mode=raw&category=all&transform=level&from='+pay.periods[0]+'&to='+pay.periods.at(-1)}
  ];
  const format=(item,v)=>item.money?'S/ '+fmt(v,0):item.count?fmt(v,0):fmt(v,2)+' %';
  const prior=item=>item.periods.at(item.monthly?-13:-2);
  const change=item=>{
    const values=item.lines[0].values,end=values.at(-1),before=values.at(item.monthly?-13:-2);
    const last=item.periods.at(-1);
    if(prior(item)!==String(Number(last.slice(0,4))-1)+last.slice(4)||!before||end==null)return '—';
    const relative=item.count||item.money,delta=relative?100*(end/before-1):end-before;
    return (delta>0?'+':'')+fmt(delta,2)+(relative?' %':l(' p.p.',' pp'));
  };
  const period=(m,v)=>m.monthly?new Date(v+'-01T00:00:00Z').toLocaleDateString(l('es-PE','en-US'),{year:'numeric',month:'short',timeZone:'UTC'}):v;
  return {metrics,format,change,period,prior};
}

export function homePanel(deps){
  const {root,payload:{annual},shapes:market,historyData:release,l,fmt,heading,chartBlock,drawPlot,session,rerender,download,notes}=deps;
  const total=annual.data['00'].total;
  const {metrics,format,change,prior,period}=nationalOverview({annual,market,release},l,fmt);
  const [,metric,mode]=location.hash.split('/');
  session.current??=metrics.find(m=>m.id===metric)??metrics[2];
  session.homeTable??=mode==='table';
  const m=session.current;
  session.table=session.homeTable;
  history.replaceState(null,'','#home/'+m.id+(session.table?'/table':''));
  const list=metrics.map(item=>`<button type="button" class="snapshot" id="pick-${item.id}" data-metric="${item.id}" aria-pressed="${m.id===item.id}">
    <span>${item.title}<small>${item.source} (${period(item,item.periods.at(-1))} vs. ${period(item,prior(item))})</small></span>
    <b>${format(item,item.lines[0].values.at(-1))}</b><span>${change(item)}</span></button>`).join('');
  const plot={title:m.title,labels:m.periods,periods:m.periods,series:m.lines,format:v=>format(m,v),
    stamp:m.source+' ('+m.periods[0]+'–'+m.periods.at(-1)+')',unit:m.count?'count':m.money?'S/':'%'};
  const delta=k=>total[k].at(-1)[0]-total[k].at(-2)[0];
  const e=fmt(delta('empleados'),0),f=fmt(delta('formales'),0);
  const salaried=fmt(total.informal_asalariado.at(-1)[0]),independent=fmt(total.informal_independiente.at(-1)[0]);
  const years=annual.periods.slice(-2).join('–');
  root.innerHTML=heading(l('Panorama nacional','National overview'),l('Perú, indicadores seleccionados','Peru, selected indicators'))+
  `<div class="national">
    <div class="indicatorList">
      <div class="snapshot snapshotHead"><span>${l('Indicador y periodo','Indicator and period')}</span><span>${l('Nivel','Level')}</span><span>${l('Interanual','YoY')}</span></div>
      ${list}
      <p>${l('La variación interanual compara cada dato con el mismo periodo del año anterior. Las tasas varían en puntos porcentuales.','Year-over-year changes compare the same period one year earlier. Rate changes are in percentage points.')}</p>
    </div>
    <div class="homeGraphic" aria-live="polite">${chartBlock(deps,plot)}
      <p>${m.base}</p>
      <div class="homeOptions"><a href="${m.detail}">${l('Explorar serie','Explore series')} →</a>
        <button id="homeTable">${session.table?l('Gráfico','Chart'):l('Tabla','Table')}</button>
        <button id="homeCSV">CSV</button>
      </div>
    </div>
  </div>
  <section class="highlights"><h2>${l('Cambios en el empleo','Changes in employment')} <span>EPEN (${years})</span></h2>
    <div><p>${l(`El empleo creció en <b>${e}</b> personas. El aumento del empleo formal fue de <b>${f}</b> personas.`,
      `Employment rose by <b>${e}</b> people. Formal employment increased by <b>${f}</b> people.`)}</p>
      <a href="#tendencias/00/total/formales/annual/level/nominal/2025">${l('Evolución del empleo formal','Formal employment trends')} →</a></div>
    <div><p>${l(`En 2025, el <b>${independent} %</b> de los independientes, incluidos los empleadores, tenía empleo informal, frente al <b>${salaried} %</b> de los asalariados.`,
      `In 2025, <b>${independent}%</b> of self-employed workers, including employers, held informal jobs, compared with <b>${salaried}%</b> of wage employees.`)}</p>
      <a href="#mapa/00/informal">${l('Informalidad por región','Informality by region')} →</a></div>
  </section>
  <div class="themeLinks">${['perfil','industry','distribution','mobility','surveyGaps'].map(id=>`<a href="#${id}">${l(...labels[id])} →</a>`).join('')}</div>`+
  notes(l('Cálculos de Yarpuy con EPEN y ENAHO del INEI y la ','Yarpuy estimates using INEI’s EPEN and ENAHO and the ')+payrollSource(l)+'.',
    l('EPEN y ENAHO son encuestas independientes. Usamos el último año completo y factores anuales. La variación de la planilla compara el mismo mes de dos años consecutivos. Los cambios son estimaciones puntuales y no implican transiciones individuales.',
    'EPEN and ENAHO are separate surveys. We use the latest complete year and annual weights. Payroll changes compare the same month in consecutive years. Changes are point estimates and do not track individual moves.'));
  drawPlot(deps,plot);
  root.querySelectorAll('[data-metric]').forEach(b=>b.onclick=()=>{
    session.current=metrics.find(item=>item.id===b.dataset.metric);
    rerender();
    if(root.clientWidth<850)root.querySelector('.homeGraphic').scrollIntoView({block:'nearest'});
  });
  root.querySelector('#homeTable').onclick=()=>{session.homeTable=!session.table;rerender()};
  root.querySelector('#homeCSV').onclick=()=>download('Yarpuy_'+m.id,[
    [l('Fuente','Source'),l('Indicador','Indicator'),l('Base','Base'),l('Periodo','Period'),l('Unidad','Unit'),...m.lines.map(r=>r.name)],
    ...m.periods.map((period,i)=>[m.source,m.title,m.base,period,m.money?'S/':m.count?(m.monthly?l('Puestos','Jobs'):l('Personas','People')):'%',...m.lines.map(r=>r.values[i])])
  ]);
}

function firstReading(data,l,fmt){
  const {metrics,format,change,period:formatPeriod,prior}=nationalOverview(data,l,fmt);
  const selected={
    empleados:l('Personas de 14 años o más','People aged 14 and over'),
    earnings:l('Mensual, empleo principal','Monthly, main job'),
    payroll:l('Puestos registrados','Registered jobs')
  };
  const items=metrics.filter(m=>Object.hasOwn(selected,m.id)).map(m=>{
    const title=m.id==='payroll'?l('Empleo formal privado','Formal private employment'):m.title;
    const level=format(m,m.lines[0].values.at(-1)),delta=change(m),last=m.periods.at(-1);
    const period=formatPeriod(m,last),baseline=formatPeriod(m,prior(m));
    const prices=m.money?l(', S/ de dic. 2025',', Dec 2025 soles'):'';
    const source=m.source+' '+period+prices;
    const variation=l('Variación interanual','Year-over-year change');
    return `<a href="#home/${m.id}" title="${m.base}" aria-label="${title}, ${level}. ${m.base}. ${m.source} ${period}. ${variation} ${delta} vs. ${baseline}">
        <span class="statLabel">${title}</span>
        <strong>${level}</strong><span class="statChange">${delta} <span>vs. ${baseline}</span></span>
        <small>${selected[m.id]}<br>${source}</small>
      </a>`;
  }).join('');
  return `<div class="firstReading">
    <div class="readingHead"><h2>${l('Indicadores nacionales','National indicators')}</h2><span>${l('Variación interanual','Year-over-year change')}</span></div>
    <div class="readingValues">${items}</div>
  </div>`;
}

// Landing page. Geography and the rate denominator match the annual EPEN map.
export function landing(container,l,fmt,data){
  const {regions,shapes}=window.territorialData;
  const {edges,colors}=window.informalScale;
  const name=c=>c==='00'?l('Perú','Peru'):c==='15'?l('Lima y Callao','Lima and Callao'):regions[c].name;
  const rate=c=>regions[c].informal[0];
  const percent=c=>fmt(rate(c),1)+' %';
  const paths=Object.keys(shapes).sort((a,b)=>name(a).localeCompare(name(b),'es')).map((c,i)=>
    `<a href="#perfil/${c}/informal/00" aria-label="${name(c)}, ${percent(c)}" data-place="${c}" tabindex="${i?-1:0}">
      <path fill="${colors[edges.filter(t=>rate(c)>=t).length]}" fill-rule="evenodd" d="${shapes[c].path}"/></a>`).join('');
  const topicsList=topics.map(({question,links})=>`<section>
    <h3>${l(...question)}</h3>
    <div>${links.map(k=>`<a href="#${k}">${l(...labels[k])}</a>`).join('')}</div>
  </section>`).join('');
  const step=320/colors.length;
  const legend=`<svg class="keyScale" viewBox="0 0 320 39" aria-hidden="true">
    ${colors.map((color,i)=>`<rect x="${i*step}" y="2" width="${step}" height="10" fill="${color}"/>`).join('')}
    ${edges.map((v,i)=>`<text x="${(i+1)*step}" y="30" text-anchor="middle">${v}</text>`).join('')}</svg>`;
  container.innerHTML=`<div class="opening">
    <section class="introduction">
      <h1>${l('El mercado laboral en el Perú','Peru’s labor market')}</h1>
      <p>${l('Yarpuy es un observatorio independiente que estudia el empleo, los ingresos y la desigualdad en el Perú. Usamos encuestas del INEI y la',
        'Yarpuy is an independent observatory studying employment, earnings and inequality in Peru. We use INEI surveys and the')} ${payrollSource(l)}.</p>
      ${firstReading(data,l,fmt)}
      <div class="introLinks">
        <a class="overviewLink" href="#home">${l('Ver panorama nacional','View national overview')} <span aria-hidden="true">→</span></a>
        <a class="factsLink" href="#hechos">${l(...labels.hechos)} <span aria-hidden="true">→</span></a>
        <a class="incomeLink" href="#perspective">${l(...labels.perspective)} <span aria-hidden="true">→</span></a>
      </div>
    </section>
    <section class="interests">
      <h2>${l('Explorar por tema','Explore by topic')}</h2>
      ${topicsList}
    </section>
    <figure class="introMap">
      <figcaption>
        <h2>${l('Empleo informal por región','Informal employment by region')}</h2>
        <p>${l('Porcentaje de ocupados de 14 años o más','Share of employed people aged 14 and over')}</p>
      </figcaption>
      <div class="mapSpot"><strong>${percent('00')}</strong><span>${name('00')}</span></div>
      <svg class="miniPeru" viewBox="140 1 380 550" role="group" aria-label="${l('Elija una región para abrir su perfil. Use las flechas para recorrer el mapa.','Choose a region to open its profile. Use arrow keys to move across the map.')}">${paths}</svg>
      ${legend}
      <p class="mapHint">${l('Seleccione una región para ver su perfil.','Select a region to view its profile.')}</p>
      <div class="regionFoot"><small>${l('Yarpuy con EPEN 2025','Yarpuy using EPEN 2025')}</small>
        <a href="#mapa/00/informal">${l('Ver mapa','Open map')} →</a></div>
    </figure>
  </div>`;
  const map=container.querySelector('.miniPeru');
  const places=[...map.querySelectorAll('a')];
  const spot=container.querySelector('.mapSpot');
  const show=c=>{
    spot.querySelector('strong').textContent=percent(c);
    spot.querySelector('span').textContent=name(c);
  };
  const reset=()=>show(map.querySelector('a:focus')?.dataset.place??'00');
  for(const place of places){
    place.onpointerenter=place.onfocus=()=>show(place.dataset.place);
    place.onpointerleave=place.onblur=reset;
  }
  map.onkeydown=ev=>{
    const i=places.indexOf(ev.target);
    const target={ArrowDown:i+1,ArrowRight:i+1,ArrowLeft:i-1,ArrowUp:i-1,Home:0,End:places.length-1}[ev.key];
    if(i<0||target===undefined)return;
    ev.preventDefault();
    const next=places[(target+places.length)%places.length];
    ev.target.setAttribute('tabindex','-1');
    next.setAttribute('tabindex','0');
    next.focus();
  };
}
