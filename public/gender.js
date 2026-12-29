import {inlineCopy} from './pageCopy.js';
import {finding} from './market.js';
// Gender-specific AKM on open payroll records. No firm-level effects are served.
const sexes=['men','women'];
export function genderPanel({root,payload,l,fmt,table,download,heading,notes,rerender,session}){
  const {start,end,coverage,results,bins,continuity,split}=payload;
  const main=results.main, period=start+'–'+end;
  history.replaceState(null,'','#gender/mean/firm/pooled');
  const n=x=>fmt(x,0), log=x=>fmt(x,3).replace('-','−'), pct=x=>fmt(100*x,1)+l(' %','%');
  const persons=continuity.persons, firms=continuity.firms;
  const annual=continuity.personsAnnual, employers=continuity.firmsAnnual;
  const men=l('Hombres','Men'),women=l('Mujeres','Women'),unit=l('puntos logarítmicos','log points');
  const source=l('Planilla privada del MTPE','MTPE private payroll');
  const gap=l('Brecha observada','Observed gap'),sorting=l('Asignación entre empresas','Sorting across firms');
  const remainder=l('Resto de la brecha','Remaining gap');
  const labels={
    payments:l('Pagos de febrero','February payments'),workers:l('Trabajadores','Workers'),
    firms:l('Empresas','Firms'),movers:'Movers'
  };
  const scopes={
    raw:l('Sexo registrado','Reported sex'),eligible:l('De 20 a 64 años','Ages 20–64'),
    network:'Largest Connected Set',main:l('Muestra de comparación','Comparison sample')
  };
  const scenarios={
    main:l('Referencia (5 Movers por sexo)','Benchmark (5 Movers per sex)'),
    min1:l('1 Mover por sexo','1 Mover per sex'),min10:l('10 Movers por sexo','10 Movers per sex'),
    person:l('Peso igual por persona','Equal weight per worker'),
    recent:'2022–2025',floor:l('Pagos desde S/ 600','Payments of S/ 600 or more')
  };
  const rows=Object.entries(labels);
  const retained=s=>main[s].payments/coverage[s].eligible.payments;
  const ratio=Math.expm1(main.gap), fraction=main.gap===0?null:main.sorting/main.gap;
  const headline=main.gap>0&&main.maleSchedule>0&&main.femaleSchedule>0?finding(l,l(
    'de la brecha salarial se asocia con dónde trabaja cada grupo. En esta muestra, los hombres tienden a trabajar en empresas con pagos ajustados más altos.',
    'of the pay gap is associated with where each group works. Men in this sample tend to work at firms with higher adjusted pay.'),pct(fraction)):
    finding(l,l(
      `La distribución del empleo entre empresas aporta ${log(main.sorting)} puntos logarítmicos a la brecha observada.`,
      `Sorting across firms contributes ${log(main.sorting)} log points to the observed gap.`));
  // A part-to-whole bar only works when both terms have the sign of the gap.
  const parts=fraction!==null&&fraction>=0&&fraction<=1;
  const bar=parts?`<svg class="genderBar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
    <rect width="${100*fraction}" height="1" class="sorting"/>
    <rect x="${100*fraction}" width="${100*(1-fraction)}" height="1" class="remainder"/>
    </svg>`:'';
  const intro=`<div class="tools genderTools">
    <p>${inlineCopy(l,'gender.population')}</p>
    <button data-tool="csv" id="genderCSV">${l('Descargar CSV','Download CSV')}</button></div>
    ${headline}
    <section class="panel genderSummary">
      <h2>${l('Brecha en el pago mensual','Monthly pay gap')} (${n(main.firms)} ${labels.firms.toLowerCase()})</h2>
      <p class="genderNote">${l('Diferencia entre los promedios del logaritmo del pago, hombres menos mujeres.',
        'Difference in mean log pay, men minus women.')}</p>
      <div class="genderTotal"><b>${gap}</b> <strong>${log(main.gap)} ${unit}</strong></div>
      ${bar}
      <dl>${[[l('Dónde trabaja cada grupo','Sorting across firms'),main.sorting,'sorting'],[remainder,main.remainder,'remainder']].map(([label,x,key])=>
        `<div><dt><i class="${key}" aria-hidden="true"></i>${label}</dt>
          <dd>${log(x)} ${unit}${parts?` <b>(${pct(x/main.gap)})</b>`:''}</dd></div>`).join('')}</dl>
      <p class="genderNote">${l(
        'El resto puede reflejar, entre otras cosas, diferencias en las horas trabajadas o las tareas. Esta comparación no permite medir por separado la negociación salarial ni la discriminación.',
        'The remainder may reflect differences in hours or tasks, among other factors. This comparison cannot isolate bargaining or discrimination.')}</p>
    </section>`;
  const chartTitle=l('¿Las mismas empresas pagan más a ambos grupos?',
                     'Do the same firms pay more to both groups?');
  const decile=l('Decil','Decile'),plotUnit=l('Prima relativa','Relative premium');
  const chart=`<section class="panel genderPlot">
    <div class="gapHeader"><h2>${chartTitle}</h2>
      <button id="genderTable" type="button">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button></div>
    <p class="genderNote">${l(
      'Ordenamos las empresas según el pago ajustado de los hombres y las dividimos en diez grupos de tamaño similar. Para cada grupo mostramos cuánto se aparta el componente de empresa de la media de cada sexo, en puntos logarítmicos.',
      'We rank firms by adjusted pay for men and divide them into ten groups of similar size. For each group we show how far the firm component of pay lies above or below the mean for each sex, in log points.')}</p>
    ${session.table?table([decile,labels.firms,men,women],bins.map((b,i)=>[i+1,n(b.firms),log(b.men),log(b.women)])):
      `<div class="genderScatter"></div><output id="genderTip" aria-live="polite"></output>`}
    <p class="genderNote">${l(
      'Cada empresa pesa lo mismo. Un valor positivo indica un pago superior a la media de ese sexo, tras el ajuste. La movilidad limitada puede atenuar la relación. Cada eje tiene su propia referencia.',
      'Each firm has equal weight. A positive value indicates above-average adjusted pay for that sex. Limited mobility can weaken the observed relationship. Each axis has its own baseline.')}</p>
    </section>`;
  const support=`<section class="genderSupport">
    <h2>${l('Muestra y cobertura','Sample and coverage')}</h2>
    ${table([scopes.main,men,women],[
      ...rows.map(([k,label])=>[label,...sexes.map(s=>n(main[s][k]))]),
      [l('Pagos retenidos','Payments retained'),...sexes.map(s=>pct(retained(s)))]
    ])}
    <p class="genderNote">${l(
      `La cobertura se calcula sobre ${n(coverage.men.eligible.payments)} pagos a hombres y ${n(coverage.women.eligible.payments)} a mujeres de 20 a 64 años. La fila Movers cuenta a quienes aparecen en más de una empresa de la muestra. El umbral de selección se aplica antes, en la red de cada sexo.`,
      `Coverage uses ${n(coverage.men.eligible.payments)} payments to men and ${n(coverage.women.eligible.payments)} to women aged 20–64. Movers here count people observed at more than one retained firm. The selection threshold uses each sex’s network before restricting to common firms.`)}</p>
    </section>`;
  const robustness=`<details id="genderChecks" class="readGuide"><summary id="genderSensitivity">${l('Sensibilidad de los resultados','Robustness checks')}</summary>
    <p class="genderNote">${l(
      `Al valorar las diferencias de empleo entre empresas con las primas masculinas, la asignación aporta ${log(main.maleSchedule)} puntos logarítmicos. Con las femeninas aporta ${log(main.femaleSchedule)}. El resultado principal promedia ambos cálculos.`,
      `Valuing differences in employment shares across firms at men’s estimated premiums gives ${log(main.maleSchedule)} log points of sorting. Using women’s premiums gives ${log(main.femaleSchedule)}. The benchmark averages the two.`)}</p>
    ${table([l('Variante','Variant'),labels.firms,l('Brecha','Gap'),l('Asignación','Sorting')],
      Object.entries(scenarios).map(([k,name])=>[name,n(results[k].firms),log(results[k].gap),log(results[k].sorting)]))}
    <p class="genderNote">${inlineCopy(l,'gender.sensitivity')}</p>
    <p class="genderNote">${l(
      `Para evaluar el sesgo por movilidad limitada, dividimos a los trabajadores al azar en dos grupos y estimamos las primas con el grupo opuesto al que usamos para medir el empleo. En las ${n(split.firms)} empresas que permanecen en las cuatro redes, la asignación pasa de ${fmt(split.pooled,4)} a ${fmt(split.crossfit,4)} puntos logarítmicos. Es una prueba de sensibilidad con una sola partición.`,
      `To assess limited mobility bias, we randomly split workers in half and estimated premiums using the half opposite the one used to measure employment shares. At the ${n(split.firms)} firms in all four networks, sorting changes from ${fmt(split.pooled,4)} to ${fmt(split.crossfit,4)} log points. This check uses a single split.`)}</p>
    </details>`;
  const note=l('Planilla del MTPE, pagos de febrero a personas de 20 a 64 años. El pago puede cubrir solo parte del mes. No se observan las horas trabajadas. Se mantienen las cifras publicadas mientras se revisan diferencias con la reconstrucción de la planilla.',
               'MTPE payroll, February payments to workers aged 20–64. Pay may cover only part of a month. Hours worked are unavailable. Published estimates are retained pending review of differences in the payroll reconstruction.');
  const method=[
    l(`<b>Una sola comparación.</b> En los febreros de ${period}, la media del logaritmo natural del pago es ${log(main.men.meanLog)} para hombres y ${log(main.women.meanLog)} para mujeres. Restamos la segunda de la primera. Un valor positivo indica que el pago de los hombres es mayor en esta escala. La diferencia porcentual entre medias geométricas es 100 × (exp(brecha) − 1) = ${pct(ratio)}. Los componentes se suman en puntos logarítmicos.`,
      `<b>One comparison.</b> For February payments in ${period}, mean natural log pay is ${log(main.men.meanLog)} for men and ${log(main.women.meanLog)} for women. We subtract the latter from the former. A positive result indicates higher pay for men on this scale. The percentage difference between geometric means is 100 × (exp(gap) − 1) = ${pct(ratio)}. Components add up in log points.`),
    l(`<b>Quiénes entran.</b> Para cada sexo, los cambios de empleo conectan a las empresas en una red. Tomamos la red con más empresas (Largest Connected Set), con ${n(coverage.men.network.firms)} empresas para los hombres y ${n(coverage.women.network.firms)} para las mujeres. Comparamos solo las ${n(main.firms)} empresas con al menos ${main.minimum} personas de cada sexo que trabajaron en más de una empresa de su red (Movers).`,
      `<b>Who is included?</b> Job changes connect firms in a network for each sex. The network with the most firms (Largest Connected Set) contains ${n(coverage.men.network.firms)} firms for men and ${n(coverage.women.network.firms)} for women. We compare just the ${n(main.firms)} firms with at least ${main.minimum} people of each sex who worked at more than one firm in their network (Movers).`),
    l('<b>Cómo se ajusta el pago.</b> Estimamos por sexo efectos fijos de trabajador y empresa, con indicadores de año y tramo de edad interactuados con la educación inicial. El efecto de empresa, o prima, recoge diferencias persistentes de pago entre empleadores. No predice cuánto ganaría una persona si cambiara de trabajo.',
      '<b>How pay is adjusted.</b> We estimate worker and firm fixed effects separately for each sex, with year and age-band indicators interacted with initial education. The firm effect, or premium, captures persistent pay differences across employers. It does not predict how much someone would earn if they changed jobs.'),
    l(`<b>Distribución entre empresas.</b> Para cada empresa calculamos qué fracción del número de pagos a hombres corresponde a esa empresa. Repetimos el cálculo para las mujeres. Multiplicamos la diferencia entre esas participaciones por el promedio de las dos primas estimadas para esa empresa y sumamos los resultados. Dividimos ese aporte por la brecha antes de redondear. El resto es la brecha menos ese aporte.`,
      `<b>Sorting across firms.</b> For each firm we calculate its share of the number of payments to men in the sample and repeat the calculation for women. We multiply the difference in shares by the average of the two estimated premiums at that firm, then sum across firms. We divide this contribution by the gap before rounding. The remainder equals the gap less this contribution.`),
    l('<b>Alcance del método.</b> En Portugal, Card, Cardoso y Kline distinguen la distribución del empleo entre empresas de las diferencias de primas dentro de una misma empresa, que vinculan con la negociación salarial. Aquí solo se estima el primer componente.',
      '<b>Scope of the method.</b> In Portugal, Card, Cardoso and Kline distinguish sorting across firms from differences in premiums within the same firm, which they relate to bargaining. Here we estimate only sorting.'),
    inlineCopy(l,'gender.identification'),
    ...(payload.anchorReversal?[inlineCopy(l,'gender.anchor')]:[]),
    '<a href="https://doi.org/10.1093/qje/qjv038" target="_blank" rel="noreferrer"><cite>Bargaining, Sorting, and the Gender Wage Gap: Quantifying the Impact of Firms on the Relative Pay of Women</cite></a>. The Quarterly Journal of Economics, 131(2), 633–686.',
    l(`Para cada persona elegimos el empleador de mayor pago anual y exigimos que ese empleo tenga un pago positivo en febrero. Se excluyen claves incompletas o duplicadas y ${n(payload.unknown)} pagos sin sexo determinado. No se exige continuidad entre febreros. Cada pago pesa uno. Usamos logaritmos naturales en soles de junio de 2026 con IPC de Lima y el tope mensual publicado en el percentil 99.`,
      `For each worker we select the employer paying the most over the year and require positive February pay at that job. We exclude incomplete or duplicate keys and ${n(payload.unknown)} payments with unknown sex. Februaries need not be consecutive. Each payment has equal weight. Earnings enter in natural logs, in June 2026 soles using the Lima CPI, subject to the published monthly 99th percentile cap.`),
    l(`Entre meses consecutivos, el sexo coincide en el ${pct(persons.agree/persons.comparable)} de los enlaces comparables y la industria de la empresa en el ${fmt(100*firms.agree/firms.comparable,2)} %. De febrero a febrero se observa de nuevo el ${pct(annual.linked/annual.origin)} de los códigos de trabajador y el ${pct(employers.linked/employers.origin)} de los de empresa. El diccionario describe un identificador de puesto. La continuidad de la persona al cambiar de empresa sigue siendo un supuesto.`,
      `Across adjacent months, reported sex agrees on ${pct(persons.agree/persons.comparable)} of comparable links and firm industry on ${fmt(100*firms.agree/firms.comparable,2)}%. From one February to the next, ${pct(annual.linked/annual.origin)} of worker codes and ${pct(employers.linked/employers.origin)} of firm codes recur. The dictionary describes a job identifier. Continuity of worker identity across employers remains an assumption.`),
  ];
  root.innerHTML=heading(l('Empresas y brecha salarial por sexo','Firms and the gender pay gap'),source+', '+l('Perú','Peru')+' ('+period+')')+
    intro+notes(note,method.map(p=>`<p>${p}</p>`).join('')+support)+chart+robustness+
    `<aside class="relatedStudy"><a href="#surveyGaps/gender/mean/standard/sector">${l('Ingresos de hombres y mujeres en la EPEN','Men’s and women’s earnings in EPEN')} →</a>
    ${l('La encuesta compara ingresos del empleo principal e incluye a trabajadores informales e independientes.',
      'The survey compares main-job earnings and includes informal and self-employed workers.')}</aside>`;
  root.querySelector('#genderTable').onclick=()=>{session.table=!session.table;rerender()};
  if(!session.table)drawBins(root,session,bins,men,women,decile,labels.firms,log,n,fmt,chartTitle);

  root.querySelector('#genderCSV').onclick=()=>{
    const values=[[l('Fuente','Source'),l('Periodo','Period'),l('Muestra o ejercicio','Sample or check'),
      l('Indicador','Statistic'),l('Unidad','Unit'),men,women,l('Resultado','Estimate')]];
    const feb=l('Febreros','Februaries')+' ';
    const add=(group,label,u,x=null,m=null,f=null,p=feb+period)=>values.push([source,p,group,label,u,m,f,x]);
    const count=l('Número','Count');
    for(const [k,label] of Object.entries(scopes)){
      const sample=s=>k==='main'?main[s]:coverage[s][k];
      for(const [field,metric] of rows)add(label,metric,count,null,...sexes.map(s=>sample(s)[field]));
    }
    add(scopes.main,l('Pagos retenidos','Payments retained'),'%',null,...sexes.map(s=>100*retained(s)));
    for(const [key,label] of Object.entries(scenarios)){
      const d=results[key], years=feb+(key==='recent'?'2022–2025':period);
      add(label,labels.firms,count,d.firms,null,null,years);
      add(label,gap,unit,d.gap,d.men.meanLog,d.women.meanLog,years);
      add(label,sorting,unit,d.sorting,d.maleSchedule,d.femaleSchedule,years);
      add(label,remainder,unit,d.remainder,null,null,years);
    }
    add(scopes.main,l('Diferencia de medias geométricas','Geometric mean difference'),'%',100*ratio);
    add(scopes.main,l('Asignación sobre la brecha observada','Sorting share of observed gap'),'%',fraction===null?null:100*fraction);
    bins.forEach((b,i)=>{
      add(decile+' '+(i+1),plotUnit,unit,null,b.men,b.women);
      add(decile+' '+(i+1),labels.firms,count,b.firms);
    });
    const check=l('Muestra dividida','Split sample');
    add(check,labels.firms,count,split.firms);
    add(check,l('Asignación, primas conjuntas','Sorting, full-sample estimates'),unit,split.pooled);
    add(check,l('Asignación, primas cruzadas','Sorting, out-of-fold estimates'),unit,split.crossfit);
    const audit=l('Validación de enlaces','Linkage check');
    add(audit,l('Coincidencia de sexo','Sex agreement'),'%',100*persons.agree/persons.comparable,null,null,l('Meses contiguos','Adjacent months')+' '+period);
    add(audit,l('Coincidencia de industria','Industry agreement'),'%',100*firms.agree/firms.comparable,null,null,l('Meses contiguos','Adjacent months')+' '+period);
    add(audit,l('Reaparición anual de trabajadores','Worker codes observed again'),'%',100*annual.linked/annual.origin);
    add(audit,l('Reaparición anual de empresas','Firm codes observed again'),'%',100*employers.linked/employers.origin);
    download('MTPE_2020_2025_AKM_gender',values);
  };
}

function drawBins(root,session,bins,men,women,decile,firms,log,n,fmt,title){
  const plot=root.querySelector('.genderScatter'), tip=root.querySelector('#genderTip');
  const readout=i=>{
    const b=bins[i];
    return `${decile} ${i+1} (${n(b.firms)} ${firms.toLowerCase()}), ${men.toLowerCase()} ${log(b.men)}, ${women.toLowerCase()} ${log(b.women)}`;
  };
  const select=i=>{
    session.genderBin=i;
    tip.textContent=readout(i);
    plot.querySelectorAll('circle').forEach((el,j)=>el.classList.toggle('active',j===i));
  };
  let lastWidth;
  function draw(){
    const w=Math.max(190,plot.clientWidth), h=w<400?250:290, left=40, right=w-14, y0=25, y1=h-50;
    if(w===lastWidth)return;
    lastWidth=w;
    const extent=Math.max(...bins.flatMap(b=>[Math.abs(b.men),Math.abs(b.women)]));
    const limit=Math.ceil(extent*10)/10||.1;
    const scale=(x,lo,hi)=>lo+(x/(2.2*limit)+.5)*(hi-lo);
    const x=v=>scale(v,left,right), y=v=>scale(v,y1,y0);
    const ticks=[-limit,-limit/2,0,limit/2,limit];
    const tick=v=>v===0?'0':fmt(v,2).replace('-','−');
    const grid=ticks.map(v=>`<path class="${v===0?'zero':''}" d="M${x(v)} ${y0}V${y1} M${left} ${y(v)}H${right}"/>
      <text text-anchor="middle" x="${x(v)}" y="${y1+17}">${tick(v)}</text>
      <text text-anchor="end" x="${left-6}" y="${y(v)+4}">${tick(v)}</text>`).join('');
    const points=bins.map((b,i)=>`<circle cx="${x(b.men)}" cy="${y(b.women)}" r="5.5" tabindex="0" role="img" aria-label="${readout(i)}"/>`).join('');
    plot.innerHTML=`<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" role="group" aria-label="${title}">
      <text x="${left}" y="14" class="axis">${women}</text>${grid}${points}
      <text x="${x(0)}" y="${h-7}" class="axis" text-anchor="middle">${men}</text></svg>`;
    const dots=plot.querySelectorAll('circle');
    dots.forEach((dot,i)=>{
      dot.onfocus=dot.onpointerenter=dot.onclick=()=>select(i);
      dot.onkeydown=e=>{
        const j={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:bins.length-1}[e.key];
        if(j===undefined)return;
        e.preventDefault();
        dots[Math.min(bins.length-1,Math.max(0,j))].focus();
      };
    });
    select(session.genderBin??bins.length-1);
  }
  draw();
  session.observer=new ResizeObserver(draw);
  session.observer.observe(plot);
}
