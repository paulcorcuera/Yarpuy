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
      {name: l('Informalidad entre ocupados pobres', 'Informality among poor workers'), values: rows.map(row => row.poorMix)},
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

export function factChart(id, option, payload, l) {
  const base = {unit: '%', digits: 1, options: [], selected: ''};
  switch (id) {
    case 'movilidad': return {...base, ...mobility(payload, option, l)};
    case 'contratos': return {...base, ...contracts(payload, option, l)};
    case 'pobreza': return {...base, ...poverty(payload, l)};
    case 'edad': return {...base, ...age(payload, option, l)};
    case 'subempleo': return {...base, ...underemployment(payload, option, l)};
    case 'ingresos': return {...base, ...earnings(payload, l)};
    default: throw new Error(l('Hecho desconocido', 'Unknown fact') + ' ' + id);
  }
}
