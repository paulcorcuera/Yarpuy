import {copy} from './pageCopy.js';

export function businessesPanel(deps){
  const {root,payload,l,fmt,controls,table,download,heading,notes,session,chartBlock,drawPlot,rerender,buttons}=deps;
  const areas={total:l('Nacional','National'),urban:l('Urbano','Urban'),rural:l('Rural','Rural')};
  const groups={all:l('Todos','All'),registered:l('Con RUC','With RUC'),unregistered:l('Sin RUC','Without RUC')};
  const metrics={
    sales:l('Ventas','Sales'),profit:l('Ganancia neta','Net profit'),
    cash:l('Ingreso laboral neto monetario (P530A)','Net cash earnings (P530A)'),
    medianCash:l('Mediana del ingreso laboral neto monetario (P530A)','Median net cash earnings (P530A)'),
    medianSales:l('Mediana de ventas','Median sales'),medianProfit:l('Mediana de ganancia','Median profit'),
    unpaid:l('Familiares sin pago','Unpaid family workers'),paid:l('Trabajadores con pago','Paid workers'),
    withUnpaid:l('Con ayuda familiar sin pago','With unpaid family help')
  };
  const plots={
    means:[l('Promedios de ventas, ganancia e ingreso laboral','Mean sales, profit and earnings'),['sales','profit','cash']],
    medians:[l('Medianas de ventas, ganancia e ingreso laboral','Median sales, profit and earnings'),['medianSales','medianProfit','medianCash']],
    percentiles:[l('Distribución de ventas, ganancia e ingreso laboral','Sales, profit and earnings distributions'),['sales','profit','cash']],
    work:[l('Trabajadores por negocio, sin el titular','Workers per business, excluding the owner'),['unpaid','paid']],
    share:[l('Negocios con familiares sin pago','Businesses with unpaid family workers'),['withUnpaid']]
  };
  const titles={means:l('Promedios mensuales','Monthly averages'),medians:l('Medianas mensuales','Monthly medians'),
    percentiles:l('Distribución por percentil','Distribution by percentile'),
    work:l('Personal por negocio','Workers per business'),share:l('Ayuda familiar sin pago','Unpaid family help')};
  const years=payload.years.map(String),options=Object.fromEntries(years.map(y=>[y,y]));
  const valid=(key,choices,fallback)=>Object.hasOwn(choices,key)?key:fallback;
  if(!session.filters){
    const [,a,g,m,y]=location.hash.split('/');
    session.filters={area:valid(a,areas,'total'),group:valid(g,groups,'all'),metric:valid(m,plots,'means'),year:valid(y,options,years.at(-1))};
  }
  const {area,group,metric,year}=session.filters;
  history.replaceState(null,'',['#businesses',area,group,metric,year].join('/'));
  const monetary=['means','medians','percentiles'].includes(metric);
  const full=y=>payload.data[area][y]?.[group];
  const row=y=>monetary?full(y)?.common:full(y),current=row(year);
  const distribution=metric==='percentiles';
  const labels=distribution?['P5','P10','P25','P50','P75','P90','P95']:
    Array.from({length:+years.at(-1)-years[0]+1},(_,i)=>String(+years[0]+i));
  const units=k=>['paid','unpaid'].includes(k)?'count':k==='withUnpaid'?'%':'S/';
  const format=(k,v)=>v==null?'—':units(k)==='count'?fmt(v,2):units(k)==='%'?fmt(v,1)+' %':'S/ '+fmt(v,0);
  const value=(r,k)=>format(k,r[k])+(r.flagged.includes(k)?' *':'');
  const [title,keys]=plots[metric];
  const label=k=>metrics[metric==='medians'?plots.means[1][keys.indexOf(k)]:k];
  const observation=x=>distribution?current:row(x);
  const field=(k,x)=>distribution?k+x:k;
  const positions=distribution?labels:years;
  const percentile=l('Percentil','Percentile');
  const series=keys.map((k,i)=>({
    name:label(k),color:[0,2,1][i],values:labels.map(x=>observation(x)?.[field(k,x)]??null),
    flags:labels.map(x=>observation(x)?.flagged.includes(field(k,x)))
  }));
  const plot={title:distribution?title+' (S/) — '+year:title,periods:labels,labels,bars:distribution,
    selected:labels.indexOf(distribution?'P50':year),unit:units(keys[0]),series,
    format:v=>format(keys[0],v),floor:Math.min(0,...series.flatMap(s=>s.values)),
    xTitle:distribution?l('Percentil de cada distribución. P50 es la mediana.','Percentile of each distribution. P50 is the median.'):
      l('Año de encuesta — 2020 sin cobertura anual','Survey year — Incomplete coverage in 2020'),
    tooltip:i=>!observation(labels[i])?l('2020 — Sin dato anual','2020 — No annual estimate'):
      '<strong>'+labels[i]+'</strong>'+keys.map(k=>'<div>'+label(k)+' <b>'+value(observation(labels[i]),field(k,labels[i]))+'</b></div>').join(''),
    tableHTML:session.table?table([distribution?percentile:l('Año','Year'),...keys.map(label)],
      positions.map(x=>[x,...keys.map(k=>value(observation(x),field(k,x)))])):null};
  const fields={
    area:[l('Ámbito','Area'),areas],group:[l('Registro del negocio','Business registration'),groups],
    metric:[l('Indicador','Indicator'),titles],year:[distribution?l('Año','Year'):l('Año destacado','Highlight year'),options]
  };
  const tools=Object.entries(fields).map(([k,[label,list]])=>controls('business-'+k,label,list,session.filters[k])).join('');
  const highlights=monetary?(metric==='means'?plots.means[1]:plots.medians[1]):['unpaid','paid','withUnpaid'];
  const summaryTitle=monetary?(metric==='means'?titles.means:titles.medians):
    l('Personal por negocio y ayuda familiar','Workers per business and family help');
  const count=monetary?l('Muestra común','Matched sample')+' <b>'+fmt(current.n,0)+'</b>'+l(' de ',' of ')+fmt(full(year).n,0)+l(' entrevistas',' interviews'):
    l('Entrevistas incluidas','Interviews included')+' <b>'+fmt(current.n,0)+'</b>';
  const summary=`<section class="businessSummary"><h2>${summaryTitle} — ${year}</h2>
    <dl>${highlights.map((k,i)=>`<div><dt>${monetary?metrics[plots.means[1][i]]:metrics[k]}</dt><dd>${value(current,k)}</dd></div>`).join('')}</dl>
    <p>${count} — ${l('Titulares estimados','Estimated operators')} <b>${fmt(current.people,0)}</b></p></section>`;
  const source=(monetary?l('Las tres series usan los mismos titulares con montos válidos en ambos módulos. Los importes corresponden al mes previo a la entrevista, en soles corrientes.',
    'All three series use the same operators with valid amounts in both modules. Amounts are in current soles for the month before the interview.'):
    l('Los promedios incluyen los negocios que declararon cero y excluyen al titular. Para medir el personal se incluyen también los negocios sin dato de ingreso en P530A.',
    'Worker averages include businesses reporting zero and exclude the owner. Staffing figures also cover businesses with no P530A amount.'))+
    (series.some(s=>s.flags.some(Boolean))||highlights.some(k=>current.flagged.includes(k))||
      distribution&&current.nonpositiveProfit>0&&current.flagged.includes('nonpositiveProfit')?
      l(' * Estimación referencial por baja precisión.',' * Interpret low-precision estimates with caution.'):'');
  const profitNote=current.nonpositiveProfit===0?l('En esta muestra no se observaron pérdidas ni ganancias nulas.',
    'This sample recorded no losses or zero profits.'):
    l('Titulares con pérdidas o ganancia nula','Operators with losses or zero profit')+' — '+fmt(current.nonpositiveProfit,2)+' %'+
      (current.flagged.includes('nonpositiveProfit')?' *':'')+'.';
  const guide=distribution?'<p class="studyHint">'+l('Cada variable se ordena por separado. Las tres barras de un percentil pueden corresponder a distintos titulares.',
    'Each measure is ranked separately. The three bars at a given percentile may represent different operators.')+' '+profitNote+'</p>':'';
  root.innerHTML=heading(l('Negocios de trabajadores independientes','Businesses of self-employed workers'),
    l('INEI — ENAHO, empleo y trabajo independiente — 2013–2025','INEI — ENAHO employment and self-employment modules — 2013–2025'))+
    `<div class="tools businessTools">${tools}${buttons(deps)}</div>`+summary+chartBlock(deps,plot)+guide+notes(source,copy(l,'businesses.method'));
  for(const k of Object.keys(fields)){
    const select=root.querySelector('#business-'+k);
    select.onchange=()=>{session.filters[k]=select.value;rerender()};
  }
  root.querySelector('[data-study="table"]').onclick=()=>{session.table=!session.table;rerender()};
  root.querySelector('[data-study="csv"]').onclick=()=>{
    if(distribution)return download('Yarpuy-ENAHO04-'+area+'-'+group+'-'+year+'-percentiles',[
      [l('Año','Year'),l('Ámbito','Area'),l('Registro','Registration'),l('Muestra','Sample'),l('Titulares','Operators'),percentile,
        ...keys.map(k=>metrics[k]+' (S/)'),...keys.map(k=>metrics[k]+l(' — Referencial',' — Caution')),
        l('Ganancia nula o pérdida (%)','Zero profit or loss (%)'),l('Referencial','Caution')],
      ...labels.map(x=>[year,areas[area],groups[group],current.n,current.people,x,
        ...keys.map(k=>current[k+x]),...keys.map(k=>Number(current.flagged.includes(k+x))),
        current.nonpositiveProfit,Number(current.flagged.includes('nonpositiveProfit'))])
    ]);
    const columns=monetary?[...plots.means[1],...plots.medians[1]]:highlights;
    download('Yarpuy-ENAHO04-'+area+'-'+group+(monetary?'-P530A':'-staff'),[
      [l('Año','Year'),l('Ámbito','Area'),l('Registro','Registration'),l('Muestra','Sample'),l('Titulares','Operators'),
        ...columns.map(k=>metrics[k]+(units(k)==='count'?'':' ('+units(k)+')')),
        ...columns.map(k=>metrics[k]+l(' — Referencial',' — Caution'))],
      ...years.map(y=>[y,areas[area],groups[group],row(y).n,row(y).people,
        ...columns.map(k=>row(y)[k]),...columns.map(k=>Number(row(y).flagged.includes(k)))])
    ]);
  };
  if(!session.table)drawPlot(deps,plot);
}
