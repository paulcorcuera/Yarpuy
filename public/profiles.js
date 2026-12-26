// ENAHO. Only validated codes from the current aggregate can enter the URL or HTML.
export const ageLabels=l=>({all:l('Todas (14+)','All (14+)'),young:l('Jóvenes (15–29)','Youth (15–29)'),
  adult:l('30 años o más','Ages 30+')});
const jobs=l=>({formal:l('Asalariado formal','Formal employee'),informal:l('Asalariado informal','Informal employee'),
  independent:l('Independiente','Self-employed'),family:l('Familiar no remunerado','Unpaid family worker'),
  unemployed:l('Desempleado','Unemployed'),inactive:l('Inactivo','Outside the labor force'),other:l('Otros ocupados','Other workers')});
const sexLabels=l=>({all:l('Ambos sexos','Both sexes'),men:l('Hombres','Men'),women:l('Mujeres','Women')});
const criteria=l=>l('Se exige un mínimo de 30 personas, 10 conglomerados y un tamaño efectivo de Kish de 20. Se marca una base con menos de 100 personas o 30 conglomerados, o un coeficiente de variación superior al 15 % o indeterminado. Las entrevistas de 2020 y 2021 cambiaron por la pandemia.',
  'Each base requires 30 observations, 10 clusters and a Kish effective sample size of 20. Estimates with fewer than 100 observations or 30 clusters, or a coefficient of variation above 15% or undefined, are flagged. Fieldwork changed during the pandemic in 2020 and 2021.');
const insufficient=l=>l('Muestra insuficiente para esta selección.','Insufficient sample for this selection.');
const mark=flag=>flag?' *':'';
const option=(items,raw,fallback)=>Object.hasOwn(items,raw)?raw:fallback;

function filters(deps,fields){
  const {payload,l,controls,session,regionName,root,rerender}=deps;
  const [, ...parts]=location.hash.split('/');
  const years=Object.keys(payload.data);
  const regions=Object.fromEntries(Object.keys(payload.data[years[0]]).map(c=>[c,regionName(c)]));
  const options=[
    ['Region',l('Región','Region'),regions,'00'],
    ['Area',l('Área','Area'),{total:l('Total','Total'),urban:l('Urbana','Urban')},'total'],
    ['Year',l('Año','Year'),Object.fromEntries(years.map(y=>[y,y])),years.at(-1)],
    ...fields
  ];
  const state={},header=[],values=[];
  const toolbar=options.map(([key,label,items,fallback],i)=>{
    const v=state[key]=option(items,parts[i],fallback);
    header.push(label);
    values.push(items[v]);
    return controls('profile'+key,label,items,v);
  }).join('');
  const write=()=>history.replaceState(null,'',['#'+session.key,...Object.values(state)].join('/'));
  root.onchange=e=>{
    const key=e.target.id.slice(7);
    if(!Object.hasOwn(state,key))return;
    if(key==='Base'&&root.querySelectorAll('[data-category][aria-pressed=false]').length===0)state.categories='all';
    state[key]=e.target.value;
    write();
    rerender();
  };
  root.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.dataset.study==='csv')return session.save();
    if(button.dataset.study==='table')session.table=!session.table;
    else if(button.dataset.category){
      const key=button.dataset.category;
      const chosen=state.categories.split(',');
      state.categories=key==='all'?'all':chosen.includes(key)?
        chosen.filter(k=>k!==key).join(','):[...chosen,key].join(',');
      write();
    }else return;
    rerender();
  };
  root.classList.add('groupProfiles');
  const domain=payload.data[state.Year][state.Region][state.Area];
  return {state,header,values,domain,write,toolbar:'<div class="tools">'+toolbar+deps.buttons(deps)+'</div>',
    extra:parts[options.length]};
}

const bands={
  five:['14',...Array.from({length:10},(_,i)=>(15+i*5)+'-'+(19+i*5)),'65+'],
  broad:['14','young','30-59','60+'],
  youth:['young','adult']
};
const ageName=k=>k==='young'?'15–29':k==='adult'?'30+':k.replace('-','–');

export function ageProfilesPanel(deps){
  const {root,payload,l,fmt,session,table,chartBlock,drawPlot,download,notes,heading}=deps;
  const {state:s,domain,write,header,values,toolbar,extra}=filters(deps,[
    ['Sex',l('Sexo','Sex'),sexLabels(l),'all'],
    ['Bands',l('Grupos de edad','Age bands'),{five:l('Cada 5 años','Five-year groups'),broad:l('Grupos amplios','Broad groups'),
      youth:l('15–29 y 30+','15–29 and 30+')},'five'],
    ['Base',l('Porcentaje de','Share of'),{population:l('Población','Population'),employment:l('Ocupados','Employment')},'population']
  ]);
  const pop=s.Base==='population',names=jobs(l);
  const keys=payload.states.filter(k=>pop||!['inactive','unemployed'].includes(k));
  const selected=keys.filter(k=>extra?.split(',').includes(k));
  const visible=selected.length?selected:keys;
  s.categories=visible.join(',');
  write();
  const periods=bands[s.Bands],labels=periods.map(ageName);
  const groups=periods.map(k=>domain[s.Sex][k]);
  const base=groups.map(row=>row?.[s.Base]?keys.reduce((total,k)=>total+row.people[payload.states.indexOf(k)],0):null);
  const series=visible.map(k=>{
    const j=payload.states.indexOf(k);
    return {name:names[k],color:j,values:groups.map((row,i)=>base[i]?100*row.people[j]/base[i]:null),
      flags:groups.map((row,i)=>!!base[i]&&row[s.Base].includes(j))};
  });
  const share=v=>v==null?'—':fmt(v,1)+' %';
  const age=l('Edad (años)','Age (years)'),baseLabel=pop?l('Población estimada','Estimated population'):l('Ocupados estimados','Estimated workers');
  const plot={periods,labels,series,xTitle:age,hideValues:true,format:share,unit:'%',floor:0,empty:insufficient(l),
    title:pop?l('Porcentaje de la población de cada edad','Share of the population in each age group'):
      l('Porcentaje de los ocupados de cada edad','Share of employment in each age group'),
    tipLabels:labels.map((label,i)=>label+l(' años',' years')+' ('+fmt(base[i],0)+')')};
  if(session.table)plot.tableHTML=table([age,...series.map(a=>a.name),baseLabel],labels.map((v,i)=>
    [v,...series.map(a=>share(a.values[i])+mark(a.flags[i])),fmt(base[i],0)]));
  const choices=keys.map(k=>{
    const on=visible.includes(k),j=payload.states.indexOf(k);
    return '<button id="show-'+k+'" class="studyLine c'+j+'" data-category="'+k+'" aria-pressed="'+on+'" '+
      (on&&visible.length===1?'disabled':'')+'><span>'+names[k]+'</span></button>';
  });
  plot.legend=choices.join('')+'<button class="restoreGroups" data-category="all" id="show-all">'+l('Mostrar todas','Show all')+'</button>';
  const instructions=l('Selecciona las categorías en la leyenda. Ocultarlas conserva el denominador de cada grupo.',
    'Select categories in the legend. Hiding categories keeps each age group’s denominator unchanged.');
  const help=pop?l('El desempleo y la inactividad se expresan sobre la población de cada edad. La tasa de desempleo usa como base la fuerza laboral.',
    'Unemployment and inactivity here are shares of each age group’s population. The unemployment rate uses the labor force.'):
    l('Solo se incluyen categorías de ocupados. Para ver desempleo e inactividad, elige Población.',
      'Only employed categories are included. Choose Population to see unemployment and inactivity.');
  const method=l('Cada punto corresponde a un grupo de edad en el mismo año. No se sigue a las mismas personas. La ENAHO identifica la actividad de residentes de 14 años o más. Se excluyen situaciones de actividad desconocida. El corte de juventud del MTPE va de 15 a 29 años. La comparación con personas de 30 o más excluye a quienes tienen 14 años.',
      'Each point describes one age group in the same year. Respondents are not followed over time. ENAHO covers residents aged 14 or older with known labor force status. The MTPE youth definition covers ages 15–29. The comparison with people aged 30 or older excludes 14-year-olds.')+
    '</p><p>'+l('La ocupación principal determina la categoría. Los independientes incluyen a los empleadores. La categoría Otros ocupados reúne los casos residuales. La base de cada edad se calcula antes de seleccionar categorías. Se usa el factor anual fac500a y se tiene en cuenta el diseño muestral.',
      'Categories use main-job status. Self-employment includes employers. Other workers covers remaining jobs. Each denominator is computed before selecting categories. Estimates use annual fac500a weights and account for the survey design.');
  root.classList.add('ageProfiles');
  root.innerHTML=heading(l('Perfiles por edad','Age profiles'),'ENAHO ('+s.Year+')')+toolbar+
    '<p class="groupGuide">'+instructions+'</p>'+chartBlock(deps,plot)+
    '<p class="studyHint">'+help+'</p>'+
    notes(l('INEI, ENAHO. * Estimación referencial, con marcador hueco en el gráfico. Un guion indica una base insuficiente.',
      'INEI, ENAHO. * Use with caution, shown as a hollow marker. A dash indicates an insufficient sample.'),'<p>'+method+'</p><p>'+criteria(l)+'</p>');
  session.save=()=>download(['ENAHO','ages',s.Region,s.Area,s.Year,s.Sex,s.Bands,s.Base].join('_'),[
    [...header,age,l('Categoría','Category'),l('Personas','People'),baseLabel,l('Porcentaje','Percent'),l('Referencial','Flagged')],
    ...labels.flatMap((band,i)=>series.map(a=>[...values,band,a.name,base[i]?groups[i].people[a.color]:null,
      base[i],a.values[i],base[i]?+a.flags[i]:null]))]);
  drawPlot(deps,plot);
}

// Gaussian kernel with two-hour bandwidth, reflected at the origin.
function smooth(mass,x){
  const kernel=h=>Math.exp(-h*h/8);
  let sum=0;
  for(let i=Math.max(0,x-18);i<=Math.min(mass.length-1,x+18);i++){
    if(mass[i])sum+=mass[i]*(kernel(x-i)+kernel(x+i));
  }
  return sum/(2*Math.sqrt(2*Math.PI));
}

export function workHoursPanel(deps){
  const {root,l,fmt,session,table,chartBlock,drawPlot,download,notes,heading}=deps;
  const {state:s,domain,write,header,values,toolbar}=filters(deps,[
    ['Jobs',l('Horas en','Hours across'),{all:l('Todas las ocupaciones','All jobs'),main:l('Ocupación principal','Main job')},'all'],
    ['Cut',l('Comparar por','Compare by'),{sex:l('Sexo','Sex'),youth:l('15–29 y 30+','15–29 and 30+'),age:l('Grupos de edad','Age groups'),
      cross:l('Edad y sexo','Age and sex'),job:l('Categoría ocupacional','Employment status'),all:l('Todos los ocupados','All workers')},'sex']
  ]);
  write();
  const sex=sexLabels(l);
  const labels={...jobs(l),...sex,...ageLabels(l),'30-59':'30–59','60+':'60+',all:l('Todos (14+)','All (14+)')};
  const groups={all:['all'],sex:['men','women'],age:['young','30-59','60+'],youth:['young','adult'],
    cross:['young-men','young-women','adult-men','adult-women'],job:['formal','informal','independent','family']}[s.Cut];
  const names=groups.map(k=>{
    if(s.Cut!=='cross')return labels[k];
    const [age,key]=k.split('-');
    return sex[key]+' ('+ageName(age)+')';
  });
  const rows=groups.map(k=>domain[s.Jobs][k]);
  const end=Math.min(168,Math.max(100,10*Math.ceil((Math.max(...rows.map(r=>r?.mass.length||0))-1)/10)));
  const hours=Array.from({length:end+1},(_,i)=>i);
  const percentage=v=>v==null?'—':fmt(v,2)+' %';
  const series=rows.map((row,i)=>({name:names[i]+mark(row?.flag),values:hours.map(h=>row?smooth(row.mass,h):null),
    detail:hours.map(h=>row?l('Frecuencia observada ','Observed share ')+percentage(row.mass[h]??0):'')}));
  const plot={series,periods:hours,labels:hours.map(String),tipLabels:hours.map(h=>h+' h'),density:true,unit:'%',format:percentage,
    title:l('Densidad de horas trabajadas (% por hora)','Hours worked density (% per hour)'),
    xTitle:l('Horas trabajadas la semana anterior','Hours worked last week'),empty:insufficient(l)};
  const summary=[l('Grupo','Group'),l('Media (h)','Mean (h)'),l('Mediana (h)','Median (h)'),l('Ocupados estimados','Estimated workers')];
  const method=l('Se incluyen ocupados con horas válidas de 0 a 168, aunque no reciban ingresos. Se cuentan las horas efectivas de la semana anterior en el trabajo principal (I513T) o se suman las de otras ocupaciones (I518), incluidas las identificadas al repreguntar (P515 y P517). La categoría corresponde al trabajo principal. Los independientes incluyen empleadores. Los cortes por edad comienzan a los 15 años y los demás a los 14.',
      'Employed residents with 0–168 valid hours are included regardless of pay. Hours refer to actual work last week in the main job (I513T), with hours in other jobs added for the all-jobs measure (I518), including jobs identified by follow-up questions (P515 and P517). Main-job status defines the category. Self-employment includes employers. Age breakdowns start at 15, other breakdowns at 14.')+
    '</p><p>'+l('La media y la mediana usan las horas originales y el factor anual fac500a. La mediana es el primer valor que acumula el 50 % del peso. Para la frecuencia se redondean las medias horas hacia arriba. La curva suaviza esas frecuencias con un núcleo gaussiano de ancho de banda de 2 horas y reflexión en cero.',
      'The mean and median use reported hours and annual fac500a weights. The median is the first value reaching 50% of weight. Frequencies round half hours up. The curve smooths these frequencies with a Gaussian kernel, a two-hour bandwidth and reflection at zero.');
  root.innerHTML=heading(l('Horas trabajadas por semana','Hours worked per week'),'ENAHO ('+s.Year+')')+toolbar+
    chartBlock(deps,plot)+'<section class="detailBlock">'+table(summary,rows.map((row,i)=>[series[i].name,fmt(row?.mean),fmt(row?.median),fmt(row?.workers,0)]))+'</section>'+
    notes(l('INEI, ENAHO. Incluye jornadas de cero horas. * Precisión limitada de la media. Un guion señala una muestra insuficiente.',
      'INEI, ENAHO. Zero hours are included. * Use the mean with caution. A dash indicates an insufficient sample.'),'<p>'+method+'</p><p>'+criteria(l)+'</p>');
  session.save=()=>download(['ENAHO','hours',s.Region,s.Area,s.Year,s.Jobs,s.Cut].join('_'),[
    [...header,...summary,l('Media referencial','Mean flagged'),l('Horas','Hours'),l('Densidad (% por hora)','Density (% per hour)'),l('Frecuencia observada (%)','Observed share (%)')],
    ...rows.flatMap((row,i)=>hours.map(h=>[...values,names[i],row?.mean,row?.median,row?.workers,row?+row.flag:null,h,series[i].values[h],row?(row.mass[h]??0):null]))]);
  drawPlot(deps,plot);
}
