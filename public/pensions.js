import {copy,inlineCopy} from './pageCopy.js';

export function pensionsPanel(deps){
  const {root,payload,l,fmt,controls,table,download,heading,notes,session,chartBlock,drawPlot,rerender,buttons}=deps;
  const areas={total:l('Nacional','National'),urban:l('Urbano','Urban'),rural:l('Rural','Rural')};
  const rules={baseline:l('Todos los asalariados','All employees'),fietz:'Fietz et al.'};
  const groups={all:l('Total','All workers'),formal:l('Asalariados formales','Formal employees'),
    informal:l('Asalariados informales','Informal employees'),independent:l('Independientes','Self-employed'),
    other:l('Otros ocupados','Other workers')};
  const states={
    mandatedYes:l('Obligados que aportan','Required, contributing'),
    mandatedNo:l('Obligados que no aportan','Required, no contribution'),
    exemptYes:l('No obligados que aportan','Outside mandate, contributing'),
    exemptNo:l('No obligados que no aportan','Outside mandate, no contribution')
  };
  const metrics={
    mix:l('Composición del grupo','Group composition'),
    contributes:l('Aportantes en el grupo','Contributors in each group'),
    mandated:l('Obligados en el grupo','Required to contribute'),
    compliance:l('Cumplimiento entre obligados','Compliance among mandated workers'),
    voluntary:l('Aporte entre no obligados','Contributions outside the mandate'),
    ...states,coverage:l('Cobertura de la clasificación','Classification coverage')
  };
  const denominators={
    compliance:l('Trabajadores obligados','Workers under the mandate'),
    voluntary:l('Trabajadores sin obligación','Workers outside the mandate'),
    coverage:l('Trabajadores elegibles','Eligible workers')
  };
  const base=k=>denominators[k]||l('Trabajadores clasificados','Classified workers');
  const years=payload.years.map(String),options=Object.fromEntries(years.map(y=>[y,y]));
  const valid=(key,choices,fallback)=>Object.hasOwn(choices,key)?key:fallback;
  if(!session.filters){
    const [,a,m,g,y,r]=location.hash.split('/');
    session.filters={area:valid(a,areas,'total'),metric:valid(m,metrics,'mix'),
      group:valid(g,groups,'all'),year:valid(y,options,years.at(-1)),rule:valid(r,rules,'baseline')};
  }
  const {area,group,metric,year,rule}=session.filters;
  const baseline=rule==='baseline';
  history.replaceState(null,'',['#pensions',area,metric,group,year].join('/')+(baseline?'':'/'+rule));
  const mix=metric==='mix',data=payload.data[rule][area],current=data[year];
  const ruleLabel=l('Criterio de obligación','Mandate definition');
  const toggle=Object.entries(rules).map(([id,name])=>
    `<button id="pension-${id}" data-pension-rule="${id}" aria-pressed="${rule===id}">${name}</button>`).join('');
  const fields={area:[l('Ámbito','Area'),areas],metric:[l('Indicador','Indicator'),metrics],
    ...(mix?{group:[l('Grupo ocupacional','Worker group'),groups]}:{}),year:[l('Año destacado','Highlight year'),options]};
  const tools=Object.entries(fields).map(([k,[label,list]])=>controls('pension-'+k,label,list,session.filters[k])).join('');
  const unavailable=baseline?l('No aplica','N/A'):'—';
  const format=v=>v==null?unavailable:fmt(v,2)+' %';
  const display=cell=>format(cell.estimate)+(cell.flag&&cell.estimate!=null?' *':'');
  const labels=Array.from({length:+years.at(-1)-years[0]+1},(_,i)=>String(+years[0]+i));
  const keys=mix?Object.keys(states):['formal','informal','independent','all'];
  const cell=(y,k)=>mix?data[y]?.[group][k]:data[y]?.[k][metric];
  const series=keys.map((k,i)=>({
    name:mix?states[k]:groups[k],color:[0,1,2,5][i],dash:k==='all'?'5 4':null,
    values:labels.map(y=>cell(y,k)?.estimate??null),
    flags:labels.map(y=>cell(y,k)?.estimate!=null&&cell(y,k).flag)
  }));
  const plot={
    title:mix?metrics.mix+' — '+groups[group]:metrics[metric],labels,periods:labels,series,
    bars:mix,stacked:mix,selected:labels.indexOf(year),floor:0,ceiling:mix?100:undefined,unit:'%',format,
    xTitle:ruleLabel+' — '+rules[rule]+' / '+base(metric)+l(' de cada grupo (%) — Sin estimación anual en 2020',' in each group (%) — No annual estimate for 2020'),
    tooltip:i=>!data[labels[i]]?l('2020 — Sin dato anual','2020 — No annual estimate'):
      '<strong>'+labels[i]+'</strong>'+keys.map((k,j)=>'<div>'+series[j].name+' <b>'+display(cell(labels[i],k))+'</b></div>').join(''),
    tableHTML:session.table?table([l('Año','Year'),...series.map(s=>s.name)],
      years.map(y=>[y,...keys.map(k=>display(cell(y,k)))])):null
  };
  const columns=[...Object.keys(states),'compliance'];
  const matrix=table([l('Grupo ocupacional','Worker group'),...Object.values(states),l('Cumplimiento entre obligados','Compliance among mandated workers')],
    Object.entries(groups).map(([g,name])=>[name,...columns.map(k=>display(current[g][k]))]));
  const selected=current[mix?group:'all'];
  const count=l('Clasificados','Classified workers')+' — '+(mix?groups[group]:groups.all)+' '+year+
    ' <b>'+fmt(selected.mandated.base,0)+'</b> ('+display(selected.coverage)+l(' de los elegibles',' of eligible workers')+')';
  const compliance=selected.compliance;
  const missed=baseline&&compliance.n===0?
    l('El cumplimiento no aplica porque este criterio no incluye a ningún trabajador del grupo entre los obligados.',
      'Compliance does not apply because this definition places no one in this group under the mandate.'):
    compliance.estimate==null?
    l('La muestra de obligados es insuficiente para estimar el cumplimiento.','The sample under the mandate is too small to estimate compliance.'):
    l('Entre los obligados, el ','Among workers under the mandate, ')+
    '<b>'+format(100-compliance.estimate)+'</b>'+l(' no declaró un aporte reciente.',' reported no recent contribution.');
  const source=l('El asterisco (*) indica baja precisión. ','An asterisk (*) marks low precision. ')+
    (baseline?l('«No aplica» indica que el criterio deja el denominador vacío.','N/A means the definition leaves no workers in the denominator.'):
      l('El guion (—) indica que hay menos de 30 observaciones en el denominador.','A dash (—) means fewer than 30 observations in the denominator.'));
  const links='<p><a href="https://hdl.handle.net/10986/43535" target="_blank" rel="noopener noreferrer">Fietz et al. (2025)</a> — '+
    '<a href="https://reproducibility.worldbank.org/catalog/330" target="_blank" rel="noopener noreferrer">'+
    l('Código de replicación del Banco Mundial','World Bank replication code')+'</a></p>';
  root.innerHTML=heading(l('Obligación y aportes a pensiones','Pension mandates and contributions'),
    l('INEI — ENAHO, módulo de empleo — 2013–2025','INEI — ENAHO employment module — 2013–2025'))+
    `<div class="pensionRule">
      <div><strong id="pension-rule-label">${ruleLabel}</strong>
        <div class="factSwitch" role="group" aria-labelledby="pension-rule-label">${toggle}</div>
      </div>
      <div aria-live="polite">${inlineCopy(l,'pensions.'+rule)}</div>
    </div>
    <div class="tools pensionTools">${tools}${buttons(deps)}</div>
    <div class="pensionPlot">${chartBlock(deps,plot)}</div><p class="studyHint">${count}. ${missed}</p>
    <section class="panel detailBlock pensionMatrix"><h2>${l('Aportes por grupo ocupacional','Contributions by worker group')} — ${year}</h2>${matrix}</section>`+
    notes(source,copy(l,'pensions.method')+links);
  for(const button of root.querySelectorAll('[data-pension-rule]')){
    button.onclick=()=>{
      if(button.dataset.pensionRule===rule)return;
      session.filters.rule=button.dataset.pensionRule;
      rerender();
    };
  }
  for(const k of Object.keys(fields)){
    const select=root.querySelector('#pension-'+k);
    select.onchange=()=>{session.filters[k]=select.value;rerender()};
  }
  root.querySelector('[data-study="table"]').onclick=()=>{session.table=!session.table;rerender()};
  root.querySelector('[data-study="csv"]').onclick=()=>{
    const rows=[[ruleLabel,l('Año','Year'),l('Ámbito','Area'),l('Grupo','Group'),l('Indicador','Indicator'),l('Denominador','Denominator'),
      l('Estimación (%)','Estimate (%)'),l('IC 95% inferior','Lower 95% CI'),l('IC 95% superior','Upper 95% CI'),
      l('Muestra','Sample'),l('Población estimada','Estimated population'),l('Referencial','Caution')]];
    for(const y of years)for(const [g,name] of Object.entries(groups)){
      for(const [k,v] of Object.entries(data[y][g])){
        rows.push([rules[rule],y,areas[area],name,metrics[k],base(k),v.estimate,v.lower,v.upper,v.n,v.base,Number(v.flag)]);
      }
    }
    download('Yarpuy-ENAHO-pensiones-'+rule+'-'+area,rows);
  };
  if(!session.table)drawPlot(deps,plot);
}
