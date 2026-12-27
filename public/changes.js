// Use calendar keys, including for a range cropped after computing the comparison.
export const previousYear=p=>String(Number(p.slice(0,4))-1)+p.slice(4);
export const isAnnualChange=mode=>mode==='yoy'||mode==='yoyPct';
export const indexPeriod=frequency=>({month:'2022-01',quarter:'2022Q1',annual:'2022'})[frequency];
export const indexCaption=(l,base)=>l('Índice','Index')+' ('+base+' = 100)';
export function fixedIndex(current,base){
  return Number.isFinite(current)&&Number.isFinite(base)&&base>0?100*(current/base):null;
}
export const isIndex=mode=>mode==='index'||mode==='indexRmv';
export const wageCaption=(l,base)=>l('Índice con RMV real','Index with real minimum wage')+' ('+base+' = 100)';
export const wageSource=l=>l('RMV general del MTPE e IPC del INEI.','General minimum wage from MTPE and CPI from INEI.');
export function wageNote(l,historical=false){
  return wageSource(l)+' '+(historical?
    l('Promedio de las doce RMV de cierre de mes con el mismo IPC medio anual de los percentiles.',
      'Mean of the twelve month-end minimum wages using the same annual mean CPI as the percentiles.'):
    l('La RMV real promedia los meses de referencia del ingreso, con igual peso por mes y el IPC elegido. Cada entrevista se refiere al mes previo, de diciembre a noviembre en el año completo. En agosto de 2011 se usa el importe mensual mixto.',
      'The real minimum wage averages the earnings reference months, equally weighted, using the selected CPI. Each interview refers to the previous month, December through November for a full year. August 2011 uses a blended monthly amount.'))+
    l(' La comparación describe poder adquisitivo. No evalúa el cumplimiento de la RMV ni sigue a las mismas personas.',
      ' This compares purchasing power. It does not measure compliance or follow the same individuals.');
}

// The statutory benchmark has its own calendar and no survey sample or confidence interval.
export function wageReference(l,fmt,levels,base){
  const index=p=>fixedIndex(levels[p],levels[base]);
  const name=l('RMV real','Real minimum wage');
  const diff=(p,v)=>Number.isFinite(v)&&index(p)!=null?v-index(p):null;
  const money=v=>'S/ '+fmt(v,2);
  const signed=(v,u)=>(v>0?'+':'')+fmt(v,2)+' '+u;
  return {levels,index,
    headers:[name+' (S/)',l('RMV real en la base','Real minimum wage at base')+' (S/)',
      l('Índice de la RMV real','Real minimum wage index'),l('Diferencia de crecimiento frente a la RMV (p.p.)','Growth difference vs. minimum wage (pp)'),l('Fuente de la RMV','Minimum wage source')],
    row:(p,v)=>[levels[p],levels[base],index(p),diff(p,v),wageSource(l)],
    line:periods=>({name,color:4,benchmark:true,dash:'7 4',values:periods.map(index),
      detail:periods.map(p=>index(p)==null?'':(p===base?'':money(levels[base])+' → ')+money(levels[p]))}),
    summary:(p,show,groups)=>{
      if(index(p)==null||p===base)return '';
      const head=l('Cambio real','Real change')+' ('+show(p)+' vs. '+show(base)+')';
      const rows=groups.map(([group,v])=>{
        const gap=diff(p,v);
        const direction=gap==null?'—':Math.abs(gap)<.005?l('Igual','Same'):
          fmt(Math.abs(gap),2)+l(gap>0?' p.p. más':' p.p. menos',gap>0?' pp more':' pp less');
        return `<tr><th scope="row">${group}</th><td>${gap==null?'—':signed(v-100,'%')}</td><td>${direction}</td></tr>`;
      }).join('');
      return `<div class="wageComparison"><table><caption>${head}</caption>
        <thead><tr><th scope="col">${l('Serie','Series')}</th><th scope="col">${l('Variación','Change')}</th>
          <th scope="col">${l('Frente a la RMV','Compared with minimum wage')}</th></tr></thead>
        <tbody><tr><th scope="row">${name}</th><td>${signed(index(p)-100,'%')}</td><td>—</td></tr>${rows}</tbody>
        </table></div>`;
    }
  };
}

export const indexMethod=l=>l(
  'Cada serie se divide por su propio nivel en el periodo base y se multiplica por 100. Un índice de 105 indica un nivel 5 % superior al de la base. La referencia se mantiene al cambiar el intervalo y permite comparar también periodos anteriores.',
  'Each series is divided by its own base-period level and multiplied by 100. An index of 105 means the level is 5% above its base. The reference stays fixed when the date range changes and also applies to earlier periods.');

// Draw one cluster per period. The same centers drive ticks, pointer hits and keyboard focus.
export function periodBars(left,right,count,nSeries,y,stacked=false){
  const totals=stacked?Array(count).fill(0):null;
  if(stacked)nSeries=1;
  const step=(right-left)/count,zero=y(0);
  const span=Math.min(52*nSeries,step*(step<12?.86:.72));
  const gap=Math.min(3,span/nSeries*.14),width=(span-(nSeries-1)*gap)/nSeries;
  const x=i=>left+step*(i+.5);
  function bar(i,j,v,fill,cls=''){
    if(!Number.isFinite(v))return '';
    const start=x(i)-span/2+(stacked?0:j*(width+gap));
    const base=stacked?y(totals[i]):zero;
    if(stacked)totals[i]+=v;
    const end=y(stacked?totals[i]:v);
    return `<rect class="changeBar ${cls}" fill="${fill}" x="${start}" width="${width}" y="${Math.min(base,end)}" height="${Math.abs(end-base)}"/>`;
  }
  return {step,x,bar,
    at:px=>Math.floor((px-left)/step),
    focus:(i,top,bottom)=>`<rect x="${x(i)-step/2}" y="${top}" width="${step}" height="${bottom-top}" fill="#24508a" opacity=".10"/>`,
    axis:`<path class="zeroAxis" d="M${left} ${zero}H${right}" stroke="#577089" stroke-width="1.3"/>`};
}

// Keep 100 visible even when the selected range excludes the base period.
export function indexGuide(left,right,y){
  return `<path class="indexGuide" stroke="#52718a" stroke-dasharray="5 4" d="M${left} ${y(100)}H${right}"/>`+
    `<text font-weight="600" x="${left-9}" y="${y(100)+4}" text-anchor="end">100</text>`;
}
export function change(current,prior,points=false){
  if(!Number.isFinite(current)||!Number.isFinite(prior))return null;
  if(points)return current-prior;
  return prior>0?100*(current/prior-1):null;
}

export function annualCaption(l,points){
  return l('Variación interanual','Year-over-year change')+
    (points?l(' (p.p.)',' (pp)'):' (%)');
}

// From the level view, expose the comparison without hiding the baseline.
export function annualPreview(l,show,format,period,prior,current,previous,rate,base,baseValue){
  if(!Number.isFinite(current))return '';
  const link=(mode,v,unit)=>v==null?'':`<button type="button" data-growth="${mode}"
    aria-label="${annualCaption(l,unit!=='%')}, ${l('ver serie','show series')}">${v>0?'+':''}${format(v)} ${unit} <span aria-hidden="true">→</span></button>`;
  const links=(rate?link('yoy',change(current,previous,true),l('p.p.','pp')):'')+
    link(rate?'yoyPct':'yoy',change(current,previous),'%');
  const annual=links?`<div class="annualPreview"><span><strong>${l('Variación interanual','Year-over-year change')}</strong> ${show(period)} vs. ${show(prior)}</span><div>${links}</div></div>`:'';
  const index=fixedIndex(current,baseValue);
  const indexed=index==null?'':`<div class="indexPreview"><strong>${indexCaption(l,show(base))}</strong><button type="button" data-growth="index"
    aria-label="${indexCaption(l,show(base))}, ${show(period)}, ${format(index)}, ${l('ver serie','show series')}">${format(index)} <span aria-hidden="true">→</span></button></div>`;
  return annual||indexed?'<div class="measurePreview">'+annual+indexed+'</div>':'';
}
