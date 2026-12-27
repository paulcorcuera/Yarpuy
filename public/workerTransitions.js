import {copy} from './pageCopy.js';
import {workerEvents} from './workerEvents.js';

export function workerNav(l,view,byType,selection){
  const link=(active,href,label)=>active?`<a aria-current="page">${label}</a>`:`<a href="${href}">${label}</a>`;
  return `<nav class="sourceNav workerNav" aria-label="${l('Perfil del trabajador','Worker profiles')}">
    ${link(view==='type',byType,l('Tipo de trabajador','Worker type'))}
    ${link(view==='transitions','#workers/transitions/'+selection,l('Transiciones','Transitions'))}
    ${link(view==='events',view==='type'?'#workers/events':'#workers/events/'+selection,l('Estudios de eventos','Event studies'))}
  </nav>`;
}

const pair=y=>y+'–'+(+y+1);
const valid=(list,key,fallback)=>Object.hasOwn(list,key)?key:fallback;

export function workerTransitions(deps){
  const {root,payload,session,l,fmt,controls,table,heading,notes,chartBlock,drawPlot,download,rerender}=deps;
  const jobs={
    informal:l('Empleo informal','Informal employment'),formal:l('Empleo formal','Formal employment'),
    wage:l('Asalariado','Wage employee'),independent:l('Independiente','Self-employed'),
    wageInformal:l('Asalariado informal','Informal employee'),wageFormal:l('Asalariado formal','Formal employee')
  };
  const surveys={enaho:'ENAHO',epen:'EPEN'};
  const [,view,source,start,transition,mode,metric]=location.hash.split('/');
  const events=view==='events';
  const survey=valid(surveys,source,'enaho'),data=payload[survey];
  const years=Object.keys(data).filter(y=>y!=='pooled');
  const year=valid(data,start,events&&data.pooled?'pooled':years.at(-1));
  const flows={};
  for(const [a,b] of [['informal','formal'],['wage','independent'],['wageInformal','wageFormal'],['wageInformal','independent']]){
    flows[a+':'+b]=jobs[a]+' → '+jobs[b];
    flows[b+':'+a]=jobs[b]+' → '+jobs[a];
  }
  const flow=valid(flows,transition,'informal:formal'),[from,to]=flow.split(':');
  const compare=mode!=='movers';
  const fields={...deps.demographics,hours:l('Horas semanales promedio','Average weekly hours'),
    rural:l('Residentes rurales','Rural residents')};
  delete fields.male;
  if(survey==='epen')delete fields.married;
  const field=valid(fields,metric,'age');
  const state=events?{survey,year,flow}:
    {survey,year,flow,mode:compare?'both':'movers',field};
  if(events&&mode==='gap')state.outcome='gap';
  const write=()=>history.replaceState(null,'',['#workers',view,...Object.values(state)].join('/'));
  write();
  root.onchange=e=>{
    const k=e.target.id.replace(/^worker-/,'');
    if(k==='compare')state.mode=e.target.checked?'both':'movers';
    else if(Object.hasOwn(state,k))state[k]=e.target.value;
    else return;
    write();
    rerender();
  };
  root.onclick=e=>{
    const action=e.target.closest('button')?.dataset.study;
    if(action==='gap'||action==='earnings'){
      if(action==='gap')state.outcome=action;
      else delete state.outcome;
      write();
      rerender();
      root.querySelector(`[data-study="${action}"]`)?.focus({preventScroll:true});
    }
    if(action==='csv')session.save();
    if(action==='table'){session.table=!session.table;rerender()}
    if(action==='origin-csv')session.saveOrigin();
    if(action==='origin-table'){session.originTable=!session.originTable;rerender()}
  };
  // Keep the pooled option above numeric year keys.
  const options=new Map();
  const all=l('Todos los pares','All pairs');
  if(events&&data.pooled)options.set('pooled',all);
  for(const y of years)options.set(y,pair(y));
  const selected=year==='pooled'?years[0]+'–'+(+years.at(-1)+1):pair(year);
  const sourceName=surveys[survey],period=l('Par de años','Year pair');
  const top=heading(events?l('Estudios de eventos','Event studies'):l('Perfil del trabajador','Worker profiles'),
    sourceName+' — '+l('Nacional','National')+' ('+selected+')')+
    workerNav(l,view,deps.byType,[survey,year==='pooled'?years.at(-1):year,flow].join('/'))+
    `<div class="tools workerFilters">
      ${controls('worker-survey',l('Encuesta','Survey'),surveys,survey)}
      ${controls('worker-year',period,options,year)}
      ${controls('worker-flow',l('Transición laboral','Employment transition'),flows,flow)}
      ${events?'':
        `<button data-tool="csv" data-study="csv">${l('Descargar CSV','Download CSV')}</button>`}
    </div>`+(start&&year!==start?`<p class="routeNotice" role="status">${l(
      'El par anterior no está disponible. Se muestra ','The previous pair is unavailable. Showing ')}${year==='pooled'?all:selected}.</p>`:'');
  if(events)return workerEvents(deps,top,state,jobs);

  const arms=[{key:flow,label:l('Cambian','Movers'),job:jobs[to]}];
  if(compare)arms.push({key:from+':'+from,label:l('Permanecen','Stayers'),job:jobs[from]});
  const units={age:l('años','years'),hours:l('horas','hours')};
  const unit=k=>units[k]||'%';
  const display=(k,v)=>v==null?'—':fmt(v)+' '+unit(k);
  const sample=n=>n==null?'—':'n = '+fmt(n,0);
  const columns=[l('Características en ','Characteristics in ')+year,...arms.map(({key,label,job},i)=>
    `<span class="arm${i}">${label}</span><small>${job} (${+year+1})</small><small>${sample(data[year][key].n)}</small>`)];
  const rows=Object.entries(fields).map(([k,label])=>[label,...arms.map(({key},i)=>{
    const group=data[year][key],stat=group[k];
    if(!stat)return '—';
    const value=display(k,stat.value);
    const meter=unit(k)==='%'?`<svg aria-hidden="true" viewBox="0 0 100 3" preserveAspectRatio="none">
      <rect width="100" height="3" fill="#ebf0f5"/><rect width="${stat.value}" height="3" fill="var(--${i?'informal':'formal'})"/></svg>`:'';
    return `<div class="profileMeter">${value}${meter}${stat.n===group.n?'':'<small>'+sample(stat.n)+'</small>'}</div>`;
  })]);
  const series=arms.map(({key,label})=>({name:label,values:years.map(y=>data[y][key][field]?.value??null)}));
  const plot={title:fields[field]+' ('+unit(field)+')',periods:years,labels:years.map(pair),series,
    selected:years.indexOf(year),unit:unit(field),format:v=>display(field,v)};
  const note=l('El perfil corresponde al primer año de cada par. El tamaño de la muestra (n) cuenta personas sin ponderar.',
    'Profiles describe the first year of each pair. Sample sizes (n) count people without weights.');
  const method=copy(l,'workers.panel')+copy(l,'workers.method')+copy(l,'workers.'+survey);
  root.innerHTML=top+`
    <div class="workerOrigin">
      <h2>${l('Perfil inicial','Baseline profile')} — ${jobs[from]} (${year})</h2>
      <label><input type="checkbox" id="worker-compare" ${compare?'checked':''}>
        ${l('Comparar con quienes permanecen','Compare with stayers')}</label>
    </div>
    <section class="workerMatrix workerPanel">${table(columns,rows)}</section>
    ${survey==='epen'?`<p class="studyHint">${l('La EPEN no recoge el estado civil en estas entrevistas.',
      'Marital status is unavailable in these EPEN interviews.')}</p>`:''}
    <div class="tools workerEvolution"><h2>${l('Evolución del perfil inicial','Baseline profiles over time')}</h2>
      ${controls('worker-field',l('Característica','Characteristic'),fields,field)}
      <button id="study-table" data-study="table">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button>
    </div>`+chartBlock(deps,plot)+notes(note,method);

  session.save=()=>download([sourceName,'profiles',from,to,state.mode].join('_'),[
    [l('Encuesta','Survey'),l('Año inicial','Start year'),l('Año final','End year'),l('Origen','Origin'),
      l('Destino','Destination'),l('Grupo','Group'),l('Muestra del grupo','Group sample size'),
      l('Característica inicial','Baseline characteristic'),l('Valor','Value'),l('Unidad','Unit'),l('Respuestas válidas','Valid responses')],
    ...years.flatMap(y=>arms.flatMap(({key,label,job})=>Object.entries(fields).map(([k,name])=>{
      const group=data[y][key],stat=group[k];
      return [sourceName,y,+y+1,jobs[from],job,label,group.n,name,stat?.value,unit(k),stat?.n];
    })))
  ]);
  drawPlot(deps,plot);
}
