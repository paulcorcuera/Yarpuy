// Each network is estimated separately. Only the five adjacent pairs enter a trend.
const parts=['firm','worker','sorting','total'];
const moments=['firm','worker','covariance','correlation','r2'];
const simulation=['firm','worker','covariance','sorting','total'];
const estimators=d=>['largest','plugin',...(d.fits.ho?['ho']:[]),'kss'];
const network=m=>m==='largest'?'largest':'leaveout';
const period=d=>d.start+'–'+String(d.end).slice(-2);
const shortName={largest:'PI',plugin:'PI',ho:'HO',kss:'KSS'};

// Separately scaled plots keep the smaller components and their signs legible.
function trend(windows, series, active, label, number, axis) {
  const low=Math.min(...series), high=Math.max(...series), range=high-low;
  const y=v=>range ? 12 + 64 * (high-v) / range : 44;
  const x=i=>76 + i * 50;
  const guides=range ? [high,low] : [low];
  if(low<0 && high>0)guides.push(0);
  const description=windows.map((d,i)=>period(d)+' '+number(series[i])).join(', ');
  return `<svg viewBox="0 0 302 103" role="img" aria-label="${label}. ${description}">
    ${guides.map(v=>`<line x1="64" x2="289" y1="${y(v)}" y2="${y(v)}" stroke="${v===0?'#8ca2b6':'#dce4ed'}"/>
      ${v===0&&low<0&&high>0?'':`<text x="61" y="${y(v)+4}" text-anchor="end">${axis(v)}</text>`}`).join('')}
    <line x1="${x(active)}" x2="${x(active)}" y1="5" y2="82" stroke="currentColor" opacity=".25"/>
    <polyline points="${series.map((v,i)=>x(i)+','+y(v)).join(' ')}" stroke="currentColor" stroke-width="2.6"
      stroke-linejoin="round" stroke-linecap="round" fill="none"/>
    ${series.map((v,i)=>`<g class="${i===active?'selected':''}">
      <circle cx="${x(i)}" cy="${y(v)}" r="${i===active?5:3.5}" stroke="currentColor" stroke-width="2" fill="${i===active?'currentColor':'white'}"/>
      <text x="${x(i)}" y="98" text-anchor="middle">${period(windows[i]).slice(2)}</text>
      <rect data-window="${windows[i].start}" x="${x(i)-25}" y="0" width="50" height="103" fill="transparent">
        <title>${label} (${period(windows[i])}), ${number(v)}</title>
      </rect></g>`).join('')}
  </svg>`;
}

export function variancePanel({root,payload,l,fmt,controls,table,download,heading,notes,rerender,session}){
  const {windows,pooled,probes,seed}=payload;
  const first=windows[0],last=windows.at(-1);
  const periods=Object.fromEntries(windows.map(d=>[d.start,period(d)]));
  periods.pooled=l('Agrupado','Pooled')+' '+period(pooled);
  const networks={
    all:l('Empleo principal','Main job'),eligible:l('Dos o más febreros','At least two Februaries'),
    largest:'Largest Connected Set',leaveout:'Leave-out Connected Set'
  };
  const names={
    firm:l('Empresa','Firm'),worker:l('Trabajador','Worker'),covariance:l('Covarianza simple','Covariance'),
    correlation:l('Correlación','Correlation'),r2:'R²',sorting:l('Doble covarianza','Twice covariance'),
    total:l('Varianza predicha','Fitted variance'),adjusted:l('Varianza ajustada por año','Year-adjusted variance')
  };
  const methods=Object.fromEntries(Object.entries(shortName).map(([k,v])=>[k,v+' ('+networks[network(k)]+')']));
  const units={
    level:l('Nivel','Level'),share:l('% de la varianza predicha','% of fitted variance'),
    change:l('Cambio desde ','Change since ')+period(first)
  };
  if(!session.variance){
    const [,mode,fit,unit,year]=location.hash.split('/');
    session.variance={
      varianceWindow:mode==='pooled'?'pooled':mode==='pairs'&&windows.some(d=>String(d.start)===year)?year:String(last.start),
      varianceFit:fit,varianceUnit:unit
    };
  }
  const s=session.variance, isPool=s.varianceWindow==='pooled';
  const selected=isPool?pooled:windows.find(d=>String(d.start)===s.varianceWindow);
  const models=estimators(selected), {samples,fits,payroll}=selected;
  if(!models.includes(s.varianceFit))s.varianceFit='kss';
  const method=s.varianceFit, fit=fits[method], active=network(method);
  const showTrend=!isPool&&windows.every(d=>d.fits[method]);
  if(!showTrend)delete units.change;
  if(!Object.hasOwn(units,s.varianceUnit))s.varianceUnit='level';
  const share=s.varianceUnit==='share',change=s.varianceUnit==='change';
  const route=['#variance',isPool?'pooled':'pairs',method,s.varianceUnit];
  if(!isPool&&selected!==last)route.push(selected.start);
  history.replaceState(null,'',route.join('/'));
  const toolbar=`<div class="tools varianceTools">
    ${controls('varianceWindow',l('Febreros','Februaries'),periods,s.varianceWindow)}
    ${controls('varianceFit',l('Estimación','Estimate'),Object.fromEntries(models.map(m=>[m,methods[m]])),method)}
    ${controls('varianceUnit',l('Medida del ANOVA','ANOVA measure'),units,s.varianceUnit)}
    <button data-tool="csv" id="varianceCSV">${l('Descargar CSV','Download CSV')}</button>
  </div>`;
  const level=(v,digits=5)=>fmt(Math.abs(v)<.5*10**-digits?0:v,digits).replace('-','−');
  const count=v=>fmt(v,0);
  const pct=v=>level(100*v,2)+' %';
  const focus=k=>k===active||k===method?' class="chosen"':'';
  const caption=periods[s.varianceWindow];
  const note=text=>`<p class="varianceNote"><b>${l('Nota:','Note:')}</b> ${text}</p>`;
  const outcome=l(
    `${period(selected)}. Un pago mensual permanente positivo por persona y febrero del empleo principal anual.`,
    `${period(selected)}. One positive regular monthly payment per worker and February at the main annual job.`);
  const context=isPool?
    l('Se estiman juntos los seis febreros. Cada persona aporta dos o más observaciones, aunque haya interrupciones.',
      'The six Februaries are estimated jointly. Each worker contributes at least two observations, which may be nonconsecutive.'):
    l('Cada par incluye a quienes aparecen en ambos febreros. Los pares contiguos comparten un año y pueden cambiar de composición.',
      'Each pair includes workers observed in both Februaries. Adjacent pairs share a year and their composition may change.');

  // Table I uses the observed log earnings before removing year effects.
  const sampleKeys=['largest','leaveout'];
  const retained=(d,k)=>`${count(d[k])} <span>(${pct(d[k]/(k==='movers'?samples.all:payroll)[k])})</span>`;
  const sampleRows=[
    [l('Observaciones','Observations'),d=>count(d.n)],
    [l('Trabajadores','Workers'),d=>retained(d,'workers')],
    ['Movers',d=>retained(d,'movers')],
    [l('Empresas','Firms'),d=>retained(d,'firms')],
    [l('Media del logaritmo','Mean log earnings'),d=>level(d.mean)],
    [l('Varianza del logaritmo','Log earnings variance'),d=>level(d.variance)],
    [l('Cobertura de puestos','Job coverage'),d=>pct(d.n/payroll.n)],
    [l('Pagos en el tope P99','Payments at P99 cap'),d=>`${count(d.atCap)} <span>(${pct(d.atCap/d.n)})</span>`]
  ];
  const leverage=Number.isFinite(samples.leaveout.maxLeverage);
  const maxP=l('Apalancamiento máximo','Maximum leverage');
  const sampleTitle=l('Cuadro I. Cobertura y remuneraciones','Table I. Coverage and earnings');
  const sampleTable=`<section class="panel varianceCoverage">
    <h2>${sampleTitle}</h2>
    <table aria-label="${sampleTitle}, ${caption}">
      <thead><tr><th scope="col">${l('Estadístico','Statistic')}</th>
        ${sampleKeys.map(k=>`<th scope="col"${focus(k)}>${networks[k]}</th>`).join('')}</tr></thead>
      <tbody>${sampleRows.map(([label,cell])=>`<tr><th scope="row">${label}</th>
        ${sampleKeys.map(k=>`<td${focus(k)}>${cell(samples[k])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    ${note(outcome+' '+l(
      `Momentos del logaritmo del pago sin ajustar por año en la mayor red de movilidad y en la que resiste la exclusión de vínculos. Cobertura sobre la planilla original y, para Movers, sobre quienes cambian de empleo principal. El porcentaje en el tope usa cada columna.`,
      `Moments of unadjusted log pay on the largest mobility network and the network robust to link deletion. Coverage uses the original payroll and, for Movers, all main-job switchers. Cap rates use each column’s observations.`))}
  </section>`;

  // Table II compares raw moment estimates. The covariance is entered only once.
  const compareTitle=l('Cuadro II. Descomposición de la varianza','Table II. Variance decomposition');
  const labels={...names,firm:l('Varianza de empresa','Firm variance'),worker:l('Varianza de trabajador','Worker variance')};
  const legend=[
    l('PI es el estimador plug-in.','PI is the plug-in estimator.'),
    ...(fits.ho?[l('HO corrige bajo homocedasticidad.','HO corrects for bias under homoskedasticity.')]:[]),
    l('KSS corrige por exclusión y permite heterocedasticidad.','KSS applies a heteroskedasticity-robust leave-out correction.')
  ].join(' ');
  const comparison=`<section class="panel varianceCompare">
    <h2>${compareTitle}</h2>
    <table aria-label="${compareTitle}, ${caption}">
      <thead>
        <tr><th scope="col" rowspan="2">${l('Componente','Component')}</th>
          <th scope="col">${networks.largest}</th>
          <th scope="colgroup" colspan="${models.length-1}">${networks.leaveout}</th></tr>
        <tr>${models.map(m=>`<th scope="col"${focus(m)}><button type="button" id="akm-${m}" data-fit="${m}"
          aria-label="${methods[m]}" aria-pressed="${method===m}">${shortName[m]}</button></th>`).join('')}</tr>
      </thead>
      <tbody>${moments.map(k=>`<tr><th scope="row">${labels[k]}</th>
        ${models.map(m=>`<td${focus(m)}>${level(fits[m][k])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    ${note(outcome+' '+l(
      'AKM ajusta el logaritmo del pago por año en cada red. Las últimas tres columnas comparten muestra.',
      'AKM adjusts log pay for year effects within each network. The last three columns share a sample.')+' '+legend+' '+l(
      'La covarianza entra dos veces en la varianza predicha. R² divide esta última por la varianza ajustada por año.',
      'Covariance enters fitted variance twice. R² divides fitted variance by year-adjusted variance.'))}
  </section>`;

  // ANOVA shares always use the fitted total, including signed sorting.
  const transform=(d,k)=>{
    const v=d.fits[method][k];
    return share?v/d.fits[method].total:change?v-first.fits[method][k]:v;
  };
  const number=v=>share?pct(v):(change&&v>=.000005?'+':'')+level(v);
  const axis=v=>v===0?'0':share?level(100*v,2):level(v,4);
  const plot=showTrend&&!session.table;
  const anovaRows=parts.map(k=>{
    const fraction=pct(fit[k]/fit.total), amount=level(fit[k]);
    const secondary=change?amount+' ('+fraction+')':share?amount:fraction;
    const series=plot?windows.map(d=>transform(d,k)):[];
    return `<div class="varianceLine ${k}"><h3>${names[k]}</h3>
      <strong>${number(transform(selected,k))}</strong><span>${secondary}</span>
      ${plot?trend(windows,series,windows.indexOf(selected),names[k],number,axis):''}</div>`;
  }).join('');
  const trendTable=()=>table([l('Febreros','Februaries'),...parts.map(k=>names[k])],windows.map(d=>[
    `<button id="pair${d.start}" data-window="${d.start}" aria-pressed="${d===selected}">${period(d)}</button>`,
    ...parts.map(k=>number(transform(d,k)))
  ]));
  const hint=change?l(`Cambio desde ${period(first)} en unidades de varianza, con el nivel y su porcentaje de la varianza predicha.`,
                      `Change in variance units since ${period(first)}, with level and share of fitted variance.`):
    share?l('Porcentaje de la varianza predicha y nivel en unidades de varianza.',
            'Percentage of fitted variance and level in variance units.'):
          l('Niveles en unidades de varianza y porcentaje de la varianza predicha.',
            'Levels in variance units and shares of fitted variance.');
  const anova=`<section class="panel varianceAnova ${isPool?'variancePooled':'varianceTrend'}">
    <div class="lineHead"><h2>ANOVA, ${methods[method]}, <span>${caption}</span></h2>
      ${showTrend?`<button type="button" id="varianceTable">${session.table?l('Ver gráficos','Show charts'):l('Ver tabla','Show table')}</button>`:''}
    </div>
    <p>${hint}</p>
    <div class="varianceLines ${plot?'withPlots':'valuesOnly'}" aria-live="polite">${anovaRows}</div>
    ${showTrend&&session.table?trendTable():''}
    ${note((isPool?outcome:l(
        'Cada par de febreros de 2020 a 2025 incluye un pago mensual permanente positivo por persona y febrero del empleo principal anual.',
        'Each February pair from 2020 to 2025 includes one positive regular monthly payment per worker and February at the main annual job.'))+
        ' '+methods[method]+'. '+l('Tras ajustar el logaritmo del pago por año, la varianza predicha suma las dos varianzas y el doble de la covarianza del cuadro II.',
           'After adjusting log pay for year effects, fitted variance adds the two variances and twice the covariance in Table II.')+
       (plot?l(' Cada gráfico usa su propia escala. Seleccione un punto para cambiar de par.',
                ' Each chart has its own scale. Select a point to change the pair.') : ''))}
  </section>`;

  const correction = (fits.kss.firm/fits.plugin.firm - 1)*100;
  const interpretation=l(
    `En ${period(selected)}, ${shortName[method]} atribuye a los efectos de trabajador el ${pct(fit.worker/fit.total)} de la varianza predicha y a los de empresa el ${pct(fit.firm/fit.total)}. El doble de la covarianza aporta ${pct(fit.sorting/fit.total)}.`,
    `In ${period(selected)}, ${shortName[method]} attributes ${pct(fit.worker/fit.total)} of fitted variance to worker effects and ${pct(fit.firm/fit.total)} to firm effects. Twice the covariance contributes ${pct(fit.sorting/fit.total)}.`);
  const bias=l(
    `En el Leave-out Connected Set, la varianza de empresa estimada por KSS es ${fmt(Math.abs(correction),1)} % ${correction<0?'menor':'mayor'} que la estimada por PI sobre los mismos pagos.`,
    `On the Leave-out Connected Set, KSS estimates firm variance ${fmt(Math.abs(correction),1)}% ${correction<0?'below':'above'} the plug-in estimate for the same payments.`);
  const source=l('Planilla privada abierta del MTPE, total nacional. El tope del percentil 99 limita la dispersión observable. Se supone que los identificadores anónimos permanecen estables al cambiar de empleo.',
                 'National open private payroll records from MTPE. The 99th percentile cap limits observable dispersion. Estimates assume stable anonymous identifiers across jobs.');
  const methodology=[
    l('Se elige el empleador con mayor remuneración anual y se exige pago positivo en febrero en ese empleo. Se usa el logaritmo natural de la remuneración mensual permanente publicada, en soles de junio de 2026 según el IPC de Lima. Cada persona pesa una vez por febrero.',
      'Each worker must have positive February pay from the employer with the highest annual pay. We take the natural log of published regular monthly pay in June 2026 soles using the Lima CPI. Each worker contributes once per February.'),
    l(`La planilla original de estos febreros contiene ${count(payroll.n)} puestos, ${count(payroll.workers)} trabajadores y ${count(payroll.firms)} empresas identificables. Una persona puede tener varios puestos. Para cada recuento se excluyen las claves faltantes y se cuenta una sola vez a cada persona o empresa en todo el periodo.`,
      `The original February payroll covers ${count(payroll.n)} jobs, ${count(payroll.workers)} identifiable workers and ${count(payroll.firms)} identifiable firms. One person can hold several jobs. Each distinct worker or firm is counted once across the selected period, excluding missing identifiers from the corresponding count.`),
    l(`De ${count(samples.all.n)} pagos de empleos principales, ${count(samples.eligible.n)} corresponden a trabajadores con dos o más febreros. Los ${count(samples.all.movers)} Movers cambian de empleador principal entre febreros. La cobertura de Movers del cuadro I se refiere a este último total.`,
      `Of ${count(samples.all.n)} main-job payments, ${count(samples.eligible.n)} belong to workers observed in at least two Februaries. The ${count(samples.all.movers)} Movers switch their main employer across Februaries. Table I uses this count as the denominator for Movers.`),
    l('Los cuadros adaptan los de Kline, Saggio y Sølvsten (2020). El Largest Connected Set es el componente conectado por movilidad con más observaciones. En el Leave-out Connected Set se mantiene la conexión al retirar un vínculo completo trabajador–empresa para los Movers o una observación para quienes permanecen. En este último grupo se supone independencia de las perturbaciones entre años.',
      'The tables follow Kline, Saggio and Sølvsten (2020). The Largest Connected Set is the mobility component with the most observations. The Leave-out Connected Set remains connected after dropping a full worker–firm match for Movers or one observation for stayers. Stayer disturbances are assumed independent across years.'),
    l('El modelo de Abowd, Kramarz y Margolis (AKM) incluye efectos de trabajador, empresa y año. Cada red descuenta del logaritmo de la remuneración su efecto anual estimado y lo mantiene fijo durante las exclusiones. Las varianzas usan como divisor el número de observaciones. La correlación divide la covarianza simple entre el producto de las dos desviaciones estándar.',
      'The Abowd, Kramarz and Margolis (AKM) model includes worker, firm and year effects. Each network subtracts its estimated year effect from log earnings and holds this adjustment fixed during deletion. Variances use the observation count as divisor. Correlation divides the covariance by the product of the two standard deviations.'),
    l(`En ${networks[active]}, la varianza del logaritmo del pago después de ajustar por año es ${level(fit.adjusted)}. La estimación ${shortName[method]} atribuye el ${pct(fit.r2)} de esa varianza a la suma de ambos efectos. El cambio entre las dos columnas PI también refleja un cambio de muestra.`,
      `On the ${networks[active]}, year-adjusted log pay has variance ${level(fit.adjusted)}. The ${shortName[method]} estimate assigns ${pct(fit.r2)} of this variance to the combined effects. The difference between the PI columns also reflects a change of sample.`),
    ...(leverage?[l(`El apalancamiento máximo en el Leave-out Connected Set es ${level(samples.leaveout.maxLeverage,6)}, el mayor valor de la diagonal de la matriz de proyección.`,
                    `Maximum leverage in the Leave-out Connected Set is ${level(samples.leaveout.maxLeverage,6)}, the largest diagonal entry of the projection matrix.`)]:[]),
    ...(leverage&&samples.leaveout.sketches?[l(
      `Tras descontar los efectos de año del modelo completo, se usaron ${count(samples.leaveout.sketches)} proyecciones gaussianas para detectar las observaciones con mayor apalancamiento. Se volvió a calcular cada valor candidato mediante una resolución individual del sistema.`,
      `After removing the full model’s year effects, ${count(samples.leaveout.sketches)} Gaussian projections screened worker-year observations for high leverage. The final candidates were checked by solving the system separately for each observation.`)]:[]),
    ...(fits.ho?.probes&&Number.isFinite(fits.ho.traceMCSE)?[l(
      `HO usa ${count(fits.ho.probes)} proyecciones para estimar la traza. Las varianzas de empresa y trabajador y la covarianza simple tienen el mismo error estándar de Monte Carlo en niveles (${level(fits.ho.traceMCSE,8)}). La varianza predicha se calcula de forma exacta a partir del rango del modelo.`,
      `HO uses ${count(fits.ho.probes)} projections to estimate the trace. Firm variance, worker variance and the covariance share a Monte Carlo standard error of ${level(fits.ho.traceMCSE,8)} in levels. Fitted variance is computed exactly from the model rank.`)]:[]),
    l(`KSS usa ${count(probes)} proyecciones aleatorias. Todos los cálculos aleatorios usan la semilla ${seed}. Los errores estándar de Monte Carlo miden precisión numérica. No hay intervalos de confianza. El redondeo puede afectar las sumas.`,
      `KSS uses ${count(probes)} random projections. All randomized calculations use seed ${seed}. Monte Carlo standard errors measure numerical precision. Confidence intervals are unavailable. Rounding can affect sums.`)
  ];
  const mcTable=table(['KSS ('+caption+')',l('Error estándar de Monte Carlo','Monte Carlo standard error')],
    simulation.map(k=>[labels[k],level(selected.mcse[k],7)]))+note(outcome+' '+l(
      'Errores de simulación de los componentes KSS del logaritmo del pago ajustado por año en el Leave-out Connected Set. Miden la precisión de las proyecciones aleatorias.',
      'Simulation errors for the KSS components of year-adjusted log pay on the Leave-out Connected Set. They measure the precision of the random projections.'));
  root.innerHTML=heading(l('Desigualdad salarial y empresas','Wage inequality and firms'),l('Nacional, planilla privada','National, private payroll')+' ('+selected.start+'–'+selected.end+')')+
    toolbar+`<p class="varianceContext"><b>${l('Varianza del logaritmo de la remuneración','Variance of log earnings')} (${caption}).</b> ${context}</p>
      <div class="varianceTables">${sampleTable}${comparison}</div>`+
    anova+`<section class="findings" aria-live="polite"><h2>${l('Hechos destacados','Key findings')}</h2><p>${interpretation} ${bias}</p></section>`+
    notes(source,methodology.map(p=>`<p>${p}</p>`).join('')+`<div class="varianceMC">${mcTable}</div>`);
  root.querySelectorAll('.varianceTools select').forEach(el=>el.onchange=()=>{
    s[el.id]=el.value;
    rerender();
  });
  root.querySelectorAll('[data-window]').forEach(el=>el.onclick=()=>{
    s.varianceWindow=el.dataset.window;
    rerender();
  });
  root.querySelectorAll('[data-fit]').forEach(el=>el.onclick=()=>{
    s.varianceFit=el.dataset.fit;
    rerender();
  });
  const toggle=root.querySelector('#varianceTable');
  if(toggle)toggle.onclick=()=>{session.table=!session.table;rerender();};
  root.querySelector('#varianceCSV').onclick=()=>{
    const headers=[l('Fuente','Source'),l('Panel','Panel'),l('Inicio','Start'),l('Fin','End'),l('Etapa','Stage'),
      l('Estimación','Estimate'),l('Observaciones','Observations'),l('Retención del empleo principal (%)','Main job retention (%)'),l('Personas','Workers'),
      'Movers',l('Empresas','Firms'),l('Media del logaritmo','Mean log earnings'),l('Varianza observada','Observed variance'),
      l('Pagos en el tope','Payments at cap'),l('Pagos en el tope (%)','Payments at cap (%)'),maxP,names.adjusted,
      ...moments.map(k=>labels[k]),names.sorting,names.total,
      ...parts.map(k=>names[k]+' (% '+names.total+')'),
      ...parts.map(k=>names[k]+' / '+l('Cambio desde ','Change since ')+period(first)),
      ...simulation.map(k=>names[k]+' / '+l('Error MC en nivel','MC error in levels')),
      l('Proyecciones KSS','KSS projections'),l('Proyecciones HO','HO projections'),
      l('Error MC de HO (varianzas y covarianza simple)','HO MCSE (variances and single covariance)'),
      l('Proyecciones para apalancamiento','Leverage screening probes'),
      l('Semilla','Seed'),l('Puestos originales','Original jobs'),l('Personas originales','Original workers'),
      l('Empresas originales','Original firms'),l('Movers en empleos principales','Main-job Movers'),
      l('Cobertura de puestos (%)','Job coverage (%)'),l('Cobertura de trabajadores (%)','Worker coverage (%)'),
      l('Cobertura de empresas (%)','Firm coverage (%)'),l('Cobertura de Movers (%)','Movers coverage (%)')];
    const rows=[headers];
    for(const d of [...windows,pooled])for(const m of ['all','eligible',...estimators(d)]){
      const values=d.fits[m], key=values?network(m):m, r=d.samples[key];
      rows.push([l('MTPE / Nacional / Febrero / Tope P99','MTPE / National / February / P99 cap'),
        d===pooled?periods.pooled:l('Par','Pair'),d.start,d.end,networks[key],methods[m],
        r.n,100*r.n/d.samples.all.n,r.workers,r.movers,r.firms,r.mean,r.variance,
        r.atCap,100*r.atCap/r.n,r.maxLeverage,values?.adjusted,
        ...moments.map(k=>values?.[k]),values?.sorting,values?.total,
        ...parts.map(k=>values?100*values[k]/values.total:null),
        ...parts.map(k=>values&&first.fits[m]&&d!==pooled?values[k]-first.fits[m][k]:null),
        ...simulation.map(k=>m==='kss'?d.mcse[k]:null),m==='kss'?probes:null,
        m==='ho'?values.probes:null,m==='ho'?values.traceMCSE:null,r.sketches,key==='leaveout'?seed:null,
        d.payroll.n,d.payroll.workers,d.payroll.firms,d.samples.all.movers,
        ...['n','workers','firms'].map(k=>100*r[k]/d.payroll[k]),100*r.movers/d.samples.all.movers]);
    }
    download('AKM_KSS_'+pooled.start+'_'+pooled.end,rows);
  };
}
