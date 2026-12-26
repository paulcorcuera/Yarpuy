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
  const finding=main.gap>0&&main.maleSchedule>0&&main.femaleSchedule>0?l(
    `En estas empresas, la media geométrica del pago mensual de los hombres supera en ${pct(ratio)} a la de las mujeres. En promedio, los hombres trabajan en empresas que pagan primas más altas. Esta diferencia de asignación representa el ${pct(fraction)} de la brecha en logaritmos.`,
    `Men’s geometric mean monthly earnings at these firms exceed women’s by ${pct(ratio)}. On average, men work at firms with higher pay premiums. This sorting accounts for ${pct(fraction)} of the observed log earnings gap.`):l(
    `Al valorar la asignación con las primas masculinas obtenemos ${log(main.maleSchedule)} puntos logarítmicos y con las femeninas, ${log(main.femaleSchedule)}.`,
    `Sorting amounts to ${log(main.maleSchedule)} log points at men’s estimated premiums and ${log(main.femaleSchedule)} at women’s premiums.`);
  const intro=`<div class="tools genderTools">
    <p>${l('Empleo formal privado. Un pago por trabajador de 20 a 64 años en cada febrero observado.',
      'Formal private employment. One payment per worker each February, ages 20–64.')}</p>
    <button data-tool="csv" id="genderCSV">${l('Descargar CSV','Download CSV')}</button></div>
    <section class="genderSummary" aria-label="${unit}">
    ${[[gap,main.gap],[sorting,main.sorting],[remainder,main.remainder]].map(([label,x])=>
      `<div><h2>${label}</h2><strong>${log(x)}</strong><span>${unit}</span></div>`).join('')}</section>
    <p class="genderNote">${l(
      `Hombres menos mujeres en ${n(main.firms)} empresas de ambas redes, con al menos ${main.minimum} Movers de cada sexo. El resto incluye las diferencias que la asignación entre empresas no recoge. No se puede atribuir a la negociación salarial ni a la discriminación.`,
      `Men minus women at ${n(main.firms)} firms in both networks, with at least ${main.minimum} Movers of each sex. The remainder includes all differences outside sorting. It cannot be attributed to bargaining or discrimination.`)}</p>
    <section class="findings"><h2>${l('Hechos destacados','Key findings')}</h2><p>${finding}</p></section>`;
  const chartTitle=l('Primas relativas de hombres y mujeres en las mismas empresas',
                     'Relative pay premiums for men and women at the same firms');
  const decile=l('Decil','Decile'),plotUnit=l('Prima relativa','Relative premium');
  const chart=`<section class="panel genderPlot">
    <div class="gapHeader"><h2>${chartTitle}</h2>
      <button id="genderTable" type="button">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button></div>
    <p class="genderNote">${l('La prima es el componente del pago asociado a la empresa tras ajustar por trabajador, año y edad. Cada punto agrupa un décimo de las empresas, ordenadas por la prima masculina. Los ejes miden desviaciones respecto de la media de cada sexo, en puntos logarítmicos.',
      'The premium is the firm component of pay after adjusting for worker, year and age. Each point groups a tenth of firms, ranked by the premium for men. Both axes show deviations from each sex’s mean in log points.')}</p>
    ${session.table?table([decile,labels.firms,men,women],bins.map((b,i)=>[i+1,n(b.firms),log(b.men),log(b.women)])):
      `<div class="genderScatter"></div><output id="genderTip" aria-live="polite"></output>`}
    <p class="genderNote">${l('Cada empresa pesa lo mismo en este gráfico. La posición de los puntos permite comparar el orden de las primas. La movilidad limitada puede atenuar la relación y no hay una referencia para comparar niveles absolutos entre sexos.',
      'Each firm has equal weight in the plot. The points show how the rankings align. Limited mobility can attenuate the relationship. There is no common baseline for comparing absolute levels across sexes.')}</p>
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
  const robustness=`<details id="genderChecks"><summary id="genderSensitivity">${l('Sensibilidad de los resultados','Robustness checks')}</summary>
    <p class="genderNote">${l(
      `Al valorar las diferencias de empleo entre empresas con las primas masculinas, la asignación aporta ${log(main.maleSchedule)} puntos logarítmicos. Con las femeninas aporta ${log(main.femaleSchedule)}. El resultado principal promedia ambos cálculos.`,
      `Valuing differences in employment shares across firms at men’s estimated premiums gives ${log(main.maleSchedule)} log points of sorting. Using women’s premiums gives ${log(main.femaleSchedule)}. The benchmark averages the two.`)}</p>
    ${table([l('Variante','Variant'),labels.firms,l('Brecha','Gap'),l('Asignación','Sorting')],
      Object.entries(scenarios).map(([k,name])=>[name,n(results[k].firms),log(results[k].gap),log(results[k].sorting)]))}
    <p class="genderNote">${l(
      'Las dos últimas columnas se miden en puntos logarítmicos. Cambiar el mínimo de Movers solo modifica las empresas que se comparan. Los demás ejercicios vuelven a estimar los modelos. El piso de S/ 600 en soles de junio de 2026 evalúa la sensibilidad a pagos pequeños.',
      'The last two columns are in log points. Changing the minimum number of Movers only affects which firms enter the comparison. The other checks re-estimate the models. The S/ 600 threshold in June 2026 soles tests sensitivity to small payments.')}</p>
    <p class="genderNote">${l(
      `Para evaluar el sesgo por movilidad limitada, dividimos a los trabajadores al azar en dos grupos y estimamos las primas con el grupo opuesto al que usamos para medir el empleo. En las ${n(split.firms)} empresas que permanecen en las cuatro redes, la asignación pasa de ${fmt(split.pooled,4)} a ${fmt(split.crossfit,4)} puntos logarítmicos. Es una prueba de sensibilidad con una sola partición.`,
      `To assess limited mobility bias, we randomly split workers in half and estimated premiums using the half opposite the one used to measure employment shares. At the ${n(split.firms)} firms in all four networks, sorting changes from ${fmt(split.pooled,4)} to ${fmt(split.crossfit,4)} log points. This check uses a single split.`)}</p>
    </details>`;
  const note=l('Datos abiertos del MTPE. El pago mensual permanente puede corresponder a una parte del mes. La planilla pública no permite comparar salarios por hora.',
               'Open MTPE data. Regular monthly pay may cover only part of a month. The public payroll does not support hourly wage comparisons.');
  const method=[
    l(`Para cada persona elegimos el empleador de mayor pago anual y exigimos que ese empleo tenga un pago positivo en febrero. Se excluyen claves incompletas o duplicadas y ${n(payload.unknown)} pagos sin sexo determinado. No se exige continuidad entre febreros. Cada pago pesa uno. Usamos logaritmos naturales en soles de junio de 2026 con IPC de Lima y el tope mensual publicado en el percentil 99.`,
      `For each worker we select the employer paying the most over the year and require positive February pay at that job. We exclude incomplete or duplicate keys and ${n(payload.unknown)} payments with unknown sex. Februaries need not be consecutive. Each payment has equal weight. Earnings enter in natural logs, in June 2026 soles using the Lima CPI, subject to the published monthly 99th percentile cap.`),
    l(`Entre meses consecutivos, el sexo coincide en el ${pct(persons.agree/persons.comparable)} de los enlaces comparables y la industria de la empresa en el ${fmt(100*firms.agree/firms.comparable,2)} %. De febrero a febrero se observa de nuevo el ${pct(annual.linked/annual.origin)} de los códigos de trabajador y el ${pct(employers.linked/employers.origin)} de los de empresa. El diccionario describe un identificador de puesto. La continuidad de la persona al cambiar de empresa sigue siendo un supuesto.`,
      `Across adjacent months, reported sex agrees on ${pct(persons.agree/persons.comparable)} of comparable links and firm industry on ${fmt(100*firms.agree/firms.comparable,2)}%. From one February to the next, ${pct(annual.linked/annual.origin)} of worker codes and ${pct(employers.linked/employers.origin)} of firm codes recur. The dictionary describes a job identifier. Continuity of worker identity across employers remains an assumption.`),
    l(`Estimamos por sexo efectos fijos de trabajador y empresa, con indicadores de año y tramo de edad según educación inicial. El Largest Connected Set reúne ${n(coverage.men.network.firms)} empresas para los hombres y ${n(coverage.women.network.firms)} para las mujeres. Comparamos solo las empresas con suficiente movilidad en ambas redes. La brecha es la diferencia de medias de logaritmos en ese grupo. La diferencia porcentual de medias geométricas es 100 × (exp(brecha) − 1).`,
      `Separate models by sex include worker and firm fixed effects plus year and age-band indicators interacted with initial education. The Largest Connected Set contains ${n(coverage.men.network.firms)} firms for men and ${n(coverage.women.network.firms)} for women. We compare only firms with sufficient mobility in both networks. The gap is the difference in mean logs on this sample. Geometric means differ by 100 × (exp(gap) − 1) percent.`),
    l('Card, Cardoso y Kline (2016, QJE, 131, 633–686) usan el valor agregado por trabajador para identificar empresas con poco excedente. Sin ese vínculo, sumar una constante a las primas de un sexo y restarla de sus efectos personales deja intacto el ajuste. Se identifica la asignación, pero no el aporte total de las empresas ni la diferencia media de primas dentro de ellas.',
      'Card, Cardoso and Kline (2016, QJE, 131, 633–686) use value added per worker to identify low-surplus firms. Without that link, adding a constant to one sex’s firm premiums and subtracting it from worker effects leaves fitted values unchanged. Sorting is identified, while the total firm contribution and mean within-firm premium difference are not.'),
    ...(payload.anchorReversal?[l(
      'Imponer primas medias nulas en hoteles y restaurantes o en todas las empresas comparadas cambia incluso el signo de la diferencia interna. Ninguna de las dos restricciones tiene respaldo independiente en la planilla peruana.',
      'Setting mean premiums to zero in hotels and restaurants or across all comparison firms even reverses the sign of the within-firm difference. Neither restriction has independent support in the Peruvian payroll.')]:[])
  ];
  root.innerHTML=heading(l('Empresas y brecha salarial por sexo','Firms and the gender pay gap'),source+', '+l('Perú','Peru')+' ('+period+')')+
    intro+chart+support+robustness+notes(note,method.map(p=>`<p>${p}</p>`).join(''))+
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
    tip.textContent=readout(i);
    plot.querySelectorAll('circle').forEach((el,j)=>el.classList.toggle('active',j===i));
  };
  let lastWidth;
  function draw(){
    const w=Math.max(190,plot.clientWidth), h=w<400?250:290, left=40, right=w-14, y0=25, y1=h-50;
    if(w===lastWidth)return;
    lastWidth=w;
    const extent=Math.max(...bins.flatMap(b=>[Math.abs(b.men),Math.abs(b.women)]));
    const limit=Math.ceil(extent*10)/10;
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
    select(bins.length-1);
  }
  draw();
  session.observer=new ResizeObserver(draw);
  session.observer.observe(plot);
}
