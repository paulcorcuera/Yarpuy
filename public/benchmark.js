// A comparison of growth rates. Payroll jobs and survey headcounts have different universes.
export const benchmarkRoute=(code='15',interval='2023-2024',ref='puestos',cut='grouped')=>
  ['#methods',code,'total','n_asal_formal','benchmark',interval,ref,cut].join('/');

export const industries=l=>({
  ALL:l('Total privado','All private industries'),
  primary:l('Agro, pesca, minería y suministros','Agriculture, fishing, mining and utilities'),
  agro:l('Agro y pesca','Agriculture and fishing'),mining:l('Minería','Mining'),
  energy:l('Electricidad, gas y agua','Electricity, gas and water'),
  manufacture:l('Manufactura','Manufacturing'),construction:l('Construcción','Construction'),
  commerce:l('Comercio y reparación','Trade and repair'),
  businessFinance:l('Transporte, comunicaciones, finanzas y servicios empresariales','Transport, communications, finance and business services'),
  care:l('Educación y salud','Education and health'),
  personal:l('Alojamiento, comidas y otros servicios','Accommodation, food and other services'),
  hotels:l('Alojamiento y comidas','Accommodation and food'),
  transport:l('Transporte y comunicaciones','Transport and communications'),
  finance:l('Finanzas y seguros','Finance and insurance'),
  services:l('Servicios empresariales, alquiler e inmobiliarias','Business services, rental and real estate'),
  education:l('Educación','Education'),health:l('Salud y asistencia social','Health and social work'),
  other:l('Otros servicios','Other services')
});

export function payrollComparison({root,session,l,fmt,controls,heading,notes,table,download},payload,buttons){
  const [,code,,,,pair,reference,layout]=location.hash.split('/');
  const sectors=industries(l),labels=['Planilla','ENAHO','EPEN'];
  const locations={'15':l('Lima y Callao','Lima and Callao'),'00':l('Perú','Peru')};
  const cuts={grouped:l('7 grupos','7 groups'),detail:l('Ramas detalladas','Detailed industries')};
  const periods=Object.fromEntries(['2023-2024','2022-2023','2024-2025','2022-2025','2022-2024','2023-2025']
    .map(k=>[k,k.replace('-','–')]));
  const refs={puestos:l('Puestos registrados','Registered jobs'),
    personas:l('Un registro por identificador','One job per identifier'),
    proporcional:l('Reparto proporcional','Proportional allocation')};
  if(payload.data['15']['2023'].ALL.stable!=null)refs.stable=l('Rama estable del empleador','Stable employer industry');
  const s={code:Object.hasOwn(locations,code)?code:'15',pair:Object.hasOwn(periods,pair)?pair:'2023-2024',
    cut:Object.hasOwn(cuts,layout)?layout:'grouped',ref:Object.hasOwn(refs,reference)?reference:'puestos'};
  let reset=s.ref==='stable'&&s.pair!=='2023-2024';
  if(reset)s.ref='puestos';
  const signed=x=>(x>0?'+':'')+fmt(x,2)+' %';
  const pct=(a,b)=>100*(b/a-1);
  const rounded=x=>fmt(x,0);
  let save;
  function render(){
    const active=document.activeElement.id,open=root.querySelector('details')?.open;
    history.replaceState(null,'',benchmarkRoute(s.code,s.pair,s.ref,s.cut));
    const [from,to]=s.pair.split('-'),a=payload.data[s.code][from],b=payload.data[s.code][to];
    const refOptions={...refs};
    if(s.pair!=='2023-2024')delete refOptions.stable;
    const actual=s.ref==='personas'?'personas':'puestos';
    const value=(y,k)=>s.ref==='proporcional'&&k!=='ALL'?
      y[k].puestos*y.ALL.puestos/(y.ALL.puestos-y.unknown.puestos):y[k][s.ref==='proporcional'?'puestos':s.ref];
    const keys=payload.sets[s.cut];
    const rows=['ALL',...keys].map(k=>{
      const start=[value(a,k),a[k].enaho?.[0],a[k].epen?.[0]];
      const end=[value(b,k),b[k].enaho?.[0],b[k].epen?.[0]];
      const rates=start.map((v,i)=>v>0&&end[i]!=null?pct(v,end[i]):null);
      const ok=rates.every(Number.isFinite);
      return {k,start,end,rates,ok,d:rates.slice(1).map(v=>v==null?null:Math.abs(v-rates[0]))};
    });
    const shown=rows.filter(r=>r.ok),total=shown[0],groups=shown.slice(1);
    const weight=groups.reduce((x,r)=>x+r.start[0],0);
    const scores=[0,1].map(i=>({
      distance:groups.reduce((x,r)=>x+r.start[0]*r.d[i],0)/weight,
      closer:groups.filter(r=>r.d[i]<r.d[1-i]).length,
      sign:groups.filter(r=>r.rates[0]*r.rates[i+1]>0).length
    }));
    const range=Math.max(5,Math.ceil(Math.max(...shown.flatMap(r=>r.rates.map(Math.abs)))/5)*5);
    const legend=(j,x)=>`<span class="bmSource bm${j}">${x}</span>`;
    const marks=r=>{
      const [ref,en,ep]=r.rates.map(v=>50+v*49/range+'%');
      return `<svg aria-hidden="true" class="bmMarks" width="100%" height="34">
        <line x1="1%" x2="99%" y1="17" y2="17" stroke="#d9e2e9"/>
        <line x1="50%" x2="50%" y1="1" y2="33" stroke="#9bacbb"/>
        <line x1="${ref}" x2="${ref}" y1="3" y2="31" stroke="#a0471c" stroke-width="3"/>
        <circle cx="${en}" cy="11" r="4.6" fill="#235085"/>
        <circle cx="${ep}" cy="23" r="4.6" fill="#13756c"/></svg>`;
    };
    const chart=`<section class="plotPanel panel bmPlot">
      <h2>${l('Variación del empleo asalariado formal privado','Change in formal private wage employment')} (${periods[s.pair]})</h2>
      <div class="bmRow bmHead"><span>${l('Actividad económica','Industry')}</span>
      <div class="bmAxis"><span>−${range} %</span><span>0</span><span>+${range} %</span></div>
      ${labels.map((x,i)=>legend(i,x)).join('')}</div>
      ${shown.map(r=>`<div class="bmRow ${r.k==='ALL'?'bmTotal':''}">
        <strong>${sectors[r.k]}</strong>${marks(r)}
        ${r.rates.map((v,i)=>legend(i,signed(v))).join('')}</div>`).join('')}
      </section>`;
    const levels=()=>'<div class="bmLevels">'+table([l('Rama','Industry'),l('Fuente','Source'),from,to,l('Cambio','Change'),
      l('Distancia (p.p.)','Distance (pp)')],shown.flatMap(r=>labels.map((name,i)=>
        [sectors[r.k],name,rounded(r.start[i]),rounded(r.end[i]),signed(r.rates[i]),i?fmt(r.d[i-1],2):'—'])))+'</div>';
    const missing=rows.filter(r=>!r.ok).map(r=>sectors[r.k]);
    const omitted=missing.length?'<p class="bmFine">'+l('Sin precisión suficiente para la comparación en ambos años y encuestas. Se omiten ',
      'Some annual estimates lack sufficient precision. The comparison omits ')+missing.join(', ')+'.</p>':'';
    const share=100*weight/total.start[0];
    const summary=l(`Las ${groups.length} ramas comparables representan el ${fmt(share,1)} % de la referencia de ${from}. La distancia media pondera cada rama por su tamaño inicial en la Planilla.`,
      `The ${groups.length} comparable industries cover ${fmt(share,1)}% of the ${from} benchmark. Mean distances are weighted by each industry's initial payroll size.`);
    const winner=values=>values[0]<values[1]?'ENAHO':'EPEN';
    const head=winner(total.d),byBranch=winner(scores.map(x=>x.distance));
    const finding=l(`Para el total, la ${head} se acerca más al crecimiento registrado. Por rama, la ${byBranch} presenta la menor distancia media ponderada.`,
      `${head} is closer to total payroll growth. Across industries, ${byBranch} has the smaller weighted mean distance.`);
    const gapTitle=l('Distancia frente a la Planilla','Distance from payroll growth');
    const diagnostic=table([l('Comparación','Comparison'),'ENAHO','EPEN'],[
      [l('Distancia en el total','Overall distance'),...total.d.map(v=>fmt(v,2)+l(' p.p.',' pp'))],
      [l('Distancia media por rama','Mean industry distance'),...scores.map(r=>fmt(r.distance,2)+l(' p.p.',' pp'))],
      [l('Más cerca de la Planilla','Closer to payroll growth'),...scores.map(r=>r.closer+' / '+groups.length)],
      [l('Misma dirección del cambio','Same direction of change'),...scores.map(r=>r.sign+' / '+groups.length)]]);
    const residual=y=>y.unknown[s.ref==='stable'?'stable':actual];
    const u=rounded(residual(a)),v=rounded(residual(b));
    const caveat=l(`La rama de actividad falta en ${u} registros mensuales en promedio en ${from} y ${v} en ${to}.`,
      `Industry is unreported for an average of ${u} monthly records in ${from} and ${v} in ${to}.`)+
      (s.ref==='proporcional'?l(' Este escenario los distribuye según las participaciones observadas en cada año.',' This scenario allocates them in proportion to observed industry shares each year.'):
       l(' Se incluyen en el total y quedan fuera de las ramas. Cambios en esta cobertura afectan la comparación.',
         ' They count towards the total only. Changes in industry coverage affect the comparison.'));
    const explanation={
      puestos:l('Promedio de los doce recuentos mensuales de puestos. Una persona puede ocupar varios puestos.',
        'Average of twelve monthly job counts. One person can have several jobs.'),
      personas:l('Se elige un puesto por identificador cada mes, priorizando la mayor remuneración registrada en el país. Es una aproximación al número de personas.',
        'One job per identifier each month, prioritising the highest reported pay nationwide. This approximates a worker count.'),
      proporcional:l('Ejercicio de sensibilidad. Se supone que los puestos sin rama se distribuyen como los clasificados.',
        'Sensitivity analysis. Jobs without industry are assumed to follow the observed industry mix.'),
      stable:l('Ejercicio de sensibilidad. Solo se completan los puestos sin rama cuando el empleador tiene una única actividad conocida en 2023–2024.',
        'Sensitivity analysis. Missing industries are filled only for employers with one consistent industry in 2023–2024.')
    }[s.ref];
    const work=a.ALL.work&&b.ALL.work?l(` En la ENAHO, al usar el lugar de trabajo identificado, el cambio del total es ${signed(pct(a.ALL.work,b.ALL.work))}. La EPEN disponible solo permite comparar por residencia.`,
      ` Using identified workplaces in ENAHO gives an overall change of ${signed(pct(a.ALL.work,b.ALL.work))}. The available EPEN geography is residence only.`):'';
    const method=l('Cálculos de Yarpuy con las encuestas anuales del INEI y la Planilla abierta del MTPE procesada el 22 de julio de 2026. Cada cambio compara el nivel final con el inicial. La distancia se mide en puntos porcentuales y se toma en valor absoluto. El total se evalúa por separado. El número de ramas y su peso cambian con la agrupación y la precisión de las encuestas.',
      'Yarpuy calculations from annual INEI surveys and MTPE open payroll processed on 22 July 2026. Each change compares the final level to the initial level. Distance is the absolute difference in percentage points. Totals are assessed separately. Industry count and coverage vary with grouping and survey precision.')+
      '</p><p>'+l('Ocupación principal, residentes de 14 años o más. Se incluyen empresas privadas e intermediación laboral. Se excluyen hogares y empleadores públicos. Las encuestas conservan su clasificación de formalidad. El MTPE registra empleo privado de quinta categoría y excluye modalidades formativas. Los puestos corresponden al establecimiento y la rama a la empresa.',
        'Main jobs of residents aged 14 or over. Includes private employers and staffing agencies, excluding households and public employers. Each survey retains its formality definition. Payroll covers registered private employees, excluding training arrangements. Geography is assigned by establishment and industry by firm.')+work+
      '</p><p>'+l('La correspondencia es aproximada. Las encuestas usan divisiones CIIU Rev. 4. La Planilla tiene rótulos compatibles con la Rev. 3. Se agrupan telecomunicaciones y agencias de viajes con transporte, informática con servicios empresariales, veterinaria con salud y edición con manufactura. Los grupos amplios reducen la sensibilidad a los cambios de clasificación.',
        'The match is approximate. Surveys use ISIC Rev. 4 divisions. Payroll categories resemble Rev. 3. Telecommunications and travel agencies are included with transport, computing with business services, veterinary activities with health and publishing with manufacturing. Broader groups reduce sensitivity to classification changes.')+
      '</p><p>'+l('Se exigen al menos 100 observaciones, 30 unidades primarias y coeficiente de variación de hasta 15 % en ambas encuestas y ambos extremos. El CSV incluye los intervalos del 95 % de los niveles. Las distancias son descriptivas y no determinan qué encuesta presenta sesgo.',
        'Both survey endpoints require at least 100 observations, 30 primary sampling units and a coefficient of variation up to 15%. The CSV includes 95% intervals for levels. Distances are descriptive and cannot establish which survey is biased.');
    root.classList.add('benchmarkView');
    root.innerHTML=heading(l('Empleo formal privado por rama','Formal private employment by industry'),locations[s.code]+' ('+periods[s.pair]+')')+
      '<div class="tools bmTools">'+
      controls('study-code',l('Ámbito','Area'),locations,s.code)+controls('study-pair',l('Período','Period'),periods,s.pair)+
      controls('study-cut',l('Actividad','Industry'),cuts,s.cut)+controls('study-ref',l('Referencia de Planilla','Payroll benchmark'),refOptions,s.ref)+buttons({session,l})+'</div>'+
      (reset?'<p role="status">'+l('La rama estable solo está disponible para 2023–2024. Se muestran los puestos registrados.','Stable industry is only available for 2023–2024. Showing registered jobs.')+'</p>':'')+
      '<p class="bmInfo">'+explanation+'</p>'+(session.table?levels():chart)+
      '<p class="bmFine">'+caveat+'</p>'+omitted+
      '<section class="pairedReading"><h2>'+gapTitle+'</h2><p>'+finding+' '+summary+'</p>'+diagnostic+'</section>'+
      notes(l('Planilla del MTPE por establecimiento. ENAHO y EPEN del INEI por residencia, personas en su ocupación principal. Lima incluye todo el departamento cuando se combina con Callao.',
        'MTPE payroll by establishment. INEI’s ENAHO and EPEN by residence, people in their main job. Lima includes the entire department when combined with Callao.'),'<p>'+method+'</p>');
    if(open)root.querySelector('details').open=true;
    if(active)root.querySelector('#'+CSS.escape(active))?.focus({preventScroll:true});
    save=()=>download(['Yarpuy',s.code,s.pair,s.ref,s.cut].join('_'),[
      [l('Ámbito','Area'),l('Período','Period'),l('Referencia','Benchmark'),l('Corte','Grouping'),l('Rama','Industry'),
        l('Fuente','Source'),l('Unidad','Unit'),from,to,l('Cambio (%)','Change (%)'),l('Distancia (p.p.)','Distance (pp)'),
        ...[from,to].flatMap(y=>[y+' '+l('IC95 inferior','95% CI low'),y+' '+l('IC95 superior','95% CI high')]),
        ...[from,to].map(y=>y+' '+l('Sin rama','Unclassified'))],
      ...shown.flatMap(r=>labels.map((name,j)=>[locations[s.code],periods[s.pair],refs[s.ref],cuts[s.cut],sectors[r.k],name,
        j?l('Personas','People'):actual==='personas'?l('Identificadores por mes','Monthly identifiers'):l('Puestos','Jobs'),
        r.start[j],r.end[j],r.rates[j],j?r.d[j-1]:'',
        ...[a,b].flatMap(y=>j?y[r.k][j===1?'enaho':'epen'].slice(1):['','']),
        ...[a,b].map(y=>!j&&r.k==='ALL'?residual(y):'')]))
    ]);
  }
  root.onchange=e=>{
    const field=e.target.id.replace(/^study-/,'');
    if(!Object.hasOwn(s,field))return;
    s[field]=e.target.value;
    reset=s.pair!=='2023-2024'&&s.ref==='stable';
    if(reset)s.ref='puestos';
    render();
  };
  root.onclick=e=>{
    const btn=e.target.closest('button')?.dataset.study;
    if(btn==='csv')save();
    if(btn==='table'){session.table=!session.table;render()}
  };
  render();
}
