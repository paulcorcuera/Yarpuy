// National estimates. The survey files already express rates and gaps in percent.
function mobility(payload, option, l) {
  const selected = option === 'epen' ? 'epen' : 'enaho';
  const panel = payload[selected];
  const years = Object.keys(panel).map(Number).sort((a, b) => a - b);
  // Rows are origins, columns are destinations. 0 formal wage, 1 informal wage, 2 independent.
  const rates = years.map(year => panel[year].quarter.total.rows[1].rates);
  return {
    title: l('Destino de los asalariados informales un año después', 'Where informal employees work one year later'),
    source: `INEI, ${selected.toUpperCase()} ${years[0]}–${years.at(-1) + 1}`,
    options: [{id: 'enaho', label: 'ENAHO'}, {id: 'epen', label: 'EPEN'}],
    selected,
    axis: l('Año de destino', 'Destination year'),
    periods: years.map(year => String(year + 1)),
    series: [
      {name: l('Trabajo independiente', 'Self-employment'), values: rates.map(row => row[2])},
      {name: l('Empleo asalariado formal', 'Formal wage employment'), values: rates.map(row => row[0])}
    ]
  };
}

function informalReturn({followup}, l) {
  const initial = followup[0].linked;
  return {
    title: l('Empleo informal después del paso al empleo formal', 'Informal employment after moving into formal work'),
    source: 'INEI, ENAHO 2007–2025',
    axis: l('Años desde el paso al empleo formal', 'Years since moving into formal employment'),
    periods: followup.map(p => String(p.t)),
    series: [{
      name: l('Empleo informal', 'Informal employment'),
      values: followup.map(p => p.estimate),
      low: followup.map(p => p.lower), high: followup.map(p => p.upper),
      samples: followup.map(p => p.n)
    }],
    retention: {
      name: l('Seguimiento', 'Follow-up'),
      counts: followup.map(p => p.linked), totals: followup.map(() => initial),
      values: followup.map(p => 100 * p.linked / initial)
    },
    note: l('La curva combina los mismos 16 pares de años y pondera los casos con situación laboral conocida (n). El seguimiento indica qué porcentaje de la muestra inicial volvió a tener entrevista, incluso si falta ese dato.',
      'The curve pools the same 16 year pairs and weights observations with known employment status (n). Follow-up shows the share of the original sample interviewed again, even when status is missing.')
  };
}

function contracts(payload, option, l) {
  // A hire is a worker–employer pair absent in the previous month. The stock
  // includes those hires. Keep all modalities in both denominators.
  const years = [...new Set(payload.map(r => r.month.slice(0, 4)))].reverse();
  const selected = years.includes(option) ? option : 'all';
  const rows = selected === 'all' ? payload : payload.filter(r => r.month.startsWith(selected));
  const range = years.at(-1) + '–' + years[0];
  const period = selected === 'all' ? range : selected;
  const share = (name, countLabel, temporary, total) => ({
    name, countLabel,
    counts: rows.map(r => r[temporary]),
    totals: rows.map(r => r[total]),
    values: rows.map(r => 100 * r[temporary] / r[total])
  });
  const feb = rows.find(r => r.month === '2020-02');
  const unknown = feb && (100 * feb.undeterminedHires / feb.hires).toFixed(1);
  return {
    title: l('Proporción de contratos temporales del D. Leg. 728',
      'Share of temporary contracts under Legislative Decree 728'),
    source: l('MTPE, Planilla Electrónica privada ', 'MTPE, private sector electronic payroll ') + period,
    options: [{id: 'all', label: range}, ...years.map(year => ({id: year, label: year}))],
    selected,
    axis: l('Mes', 'Month'),
    periods: rows.map(r => r.month),
    series: [
      share(l('Nuevos contratos', 'New hires'), l('Nuevos contratos temporales', 'Temporary hires'), 'temporaryHires', 'hires'),
      share(l('Total de puestos', 'All jobs'), l('Puestos temporales', 'Temporary jobs'), 'temporaryJobs', 'jobs')
    ],
    extraColumns: [{name: l('Nuevos contratos de tipo no determinado', 'Hires with undetermined contract type'),
      values: rows.map(r => r.undeterminedHires)}],
    note: l('Los totales incluyen los contratos sin modalidad determinada.',
      'The totals include contracts of undetermined type.') +
      (feb ? l(` En febrero de 2020, estos representaron el ${unknown.replace('.', ',')} % de los nuevos contratos.`,
        ` These accounted for ${unknown}% of hires in February 2020.`) : '')
  };
}

function poverty(payload, l) {
  const periods = payload.years.map(String);
  const rows = periods.map(year => payload.data['00'].total[year].informal);
  return {
    title: l('Pobreza e informalidad entre los ocupados', 'Poverty and informality among workers'),
    source: `INEI, ENAHO ${periods[0]}–${periods.at(-1)}`,
    axis: l('Año', 'Year'),
    periods,
    series: [
      {name: l('Informalidad entre ocupados de hogares pobres', 'Informality among workers in poor households'), values: rows.map(row => row.poorMix)},
      {name: l('Pobreza entre ocupados informales', 'Poverty among informal workers'), values: rows.map(row => row.poorRate)}
    ]
  };
}

function age(payload, option, l) {
  const years = Object.keys(payload.data).sort().reverse();
  const selected = years.includes(option) ? option : years[0];
  const rows = payload.data[selected]['00'].total.all;
  // Start at 15 because the estimate for self-employment at 14 is flagged in every year.
  const bands = [...Array.from({length: 10}, (_, i) => `${15 + 5 * i}-${19 + 5 * i}`), '65+'];
  const employed = payload.states.filter(state => !['unemployed', 'inactive'].includes(state));
  const totals = bands.map(band => employed.reduce((sum, state) => sum + rows[band].people[payload.states.indexOf(state)], 0));
  const shares = state => bands.map((band, i) => 100 * rows[band].people[payload.states.indexOf(state)] / totals[i]);
  return {
    title: l('Porcentaje de los ocupados de cada edad', 'Share of workers in each age group'),
    source: `INEI, ENAHO ${selected}`,
    options: years.map(year => ({id: year, label: year})),
    selected,
    axis: l('Edad en años', 'Age in years'),
    periods: bands.map(band => band.replace('-', '–')),
    series: [
      {name: l('Asalariados informales', 'Informal employees'), values: shares('informal')},
      {name: l('Independientes', 'Self-employed workers'), values: shares('independent')}
    ]
  };
}

function underemployment(payload, option, l) {
  const selected = option === 'formal' ? 'formal' : 'informal';
  const periods = payload.years.map(String);
  const rows = periods.map(year => payload.data['00'].total[year][selected]);
  return {
    title: selected === 'formal'
      ? l('Subempleo entre los ocupados formales', 'Underemployment among formal workers')
      : l('Subempleo entre los ocupados informales', 'Underemployment among informal workers'),
    source: `INEI, EPEN ${periods[0]}–${periods.at(-1)}`,
    options: [
      {id: 'informal', label: l('Informales', 'Informal workers')},
      {id: 'formal', label: l('Formales', 'Formal workers')}
    ],
    selected,
    axis: l('Año', 'Year'),
    periods,
    series: [
      {name: l('Por ingresos', 'Income-related'), values: rows.map(row => row.income.rate)},
      {name: l('Por horas', 'Time-related'), values: rows.map(row => row.hours.rate)}
    ]
  };
}

function earnings(payload, l) {
  const periods = ['ENAHO', 'EPEN'];
  const models = periods.map(survey => payload[survey.toLowerCase()]['2024'].quarter.total.profiles.wageIF.model);
  return {
    title: l('Brecha de ingresos en 2024 según el destino laboral en 2025', '2024 earnings gap by employment status in 2025'),
    source: l('INEI, ENAHO y EPEN 2024–2025', 'INEI, ENAHO and EPEN 2024–2025'),
    axis: l('Encuesta', 'Survey'),
    periods,
    series: [
      {
        name: l('Brecha ajustada', 'Adjusted gap'),
        values: models.map(model => model.adjusted),
        low: models.map(model => model.low),
        high: models.map(model => model.high)
      },
      {name: l('Brecha sin ajustar', 'Unadjusted gap'), values: models.map(model => model.raw)}
    ]
  };
}

// These charts share one definition of the labels, values, filters and downloads.
function chooser(label, requested, choices) {
  const items = choices.map(v=>typeof v==='string'?[v,v]:v);
  return {label,items,value:items.find(([key])=>key===requested)?.[0] ?? items[0][0]};
}
function barModel(fields, axis, periods, columns, main, other, details) {
  const bars = periods.map((name,i)=>({name,value:columns[main].values[i],other:columns[other]?.values[i]}));
  return {fields,selected:fields.map(f=>f.value).join('/'),axis,periods,columns,bars,main,other,...details};
}
const column = (name,type,values)=>({name,type,values});
const countText = (v,l)=>Math.round(v).toLocaleString('en-US').replaceAll(',',l(' ', ','));

function temporaryOutcomes(payload, option='', l) {
  const [key,view]=option.split('/');
  const month=new Intl.DateTimeFormat(l('es-PE','en'),{month:'short',timeZone:'UTC'});
  const label=k=>month.format(new Date(k+'-01T00:00:00Z')).replace('.','')+' '+k.slice(0,4)+' → '+(+k.slice(0,4)+1);
  const period=chooser(l('Inicio','Start'),key,payload.periods.slice().reverse().map(p=>[p,label(p)]));
  const detail=chooser(l('Destinos','Outcomes'),view,[
    ['firm',l('Por empresa','By employer')],['contract',l('Por contrato','By contract')]]);
  const start=payload.data['00'][period.value], base=start.total.T;
  const count=code=>start.T[payload.destinations.indexOf(code)];
  const groups=detail.value==='firm'?[
    [l('Temporal, misma empresa','Temporary, same employer'),count('T_mismo'),'temporary'],
    [l('Temporal, otra empresa','Temporary, new employer'),count('T_otro'),'temporary'],
    [l('Indefinido, misma empresa','Permanent, same employer'),count('P_mismo'),'permanent'],
    [l('Indefinido, otra empresa','Permanent, new employer'),count('P_otro'),'permanent']
  ]:[
    [l('Temporal','Temporary'),count('T_mismo')+count('T_otro'),'temporary'],
    [l('Indefinido','Permanent'),count('P_mismo')+count('P_otro'),'permanent']
  ];
  groups.push([l('Fuera de la planilla privada','Off the private payroll'),count('sin_planilla'),'outside'],
    [l('Otra modalidad o sin determinar','Other or undetermined'),count('otro_o_incierto'),'other']);
  const n=groups.map(g=>g[1]);
  return barModel([period,detail],l('Un año después','One year later'),groups.map(g=>g[0]),[
    column(l('Porcentaje','Percent'),'pct',n.map(x=>100*x/base)),
    column(l('Personas','People'),'count',n),
    column(l('Temporales al inicio','Initially temporary'),'count',groups.map(()=>base))
  ],0,1,{
    title:l('Destino a doce meses de quienes tenían contrato temporal','Where temporary employees were twelve months later'),
    tones:groups.map(g=>g[2]),source:l('MTPE — Planilla privada — ','MTPE — Private payroll — ')+label(period.value),
    note:l('Base de '+countText(base,l)+' personas con contrato temporal en su puesto principal. Se compara el mismo mes de dos años consecutivos.',
      'Based on '+countText(base,l)+' people whose main job was temporary. The comparison uses the same month of consecutive years.')
  });
}

function byWorkplaceSize(payload,option='',l) {
  const [s,y,a,m]=option.split('/');
  const survey=chooser(l('Encuesta','Survey'),s,[['epen','EPEN'],['enaho','ENAHO'],['private',l('EPEN privada 2025','EPEN private 2025')]]);
  const priv=survey.value==='private',data=payload.data[priv?'epen':survey.value];
  const year=chooser(l('Año','Year'),y,priv?['2025']:Object.keys(data).sort().reverse());
  const areas=[['total',l('Nacional','National')],['urban',l('Urbano','Urban')]];
  const area=chooser(l('Ámbito','Area'),a,priv?areas.slice(0,1):areas);
  const measure=chooser(l('Barras','Bars'),m,[['rate',l('Tasa','Rate')],['people',l('Personas','People')]]);
  const all=priv?payload.private2025:data[year.value][area.value];
  const periods=payload.bands.filter((_,i)=>all[i]!=null), rows=all.filter(Boolean);
  const missing=priv?null:payload.omitted[survey.value][year.value][area.value];
  const pct=l('Tasa informal','Informality'),count=l('Informales','Informal employees');
  const columns=[column(pct,'pct',rows.map(r=>r.rate)),column(count,'count',rows.map(r=>r.people)),
    column(l('Asalariados','Employees'),'count',rows.map(r=>r.salaried))];
  for(const [key,title,type] of [['rate',pct,'pct'],['people',count,'count']]){
    for(const [limit,name] of [['Low',l('inferior','lower')],['High',l('superior','upper')]])
      columns.push(column(title+l(' — IC 95 % ',' — 95% CI ')+name,type,rows.map(r=>r[key+limit])));
  }
  columns.push(column(l('Muestra','Sample'),'count',rows.map(r=>r.n)));
  const rate=measure.value==='rate';
  const scope=area.value==='total'?l('Perú','Peru'):l('Perú urbano','Urban Peru');
  let note=priv ? l('Asalariados privados de la EPEN, sin trabajadores del hogar ni practicantes. No hay casos en el tramo de una persona.',
    'Private employees in EPEN, excluding domestic workers and interns. There are no observations in the one-person group.') :
    l('Se incluyen los sectores público y privado y el trabajo del hogar. El tamaño declarado incluye al entrevistado.',
      'Includes public and private employees and domestic workers. Reported size includes the respondent.');
  if(missing?.salaried>0)note+=l(' Sin tramo asignable hay '+countText(missing.salaried,l)+' asalariados.',
    ' Size could not be assigned for '+countText(missing.salaried,l)+' employees.');
  if(rows.some(r=>r.flag))note+=l(' * Estimación referencial.',' * Interpret with caution.');
  return barModel([survey,year,area,measure],l('Personas en la unidad de trabajo','People at workplace'),periods,columns,rate?0:1,rate?1:0,{
    title:l('Empleo asalariado informal por tamaño de la unidad de trabajo','Informal wage employment by workplace size'),
    source:'INEI — '+(priv?l('EPEN privada','EPEN private'):survey.value.toUpperCase())+' — '+scope+' — '+year.value,
    flags:rows.map(r=>!!r.flag),ceiling:rate?100:undefined,note
  });
}

function jobCreation(payload,option='',l) {
  const [y,m]=option.split('/');
  const year=chooser(l('Año','Year'),y,payload.years.slice().reverse().map(String));
  const modes=[['net',l('Saldo neto','Net change')],['created',l('Creación bruta','Gross creation')],
    ['destroyed',l('Destrucción bruta','Gross destruction')],['stockChange',l('Cambio entre diciembres','December to December')]];
  const measure=chooser(l('Medida','Measure'),m,modes);
  const d=payload.data[year.value],end=+year.value;
  const columns=[...modes,['reclassified',l('Reclasificación','Reclassification')]]
    .map(([key,name])=>column(name,['net','stockChange','reclassified'].includes(key)?'signed':'count',d[key]));
  const main=modes.findIndex(([key])=>key===measure.value);
  const total=columns[main].values.reduce((a,b)=>a+b,0);
  const titles=[
    l('Creación neta de puestos por tamaño inicial','Net jobs created by initial firm size'),
    l('Puestos creados por tamaño inicial','Jobs created by initial firm size'),
    l('Puestos destruidos por tamaño inicial','Jobs destroyed by initial firm size'),
    l('Cambio en los puestos de cada tramo entre diciembres','December-to-December change in jobs in each size group')
  ];
  const explanation=[
    l('Creación menos destrucción. Cada cambio mensual se atribuye al tamaño inicial de la empresa.','Creation less destruction. Each monthly change is assigned to the firm’s initial size.'),
    l('Suma de los aumentos mensuales de puestos en empresas nuevas o en expansión.','Sum of monthly job gains at new or expanding firms.'),
    l('Suma de las reducciones mensuales de puestos en empresas que se contraen o salen.','Sum of monthly job losses at shrinking or exiting firms.'),
    l('Incluye la reclasificación de los puestos de empresas que cambian de tramo.','Includes reclassification of jobs at firms that change size groups.')
  ];
  return barModel([year,measure],l('Puestos por empresa','Jobs per firm'),payload.bands,columns,main,null,{
    title:titles[main],tones:columns[main].values.map(v=>v<0||main===2?'loss':'gain'),
    source:l('MTPE — Planilla privada — dic. ','MTPE — Private payroll — Dec ')+(end-1)+l(' a dic. ',' to Dec ')+end,
    note:l('Total nacional de ','National total of ')+countText(total,l)+l(' puestos. ',' jobs. ')+explanation[main]
  });
}

function pensionGap(payload,option='',l) {
  const [y,a]=option.split('/');
  const year=chooser(l('Año','Year'),y,payload.years.slice().reverse().map(String));
  const area=chooser(l('Ámbito','Area'),a,[['total',l('Nacional','National')],
    ['urban',l('Urbano','Urban')],['rural',l('Rural','Rural')]]);
  const rows=['baseline','fietz'].map(rule=>payload.data[rule][area.value][year.value].all);
  // The same noncontributors form the entire denominator under each rule.
  const shares=rows.map(({mandatedNo:m,exemptNo:e})=>100*m.estimate/(m.estimate+e.estimate));
  const gap=100-rows[0].contributes.estimate;
  const total=Math.round(rows[0].contributes.base*gap/100);
  const required=rows.map(r=>Math.round(r.mandatedNo.base*r.mandatedNo.estimate/100));
  const columns=[
    column(l('Incumplimiento','Noncompliance'),'pct',shares),
    column(l('Sin obligación','Outside the mandate'),'pct',shares.map(v=>100-v)),
    column(l('Obligados sin aporte','Mandated noncontributors'),'count',required),
    column(l('No obligados sin aporte','Noncontributors outside the mandate'),'count',required.map(n=>total-n)),
    column(l('Total sin aporte','All noncontributors'),'count',rows.map(()=>total))
  ];
  const scope=area.items.find(([key])=>key===area.value)[1];
  return barModel([year,area],l('Criterio de obligación','Mandate definition'),
    [l('Todos los asalariados','All employees'),'Fietz et al.'],columns,0,1,{
      split:true,gap,total,
      title:l('De quienes no aportaron a pensiones, ¿cuántos estaban obligados a hacerlo?',
        'How many noncontributors were required to contribute?'),
      source:'INEI — ENAHO — '+scope+' — '+year.value,
      note:l('Cada barra representa al mismo grupo de trabajadores sin aporte reciente. Se omite 2020 por falta de fechas de aporte.',
        'Both bars represent the same workers without a recent contribution. Missing contribution dates prevent an estimate for 2020.')
    });
}

export function factChart(id, option, payload, l) {
  const base = {unit: '%', digits: 1, options: [], selected: ''};
  switch (id) {
    case 'movilidad': return {...base, ...mobility(payload, option, l)};
    case 'retorno': return {...base, ...informalReturn(payload, l)};
    case 'contratos': return {...base, ...contracts(payload, option, l)};
    case 'pobreza': return {...base, ...poverty(payload, l)};
    case 'edad': return {...base, ...age(payload, option, l)};
    case 'subempleo': return {...base, ...underemployment(payload, option, l)};
    case 'ingresos': return {...base, ...earnings(payload, l)};
    case 'temporales': return temporaryOutcomes(payload, option, l);
    case 'tamano': return byWorkplaceSize(payload, option, l);
    case 'creacion': return jobCreation(payload, option, l);
    case 'pensiones': return pensionGap(payload, option, l);
    default: throw new Error(l('Hecho desconocido', 'Unknown fact') + ' ' + id);
  }
}
