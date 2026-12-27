import {copy} from './pageCopy.js';

const signed=t=>t>0?'+'+t:String(t).replace('-','−');

// Keep the zero line, reference year and pointwise intervals on the same scale.
function drawEvents({root,session,fmt},points,eventYear,describe){
  const box=root.querySelector('.eventPlot'),svg=box.querySelector('svg');
  const lo=Math.min(...points.map(p=>p.lower)),hi=Math.max(...points.map(p=>p.upper));
  const rough=(hi-lo)/6||1,power=10**Math.floor(Math.log10(rough));
  const step=power*[1,1.5,2,2.5,3,4,5,7.5,10].find(v=>v*power>=rough);
  const min=Math.floor(lo/step)*step,max=hi===lo?step:Math.ceil(hi/step)*step;
  const tick=v=>fmt(v,step%1===0?0:step*10%1===0?1:2);
  const zero=points.findIndex(p=>p.t===0);
  let index=zero;
  function show(i){
    index=Math.max(0,Math.min(points.length-1,i));
    for(const el of svg.querySelectorAll('[data-point]'))el.classList.toggle('active',+el.dataset.point===index);
    const p=points[index];
    root.querySelector('.eventReadout').innerHTML=describe(p);
    box.setAttribute('aria-valuenow',p.t);
    box.setAttribute('aria-valuetext',root.querySelector('.eventReadout').innerText.replaceAll('\n',' '));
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
    // Draw capped intervals behind a single line through the reference.
    const cap=Math.min(9,dx*.23);
    points.forEach((p,i)=>{
      if(p.t===-1)return;
      const a=y(p.upper),b=y(p.lower);
      html+=`<path class="eventCI" transform="translate(${x(i)} 0)"
        d="M0 ${a}V${b}M-${cap} ${a}h${2*cap}M-${cap} ${b}h${2*cap}"/>`;
    });
    const path=points.map((p,i)=>`${i?'L':'M'}${x(i)} ${y(p.estimate)}`).join('');
    html+=`<path class="eventPath" d="${path}"/>`;
    points.forEach((p,i)=>{
      const c=y(p.estimate);
      html+=`<g data-point="${i}" transform="translate(${x(i)} 0)">
        <circle class="eventHalo" cy="${c}" r="11"/>
        <circle class="eventDot" cy="${c}" r="${w<480?4.5:5.5}"/>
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
  session.observer=new ResizeObserver(draw);
  session.observer.observe(box);
  draw();
}

export function workerEvents(deps,top,{survey,year,flow},jobs){
  const {root,payload,session,l,fmt,notes,table,buttons,download}=deps;
  const [from,to]=flow.split(':'),pooled=year==='pooled',eventYear=pooled?null:+year+1;
  const points=payload[survey][year][flow];
  const unit=l('S/ de dic. 2025','Dec. 2025 soles'),outcome=l('Ingreso laboral mensual real','Real monthly labor earnings');
  const title=outcome+' <small>('+unit+')</small>';
  const metric=l('Cambio relativo a quienes permanecen','Change relative to stayers');
  const method=copy(l,'workers.events')+copy(l,'workers.'+survey);
  const source='INEI, '+survey.toUpperCase()+l('. Estimaciones descriptivas con cdid en R.',
    '. Descriptive estimates using cdid in R.')+(pooled?l(' Una persona puede contar en más de un par.',
    ' Each worker can be counted in more than one pair.'):'');
  if(!points){
    session.save=null;
    root.innerHTML=top+`<p role="status" class="routeNotice">${l(
      'Muestra insuficiente para estimar el cambio de ingresos. Elige otro par de años.',
      'Insufficient sample to estimate the earnings change. Choose another year pair.')}</p>`+notes(source,method);
    return;
  }
  const ci=l('IC del 95 %','95% CI'),movers=l('Cambian','Movers'),stayers=l('Permanecen','Stayers');
  const ref=l('Referencia','Reference'),offset=l('Años desde el cambio','Years from the move');
  const pairs=l('Pares de años','Year pairs'),estimate=l('Estimación','Estimate');
  const value=v=>fmt(v,0).replace('-','−');
  const interval=p=>p.t===-1?ref:'['+value(p.lower)+', '+value(p.upper)+']';
  const label=p=>{
    const time='t = '+signed(p.t);
    const moment=p.t===0?l('Cambio','Move'):p.t===-1?ref:'';
    return pooled?[time,moment].filter(Boolean).join(' — '):`${eventYear+p.t} (${moment||time})`;
  };
  const describe=p=>`<div><span>${label(p)}</span>
      <strong>S/ ${value(p.estimate)}</strong></div>
    <div><span>${ci}</span><b>${interval(p)}</b></div>
    <div><span>${movers}</span><b>${fmt(p.movers,0)}</b></div>
    <div><span>${stayers}</span><b>${fmt(p.stayers,0)}</b></div>
    ${pooled?`<div><span>${pairs}</span><b>${p.pairs}</b></div>`:''}`;
  const columns=pooled?[offset,estimate]:[l('Año','Year'),offset,estimate];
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
  const caption=pooled?l(
    `Se combinan los ${center.pairs} pares de años de ${survey.toUpperCase()}. En cada par se compara a quienes cambiaron con quienes permanecieron en la categoría de origen.`,
    `All ${center.pairs} ${survey.toUpperCase()} year pairs are pooled. Each pair compares movers with workers who stayed in the starting category.`):
    l(`En ${year}, todos ${status[from]}. El gráfico compara la variación de sus ingresos desde ese año según si cambiaron de categoría en ${eventYear} o permanecieron en la inicial.`,
    `In ${year}, all workers ${status[from]}. Each estimate compares their earnings changes since then, grouping workers by whether they moved or stayed in ${eventYear}.`);
  const limited=points.length===2?l(
    'Solo se puede comparar el año del cambio con el anterior. No hay observaciones anuales suficientes para evaluar tendencias previas ni la evolución posterior.',
    'Only the year of the move and the preceding year can be compared. There are too few annual observations to assess earlier trends or later changes.'):'';
  const legend=`<div class="eventLegend">
    <span><svg aria-hidden="true" width="31" height="20"><path d="M1 10H30"/><circle cx="15" cy="10" r="5"/></svg>${estimate}</span>
    <span><svg aria-hidden="true" width="16" height="20"><path d="M8 2V18M2 2H14M2 18H14"/></svg>${l('Intervalo de confianza del 95 %','95% confidence interval')}</span>
  </div>`;
  const content=session.table?table(headers,points.map(p=>[...dates(p),signed(p.t),value(p.estimate),interval(p),
    fmt(p.movers,0),fmt(p.stayers,0),...counts(p)])):
    `<div class="eventPlot" role="slider" tabindex="0" aria-label="${offset}" aria-valuemin="${points[0].t}" aria-valuemax="${points.at(-1).t}">
      <svg aria-hidden="true" text-anchor="middle"></svg>
    </div>
    <p class="axisTitle">${offset} ${l('(−1 = referencia)','(−1 = reference)')}</p>
    <div class="eventReadout">${describe(center)}</div>`;
  root.innerHTML=top+`<div class="tools workerEventTools"><h2>${metric}</h2>${buttons(deps)}</div>
    <p class="eventIntro">${caption}</p>
    <section class="panel workerEvent"><div class="lineHead"><h2>${title}</h2>${session.table?'':legend}</div>${content}</section>
    ${limited?`<p class="studyHint">${limited}</p>`:''}`+notes(source,method);
  session.save=()=>download([survey,'event',year,from,to,'earnings'].join('_'),[
    [l('Encuesta','Survey'),l('Origen','Origin'),l('Destino','Destination'),l('Año base','Reference year'),
      l('Resultado','Outcome'),l('Unidad','Unit'),...columns,l('Error estándar','Standard error'),
      ci+' (−)',ci+' (+)',movers,stayers,l('Conglomerados','Clusters'),...pairColumn],
    ...points.map(p=>[survey.toUpperCase(),jobs[from],jobs[to],pooled?'t = -1':year,outcome,unit,...dates(p),
      p.t,p.estimate,p.se,p.lower,p.upper,p.movers,p.stayers,p.clusters,...counts(p)])
  ]);
  if(!session.table)drawEvents(deps,points,eventYear,describe);
}
