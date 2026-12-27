import {copy} from './pageCopy.js';

const signed=t=>t>0?'+'+t:String(t).replace('-','−');

// Keep the zero line, reference year and pointwise intervals on the same scale.
function drawEvents({root,session,l,fmt},points,eventYear,describe){
  const box=root.querySelector('.eventPlot'),svg=box.querySelector('svg');
  const lo=Math.min(...points.map(p=>p.lower)),hi=Math.max(...points.map(p=>p.upper));
  const rough=(hi-lo)/5||1,power=10**Math.floor(Math.log10(rough));
  const step=power*[1,2,2.5,5,10].find(v=>v*power>=rough);
  const min=Math.floor(lo/step)*step,max=Math.ceil(hi/step)*step||step;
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
    const left=Math.max(tick(min).length,tick(max).length)*7+14,top=34,bottom=h-54;
    const dx=(w-left-4)/points.length;
    const x=i=>left+dx*(i+.5),y=v=>bottom-(bottom-top)*(v-min)/(max-min);
    const cut=x(zero)-dx/2;
    let html=`<rect fill="#edf7f5" x="${cut}" y="0" width="${w-cut}" height="${bottom+8}"/>
      <text x="${(left+cut)/2}" y="17">${l('Antes','Before')}</text>
      <text x="${(cut+w)/2}" y="17" class="eventAfter">${w-cut<108?l('Cambio','Move'):l('Desde el cambio','From the move')}</text>`;
    for(let j=0;j<=Math.round((max-min)/step);j++){
      const v=min+j*step;
      html+=`<path class="${Math.abs(v)<1e-8?'eventZero':'eventGrid'}" d="M${left} ${y(v)}H${w}"/>
        <text x="${left-9}" y="${y(v)+4}" text-anchor="end">${tick(v)}</text>`;
    }
    html+=`<path class="eventCut" d="M${cut} 4V${bottom+8}"/>`;
    const path=points.map((p,i)=>`${i?'L':'M'}${x(i)} ${y(p.estimate)}`).join('');
    html+=`<path class="eventPath" d="${path}"/>`;
    points.forEach((p,i)=>{
      const a=y(p.upper),b=y(p.lower),c=y(p.estimate);
      html+=`<g data-point="${i}" transform="translate(${x(i)} 0)" class="${p.t<0?'prior':'after'}">
        ${p.t===-1?'':`<path class="eventCI" d="M0 ${a}V${b}M-6 ${a}h12M-6 ${b}h12"/>`}
        <circle class="eventHalo" cy="${c}" r="12"/>
        <circle class="eventDot" cy="${c}" r="5.5" fill="${p.t===-1?'white':'currentColor'}"/>
        <text class="eventOffset" y="${bottom+29}">${signed(p.t)}</text>
        <text y="${bottom+46}">${eventYear+p.t}</text></g>`;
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
  const [from,to]=flow.split(':'),eventYear=+year+1;
  const points=payload[survey][year][flow];
  const unit=l('S/ de dic. 2025','Dec. 2025 soles'),outcome=l('Ingreso laboral mensual real','Real monthly labor earnings');
  const title=outcome+' <small>('+unit+')</small>';
  const metric=l('Cambio relativo a quienes permanecen','Change relative to stayers');
  const method=copy(l,'workers.events')+copy(l,'workers.'+survey);
  const source=l('INEI, ','INEI, ')+survey.toUpperCase()+l('. Estimaciones descriptivas con cdid en R.',
    '. Descriptive estimates using cdid in R.');
  if(!points){
    session.save=null;
    root.innerHTML=top+`<p role="status" class="routeNotice">${l(
      'Muestra insuficiente para estimar el cambio de ingresos. Elige otro par de años.',
      'Insufficient sample to estimate the earnings change. Choose another year pair.')}</p>`+notes(source,method);
    return;
  }
  const ci=l('IC del 95 %','95% CI'),movers=l('Cambian','Movers'),stayers=l('Permanecen','Stayers');
  const ref=l('Referencia','Reference'),offset=l('Años desde el cambio','Years from the move');
  const value=v=>fmt(v,0).replace('-','−');
  const interval=p=>p.t===-1?ref:'['+value(p.lower)+', '+value(p.upper)+']';
  const describe=p=>`<div><span>${eventYear+p.t} (${p.t===0?l('Cambio','Move'):p.t===-1?ref:'t = '+signed(p.t)})</span>
      <strong>S/ ${value(p.estimate)}</strong></div>
    <div><span>${ci}</span><b>${interval(p)}</b></div>
    <div><span>${movers}</span><b>${fmt(p.movers,0)}</b></div>
    <div><span>${stayers}</span><b>${fmt(p.stayers,0)}</b></div>`;
  const headers=[l('Año','Year'),offset,l('Estimación','Estimate'),ci,movers,stayers];
  const status={
    informal:l('tenían un empleo informal','held informal jobs'),formal:l('tenían un empleo formal','held formal jobs'),
    wage:l('eran asalariados','were wage employees'),independent:l('eran independientes','were self-employed'),
    wageInformal:l('eran asalariados informales','were informal employees'),
    wageFormal:l('eran asalariados formales','were formal employees')
  };
  const caption=l(`En ${year}, todos ${status[from]}. El gráfico compara la variación de sus ingresos desde ese año según si cambiaron de categoría en ${eventYear} o permanecieron en la inicial.`,
    `In ${year}, all workers ${status[from]}. Each estimate compares their earnings changes since then, grouping workers by whether they moved or stayed in ${eventYear}.`);
  const limited=points.length===2?l(
    'Solo se puede comparar el año del cambio con el anterior. No hay observaciones anuales suficientes para evaluar tendencias previas ni la evolución posterior.',
    'Only the year of the move and the preceding year can be compared. There are too few annual observations to assess earlier trends or later changes.'):'';
  const content=session.table?table(headers,points.map(p=>[eventYear+p.t,signed(p.t),value(p.estimate),interval(p),
    fmt(p.movers,0),fmt(p.stayers,0)])):
    `<div class="eventReadout">${describe(points.find(p=>p.t===0))}</div>
    <div class="eventPlot" role="slider" tabindex="0" aria-label="${offset}" aria-valuemin="${points[0].t}" aria-valuemax="${points.at(-1).t}">
      <svg aria-hidden="true" text-anchor="middle"></svg>
    </div>
    <p class="axisTitle">${offset}. ${l('Las barras indican el IC del 95 %.','Bars show the 95% CI.')}</p>`;
  root.innerHTML=top+`<div class="tools workerEventTools"><h2>${metric}</h2>${buttons(deps)}</div>
    <p class="eventIntro">${caption}</p>
    <section class="panel workerEvent"><h2>${title}</h2>${content}</section>
    ${limited?`<p class="studyHint">${limited}</p>`:''}`+notes(source,method);
  session.save=()=>download([survey,'event',year,from,to,'earnings'].join('_'),[
    [l('Encuesta','Survey'),l('Origen','Origin'),l('Destino','Destination'),l('Año base','Reference year'),
      l('Resultado','Outcome'),l('Unidad','Unit'),...headers.slice(0,3),l('Error estándar','Standard error'),
      ci+' (−)',ci+' (+)',movers,stayers,l('Conglomerados','Clusters')],
    ...points.map(p=>[survey.toUpperCase(),jobs[from],jobs[to],year,outcome,unit,eventYear+p.t,
      p.t,p.estimate,p.se,p.lower,p.upper,p.movers,p.stayers,p.clusters])
  ]);
  if(!session.table)drawEvents(deps,points,eventYear,describe);
}
