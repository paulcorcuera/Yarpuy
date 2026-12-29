import {inlineCopy} from './pageCopy.js';
import {finding,viewSwitch} from './market.js';
// Each network is estimated separately. Only the five adjacent pairs enter a trend.
const parts=['firm','worker','sorting','total'];
const moments=['firm','worker','covariance','correlation','r2'];
const simulation=['firm','worker','covariance','sorting','total'];
const estimators=d=>['largest','plugin',...(d.fits.ho?['ho']:[]),'kss'];
const network=m=>m==='largest'?'largest':'leaveout';
const period=d=>d.start+'–'+String(d.end).slice(-2);
const shortName={largest:'PI',plugin:'PI',ho:'HO',kss:'KSS'};

// Use the same year-adjusted log pay variance as R², within each period and network.
export const varianceShare=(fit,k)=>fit[k]/fit.adjusted;

// Separately scaled plots keep the smaller components and their signs legible.
function trend(windows, series, active, key, label, number, axis) {
  const low=Math.min(...series), high=Math.max(...series), range=high-low;
  const y=v=>range ? 12 + 64 * (high-v) / range : 44;
  const x=i=>76 + i * 50;
  const guides=range ? [high,low] : [low];
  if(low<0 && high>0)guides.push(0);
  const description=windows.map((d,i)=>period(d)+' '+number(series[i])).join(', ');
  return `<svg viewBox="0 0 302 103" role="group" aria-label="${label}. ${description}">
    ${guides.map(v=>`<line x1="64" x2="289" y1="${y(v)}" y2="${y(v)}" stroke="${v===0?'#8ca2b6':'#dce4ed'}"/>
      ${v===0&&low<0&&high>0?'':`<text x="61" y="${y(v)+4}" text-anchor="end">${axis(v)}</text>`}`).join('')}
    <line x1="${x(active)}" x2="${x(active)}" y1="5" y2="82" stroke="currentColor" opacity=".25"/>
    <polyline points="${series.map((v,i)=>x(i)+','+y(v)).join(' ')}" stroke="currentColor" stroke-width="2.6"
      stroke-linejoin="round" stroke-linecap="round" fill="none"/>
    ${series.map((v,i)=>`<g class="${i===active?'selected':''}">
      <circle cx="${x(i)}" cy="${y(v)}" r="${i===active?5:3.5}" stroke="currentColor" stroke-width="2" fill="${i===active?'currentColor':'white'}"/>
      <text x="${x(i)}" y="98" text-anchor="middle">${period(windows[i]).slice(2)}</text>
      <rect data-window="${windows[i].start}" id="point-${key}-${windows[i].start}" role="button"
        tabindex="${i===active?0:-1}" aria-pressed="${i===active}" aria-label="${period(windows[i])}, ${number(v)}"
        x="${x(i)-25}" y="0" width="50" height="103" fill="transparent">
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
    total:l('Varianza explicada','Explained variance'),adjusted:l('Varianza ajustada por año','Year-adjusted variance')
  };
  const methods=Object.fromEntries(Object.entries(shortName).map(([k,v])=>[k,v+' ('+networks[network(k)]+')']));
  const units={
    level:l('Nivel','Level'),share:l('% de la varianza ajustada','% of adjusted variance'),
    change:l('Cambio desde ','Change since ')+period(first)
  };
  if(!session.variance){
    const [,mode,fit,unit,...options]=location.hash.split('/'), year=options[0];
    session.variance={
      varianceWindow:mode==='pooled'?'pooled':mode==='pairs'&&windows.some(d=>String(d.start)===year)?year:String(last.start),
      varianceFit:fit,varianceUnit:unit,detail:options.includes('coverage')?'coverage':'comparison'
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
  if(s.detail==='coverage')route.push(s.detail);
  history.replaceState(null,'',route.join('/'));
  const toolbar=`<div class="tools varianceTools">
    ${controls('varianceWindow',l('Febreros','Februaries'),periods,s.varianceWindow)}
    ${controls('varianceFit',l('Estimación','Estimate'),Object.fromEntries(models.map(m=>[m,methods[m]])),method)}
    ${controls('varianceUnit',l('Medida','Measure'),units,s.varianceUnit)}
    <button data-tool="csv" id="varianceCSV">${l('Descargar CSV','Download CSV')}</button>
  </div>`;
  const level=(v,digits=5)=>fmt(Math.abs(v)<.5*10**-digits?0:v,digits).replace('-','−');
  const count=v=>fmt(v,0);
  const pct=v=>level(100*v,2)+' %';
  const focus=k=>k===active||k===method?' class="chosen"':'';
  const caption=periods[s.varianceWindow];
  const note=text=>`<p class="varianceNote">${text}</p>`;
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
  const sampleTitle=l('Cobertura y remuneraciones','Coverage and earnings')+' ('+caption+')';
  const sampleTable=`<section class="panel varianceCoverage" ${s.detail==='coverage'?'':'hidden'}>
    <h2>${sampleTitle}</h2>
    <div class="varianceScroll" tabindex="0" role="region" aria-label="${sampleTitle}">
    <table aria-label="${sampleTitle}">
      <thead><tr><th scope="col">${l('Estadístico','Statistic')}</th>
        ${sampleKeys.map(k=>`<th scope="col"${focus(k)}>${networks[k]}</th>`).join('')}</tr></thead>
      <tbody>${sampleRows.map(([label,cell])=>`<tr><th scope="row">${label}</th>
        ${sampleKeys.map(k=>`<td${focus(k)}>${cell(samples[k])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
    ${note(outcome+' '+l(
      `Momentos del logaritmo del pago sin ajustar por año en la mayor red de movilidad y en la que resiste la exclusión de vínculos. Cobertura sobre la planilla original y, para Movers, sobre quienes cambian de empleo principal. El porcentaje en el tope usa cada columna.`,
      `Moments of unadjusted log pay on the largest mobility network and the network robust to link deletion. Coverage uses the original payroll and, for Movers, all main-job switchers. Cap rates use each column’s observations.`))}
  </section>`;

  // Table II compares raw moment estimates. The covariance is entered only once.
  const compareTitle=l('Estimaciones en niveles','Estimates in levels')+' ('+caption+')';
  const labels={...names,firm:l('Varianza de empresa','Firm variance'),worker:l('Varianza de trabajador','Worker variance')};
  const legend=[
    l('PI es el estimador plug-in.','PI is the plug-in estimator.'),
    ...(fits.ho?[l('HO corrige bajo homocedasticidad.','HO corrects for bias under homoskedasticity.')]:[]),
    l('KSS corrige por exclusión y permite heterocedasticidad.','KSS applies a heteroskedasticity-robust leave-out correction.')
  ].join(' ');
  const comparison=`<section class="panel varianceCompare ${fits.ho?'':'threeFits'}" ${s.detail==='comparison'?'':'hidden'}>
    <h2>${compareTitle}</h2>
    <div class="varianceScroll" tabindex="0" role="region" aria-label="${compareTitle}">
    <table aria-label="${compareTitle}">
      <thead>
        <tr><th scope="col" rowspan="2">${l('Componente','Component')}</th>
          <th scope="col" aria-label="${networks.largest}">Largest<span> Connected Set</span></th>
          <th scope="colgroup" colspan="${models.length-1}" aria-label="${networks.leaveout}">Leave-out<span> Connected Set</span></th></tr>
        <tr>${models.map(m=>`<th scope="col"${focus(m)}><button type="button" id="akm-${m}" data-fit="${m}"
          aria-label="${methods[m]}" aria-pressed="${method===m}">${shortName[m]}</button></th>`).join('')}</tr>
      </thead>
      <tbody>${moments.map(k=>`<tr><th scope="row">${labels[k]}</th>
        ${models.map(m=>`<td${focus(m)}>${level(fits[m][k])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
    ${note(l(
      'Selecciona un método para actualizar los resultados. Las estimaciones del Leave-out Connected Set usan los mismos pagos. El cuadro muestra la covarianza simple.',
      'Select a method to update the results. Estimates on the Leave-out Connected Set use the same payments. This table reports the covariance once.'))}
  </section>`;

  const contribution=k=>pct(varianceShare(fit,k));
  const transform=(d,k)=>{
    const estimate=d.fits[method];
    return share?varianceShare(estimate,k):change?estimate[k]-first.fits[method][k]:estimate[k];
  };
  const number=v=>share?pct(v):(change&&v>=.000005?'+':'')+level(v);
  const axis=v=>v===0?'0':share?level(100*v,2):level(v,4);
  const plot=showTrend&&!session.table;
  const descriptions={
    firm:l('Diferencias entre empleadores','Differences across employers'),
    worker:l('Diferencias persistentes entre personas','Persistent differences across people'),
    sorting:l('Quién trabaja dónde (2Cov)','Who works where (2Cov)'),
    total:l('Suma de los tres aportes','Sum of the three contributions')
  };
  const anovaRows=parts.map(k=>{
    const fraction=contribution(k), amount=level(fit[k]);
    const secondary=change?amount+' ('+fraction+')':share?amount:fraction;
    const series=plot?windows.map(d=>transform(d,k)):[];
    return `<div class="varianceLine ${k}"><h3>${names[k]}</h3><p>${descriptions[k]}</p>
      <strong>${number(transform(selected,k))}</strong><span>${secondary}</span>
      ${plot?trend(windows,series,windows.indexOf(selected),k,names[k],number,axis):''}</div>`;
  }).join('');
  const trendTable=()=>table([l('Febreros','Februaries'),names.firm,l('Persona','Worker'),'2Cov',l('Suma','Sum')],windows.map(d=>[
    `<button id="pair${d.start}" data-window="${d.start}" aria-pressed="${d===selected}">${period(d)}</button>`,
    ...parts.map(k=>number(transform(d,k)))
  ]));
  const hint=change?l(`Cambio en unidades de varianza desde ${period(first)}, con el nivel y el porcentaje del período seleccionado.`,
                      `Change in variance units since ${period(first)}, with the level and share for the selected period.`):
    share?l('Porcentaje de la varianza ajustada por año y nivel en unidades de varianza.',
            'Share of year-adjusted variance and level in variance units.'):
          l('Nivel en unidades de varianza y porcentaje de la varianza ajustada por año.',
            'Level in variance units and share of year-adjusted variance.');
  const sorting=fit.sorting>0?l(
    'Los trabajadores que suelen ganar más tienden a concentrarse en empresas con pagos ajustados más altos.',
    'Workers who tend to earn more are more likely to work at firms with higher adjusted pay.'):
    fit.sorting<0?l(
    'Los trabajadores que suelen ganar más tienden a concentrarse en empresas con pagos ajustados más bajos. Esta asociación reduce la dispersión.',
    'Workers who tend to earn more are more likely to work at firms with lower adjusted pay. This association reduces dispersion.'):
    l('La covarianza entre ambos efectos es cero.','The two effects have zero covariance.');
  const anova=`<section class="panel varianceAnova ${isPool?'variancePooled':'varianceTrend'}">
    <div class="lineHead"><h2>${l('Componentes de la dispersión salarial','Components of pay dispersion')} <span>(${caption})</span></h2>
      ${showTrend?`<button type="button" id="varianceTable">${session.table?l('Ver gráficos','Show charts'):l('Ver tabla','Show table')}</button>`:''}
    </div>
    <p>${hint} ${plot?l('Cada gráfico usa su propia escala. Elige un par con un toque o con las flechas.',
                        'Each chart has its own scale. Tap a pair or use the arrow keys.'):''}</p>
    <div class="varianceLines ${plot?'withPlots':'valuesOnly'}" aria-live="polite">${anovaRows}</div>
    ${showTrend&&session.table?trendTable():''}
    ${note(sorting+' '+l(
      `El modelo deja fuera el ${pct(1-fit.r2)} de la varianza ajustada por año.`,
      `The model leaves ${pct(1-fit.r2)} of year-adjusted variance unaccounted for.`))}
  </section>`;

  const correction = (fits.kss.firm/fits.plugin.firm - 1)*100;
  const interpretation=l(
    `de la varianza del logaritmo del pago mensual se asocia con diferencias entre empresas. En esta muestra de ${count(samples[active].workers)} trabajadores, las diferencias persistentes entre personas representan el ${contribution('worker')}.`,
    `of the variance of log monthly pay is associated with differences across firms. Among the ${count(samples[active].workers)} workers in this sample, persistent differences across people account for ${contribution('worker')}.`);
  const bias=l(
    `En el Leave-out Connected Set, la varianza de empresa estimada por KSS es ${fmt(Math.abs(correction),1)} % ${correction<0?'menor':'mayor'} que la estimada por PI sobre los mismos pagos.`,
    `On the Leave-out Connected Set, KSS estimates firm variance ${fmt(Math.abs(correction),1)}% ${correction<0?'below':'above'} the plug-in estimate for the same payments.`);
  const source=l(
    `Planilla privada del MTPE, Perú. ${shortName[method]} mide la dispersión del logaritmo del pago de febrero del empleo principal tras descontar el efecto del año. Se conservan las cifras publicadas mientras se revisan las diferencias de la reconstrucción de los pares de 2020–23 y del panel agrupado.`,
    `MTPE private payroll, Peru. ${shortName[method]} measures dispersion in log February pay at the main job after adjusting for year effects. Published figures are retained pending review of differences in the reconstructed 2020–23 pairs and pooled panel.`);
  const reference=`<a href="https://doi.org/10.3982/ECTA16410" target="_blank" rel="noreferrer">Kline, Saggio ${l('y','and')} Sølvsten (2020). <cite>Leave-Out Estimation of Variance Components</cite></a>. Econometrica, 88(5), 1859–1898.`;
  const methodology=[
    l('<b>Qué se compara.</b> El componente de trabajador recoge diferencias de pago que persisten al cambiar de empleador. El de empresa compara cuánto se paga en distintas empresas tras ajustar por trabajador y año. Es una asociación. Cambiar de empleo puede coincidir con otros cambios que afectan el pago.',
      '<b>What the model compares.</b> The worker component captures pay differences that persist across employers. The firm component measures how pay varies across employers after adjusting for worker and year. This is an association. Changes of employer may coincide with other changes that affect pay.'),
    l(`<b>Quién trabaja dónde.</b> Si los efectos altos de trabajador y de empresa suelen coincidir, su covarianza es positiva y amplía la dispersión. Si la relación es inversa, la reduce. La varianza de una suma incluye dos veces la covarianza. Aquí, 2Cov equivale a ${level(fit.sorting)} y aporta ${contribution('sorting')}.`,
      `<b>Who works where.</b> When high worker effects tend to coincide with high firm effects, their positive covariance increases dispersion. Negative covariance reduces it. The variance of a sum includes the covariance twice. Here 2Cov equals ${level(fit.sorting)} and contributes ${contribution('sorting')}.`),
    l(`<b>Porcentajes.</b> Dividimos cada aporte entre la varianza del logaritmo del pago ajustado por año en la misma muestra (${level(fit.adjusted)}). Las dos varianzas más 2Cov suman ${level(fit.total)}, el ${pct(fit.r2)} del total (R²). El resto puede incluir cambios transitorios del pago y errores de medición.`,
      `<b>Shares.</b> We divide each contribution by the variance of year-adjusted log pay in the same sample (${level(fit.adjusted)}). The two variances plus 2Cov add up to ${level(fit.total)}, or ${pct(fit.r2)} of the total (R²). The remainder may include temporary pay fluctuations and measurement error.`),
    l(`<b>Muestra.</b> ${context}`,`<b>Sample.</b> ${context}`),
    inlineCopy(l,'variance.sample'),
    l(`La planilla original de estos febreros contiene ${count(payroll.n)} puestos, ${count(payroll.workers)} trabajadores y ${count(payroll.firms)} empresas identificables. Una persona puede tener varios puestos. Para cada recuento se excluyen las claves faltantes y se cuenta una sola vez a cada persona o empresa en todo el periodo.`,
      `The original February payroll covers ${count(payroll.n)} jobs, ${count(payroll.workers)} identifiable workers and ${count(payroll.firms)} identifiable firms. One person can hold several jobs. Each distinct worker or firm is counted once across the selected period, excluding missing identifiers from the corresponding count.`),
    l(`De ${count(samples.all.n)} pagos de empleos principales, ${count(samples.eligible.n)} corresponden a trabajadores con dos o más febreros. Los ${count(samples.all.movers)} Movers cambian de empleador principal entre febreros. La cobertura de Movers se refiere a este último total.`,
      `Of ${count(samples.all.n)} main-job payments, ${count(samples.eligible.n)} belong to workers observed in at least two Februaries. The ${count(samples.all.movers)} Movers switch their main employer across Februaries. Coverage of Movers uses this count as the denominator.`),
    inlineCopy(l,'variance.network'),
    inlineCopy(l,'variance.model'),
    l(`<b>Por qué corregir.</b> Si pocos trabajadores pasan de una empresa a otra, sus pagos pueden dar una imagen imprecisa de las diferencias entre empresas. Calcular las varianzas directamente con esos efectos (PI) puede confundir ruido con dispersión. KSS usa predicciones que excluyen el propio vínculo o pago para corregir ese sesgo. ${bias}`,
      `<b>Why correct for bias?</b> When few workers move between firms, their payments can give an imprecise picture of differences across employers. Calculating variances directly from these estimates (PI) can mistake noise for dispersion. KSS uses predictions that omit the match or payment itself to correct for this bias. ${bias}`),
    legend+' '+l('Las dos columnas PI también difieren en la muestra.','The two PI columns also differ in sample composition.'),
    reference,
    l('<b>Límites.</b> El tope del percentil 99 limita la dispersión observable. Se supone que los identificadores anónimos son estables al cambiar de empleo.',
      '<b>Limits.</b> The 99th percentile cap limits observable dispersion. Estimates assume stable anonymous identifiers across jobs.'),
    ...(leverage?[l(`El apalancamiento máximo en el Leave-out Connected Set es ${level(samples.leaveout.maxLeverage,6)}, el mayor valor de la diagonal de la matriz de proyección.`,
                    `Maximum leverage in the Leave-out Connected Set is ${level(samples.leaveout.maxLeverage,6)}, the largest diagonal entry of the projection matrix.`)]:[]),
    ...(leverage&&samples.leaveout.sketches?[l(
      `Tras descontar los efectos de año del modelo completo, se usaron ${count(samples.leaveout.sketches)} proyecciones gaussianas para detectar las observaciones con mayor apalancamiento. Se volvió a calcular cada valor candidato mediante una resolución individual del sistema.`,
      `After removing the full model’s year effects, ${count(samples.leaveout.sketches)} Gaussian projections screened worker-year observations for high leverage. The final candidates were checked by solving the system separately for each observation.`)]:[]),
    ...(fits.ho?.probes&&Number.isFinite(fits.ho.traceMCSE)?[l(
      `HO usa ${count(fits.ho.probes)} proyecciones para estimar la traza. Las varianzas de empresa y trabajador y la covarianza simple tienen el mismo error estándar de Monte Carlo en niveles (${level(fits.ho.traceMCSE,8)}). La varianza explicada se calcula de forma exacta a partir del rango del modelo.`,
      `HO uses ${count(fits.ho.probes)} projections to estimate the trace. Firm variance, worker variance and the covariance share a Monte Carlo standard error of ${level(fits.ho.traceMCSE,8)} in levels. Explained variance is computed exactly from the model rank.`)]:[]),
    l(`KSS usa ${count(probes)} proyecciones aleatorias. Todos los cálculos aleatorios usan la semilla ${seed}. Los errores estándar de Monte Carlo miden precisión numérica. No hay intervalos de confianza. El redondeo puede afectar las sumas.`,
      `KSS uses ${count(probes)} random projections. All randomized calculations use seed ${seed}. Monte Carlo standard errors measure numerical precision. Confidence intervals are unavailable. Rounding can affect sums.`)
  ];
  const mcTable=table(['KSS ('+caption+')',l('Error estándar de Monte Carlo','Monte Carlo standard error')],
    simulation.map(k=>[labels[k],level(selected.mcse[k],7)]))+note(outcome+' '+l(
      'Errores de simulación de los componentes KSS del logaritmo del pago ajustado por año en el Leave-out Connected Set. Miden la precisión de las proyecciones aleatorias.',
      'Simulation errors for the KSS components of year-adjusted log pay on the Leave-out Connected Set. They measure the precision of the random projections.'));
  root.innerHTML=heading(l('Desigualdad salarial y empresas','Wage inequality and firms'),l('Nacional, planilla privada','National, private payroll')+' ('+selected.start+'–'+selected.end+')')+
    toolbar+finding(l,interpretation,contribution('firm'))+anova+
    notes(source,methodology.map(p=>`<p>${p}</p>`).join('')+`<div class="varianceMC">${mcTable}</div>`)+
    viewSwitch(l,'varianceDetail',{comparison:l('Comparar métodos','Compare methods'),coverage:l('Cobertura','Coverage')},s.detail)+
    `<div class="varianceTables">${comparison}${sampleTable}</div>`;
  root.querySelectorAll('.viewSwitch [data-view]').forEach(el=>el.onclick=()=>{
    s.detail=el.dataset.view;
    rerender();
  });
  root.querySelectorAll('.varianceTools select').forEach(el=>el.onchange=()=>{
    s[el.id]=el.value;
    rerender();
  });
  root.querySelectorAll('[data-window]').forEach(el=>el.onclick=()=>{
    s.varianceWindow=el.dataset.window;
    rerender();
  });
  root.querySelectorAll('svg [data-window]').forEach(el=>el.onkeydown=e=>{
    const points=[...el.closest('svg').querySelectorAll('[data-window]')], i=points.indexOf(el);
    const j={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:points.length-1,Enter:i,' ':i}[e.key];
    if(j===undefined)return;
    e.preventDefault();
    const next=points[Math.min(points.length-1,Math.max(0,j))];
    next.focus();
    s.varianceWindow=next.dataset.window;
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
      ...parts.map(k=>names[k]+l(' (% de la varianza ajustada por año)',' (% of year-adjusted variance)')),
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
        ...parts.map(k=>values?100*varianceShare(values,k):null),
        ...parts.map(k=>values&&first.fits[m]&&d!==pooled?values[k]-first.fits[m][k]:null),
        ...simulation.map(k=>m==='kss'?d.mcse[k]:null),m==='kss'?probes:null,
        m==='ho'?values.probes:null,m==='ho'?values.traceMCSE:null,r.sketches,key==='leaveout'?seed:null,
        d.payroll.n,d.payroll.workers,d.payroll.firms,d.samples.all.movers,
        ...['n','workers','firms'].map(k=>100*r[k]/d.payroll[k]),100*r.movers/d.samples.all.movers]);
    }
    download('AKM_KSS_'+pooled.start+'_'+pooled.end,rows);
  };
}
