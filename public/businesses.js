import {copy} from './pageCopy.js';

export function businessesPanel(deps){
  const {root,payload,l,fmt,controls,table,download,heading,notes,session,chartBlock,drawPlot,rerender,buttons}=deps;
  const areas={total:l('Nacional','National'),urban:l('Urbano','Urban'),rural:l('Rural','Rural')};
  const groups={all:l('Todos','All'),registered:l('Con RUC','With RUC'),unregistered:l('Sin RUC','Without RUC')};
  const metrics={
    sales:l('Ventas','Sales'),profit:l('Ganancia neta','Net profit'),
    medianSales:l('Mediana de ventas','Median sales'),medianProfit:l('Mediana de ganancia','Median profit'),
    unpaid:l('Familiares sin pago','Unpaid family workers'),paid:l('Trabajadores con pago','Paid workers'),
    withUnpaid:l('Con ayuda familiar sin pago','With unpaid family help')
  };
  const plots={
    means:[l('Ventas y ganancia mensual promedio','Mean monthly sales and profit'),['sales','profit']],
    medians:[l('Medianas de ventas y ganancia mensual','Median monthly sales and profit'),['medianSales','medianProfit']],
    percentiles:[l('Distribución de ventas y ganancia mensual','Monthly sales and profit distribution'),['sales','profit']],
    work:[l('Trabajadores por negocio, sin el titular','Workers per business, excluding the owner'),['unpaid','paid']],
    share:[l('Negocios con familiares sin pago','Businesses with unpaid family workers'),['withUnpaid']]
  };
  const titles=Object.fromEntries(Object.entries(plots).map(([k,[v]])=>[k,v]));
  const years=payload.years.map(String),options=Object.fromEntries(years.map(y=>[y,y]));
  const valid=(key,choices,fallback)=>Object.hasOwn(choices,key)?key:fallback;
  if(!session.filters){
    const [,a,g,m,y]=location.hash.split('/');
    session.filters={area:valid(a,areas,'total'),group:valid(g,groups,'all'),metric:valid(m,plots,'means'),year:valid(y,options,years.at(-1))};
  }
  const {area,group,metric,year}=session.filters;
  history.replaceState(null,'',['#businesses',area,group,metric,year].join('/'));
  const cells=payload.data[area], row=y=>cells[y]?.[group], current=row(year);
  const distribution=metric==='percentiles';
  const labels=distribution?['P5','P10','P25','P50','P75','P90','P95']:
    Array.from({length:+years.at(-1)-years[0]+1},(_,i)=>String(+years[0]+i));
  const units=k=>['paid','unpaid'].includes(k)?'count':k==='withUnpaid'?'%':'S/';
  const format=(k,v)=>v==null?'—':units(k)==='count'?fmt(v,2):units(k)==='%'?fmt(v,1)+' %':'S/ '+fmt(v,0);
  const value=(r,k)=>format(k,r[k])+(r.flagged.includes(k)?' *':'');
  const [title,keys]=plots[metric];
  const observation=x=>distribution?current:row(x);
  const field=(k,x)=>distribution?k+x:k;
  const positions=distribution?labels:years;
  const percentile=l('Percentil','Percentile');
  const series=keys.map((k,i)=>({
    name:metrics[k],color:i===0?0:2,values:labels.map(x=>observation(x)?.[field(k,x)]??null),
    flags:labels.map(x=>observation(x)?.flagged.includes(field(k,x)))
  }));
  const plot={title:distribution?title+' (S/) — '+year:title,periods:labels,labels,bars:distribution,
    selected:labels.indexOf(distribution?'P50':year),unit:units(keys[0]),series,
    format:v=>format(keys[0],v),floor:Math.min(0,...series.flatMap(s=>s.values)),
    xTitle:distribution?l('Percentil de cada distribución. P50 es la mediana.','Percentile of each distribution. P50 is the median.'):
      l('Año de encuesta — 2020 sin cobertura anual','Survey year — Incomplete coverage in 2020'),
    tooltip:i=>!observation(labels[i])?l('2020 — Sin dato anual','2020 — No annual estimate'):
      '<strong>'+labels[i]+'</strong>'+keys.map(k=>'<div>'+metrics[k]+' <b>'+value(observation(labels[i]),field(k,labels[i]))+'</b></div>').join(''),
    tableHTML:session.table?table([distribution?percentile:l('Año','Year'),...keys.map(k=>metrics[k])],
      positions.map(x=>[x,...keys.map(k=>value(observation(x),field(k,x)))])):null};
  const fields={
    area:[l('Ámbito','Area'),areas],group:[l('Registro del negocio','Business registration'),groups],
    metric:[l('Indicador','Indicator'),titles],year:[distribution?l('Año','Year'):l('Año destacado','Highlight year'),options]
  };
  const tools=Object.entries(fields).map(([k,[label,list]])=>controls('business-'+k,label,list,session.filters[k])).join('');
  const highlights=[
    ['sales',l('Ventas al mes','Monthly sales')],['profit',l('Ganancia neta al mes','Monthly net profit')],
    ['unpaid',l('Familiares sin pago por negocio','Unpaid family workers per business')],
    ['withUnpaid',l('Con familiares sin pago','With unpaid family workers')]
  ];
  const summary=`<section class="businessSummary"><h2>${l('Promedios y participación','Averages and participation')} — ${year}</h2>
    <dl>${highlights.map(([k,name])=>`<div><dt>${name}</dt><dd>${value(current,k)}</dd></div>`).join('')}</dl>
    <p>${l('Titulares estimados','Estimated operators')} <b>${fmt(current.people,0)}</b> — ${l('Entrevistas incluidas','Interviews included')} <b>${fmt(current.n,0)}</b></p></section>`;
  const source=l('Soles corrientes del mes anterior a la entrevista. Los promedios de trabajadores incluyen los negocios que declararon cero. El titular queda fuera del conteo.',
    'Current soles for the month before the interview. Worker averages include businesses reporting zero and exclude the owner.')+
    (series.some(s=>s.flags.some(Boolean))||highlights.some(([k])=>current.flagged.includes(k))||
      distribution&&current.nonpositiveProfit>0&&current.flagged.includes('nonpositiveProfit')?
      l(' * Estimación referencial por baja precisión.',' * Interpret low-precision estimates with caution.'):'');
  const profitNote=current.nonpositiveProfit===0?l('En esta muestra no se observaron pérdidas ni ganancias nulas.',
    'This sample recorded no losses or zero profits.'):
    l('Titulares con pérdidas o ganancia nula','Operators with losses or zero profit')+' — '+fmt(current.nonpositiveProfit,2)+' %'+
      (current.flagged.includes('nonpositiveProfit')?' *':'')+'.';
  const guide=distribution?'<p class="studyHint">'+l('Las ventas y las ganancias se ordenan por separado. Las dos barras de un percentil pueden corresponder a distintos titulares.',
    'Sales and profits are ranked separately. The two bars at a given percentile may represent different operators.')+' '+profitNote+'</p>':'';
  root.innerHTML=heading(l('Negocios de trabajadores independientes','Businesses of self-employed workers'),
    l('INEI — ENAHO, módulo del trabajador independiente — 2013–2025','INEI — ENAHO self-employment module — 2013–2025'))+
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
    const columns=Object.keys(metrics);
    download('Yarpuy-ENAHO04-'+area+'-'+group,[
      [l('Año','Year'),l('Ámbito','Area'),l('Registro','Registration'),l('Muestra','Sample'),l('Titulares','Operators'),
        ...columns.map(k=>metrics[k]+(units(k)==='count'?'':' ('+units(k)+')')),
        ...columns.map(k=>metrics[k]+l(' — Referencial',' — Caution'))],
      ...years.map(y=>[y,areas[area],groups[group],row(y).n,row(y).people,
        ...columns.map(k=>row(y)[k]),...columns.map(k=>Number(row(y).flagged.includes(k)))])
    ]);
  };
  if(!session.table)drawPlot(deps,plot);
}
