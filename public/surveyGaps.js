// Results are precomputed. All three comparisons use the first group minus the second.
const parts = ['composition', 'structure'];
const pick = (values, id, fallback) => Object.hasOwn(values, id) ? id : fallback;

export function surveyGapsPanel({root, payload, shapes:extra, l, fmt, controls, table, download, heading, notes, rerender, session}) {
  const groups = {
    formal: [l('Formales','Formal workers'), l('Informales','Informal workers')],
    gender: [l('Hombres','Men'), l('Mujeres','Women')],
    salaried: [l('Asalariados formales','Formal employees'), l('Asalariados informales','Informal employees')]
  };
  const comparisons = {
    formal: l('Formal − informal','Formal − informal'),
    gender: groups.gender.join(' − '),
    salaried: l('Asalariados formales − informales','Employees, formal − informal')
  };
  const measures = {
    mean: l('Media del logaritmo','Mean log earnings'),
    p50p10: l('P50 − P10, tramo inferior','P50 − P10, lower spread'),
    p90p10: l('P90 − P10, tramo total','P90 − P10, overall spread'),
    p90p50: l('P90 − P50, tramo superior','P90 − P50, upper spread'),
    gini: l('Índice de Gini','Gini index')
  };
  const methods = {standard:l('Pendientes comunes','Pooled slopes'), reweighted:l('Reponderación','Reweighting')};
  const models = {sector:l('Controles e industria','Controls and industry'), base:l('Solo controles básicos','Basic controls only')};
  const labels = {
    gap:l('Brecha observada','Observed gap'), composition:l('Composición','Composition'),
    structure:l('Coeficientes','Coefficients'), intercept:l('Constante','Intercept'),
    age:l('Edad','Age'), education:l('Educación','Education'), urban:l('Área urbana','Urban residence'),
    department:l('Región','Region'), month:l('Mes de entrevista','Interview month'),
    sex:l('Sexo','Sex'), sector:l('Industria','Industry'),
    errors:l('Errores de ajuste','Fit errors')
  };

  if (!session.gaps) {
    const [,contrast,stat,method,model] = location.hash.split('/');
    session.gaps = {
      gapContrast:pick(comparisons,contrast,'formal'), gapStat:pick(measures,stat,'mean'),
      gapMethod:pick(methods,method,'standard'), gapModel:pick(models,model,'sector')
    };
  }
  const {gapContrast:c, gapStat:s, gapMethod:m, gapModel:x} = session.gaps;
  history.replaceState(null,'',['#surveyGaps',c,s,m,x].join('/'));
  const {sample, models:available} = payload.contrasts[c];
  const {stats, diagnostics} = available[x];
  const {a,b,gap,methods:results} = stats[s];
  const fit = results[m], reweighted = m === 'reweighted', gini = s === 'gini', mean = s === 'mean';
  const benchmark = !reweighted && x === 'sector';
  const robustOpen = root.querySelector('#gapRobustness')?.open ?? !benchmark;
  if (reweighted) labels.structure = l('Brecha restante','Remaining gap');
  const shown = fit.status !== 'withheld';
  const estimator = mean ? 'Oaxaca–Blinder' : 'Oaxaca–RIF';
  const unit = gini ? l('puntos de Gini','Gini points') : l('puntos logarítmicos','log points');
  const ci = l('IC del 95 %','95% CI');
  const scale = value => value == null ? null : (gini ? 100 * value : value);
  const number = (value, signed=false) => {
    if (value == null) return '—';
    const v = scale(value), digits = gini ? 2 : 3;
    const rounded = Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v;
    return (rounded > 0 && signed ? '+' : '') + fmt(rounded, digits).replace('-', '−');
  };
  const interval = q => q.lo == null || q.hi == null ? '—' : `[${number(q.lo)}, ${number(q.hi)}]`;
  const status = {
    ok:l('Disponible','Available'), caution:l('Ver diagnóstico','See diagnostics'),
    withheld:l('Descomposición omitida por inestabilidad','Unstable breakdown withheld')
  }[fit.status];
  const sensitivity = fit.sensitivity;
  const diagnosticsText = [];
  if (sensitivity?.reversals.length) {
    const changed = sensitivity.reversals.map(k=>labels[k]).join(', ');
    diagnosticsText.push(l(`El signo del componente «${changed}» cambia al variar la estimación de los percentiles.`,
                           `The sign of the “${changed}” component changes across percentile estimates.`));
  }
  if (fit.flags.includes('bandwidth') || fit.flags.includes('density')) {
    const width = sensitivity.bandwidth >= sensitivity.smooth;
    const shift = fmt(width ? sensitivity.bandwidth : sensitivity.smooth,3);
    diagnosticsText.push(width
      ? l(`Al variar el ancho de banda, un aporte cambia hasta ${shift} puntos logarítmicos.`,
          `Changing the bandwidth shifts a contribution by as much as ${shift} log points.`)
      : l(`Al suavizar la distribución, un aporte cambia hasta ${shift} puntos logarítmicos.`,
          `Smoothing the distribution shifts a contribution by as much as ${shift} log points.`));
  }
  if (fit.tie) {
    const group = {a:groups[c][0],b:groups[c][1],c:l('Primer grupo reponderado','Reweighted first group')}[fit.tie.group];
    diagnosticsText.push(l(
      `En «${group}», el ${fmt(fit.tie.pct,2)} % del peso coincide en el P${fit.tie.percentile}. Estos empates pueden afectar la precisión de los aportes.`,
      `In “${group}”, ${fmt(fit.tie.pct,2)}% of the weight lies at P${fit.tie.percentile}. Ties can affect the precision of the breakdown.`));
  }
  if (fit.flags.includes('balance')) diagnosticsText.push(
    l(`La reponderación deja diferencias en las características observadas. La mayor diferencia estandarizada es ${fmt(diagnostics.maxSmdAfter,3)}.`,
      `Reweighting leaves some characteristics out of balance. The largest standardized difference is ${fmt(diagnostics.maxSmdAfter,3)}.`));
  const reason = diagnosticsText.join(' ');
  const stability = l('Para los rangos entre percentiles, se reduce a la mitad o se duplica el ancho de banda y, en otra prueba, se suaviza la distribución. Se omite la descomposición si un aporte varía en más de 0.10 puntos logarítmicos o si la composición o la estructura cambia de signo con una magnitud de al menos 0.02 en ambas estimaciones.',
                      'For percentile spreads, separate checks halve or double the bandwidth or smooth the distribution. We withhold the breakdown if a contribution shifts by more than 0.10 log points or if total composition or structure changes sign with a magnitude of at least 0.02 in both estimates.');
  const toolbar = `<div class="tools gapTools">
    ${controls('gapContrast',l('Comparación','Comparison'),comparisons,c)}
    ${controls('gapStat',l('Medida','Measure'),measures,s)}
    <button data-tool="csv" id="gapCSV">${l('Descargar CSV','Download CSV')}</button>
  </div>`;
  const specification = benchmark
    ? l('Modelo de referencia con pendientes comunes y controles de industria.',
        'Benchmark with pooled slopes and industry controls.')
    : l(`Prueba de robustez (${methods[m].toLowerCase()}, ${models[x].toLowerCase()}).`,
        `Robustness check (${methods[m].toLowerCase()}, ${models[x].toLowerCase()}).`);
  const robustness = `<details id="gapRobustness" ${robustOpen?'open':''}>
    <summary>${l('Pruebas de robustez','Robustness checks')}</summary>
    <p>${l('Compare el modelo de referencia con un ajuste que excluye la industria o que repondera el primer grupo. La muestra y la brecha observada se conservan. La selección actualiza el análisis principal y su CSV.',
           'Compare the benchmark with a model that omits industry or reweights the first group. The sample and observed gap stay fixed. Your choice updates the main analysis and its CSV.')}</p>
    <div class="tools gapAlternatives">
      ${controls('gapMethod',l('Referencia','Reference'),methods,m)}
      ${controls('gapModel',l('Variables','Covariates'),models,x)}
    </div>
  </details>`;
  const headline = (label, estimate, primary=false) => `<div class="${primary?'gapMain':'gapGroup'}">
    <h2>${label}</h2><strong>${number(estimate.value,primary)}</strong><span>${ci} ${interval(estimate)}</span></div>`;
  const change = 100 * Math.expm1(gap.value);
  const [first,second] = groups[c].map(v=>v.toLowerCase());
  const [upper,lower] = {p50p10:['P50','P10'],p90p10:['P90','P10'],p90p50:['P90','P50']}[s] || [];
  const giniReading = gap.lo <= 0 && gap.hi >= 0
    ? l(`Los índices de Gini difieren en ${number(Math.abs(gap.value))} puntos. El intervalo de la brecha incluye el cero.`,
        `The Gini indices differ by ${number(Math.abs(gap.value))} points. The interval for the gap includes zero.`)
    : l(`El índice de Gini es ${number(Math.abs(gap.value))} puntos más alto entre ${gap.value<0?second:first}.`,
        `The Gini index is ${number(Math.abs(gap.value))} points higher for ${gap.value<0?second:first}.`);
  const reading = mean
    ? l(`La media geométrica del ingreso de los ${first} es ${fmt(Math.abs(change))} % ${change<0?'menor':'mayor'} que la de ${c==='gender'?'las':'los'} ${second}.`,
        `Geometric mean earnings are ${fmt(Math.abs(change))}% ${change<0?'lower':'higher'} for ${first} than for ${second}.`)
    : gini ? giniReading
    : l(`Entre ${first}, el ingreso en ${upper} equivale a ${fmt(Math.exp(a.value),2)} veces el de ${lower}. Entre ${second}, la razón es ${fmt(Math.exp(b.value),2)}.`,
        `For ${first}, earnings at ${upper} are ${fmt(Math.exp(a.value),2)} times earnings at ${lower}. For ${second}, the ratio is ${fmt(Math.exp(b.value),2)}.`);
  const accounting = !mean ? '' : fit.composition.value * gap.value > 0
    ? l(`Las diferencias de composición representan el ${fmt(100*fit.composition.value/gap.value)} % de la brecha en logaritmos.`,
        `Differences in composition account for ${fmt(100*fit.composition.value/gap.value)}% of the log earnings gap.`)
    : l(`Las características observadas contrarrestan parte de la brecha. Su aporte es de ${number(fit.composition.value,true)} puntos logarítmicos.`,
        `Observed characteristics offset part of the gap, contributing ${number(fit.composition.value,true)} log points.`);
  const coverage = l('Total nacional. Ingreso mensual positivo del empleo principal, en soles corrientes.',
                     'National estimates. Positive monthly earnings in the main job, in current soles.');
  const observed = `<p class="gapLead">${reading} ${accounting}</p><p class="gapCoverage">${coverage} ${specification}
    ${benchmark?'':`<button type="button" id="gapReset">${l('Volver al modelo de referencia','Restore benchmark')}</button>`}</p>
    <p class="gapReading">${estimator}, ${measures[s]} (${unit})</p><section class="gapSummary" aria-live="polite">
    ${headline(groups[c][0],a)}${headline(groups[c][1],b)}${headline(labels.gap,gap,true)}
  </section>`;
  const notice = fit.status==='ok' ? '' : `<p class="gapWarning" role="status">${shown?'':l('Solo se muestran los niveles y la brecha observada. ','Only group levels and the observed gap are shown. ')}${reason}</p>`;

  // One diverging axis for every block, with the signed number also visible and readable.
  const rows = [{key:'total', ...fit}, ...fit.blocks];
  const largest = Math.max(...rows.flatMap(r=>parts.flatMap(k=>[r[k].lo,r[k].value,r[k].hi].map(Math.abs))), 1e-12);
  const mark = estimate => {
    const {value} = estimate;
    if (value == null) return '—';
    if (session.table) return `<b>${number(value,true)}</b><small>${interval(estimate)}</small>`;
    const x=v=>50+v*48/largest;
    return `<div class="gapMark" title="${number(value,true)}, ${ci} ${interval(estimate)}"><svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
      <path d="M50 0V12" stroke="#73889f" vector-effect="non-scaling-stroke"/>
      <path d="M${x(estimate.lo)} 2V10 M${x(estimate.lo)} 6 H${x(estimate.hi)} M${x(estimate.hi)} 2V10" stroke="currentColor" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
      <path d="M${x(value)} 6h.01" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    </svg><b>${number(value,true)}</b></div>`;
  };
  const contributionTitle = l('Aportes a la brecha','Contributions to the gap');
  const fitNote = reweighted
      ? l('Se repondera el primer grupo para que sus características se parezcan a las del segundo. La composición mide el cambio al reponderar.',
        'We reweight the first group to resemble the second. Composition measures the change from reweighting.')
    : l('La composición mide la parte explicada por las características observadas. Las diferencias de coeficientes recogen la parte restante, que también refleja características omitidas y selección.',
        'Composition is the part explained by observed characteristics. Coefficient differences capture the remaining gap, which also reflects omitted characteristics and selection.');
  const errors = l('La última fila recoge el error de especificación en la primera columna y el de reponderación en la segunda.',
                   'The last row shows the specification error in the first column and the reweighting error in the second.');
  const breakdown = !shown ? '' : `<section class="panel gapBreakdown">
    <div class="gapHeader"><h2>${contributionTitle}</h2>
      <button id="gapTable" type="button">${session.table ? l('Ver gráfico','Show chart') : l('Ver tabla con intervalos','Table with intervals')}</button>
    </div>
    <p>${fitNote}</p>
    <table class="gapBlocks" aria-label="${contributionTitle}">
      <thead><tr><th scope="col">${session.table?ci:l('Factor','Factor')}</th>
      ${parts.map(k=>`<th scope="col">${labels[k]}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr><th scope="row">${r.key==='total'?l('Total','Total'):labels[r.key]}</th>
        ${parts.map(k=>`<td>${mark(r[k])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <p class="gapLegend">${session.table ? l('Intervalos del 95 % entre corchetes.','95% intervals in brackets.')
      : l('Cada punto indica un aporte y la línea su intervalo del 95 %. El eje vertical marca cero. Las columnas comparten escala.',
          'Dots show contributions and lines show 95% intervals. The vertical axis marks zero. Both columns use the same scale.')}
    ${reweighted?errors:''}</p>
  </section>`;

  const people = l('Población estimada','Estimated population');
  const exclusions = [
    ['zeroPct',l('Ingreso cero','Zero earnings')],
    ['negativePct',l('Ingreso negativo','Negative earnings')],
    ['missingPct',l('Sin dato de ingreso','Missing earnings')]
  ];
  const summary = [
    ['n',l('Observaciones','Observations')],['psus',l('Conglomerados','Sampling clusters')],
    ['people',people],['meanPEN',l('Media aritmética (S/)','Arithmetic mean (S/)')],
    ['p10','P10 (S/)'],['median',l('Mediana (S/)','Median (S/)')],['p90','P90 (S/)'],
    ...exclusions
  ];
  const support = table([l('Cobertura e ingresos','Coverage and earnings'),...groups[c]],
    summary.map(([key,label])=>[label,...[sample.a,sample.b].map(d=> key.endsWith('Pct')
      ? fmt(d[key],2)+' %' : fmt(d[key],['people','n','psus'].includes(key)?0:2))]));
  const source = l('Cálculos propios con la EPEN 2025 del INEI. Ocupados de 14 años o más de áreas urbanas y rurales.',
                   'Estimates based on INEI’s EPEN 2025. Workers aged 14+ in urban and rural areas.');
  const population = c==='salaried'
    ? l('Incluye empleados, obreros, trabajadores del hogar y aprendices remunerados.',
        'Includes employees, manual workers, domestic workers and paid trainees.')
    : l('Incluye trabajadores independientes.','Includes self-employed workers.');
  const details = [
    l('Las cifras en soles y la población estimada corresponden a ingresos positivos. Los porcentajes de exclusión se calculan sobre todos los ocupados de cada grupo antes de aplicar ese filtro.',
      'The amounts in soles and population estimates cover workers with positive earnings. Exclusion rates use all workers in each group before applying that filter.'),
    l('La brecha resta el valor del segundo grupo al del primero. La descomposición es descriptiva y no identifica discriminación ni efectos causales.',
      'The gap subtracts the second group’s value from the first. This descriptive breakdown cannot establish discrimination or causality.'),
    l('Los controles básicos incluyen edad centrada en 40 años y su cuadrado, educación, residencia urbana, región (Lima y Callao juntos), mes de entrevista y sexo salvo en la comparación por sexo.',
      'Basic controls include age centered at 40 and its square, education, urban residence, region (Lima and Callao combined), interview month and sex unless groups are defined by sex.'),
    ...(x==='sector'?[l('Se añaden cinco industrias del empleo principal según la clasificación de la EPEN. Se distinguen actividades primarias, manufactura, construcción, comercio y servicios.',
                        'We also control for the main job’s industry using EPEN’s five groups of primary activities, manufacturing, construction, trade and services.')]:[]),
    l('Los aportes por categoría se centran con la distribución conjunta de ambos grupos. La constante absorbe el ajuste.',
      'Categorical contributions are centered using the pooled distribution of both groups. The intercept absorbs the adjustment.'),
    mean ? l('Oaxaca–Blinder descompone la diferencia de medias del logaritmo natural. El porcentaje para medias geométricas se obtiene con 100 × (exp(brecha) − 1).',
             'Oaxaca–Blinder decomposes the difference in mean natural logs. The geometric mean percentage is 100 × (exp(gap) − 1).')
    : l('Oaxaca–RIF usa funciones de influencia recentradas de cada grupo. Los rangos restan percentiles del logaritmo del ingreso. El Gini se calcula sobre ingresos en niveles y se muestra en la escala de 0 a 100.',
        'Oaxaca–RIF uses recentered influence functions for each group. Spreads subtract percentiles of log earnings. The Gini uses earnings in levels on a 0–100 scale.'),
    ...(!mean && !gini ? [stability] : []),
    reweighted
      ? l(`La mayor diferencia estandarizada absoluta de medias pasa de ${fmt(diagnostics.maxSmdBefore,3)} a ${fmt(diagnostics.maxSmdAfter,3)} al reponderar. El ${fmt(diagnostics.tailPct,2)} % tiene probabilidad estimada fuera del intervalo de 0.01 a 0.99.`,
          `The largest absolute standardized mean difference changes from ${fmt(diagnostics.maxSmdBefore,3)} to ${fmt(diagnostics.maxSmdAfter,3)} after reweighting. An estimated ${fmt(diagnostics.tailPct,2)}% have probabilities outside the range 0.01 to 0.99.`)
      : l('La referencia estándar ajusta un modelo conjunto con un indicador de grupo.',
          'The standard reference fits a pooled model with a group indicator.'),
    ...(reweighted ? [l(
      `La probabilidad estimada de pertenecer al primer grupo varía entre ${fmt(diagnostics.pMin,4)} y ${fmt(diagnostics.pMax,4)}. Tras reponderarlo, el tamaño efectivo de Kish es ${fmt(diagnostics.effective,0)} y el mayor peso individual representa el ${fmt(100*diagnostics.weightMax,3)} % del total de ese grupo.`,
      `Estimated membership probabilities for the first group range from ${fmt(diagnostics.pMin,4)} to ${fmt(diagnostics.pMax,4)}. After reweighting, its Kish effective sample size is ${fmt(diagnostics.effective,0)}. Its largest individual weight accounts for ${fmt(100*diagnostics.weightMax,3)}% of that group's total weight.`
    )] : []),
    l(`Se usa el factor anual fac300_anual. Los intervalos percentiles del 95 % provienen de ${payload.reps} réplicas bootstrap de conglomerados dentro de estratos. El redondeo puede afectar las sumas.`,
      `Annual weights use fac300_anual. The 95% percentile intervals use ${payload.reps} bootstrap replicates of primary sampling units within strata. Rounding can affect sums.`)
  ];
  const sensitivityPanel = mean ? workTime({extra, c, groups, l, fmt, number, interval, ci,
    open:root.querySelector('#gapHours')?.open, download}) : null;
  root.innerHTML = heading(l('Brechas de ingresos entre grupos','Earnings gaps between groups'),l('Nacional, EPEN','National, EPEN')+' ('+payload.year+')') +
    toolbar + observed + notice + breakdown + notes(source+' '+population, `<div class="gapSupport">${support}</div>`+
      details.map(p=>`<p>${p}</p>`).join('')) + robustness + (sensitivityPanel?.html || '') +
    `<aside class="relatedStudy"><a href="#gender">${l('Empresas y brecha salarial por sexo','Firms and the gender pay gap')} →</a>
    ${l('La Planilla Electrónica permite estudiar cómo se distribuyen hombres y mujeres entre empresas del sector privado formal.',
      'Private payroll records show how men and women are distributed across firms in formal employment.')}</aside>`;
  root.querySelectorAll('.gapTools select, .gapAlternatives select').forEach(el=>el.onchange=()=>{
    session.gaps[el.id] = el.value;
    rerender();
  });
  if (!benchmark) root.querySelector('#gapReset').onclick=()=>{
    Object.assign(session.gaps,{gapMethod:'standard',gapModel:'sector'});
    rerender();
    root.querySelector('#gapContrast').focus({preventScroll:true});
  };
  const toggle = root.querySelector('#gapTable');
  if (toggle) toggle.onclick = () => { session.table = !session.table; rerender(); };
  if (sensitivityPanel) {
    root.querySelector('#gapControlsCSV').onclick = sensitivityPanel.save;
    const tenure = root.querySelector('#gapShowTenure');
    if (tenure) tenure.onclick = () => {
      session.gaps.gapContrast = 'salaried';
      rerender();
      root.querySelector('#gapTenure').focus();
    };
  }
  root.querySelector('#gapCSV').onclick = () => {
    const reference = reweighted ? l('A reponderado hacia B','A reweighted to B')
                                 : l('Modelo conjunto con indicador de grupo','Pooled model with group indicator');
    const header = [l('Fuente','Source'), l('Año','Year'), l('Dominio','Domain'), 'A', 'B',
      l('Medida','Measure'),l('Unidad','Unit'),l('Modelo','Model'),l('Método','Method'),l('Referencia','Reference'),l('Parte','Part'),
      l('Factor','Factor'),l('Estimación','Estimate'),ci+' '+l('inferior','lower'),ci+' '+l('superior','upper'),
      l('Estado','Status'),l('Advertencia','Warning'),people+' A',people+' B',l('Réplicas','Replicates'),
      ...exclusions.flatMap(([,label])=>[label+' A (%)',label+' B (%)']),l('Error estándar','Standard error'),
      'n A','n B',l('Conglomerados A','Sampling clusters A'),l('Conglomerados B','Sampling clusters B')];
    const exportRows = [];
    function append(part, factor, estimate, observed=false) {
      const {value,lo,hi} = estimate;
      exportRows.push(['INEI (EPEN)',payload.year,coverage,...groups[c],measures[s],unit,models[x],estimator+' / '+methods[m],reference,
        part,factor,scale(value),scale(lo),scale(hi),observed?l('Observado','Observed'):status,shown?reason:reason+' '+stability,sample.a.people,sample.b.people,payload.reps,
        ...exclusions.flatMap(([key])=>[sample.a[key],sample.b[key]]),scale(estimate.se),
        sample.a.n,sample.b.n,sample.a.psus,sample.b.psus]);
    }
    append('A',groups[c][0],a,true);
    append('B',groups[c][1],b,true);
    append('A − B',labels.gap,gap,true);
    for (const r of rows) for (const key of parts) {
      const error = key==='composition' ? l('Error de especificación','Specification error') : l('Error de reponderación','Reweighting error');
      const factor = r.key==='total'?'Total':r.key==='errors'?error:labels[r.key];
      append(labels[key],factor,r[key]);
    }
    download(['EPEN',payload.year,c,s,m,x].join('_'),[header,...exportRows]);
  };
}

// The original RIF and reweighting results never enter this paired mean comparison.
function workTime({extra, c, groups, l, fmt, number, interval, ci, open, download}) {
  const {year,reps,contrasts,enaho} = extra;
  const paired = c === 'salaried';
  const title = paired ? l('Horas, experiencia y antigüedad','Hours, experience and tenure')
                       : l('Horas y experiencia potencial','Hours and potential experience');
  const models = {
    reference:l('Referencia antes de las exclusiones','Reference before exclusions'),
    industry:l('Referencia con industria','Industry benchmark'),
    hours:l('Añadir horas','Add hours'),
    experience:l('Sustituir edad por experiencia potencial','Replace age with potential experience'),
    tenure:l('Añadir antigüedad','Add tenure')
  };
  const components = {
    gap:l('Brecha observada','Observed gap'),
    composition:l('Composición','Composition'),
    structure:l('Brecha restante','Remaining gap'),
    delta:l('Cambio de la brecha restante frente a la fila anterior','Change in remaining gap from previous row')
  };
  const pay = {
    EPEN:l('Ingreso mensual positivo del empleo principal','Positive monthly main-job earnings'),
    ENAHO:l('Salario monetario mensual positivo del empleo principal','Positive monthly main-job cash wages')
  };
  const sample = [['EPEN',contrasts[c]]];
  if (paired) sample.push(['ENAHO',enaho]);
  const section = ([survey, result]) => {
    const {full,common,rows} = result;
    const observed = survey==='ENAHO';
    const heading = observed ? l('Antigüedad en la ocupación principal','Time in the main occupation')
                             : groups[c].join(' − ');
    const label = `${heading} (${survey} ${year})`;
    const counts = groups[c].map((group,i)=>fmt(i?common.b:common.a,0)+' '+group.toLowerCase());
    const removed = fmt(full.a + full.b - common.a - common.b,0);
    const comparison = observed ? rows.tenure : rows.hours;
    const before = number((observed ? rows.experience : rows.industry).structure.value);
    const after = number(comparison.structure.value);
    const adjustment = observed ? l('la antigüedad','tenure') : l('las horas trabajadas','hours worked');
    const change = number(comparison.delta.value,true);
    const finding = l(`Al incorporar ${adjustment}, la brecha restante pasa de ${before} a ${after} puntos logarítmicos. El cambio es de ${change} (${ci} ${interval(comparison.delta)}).`,
      `Accounting for ${adjustment} moves the remaining gap from ${before} to ${after} log points. The change is ${change} (${ci} ${interval(comparison.delta)}).`);
    const note = observed
      ? l('Ejercicio independiente para asalariados formales e informales. La ENAHO mide el tiempo en la ocupación principal. Puede abarcar más de un empleador. La definición de ingreso difiere de la EPEN.',
          'Separate exercise for formal and informal employees. ENAHO measures time in the main occupation, which may span several employers. Its earnings definition differs from EPEN’s.')
      : l('La EPEN anual de 2025 permite aproximar la experiencia con la edad y los estudios. Carece de una medida directa de antigüedad.',
          'Annual EPEN 2025 allows us to approximate experience using age and schooling. It lacks a direct measure of tenure.');
    const gap = number(rows.industry.gap.value);
    return `<section class="gapCheck">
      <h2 ${observed?'id="gapTenure" tabindex="-1"':''}>${label}</h2>
      <p>${note}</p><p class="gapFinding">${finding}</p>
      <table class="gapBlocks gapModels" aria-label="${label}">
        <thead><tr><th scope="col">${l('Ajuste acumulado','Successive adjustments')}</th>
          <th scope="col">${components.composition}</th><th scope="col">${components.structure}</th>
        </tr></thead>
        <tbody>${Object.entries(rows).map(([key,row])=>`<tr><th scope="row">${models[key]}</th>
          ${parts.map(k=>`<td><b>${number(row[k].value)}</b><small>${interval(row[k])}</small></td>`).join('')}
        </tr>`).join('')}</tbody>
      </table>
      <p>${pay[survey]}. ${l(`La brecha observada se mantiene en ${gap} puntos logarítmicos. La muestra común incluye ${counts.join(' y ')}. Se excluyen ${removed} casos de la referencia sin todos los controles adicionales.`,
        `The observed gap stays at ${gap} log points. The common sample includes ${counts.join(' and ')}. We exclude ${removed} cases from the reference sample with missing additional controls.`)}</p>
    </section>`;
  };
  const html = `<details id="gapHours" ${open?'open':''}>
    <summary>${title}</summary>
    <div class="gapHeader">
      <strong>${l('Oaxaca–Blinder con pendientes comunes e industria','Oaxaca–Blinder with pooled slopes and industry controls')}</strong>
      <button type="button" id="gapControlsCSV">${l('Descargar ajustes en CSV','Download adjustments as CSV')}</button>
    </div>
    <p>${l('Cada fila mantiene los ajustes de la anterior, salvo el reemplazo de la edad. La brecha restante es la parte que las características observadas dejan sin explicar. Los intervalos del 95 % aparecen entre corchetes.',
      'Each row retains the previous adjustments except when age is replaced. The remaining gap is the part left unexplained by observed characteristics. Brackets show 95% intervals.')}</p>
    ${sample.map(section).join('')}
    ${paired?'':`<div class="gapHeader"><button id="gapShowTenure" type="button">${l('Ver antigüedad entre asalariados en ENAHO','View tenure among employees in ENAHO')}</button></div>`}
    <p>${l('Se usan las horas de la semana previa en la ocupación principal y un indicador de cero horas. La experiencia potencial es la edad menos los años de estudios y seis, con mínimo de cero. Se incluyen términos lineales y cuadráticos para edad, experiencia y, cuando se observa, antigüedad. La jornada y la permanencia pueden depender del salario. Estos ajustes son descriptivos.',
      'We use main-job hours in the previous week and an indicator for zero hours. Potential experience equals age minus years of schooling minus six, with a floor of zero. We use linear and squared terms for age, experience and, where observed, tenure. Pay may itself influence hours and tenure. These adjustments are descriptive.')}</p>
    <p>${l(`Cálculos de Yarpuy con microdatos nacionales del INEI. Factores anuales y ${reps} réplicas por conglomerados dentro de estratos. Los cambios usan las mismas réplicas para cada ajuste de una encuesta.`,
      `Yarpuy estimates from national INEI microdata. Annual weights and ${reps} bootstrap draws of clusters within strata. Changes use the same draws for every model in each survey.`)}</p>
  </details>`;
  const save = () => {
    const records = [[l('Fuente','Source'),l('Año','Year'),l('Ingreso','Earnings'),'A','B','n A','n B',
      l('Ajuste acumulado','Successive adjustments'),l('Componente','Component'),l('Puntos logarítmicos','Log points'),
      ci+' '+l('inferior','lower'),ci+' '+l('superior','upper'),l('Error estándar','Standard error'),l('Réplicas','Replicates'),
      l('Método','Method'),l('Medida','Measure'),l('Peso','Weight'),l('Ámbito','Coverage')]];
    for (const [survey,result] of sample) {
      for (const [key,row] of Object.entries({reference:result.reference,...result.rows})) {
        const n = key==='reference' ? result.full : result.common;
        for (const [part,stat] of Object.entries(row)) {
          records.push([`Yarpuy (INEI, ${survey})`,year,pay[survey],...groups[c],n.a,n.b,models[key],components[part],
            stat.value,stat.lo,stat.hi,stat.se,reps,l('Oaxaca–Blinder con pendientes comunes','Oaxaca–Blinder with pooled slopes'),
            l('Media del logaritmo','Mean log earnings'),survey==='EPEN'?'fac300_anual':'fac500a',l('Perú, 14 años o más','Peru, ages 14+')]);
        }
      }
    }
    download(`Oaxaca_${year}_${c}_${paired?'EPEN_ENAHO':'EPEN'}`,records);
  };
  return {html, save};
}
