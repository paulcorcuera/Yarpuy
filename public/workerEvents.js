import {copy} from './pageCopy.js';

const signed=t=>t>0?'+'+t:String(t).replace('-','−');

function coefficientScale(points,fmt){
  const lo=Math.min(...points.map(p=>p.lower)),hi=Math.max(...points.map(p=>p.upper));
  const rough=(hi-lo)/6||1,power=10**Math.floor(Math.log10(rough));
  const step=power*[1,1.5,2,2.5,3,4,5,7.5,10].find(v=>v*power>=rough);
  const min=Math.floor(lo/step)*step,max=hi===lo?step:Math.ceil(hi/step)*step;
  const tick=v=>fmt(v,step%1===0?0:step*10%1===0?1:2);
  return {min,max,step,tick};
}

function whisker(x,a,b,cap,cls){
  return `<path class="${cls}" transform="translate(${x} 0)"
    d="M0 ${a}V${b}M-${cap} ${a}h${2*cap}M-${cap} ${b}h${2*cap}"/>`;
}

function coefficientMarks(points,x,y,cap,r){
  const bars=points.map((p,i)=>p.se===0?'':whisker(x(i),y(p.upper),y(p.lower),cap,'eventCI')).join('');
  const path=points.map((p,i)=>`${i?'L':'M'}${x(i)} ${y(p.estimate)}`).join('');
  return bars+`<path class="eventPath" d="${path}"/>`+points.map((p,i)=>
    `<g data-point="${i}" transform="translate(${x(i)} 0)">
      <circle class="eventHalo" cy="${y(p.estimate)}" r="11"/>
      <circle class="eventDot" cy="${y(p.estimate)}" r="${r}"/></g>`).join('');
}

function originMarks(points,x,y,cap,r){
  return ['stayers','movers'].map(arm=>{
    const bars=points.map((p,i)=>p.t===-1||p.t===0?'':whisker(x(i),y(p[arm].upper),y(p[arm].lower),cap,'originCI')).join('');
    const path=points.map((p,i)=>`${i?'L':'M'}${x(i)} ${y(p[arm].estimate)}`).join('');
    const dots=points.map((p,i)=>`<g data-point="${i}" transform="translate(${x(i)} ${y(p[arm].estimate)})">
      <circle class="eventHalo" r="11"/>
      ${arm==='movers'?`<circle class="originDot" r="${r}"/>`:
        `<rect class="originDot" x="-${r}" y="-${r}" width="${2*r}" height="${2*r}" transform="rotate(45)"/>`}
    </g>`).join('');
    return `<g class="${arm}">${bars}<path class="originPath" d="${path}"/>${dots}</g>`;
  }).join('');
}

// Both outcomes use the same event clock. Their usable interviews can differ.
function eventPlot(box,points,eventYear,describe,{min,max,step,tick},marks,selected){
  const svg=box.querySelector('svg'),readout=box.parentElement.querySelector('.eventReadout,.originReadout');
  let index=points.findIndex(p=>p.t===selected);
  function show(i){
    index=Math.max(0,Math.min(points.length-1,i));
    for(const el of svg.querySelectorAll('[data-point]'))el.classList.toggle('active',+el.dataset.point===index);
    const p=points[index];
    readout.innerHTML=describe(p);
    box.setAttribute('aria-valuenow',p.t);
    box.setAttribute('aria-valuetext',readout.innerText.replaceAll('\n',' '));
  }
  function draw(){
    const w=box.clientWidth,h=box.clientHeight;
    if(w<150||h<150)return;
    const left=Math.max(tick(min).length,tick(max).length)*7+14,top=17,bottom=h-(eventYear?55:40);
    const dx=(w-left-4)/points.length;
    const x=i=>left+dx*(i+.5),y=v=>bottom-(bottom-top)*(v-min)/(max-min);
    let html='';
    for(let j=0;j<=Math.round((max-min)/step);j++){
      const v=min+j*step;
      html+=`<path class="${Math.abs(v)<1e-8?'eventZero':'eventGrid'}" d="M${left} ${y(v)}H${w}"/>
        <text x="${left-9}" y="${y(v)+4}" text-anchor="end">${tick(v)}</text>`;
    }
    html+=marks(points,x,y,Math.min(9,dx*.23),w<480?4.5:5.5);
    points.forEach((p,i)=>{
      html+=`<g transform="translate(${x(i)} 0)">
        <text class="eventOffset" y="${bottom+29}">${signed(p.t)}</text>
        ${eventYear?`<text y="${bottom+46}">${eventYear+p.t}</text>`:''}</g>`;
    });
    svg.innerHTML=html;
    show(index);
    box.onpointermove=box.onpointerdown=e=>{
      const i=Math.floor((e.clientX-box.getBoundingClientRect().left-left)/dx);
      if(i!==index&&points[i])show(i);
    };
  }
  box.onkeydown=e=>{
    const keys={ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index+1,ArrowDown:index-1,Home:0,End:points.length-1};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();show(keys[e.key])}
  };
  draw();
  return draw;
}

function originPanel(deps,{survey,year,flow},jobs,eventYear,offset,label){
  const {root,session,payload,l,fmt,table,download}=deps;
  const [from,to]=flow.split(':');
  const points=payload.origin[survey][year][flow];
  const firstFollow=points.find(p=>p.t===1);
  const selected=firstFollow||points.find(p=>p.t===0);
  const arms=['movers','stayers'];
  const names={movers:l('Cambiaron','Movers'),stayers:l('Permanecieron','Stayers')};
  const title=l('Porcentaje en la categoría inicial','Share in the starting category');
  const percent=v=>fmt(v,v===100||v===0?0:1)+'%';
  const ci=l('IC del 95 %','95% CI'),fixed=l('Por definición','By definition');
  const bounds=(p,k)=>p.t===0||p.t===-1?fixed:`${ci} [${fmt(p[k].lower)}, ${fmt(p[k].upper)}]`;
  const description=l('Los grupos se definen en el año 0. ','Groups are fixed at year 0. ')+(firstFollow?l(
    'A partir de +1, la línea azul muestra qué porcentaje de quienes cambiaron está de nuevo en la categoría inicial.',
    'From +1 onward, the blue line shows the share of movers back in the starting category at each interview.'):
    l('No hay seguimiento anual suficiente después del cambio para observar retornos.',
      'There is insufficient annual follow-up after the move to measure returns.'));
  const legend=`<div class="originLegend">
    <span class="movers"><svg aria-hidden="true" width="34" height="18"><path class="originPath" d="M1 9H33"/><circle class="originDot" cx="17" cy="9" r="5"/></svg>${names.movers}</span>
    <span class="stayers"><svg aria-hidden="true" width="34" height="18"><path class="originPath" d="M1 9H33"/><rect class="originDot" x="12" y="4" width="10" height="10" transform="rotate(45 17 9)"/></svg>${names.stayers}</span>
    ${points.length>2?`<span><svg aria-hidden="true" width="16" height="20"><path class="originCI" d="M8 2V18M2 2H14M2 18H14"/></svg>${ci}</span>`:''}
  </div>`;
  const describe=p=>`<div><b>${label(p)}</b>${p.pairs?`<span>${p.pairs} ${l('pares de años','year pairs')}</span>`:''}</div>`+
    arms.map(k=>`<div class="${k}"><span>${names[k]}</span><strong>${percent(p[k].estimate)}</strong>
      <span>${bounds(p,k)}</span><span>n = ${fmt(p[k].n,0)}</span></div>`).join('');
  const pairHeader=eventYear?[]:[l('Pares de años','Year pairs')];
  const years=p=>eventYear?[eventYear+p.t]:[];
  const pairCount=p=>eventYear?[]:[p.pairs];
  const timeHeader=eventYear?[l('Año','Year'),offset]:[offset];
  const content=session.originTable?table([...timeHeader,...Object.values(names),...pairHeader],points.map(p=>[
    ...years(p),signed(p.t),...arms.map(k=>`${percent(p[k].estimate)}<small>${bounds(p,k)}</small><small>n = ${fmt(p[k].n,0)}</small>`),...pairCount(p)])):
    `<div class="originPlot" role="slider" tabindex="0" aria-label="${jobs[from]}, ${offset}" aria-valuemin="${points[0].t}" aria-valuemax="${points.at(-1).t}">
      <svg aria-hidden="true" text-anchor="middle"></svg>
    </div><p class="axisTitle">${offset}</p><div class="originReadout">${describe(selected)}</div>`;
  const html=`<div class="tools workerEventTools"><h2>${title}</h2>
    <div class="studyActions"><button id="origin-table" data-study="origin-table">${session.originTable?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button>
    <button data-tool="csv" data-study="origin-csv">${l('Descargar CSV','Download CSV')}</button></div></div>
    <p class="eventIntro">${description}</p>
    <section class="panel originPanel"><div class="lineHead"><h2>${jobs[from]} <small>${l('(% del grupo)','(% of group)')}</small></h2>
      ${session.originTable?'':legend}</div>${content}</section>`;
  session.saveOrigin=()=>download([survey,'event',year,from,to,'origin'].join('_'),[
    [l('Encuesta','Survey'),l('Origen','Origin'),l('Destino','Destination'),l('Año base','Reference year'),
      ...timeHeader,l('Grupo','Group'),title+' (%)',l('Error estándar','Standard error'),ci+' (−)',ci+' (+)',
      'n',l('Conglomerados','Clusters'),...pairHeader],
    ...points.flatMap(p=>arms.map(k=>[survey.toUpperCase(),jobs[from],jobs[to],eventYear?year:'t = -1',
      ...years(p),p.t,names[k],p[k].estimate,p[k].se,p[k].lower,p[k].upper,p[k].n,p[k].clusters,...pairCount(p)]))
  ]);
  const draw=()=>eventPlot(root.querySelector('.originPlot'),points,eventYear,describe,
    {min:0,max:100,step:20,tick:v=>v+'%'},originMarks,selected.t);
  return {html,draw};
}

export function workerEvents(deps,top,state,jobs){
  const {survey,year,flow}=state;
  const {root,payload,session,l,fmt,notes,table,buttons,download}=deps;
  const [from,to]=flow.split(':'),pooled=year==='pooled',eventYear=pooled?null:+year+1;
  const gap=state.outcome==='gap';
  const points=(gap?payload.gap:payload)[survey][year][flow];
  const unit=gap?l('puntos porcentuales','percentage points'):l('S/ de dic. 2025','Dec. 2025 soles');
  const outcome=gap?jobs[from]+l(' · Brecha de probabilidad',' · Probability gap'):l('Ingreso laboral mensual real','Real monthly labor earnings');
  const title=outcome+' <small>('+unit+')</small>';
  const selector=`<div class="eventOutcomes" role="group" aria-label="${l('Resultado del estudio','Study outcome')}">
    <button data-study="earnings" aria-pressed="${!gap}">${l('Ingreso laboral','Labor earnings')}</button>
    <button data-study="gap" aria-pressed="${gap}">${l('Probabilidad de estar en la categoría inicial','Probability of being in the starting category')}</button>
  </div>`;
  const method=copy(l,'workers.events')+copy(l,'workers.'+survey);
  const source='INEI, '+survey.toUpperCase()+l('. Estudios de eventos con cdid en R y porcentajes ponderados por grupo.',
    '. Event studies use cdid in R. Group percentages use survey weights.')+(pooled?l(' Una persona puede contar en más de un par.',
    ' Each worker can be counted in more than one pair.'):'');
  if(!points){
    session.save=null;
    root.innerHTML=top+`<p role="status" class="routeNotice">${l(
      'Muestra insuficiente para estimar esta transición. Elige otro par de años.',
      'Insufficient sample for this transition. Choose another year pair.')}</p>`+notes(source,method);
    return;
  }
  const ci=l('IC del 95 %','95% CI'),movers=l('Cambian','Movers'),stayers=l('Permanecen','Stayers');
  const ref=l('Referencia','Reference'),offset=l('Años desde el cambio','Years from the move');
  const pairs=l('Pares de años','Year pairs'),estimate=l('Estimación','Estimate');
  const value=v=>fmt(v,gap&&v!==0&&v!==-100?1:0).replace('-','−');
  const interval=p=>p.t===-1?ref:gap&&p.t===0?l('Por definición','By definition'):'['+value(p.lower)+', '+value(p.upper)+']';
  const label=p=>{
    const time='t = '+signed(p.t);
    const moment=p.t===0?l('Cambio','Move'):p.t===-1?ref:'';
    return pooled?[time,moment].filter(Boolean).join(' — '):`${eventYear+p.t} (${moment||time})`;
  };
  const describe=p=>`<div><span>${label(p)}</span>
      <strong>${gap?value(p.estimate)+' pp':'S/ '+value(p.estimate)}</strong></div>
    <div><span>${ci}</span><b>${interval(p)}</b></div>
    <div><span>${movers}</span><b>${fmt(p.movers,0)}</b></div>
    <div><span>${stayers}</span><b>${fmt(p.stayers,0)}</b></div>
    ${pooled?`<div><span>${pairs}</span><b>${p.pairs}</b></div>`:''}`;
  const columns=[...(pooled?[]:[l('Año','Year')]),offset,estimate+(gap?' (pp)':'')];
  const pairColumn=pooled?[pairs]:[];
  const headers=[...columns,ci,movers,stayers,...pairColumn];
  const dates=p=>pooled?[]:[eventYear+p.t];
  const counts=p=>pooled?[p.pairs]:[];
  const status={
    informal:l('tenían un empleo informal','held informal jobs'),formal:l('tenían un empleo formal','held formal jobs'),
    wage:l('eran asalariados','were wage employees'),independent:l('eran independientes','were self-employed'),
    wageInformal:l('eran asalariados informales','were informal employees'),
    wageFormal:l('eran asalariados formales','were formal employees')
  };
  const center=points.find(p=>p.t===0);
  const selected=gap?points.find(p=>p.t===1)||center:center;
  const caption=gap?l(
    'Una brecha negativa indica que quienes cambiaron tienen menor probabilidad de estar en la categoría inicial que quienes permanecieron. Por definición, la brecha es de 0 en el año −1 y de −100 puntos porcentuales en el año del cambio.',
    'A negative gap means movers are less likely than stayers to be in the starting category. By definition, the gap is zero at −1 and −100 percentage points in the year of the move.'):pooled?l(
    `Se combinan los ${center.pairs} pares de años de ${survey.toUpperCase()}. Se compara la variación del ingreso de quienes cambiaron con la de quienes permanecieron en la categoría inicial.`,
    `All ${center.pairs} ${survey.toUpperCase()} year pairs are pooled. The chart compares earnings changes for movers with those for workers who stayed in the starting category.`):
    l(`En ${year}, todos ${status[from]}. El gráfico compara la variación de sus ingresos desde ese año según si cambiaron de categoría en ${eventYear} o permanecieron en la inicial.`,
    `In ${year}, all workers ${status[from]}. Each estimate compares their earnings changes since then, grouping workers by whether they moved or stayed in ${eventYear}.`);
  const limited=gap&&!points.some(p=>p.t>0)?l(
    'Sin seguimiento anual suficiente después del cambio, no se puede medir la brecha posterior.',
    'There is insufficient annual follow-up to estimate the gap after the year of the move.'):points.length===2?l(
    'Solo se puede comparar el año del cambio con el anterior. No hay observaciones anuales suficientes para evaluar tendencias previas ni la evolución posterior.',
    'Only the year of the move and the preceding year can be compared. There are too few annual observations to assess earlier trends or later changes.'):'';
  const legend=`<div class="eventLegend">
    <span><svg aria-hidden="true" width="31" height="20"><path d="M1 10H30"/><circle cx="15" cy="10" r="5"/></svg>${estimate}</span>
    ${points.some(p=>p.se>0)?`<span><svg aria-hidden="true" width="16" height="20"><path d="M8 2V18M2 2H14M2 18H14"/></svg>${l('Intervalo de confianza del 95 %','95% confidence interval')}</span>`:''}
  </div>`;
  const content=session.table?table(headers,points.map(p=>[...dates(p),signed(p.t),value(p.estimate),interval(p),
    fmt(p.movers,0),fmt(p.stayers,0),...counts(p)])):
    `<div class="eventPlot" role="slider" tabindex="0" aria-label="${offset}" aria-valuemin="${points[0].t}" aria-valuemax="${points.at(-1).t}">
      <svg aria-hidden="true" text-anchor="middle"></svg>
    </div>
    <p class="axisTitle">${offset} ${l('(−1 = referencia)','(−1 = reference)')}</p>
    <div class="eventReadout">${describe(selected)}</div>`;
  const origin=originPanel(deps,state,jobs,eventYear,offset,label);
  root.innerHTML=top+`<div class="tools workerEventTools">${selector}${buttons(deps)}</div>
    <p class="eventIntro">${caption}</p>
    <section class="panel workerEvent"><div class="lineHead"><h2>${title}</h2>${session.table?'':legend}</div>${content}</section>
    ${limited?`<p class="studyHint">${limited}</p>`:''}`+origin.html+notes(source,method);
  session.save=()=>download([survey,'event',year,from,to,gap?'gap':'earnings'].join('_'),[
    [l('Encuesta','Survey'),l('Origen','Origin'),l('Destino','Destination'),l('Año base','Reference year'),
      l('Resultado','Outcome'),l('Unidad','Unit'),...columns,l('Error estándar','Standard error'),
      ci+' (−)',ci+' (+)',movers,stayers,l('Conglomerados','Clusters'),...pairColumn],
    ...points.map(p=>[survey.toUpperCase(),jobs[from],jobs[to],pooled?'t = -1':year,outcome,unit,...dates(p),
      p.t,p.estimate,p.se,p.lower,p.upper,p.movers,p.stayers,p.clusters,...counts(p)])
  ]);
  const plots=new Map();
  const box=root.querySelector('.eventPlot');
  if(box)plots.set(box,eventPlot(box,points,eventYear,describe,coefficientScale(points,fmt),coefficientMarks,selected.t));
  if(!session.originTable)plots.set(root.querySelector('.originPlot'),origin.draw());
  session.observer=new ResizeObserver(entries=>entries.forEach(e=>plots.get(e.target)()));
  for(const plot of plots.keys())session.observer.observe(plot);
}
