// These controls affect only the national services breakdown, never the time series.
const firstPair='2022-2025';
export const showServices=s=>s.frequency==='compare'&&s.code==='00'&&s.area==='total'&&
  ['n_asal_informal','n_asal_formal'].includes(s.metric);
const pairs=[firstPair,'2022-2023','2023-2024','2024-2025','2022-2024','2023-2025','2022','2023','2024','2025'];
const employers=['total','privado','publico'];
export function setServices(s,period,employer){
  s.interval=pairs.includes(period)?period:firstPair;
  s.employer=employers.includes(employer)?employer:'total';
}
export function serviceRoute(s){
  return showServices(s)&&(s.interval!==firstPair||s.employer!=='total')?[s.interval,s.employer]:[];
}

export function serviceComparison({s,l,fmt,payload,controls,download,table,session}){
  if(!showServices(s))return '';
  const formal=s.metric==='n_asal_formal',status=formal?'formal':'informal';
  const names={
    I:l('Alojamiento y comidas','Accommodation and food'),
    JKL:l('Información, finanzas e inmobiliarias','Information, finance and real estate'),
    M:l('Profesionales, científicas y técnicas','Professional, scientific and technical'),
    N:l('Servicios administrativos y de apoyo','Administrative and support services'),
    O:l('Administración pública y defensa','Public administration and defence'),
    P:l('Educación','Education'),Q:l('Salud y asistencia social','Health and social work'),
    PQ:l('Educación, salud y asistencia social','Education, health and social work'),
    RSU:l('Artes, otros servicios y organismos internacionales','Arts, other services and international organisations'),
    T:l('Actividades de los hogares','Activities of households'),
    RSTU:l('Artes, otros servicios, hogares y organismos internacionales','Arts, other services, households and international organisations')
  };
  const labels={total:l('Todos','All'),privado:l('Privado','Private'),publico:l('Público','Public'),hogar:l('Hogares','Households')};
  const [a,b]=s.interval.split('-'),end=b||a;
  const surveys=['ENAHO','EPEN'];
  const byPeriod=Object.fromEntries(pairs.map(p=>[p,p.replace('-','–')]));
  const title=formal?l('Asalariados formales en servicios','Formal employees in services'):
    l('Asalariados informales en servicios','Informal employees in services');
  const units=l('Miles de personas','Thousands of people');
  const fmtNumber=(x,sign=true)=>x==null?'—':(sign&&x>0?'+':'')+fmt(x/1000,1);
  const source=(survey,period)=>payload.breakdown[survey][period].wage;
  const scope=(code,employer,key)=>row=>{
    if(key==='all')return row.formal.total.IU+row.informal.total.IU;
    return row[key][employer]?.[code]??null;
  };
  function estimate(label,code,employer,key){
    const get=scope(code,employer,key);
    const obs=surveys.map(name=>{
      const first=get(source(name,a)),last=get(source(name,end));
      return {first:b?first:null,last,value:first==null||last==null?null:b?last-first:last};
    });
    const gap=obs.every(r=>r.value!=null)?obs[0].value-obs[1].value:null;
    return {label,code,employer,key,obs,gap};
  }
  const population=[['all',l('Total de asalariados','All employees')],['formal',l('Formales','Formal')],
    ['informal',l('Informales','Informal')]].map(([k,v])=>estimate(v,'IU','total',k));
  const byEmployer=['privado','publico','hogar','total'].map(h=>estimate(h==='total'?'Total':labels[h],'IU',h,status));
  const codes=Object.keys(source('ENAHO',end)[status][s.employer]).filter(k=>k!=='IU');
  const caption=k=>(k==='RSU'?'R, S, U':k.length>1?k[0]+'–'+k.at(-1):k)+' — '+names[k];
  const detail=codes.map(k=>estimate(caption(k),k,s.employer,status))
    .sort((x,y)=>Math.abs(y.gap)-Math.abs(x.gap));
  const rows=[...population,...byEmployer,...detail];
  const max=Math.max(1,...detail.map(r=>Math.abs(r.gap)));
  const render=(heading,records,bars=false)=>{
    const cols=[heading,...surveys,l('Diferencia','Difference')];
    return table(cols,records.map(r=>{
      const bar=bars&&r.gap!=null?`<span class="gapScale" aria-hidden="true"><svg viewBox="0 0 100 10" preserveAspectRatio="none"><rect x="${50+Math.min(0,50*r.gap/max)}" y="0" width="${50*Math.abs(r.gap)/max}" height="10" class="${r.gap<0?'negative':'positive'}"/></svg></span>`:'';
      return [r.label,...r.obs.map(t=>fmtNumber(t.value,!!b)),bar+fmtNumber(r.gap)];
    }));
  };
  const employerControl=Object.fromEntries(employers.map(k=>[k,labels[k]]));
  const explanation=b?l('La diferencia resta el cambio de la EPEN al de la ENAHO. Un valor positivo indica un aumento mayor o una caída menor en la ENAHO.',
    'The difference is the ENAHO change minus the EPEN change. Positive values mean a larger rise or a smaller decline in ENAHO.'):
    l('La diferencia es el nivel de la ENAHO menos el de la EPEN.','The difference is the ENAHO level minus the EPEN level.');
  const [all,f,i]=population.map(r=>r.gap);
  const [big,small]=[Math.abs(all),Math.abs(f)].map(x=>fmtNumber(x,false));
  const insight=b&&all>0&&f<0&&population.slice(0,2).every(r=>r.obs.every(o=>o.value>0))?
    l(`En servicios, el aumento del empleo asalariado fue ${big} mil personas mayor en la ENAHO. En cambio, el empleo formal creció ${small} mil menos. En conjunto, la diferencia en el crecimiento del empleo informal asciende a ${fmtNumber(i,false)} mil personas.`,
      `In services, total wage employment rose by ${big} thousand more in ENAHO and formal wage employment by ${small} thousand less. Together these widen the informal employment gap by ${fmtNumber(i,false)} thousand people.`):
    l('El total de asalariados menos los formales da el número de asalariados informales.',
      'Subtract formal employees from all employees to obtain the informal count.');
  const precision=l('Solo se muestran las ramas con precisión suficiente en ambas encuestas durante los cuatro años. Las demás se incluyen en los totales. Un guion indica precisión insuficiente.',
    'Only industries with sufficient precision in both surveys across all four years are shown. All industries contribute to the totals. A dash indicates insufficient precision.');
  const codeLabel=l('Rama CIIU Rev. 4','ISIC Rev. 4 industry');
  const groupLabel=l('Tipo de empleador','Employer type');
  const wageLabel=l('Empleo en servicios','Service employment');
  session.serviceCsv=()=>download(['ENAHO_EPEN',status,'services',s.interval,s.employer].join('_'),[
    [l('Desglose','Breakdown'),l('Categoría','Category'),groupLabel,codeLabel,l('Grupo','Group'),
      l('Inicio','Start'),l('Fin','End'),l('Medida','Measure'),l('Unidad','Unit'),
      ...surveys.flatMap(name=>[name+' '+l('inicio','start'),name+' '+l('fin','end'),name]),
      l('Diferencia ENAHO menos EPEN','Difference ENAHO minus EPEN')],
    ...rows.map(r=>[population.includes(r)?wageLabel:byEmployer.includes(r)?groupLabel:codeLabel,
      r.key==='all'?population[0].label:r.key==='formal'?population[1].label:population[2].label,
      labels[r.employer],r.code==='IU'?'I–U':r.code,r.label,b?a:'',end,b?l('Cambio','Change'):l('Nivel','Level'),
      l('Personas','People'),...r.obs.flatMap(v=>[v.first,v.last,v.value]),r.gap])
  ]);
  return `<section class="serviceLens">
    <h2>${title}</h2>
    <div class="tools">${controls('study-interval',l('Período del desglose','Breakdown period'),byPeriod,s.interval)}
    <button data-study="sectors">${l('Descargar desglose CSV','Download breakdown CSV')}</button></div>
    <p><strong>${b?l('Cambio','Change'):l('Nivel','Level')} ${byPeriod[s.interval]}, ${units.toLowerCase()}</strong>. ${explanation}</p>
    ${render(groupLabel,byEmployer)}
    <div class="branchHead tools"><h3>${l('Diferencias por rama','Differences by industry')}</h3>
    ${controls('study-employer',l('Filtrar ramas por empleador','Filter industries by employer'),employerControl,s.employer)}</div>
    ${render(codeLabel,detail,true)}
    <p class="serviceNote">${precision} ${l('El empleo privado incluye empresas de servicios de intermediación laboral. El trabajo del hogar se presenta por separado.',
      'Private employment includes staffing agencies. Household employment is shown separately.')}</p>
    <h3>${l('El papel del empleo formal en el conjunto de servicios','Formal employment across all services')}</h3>
    <p>${insight}</p>
    ${render(wageLabel,population)}
    <p class="serviceNote">${l('Una cifra menor de empleo formal en una encuesta no demuestra subregistro. Las estimaciones proceden de muestras distintas y están sujetas a error muestral.',
      'A lower formal count in one survey does not establish undercounting. The estimates come from different samples and are subject to sampling error.')}</p>
  </section>`;
}
