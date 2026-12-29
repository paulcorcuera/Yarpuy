import {copy} from './pageCopy.js';
import {finding,viewSwitch} from './market.js';
// All controls operate on aggregated tables. No individual payroll records are loaded.
const options=(values,label)=>Object.fromEntries(values.map(v=>[v,label(v)]));
const pick=(v,allowed,fallback)=>allowed.includes(v)?v:fallback;
const mapCodes=({payload,regionName})=>options(Object.keys(payload.data),regionName);
const csvButton=l=>`<button data-tool="csv" id="detailCSV">${l('Descargar CSV','Download CSV')}</button>`;
const star=cell=>cell.flag?' *':'';
const number=(fmt,v)=>v==null?'—':fmt(v,0);
const pct=(fmt,v)=>v==null?'—':fmt(v,2)+' %';
function bind({root,session,rerender},fields,save){
  for(const [id,key] of Object.entries(fields)){
    const input=root.querySelector('#'+id);
    input.onchange=()=>{session.filters[key]=input.value;rerender()};
  }
  root.querySelector('#detailCSV').onclick=save;
  const swap=root.querySelector('#detailTable');
  if(swap)swap.onclick=()=>{session.table=!session.table;rerender()};
}

export function transitionsPanel(deps){
  const {root,payload,l,fmt,controls,table,download,heading,notes,regionName,session,chartBlock,drawPlot}=deps;
  const {origins,destinations,periods,data}=payload;
  const labels={
    T_mismo:l('Temporal en la misma empresa','Temporary at the same firm'),
    P_mismo:l('Indefinido en la misma empresa','Permanent at the same firm'),
    T_otro:l('Temporal en otra empresa','Temporary at another firm'),
    P_otro:l('Indefinido en otra empresa','Permanent at another firm'),
    sin_planilla:l('Fuera de la planilla privada','Off the private payroll'),
    otro_o_incierto:l('Otra modalidad o sin determinar','Other or undetermined')
  };
  const originNames={T:l('Temporal','Temporary'),P:l('Indefinido','Permanent')};
  const months=[...new Set(periods.map(p=>p.slice(5)))];
  const monthNames=options(months,m=>{
    const name=new Intl.DateTimeFormat(l('es','en'),{month:'long',timeZone:'UTC'}).format(new Date('2024-'+m+'-01T00:00:00Z'));
    return name[0].toUpperCase()+name.slice(1);
  });
  const years=[...new Set(periods.map(p=>p.slice(0,4)))];
  const span=y=>y+' → '+(+y+1);
  if(!session.filters){
    const [,c,m,o,y,k,u]=location.hash.split('/');
    session.filters={code:pick(c,Object.keys(data),'00'),month:pick(m,months,'02'),origin:pick(o,origins,'T'),
      year:pick(y,years,years.at(-1)),focus:pick(k,destinations,'all'),unit:pick(u,['count','rate'],'rate')};
  }
  const {code,month,origin,year,focus,unit}=session.filters;
  history.replaceState(null,'',['#transitions',code,month,origin,year,focus,unit].join('/'));
  const rates=unit==='rate',all=focus==='all', place=regionName(code);
  const monthText=monthNames[month];
  const pair=y=>data[code][y+'-'+month];
  const count=(y,o,k)=>pair(y)[o][destinations.indexOf(k)];
  const rate=(y,o,k)=>{
    const n=count(y,o,k),base=pair(y).total[o];
    return n==null||!base?null:100*n/base;
  };
  const display=rates?v=>pct(fmt,v):v=>number(fmt,v);
  const toolbar=`<div class="tools detailTools">
    ${controls('transitionRegion',l('Territorio de origen','Origin territory'),mapCodes(deps),code)}
    ${controls('transitionMonth',l('Mes de referencia','Reference month'),monthNames,month)}
    ${controls('transitionOrigin',l('Contrato inicial','Initial contract'),originNames,origin)}
    ${controls('transitionFocus',l('Un año después','One year later'),{all:l('Todos los destinos','All outcomes'),...labels},focus)}
    ${controls('transitionUnit',l('Medida','Measure'),{rate:l('Porcentaje','Percent'),count:l('Trabajadores','Workers')},unit)}
    <div class="studyActions"><button id="detailTable">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button>${csvButton(l)}</div></div>`;
  const series=(all?destinations:[focus]).map(k=>{
    const color=destinations.indexOf(k);
    const toggle={key:all?k:'all',label:all?l('Ver solo ','Show only ')+labels[k]:l('Ver todos los destinos','Show all outcomes')};
    return {name:labels[k],color,toggle,dash:['','6 3','','6 3','2 4','4 3'][color],values:years.map(y=>(rates?rate:count)(y,origin,k))};
  });
  const plot={
    title:l('Destino de los trabajadores con contrato ','Outcomes for workers with ')+
      originNames[origin].toLowerCase()+l('',' contracts'),
    periods:years,labels:years,tipLabels:years.map(y=>monthText+' ('+span(y)+')'),stamp:monthText+' ('+span(year)+')',selected:years.indexOf(year),
    xTitle:l('Año de origen','Origin year')+' ('+l(monthText.toLowerCase(),monthText)+')',
    unit:rates?'%':'count',format:display,series,floor:all?0:undefined,ceiling:all&&rates?100:undefined
  };
  const sub=pair(year);
  const compare=destinations.map(k=>[labels[k],...origins.map(o=>{
    const n=count(year,o,k),r=rate(year,o,k);
    return n==null?'—':`<b>${display(rates?r:n)}</b><small>${rates?number(fmt,n):pct(fmt,r)}</small>`;
  })]);
  compare.push([l('Trabajadores al inicio','Workers at start'),...origins.map(o=>number(fmt,sub.total[o]))]);
  // Highlight the same-employer outcome used in the briefing, without
  // suggesting that the job was uninterrupted between the two snapshots.
  const permanent=count(year,origin,'P_mismo');
  const base=number(fmt,sub.total[origin]),remaining=number(fmt,permanent);
  const fact=permanent==null||!all?'':`<p class="contractFact">${origin==='T'?
    l(`De los <b>${base}</b> trabajadores con contrato temporal, <b>${remaining}</b> tenían un contrato indefinido en la misma empresa un año después.`,
      `Of <b>${base}</b> temporary workers, <b>${remaining}</b> had a permanent contract at the same firm one year later.`):
    l(`De los <b>${base}</b> trabajadores con contrato indefinido, <b>${remaining}</b> tenían ese tipo de contrato en la misma empresa un año después.`,
      `Of <b>${base}</b> permanent workers, <b>${remaining}</b> had a permanent contract at the same firm one year later.`)}</p>`;
  const outcome=focus==='sin_planilla'?l('ya no figuraba en la planilla privada','were off the private payroll'):
    focus==='otro_o_incierto'?l('figuraba en otra modalidad o sin contrato identificable','had another or undetermined contract type'):
    l('tenía contrato ','were ')+(labels[focus]||'').toLowerCase();
  const summary=`<section class="contractMatrix">
    <div class="tools"><h2>${l('Un año después','One year later')} <span class="factsScope">${place} (${monthText})</span></h2>
      ${controls('transitionYear',l('Periodo','Period'),options(years,span),year)}</div>
    ${finding(l,all?fact.replace(/<[^>]*>/g,''):rate(year,origin,focus)==null?'':l(
      `De quienes tenían contrato ${originNames[origin].toLowerCase()} en ${monthText.toLowerCase()} de ${year}, el ${pct(fmt,rate(year,origin,focus))} ${outcome} un año después.`,
      `Of workers with ${originNames[origin].toLowerCase()} contracts in ${monthText} ${year}, ${pct(fmt,rate(year,origin,focus))} ${outcome} one year later.`))}${table([l('Destino según contrato inicial','Outcome by initial contract'),...origins.map(o=>originNames[o])],compare)}</section>`;
  const masked=years.some(y=>origins.some(o=>pair(y)[o].includes(null)));
  const source=l('Datos abiertos de la Planilla Electrónica del MTPE (2020–2025). Se compara el puesto principal en el mismo mes de dos años consecutivos. La ausencia en la planilla privada no implica desempleo.',
    'MTPE open electronic payroll data (2020–2025). Main jobs are compared in the same month of consecutive years. Absence from the private payroll does not imply unemployment.')+
    (masked?l(' El guion indica un dato reservado.',' A dash marks a withheld cell.'):'');
  const method=copy(l,'transitions.method');
  root.innerHTML=heading(l('Transiciones de contrato','Contract transitions'),l('Planilla Electrónica','Electronic payroll')+' (2020–2025)')+
    toolbar+'<div class="contractPlot '+(all?'allDestinations':'oneDestination')+'">'+chartBlock(deps,plot)+'</div>'+summary+notes(source,method);
  bind(deps,{transitionRegion:'code',transitionMonth:'month',transitionOrigin:'origin',transitionFocus:'focus',transitionYear:'year',transitionUnit:'unit'},()=>{
    const rows=[[l('Fuente','Source'),l('Territorio inicial','Origin territory'),l('Inicio','Start'),l('Fin','End'),l('Contrato inicial','Initial contract'),l('Destino','Outcome'),l('Trabajadores al inicio','Workers at start'),l('Trabajadores','Workers'),'%',l('Reservado','Withheld')]];
    for(const y of years)for(const o of origins)for(const k of destinations){
      rows.push(['MTPE',place,y+'-'+month,(+y+1)+'-'+month,originNames[o],labels[k],pair(y).total[o],count(y,o,k),rate(y,o,k),count(y,o,k)==null?1:0]);
    }
    download('MTPE_transitions_'+code+'_'+month,rows);
  });
  for(const button of root.querySelectorAll('[data-destination]')){
    button.onclick=()=>{
      session.filters.focus=button.dataset.destination;
      deps.rerender();
      root.querySelector('[data-destination]')?.focus({preventScroll:true});
    };
  }
  drawPlot(deps,plot);
}

export function underemploymentPanel(deps){
  const {root,payload,l,fmt,controls,table,download,heading,notes,regionName,session,chartBlock,drawPlot}=deps;
  const years=payload.years.map(String);
  const types={under:l('Subempleo total','Total underemployment'),hours:l('Por horas','Hours-related'),income:l('Por ingresos','Income-related'),
    adequate:l('Empleo adecuado','Adequate employment'),unemployed:l('Desempleo','Unemployment')};
  const population={pea:l('Población económicamente activa','Labor force'),formal:l('Ocupados formales','Formal workers'),informal:l('Ocupados informales','Informal workers')};
  const areaNames={total:l('Total','Total'),urban:l('Urbana','Urban')};
  if(!session.filters){
    const [,c,a,y,m,v]=location.hash.split('/');
    session.filters={code:pick(c,Object.keys(payload.data),'00'),area:pick(a,Object.keys(areaNames),'total'),
      year:pick(y,years,years.at(-1)),unit:pick(m,['people','rate'],'rate'),view:v==='trend'?'trend':'compare'};
  }
  const {code,area,year,unit,view}=session.filters;
  const trend=view==='trend';
  history.replaceState(null,'',['#underemployment',code,area,year,unit].join('/')+(trend?'/trend':''));
  const data=payload.data[code][area],point=data[year],rates=unit==='rate';
  const place=regionName(code)+(area==='urban'?l(' (urbana)',' (urban)'):'');
  const main=rates?v=>pct(fmt,v):v=>number(fmt,v);
  const cell=value=>value?
    `<b>${main(value[unit])}${star(value)}</b><small>${rates?number(fmt,value.people):pct(fmt,value.rate)}</small>`:'—';
  const toolbar=`<div class="tools detailTools">
    ${controls('underRegion',l('Territorio','Territory'),mapCodes(deps),code)}
    ${controls('underArea',l('Área','Area'),areaNames,area)}
    ${controls('underYear',l('Año','Year'),options(years,y=>y),year)}
    ${controls('underUnit',l('Medida','Measure'),{rate:l('Porcentaje','Percent'),people:l('Personas','People')},unit)}
    <div class="studyActions">${csvButton(l)}</div></div>`;
  const seriesKeys=['under','hours','income'];
  const values=seriesKeys.map((k,i)=>`<div class="underStat c${i}"><h3>${types[k]}</h3>
      <strong>${main(point[k][unit])}${star(point[k])}</strong><span>${rates?number(fmt,point[k].people)+l(' personas',' people'):pct(fmt,point[k].rate)+l(' de la PEA',' of the labor force')}</span></div>`).join('');
  const rows=[[l('Población estimada','Estimated population'),number(fmt,point.pea),number(fmt,point.formal.workers),number(fmt,point.informal.workers)]];
  for(const k of Object.keys(types))rows.push([types[k],cell(point[k]),cell(point.formal[k]),cell(point.informal[k])]);
  const matrix=table([l('Condición','Status'),l('PEA','Labor force'),population.formal,population.informal],rows);
  const plot={title:l('Evolución del subempleo','Underemployment over time')+(rates?l(' (% de la PEA)',' (% of labor force)'):l(' (personas)',' (people)')),
    periods:years,labels:years,selected:years.indexOf(year),unit:rates?'%':'count',format:main,floor:0,
    series:seriesKeys.map(k=>({name:types[k],values:years.map(y=>data[y][k][unit]),flags:years.map(y=>data[y][k].flag)}))};
  const flag=plot.series.some(s=>s.flags.some(Boolean))||[point,point.formal,point.informal].some(r=>Object.keys(types).some(k=>r[k]?.flag));
  const source=l('INEI, EPEN y archivos de subempleo e ingreso mínimo referencial (2022–2024). Las tasas se calculan sobre la población de cada columna.',
    'INEI, EPEN and supplementary underemployment and reference income files (2022–2024). Rates use each column’s population.')+
    (code==='15'?l(' Lima incluye al Callao.',' Lima includes Callao.'):'')+(flag?l(' * Estimación referencial.',' * Use estimate with caution.'):'');
  const method=copy(l,'underemployment.method');
  const views=viewSwitch(l,'under',{compare:l('Por formalidad','By formality'),trend:l('Evolución','Trends')},view);
  root.innerHTML=heading(l('Subempleo por horas e ingresos','Underemployment by hours and earnings'),'EPEN ('+year+')')+toolbar+views+
    finding(l,point.income.flag||point.under.flag||!point.under.people?'':l(
      `de los subempleados en ${year} tenía ingresos insuficientes. El resto trabajaba menos horas de las deseadas.`,
      `of underemployed people had inadequate earnings in ${year}. The rest worked insufficient hours.`),
      point.under.people?fmt(100*point.income.people/point.under.people)+' %':'')+
    `<div class="lineHead"><h2>${place}</h2><span>${population.pea} &nbsp; <b>${number(fmt,point.pea)}</b></span></div>`+
    (!trend?`<div class="underGrid">${values}</div>
    <section class="underMatrix"><h2>${l('Condición laboral y formalidad','Employment status and formality')} (${year})</h2>${matrix}</section>`:
    `<div class="tools underHistory"><h2>${l('Serie anual','Annual series')} (2022–2024)</h2><button id="detailTable">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button></div>`+
    chartBlock(deps,plot))+notes(source,method);
  root.insertAdjacentHTML('beforeend',`<aside class="relatedStudy">
    <h2>${l('Ingreso mínimo referencial por zona y trimestre','Reference income by zone and quarter')}</h2>
    ${copy(l,'underemployment.imr')}
    <a href="#perspective/epen2025/${code}/${area}/all/4/auto/density/both">${l('Comparar mi ingreso con el IMR estimado de 2025','Compare my earnings with the estimated 2025 IMR')} →</a>
    <a href="#perspective/epen2024/${code}/${area}/all/4/auto/density/both">${l('Comparar con el IMR del INEI de 2024','Compare with INEI’s 2024 IMR')} →</a></aside>`);
  root.querySelectorAll('.viewSwitch [data-view]').forEach(button=>button.onclick=()=>{
    session.filters.view=button.dataset.view;
    deps.rerender();
  });
  bind(deps,{underRegion:'code',underArea:'area',underYear:'year',underUnit:'unit'},()=>{
    const rows=[['EPEN',l('Área','Area'),l('Año','Year'),l('Grupo','Group'),l('Población estimada','Estimated population'),l('Condición','Status'),l('Personas','People'),'%',l('Referencial','Flagged')]];
    for(const y of years)for(const [group,title] of Object.entries(population)){
      const r=group==='pea'?data[y]:data[y][group];
      for(const [k,label] of Object.entries(types)){
        if(!r[k])continue;
        rows.push([regionName(code),areaNames[area],y,title,r.pea??r.workers,label,r[k].people,r[k].rate,+r[k].flag]);
      }
    }
    download('EPEN_underemployment_'+code+'_'+area,rows);
  });
  drawPlot(deps,plot);
}
