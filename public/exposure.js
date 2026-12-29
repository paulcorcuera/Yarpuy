import {copy,inlineCopy} from './pageCopy.js';
import {finding} from './market.js';
import {labels} from './labels.js';
// Only aggregate ratios, firm means and counts reach the browser.
const selection = {
  rmvEvent: '2025-01', rmvWindow: 'calendar', rmvRegion: '00',
  rmvMetric: 'bill', rmvRanking: 'bill', rule: 'benchmark', rmvIndustry: 'all', rmvStat: 'mean'
};
let view = 'mapa';

export function exposurePanel({root, payload, shapes, regionName, l, fmt, controls,
                              table, download, heading, notes, rerender}) {
  // Only the first render reads the route. Later changes come from the controls.
  if (!root.querySelector('#rmvEvent')) {
    const [,place,event,variant,measure,ranking,format,rule,filter] = location.hash.split('/');
    selection.rule = rule === 'between' ? 'between' : 'benchmark';
    if (place === '00' || Object.hasOwn(shapes, place)) selection.rmvRegion = place;
    if (payload.events.some(e => e.effective === event)) {
      selection.rmvEvent = event;
      selection.rmvWindow = payload.events.some(e => e.effective === event && e.variant === variant)
        ? variant : 'calendar';
    }
    if (['bill','below'].includes(measure)) selection.rmvMetric = measure;
    if (['bill','below'].includes(ranking)) selection.rmvRanking = ranking;
    view = ['tabla','tamano','detalle','sector','cruce','cruce10','perfiles'].includes(format) ? format : 'mapa';
    selection.rmvIndustry = ['tamano','detalle'].includes(view) && filter ? filter : 'all';
    selection.rmvStat = ['pooled','exposed'].includes(filter) ? filter : 'mean';
  }
  const {rmvEvent: date, rmvRegion: code, rmvMetric: metric, rmvRanking: rank} = selection;
  const alternatives = payload.events.filter(e => e.effective === date);
  const event = alternatives.find(e => e.variant === selection.rmvWindow) || alternatives[0];
  const {months} = event;
  const between = selection.rule === 'between';
  const regions = between ? event.between : event.regions;
  const sizeMode = view === 'tamano' || view === 'detalle';
  const crossMode = view === 'cruce' || view === 'cruce10';
  const sectorMode = view === 'sector';
  const sectors = event.bySector[code];
  const selected = sizeMode && sectors.find(s => s.id === selection.rmvIndustry);
  const unavailable = sizeMode && !selected && selection.rmvIndustry !== 'all';
  if (unavailable) selection.rmvIndustry = 'all';
  const sizes = selected || event.bySize[code];
  const benchmark = selected ? selected.all.benchmark : event.regions[code];
  const sensitivity = selected ? selected.all.between : event.between[code];
  if (view === 'detalle' && !sizes.detail.length) view = 'tamano';
  const split = view === 'detalle' || view === 'cruce10';
  const path = ['#exposure',code,date,event.variant,metric,rank,view];
  const filter = selected ? selected.id : crossMode && selection.rmvStat !== 'mean' ? selection.rmvStat : '';
  if (between || filter) path.push(selection.rule);
  if (filter) path.push(filter);
  history.replaceState(null, '', path.join('/'));
  const local = regions[code], national = regions['00'];
  const codes = Object.keys(shapes).sort((a,b) => regionName(a).localeCompare(regionName(b),'es'));
  const territories = ['00', ...codes];
  const ranked = codes.slice().sort((a,b) => regions[b][metric] - regions[a][metric]);
  const locale = l('es-PE','en-US');
  const month = (ym, length) => new Intl.DateTimeFormat(locale, {month:length, timeZone:'UTC'})
    .format(new Date(ym + '-01T00:00:00Z')).replace(/\.$/, '');
  const period = m => month(m[0], 'short') + '–' + month(m[2], 'short') + ' ' + m[2].slice(0,4);
  const year = months[0].slice(0,4);
  const place = regionName(code);
  const sectorTitle = l('Sector económico','Industry');
  const extraLabels = {
    domestic:l('Hogares con servicio doméstico','Households employing domestic staff'),
    unclassified:l('Sector no determinado','Unclassified industry'),
    grouped:l('Sectores agrupados','Grouped industries')
  };
  const sectorLabel = id => extraLabels[id] || l(...labels[id]);
  const scope = selected ? sectorLabel(selected.id) + ', ' + place : place;
  const sectorList = sectors.slice().sort((a,b) => sectorLabel(a.id).localeCompare(sectorLabel(b.id),locale));
  const sectorMenu = Object.fromEntries([['all',l('Todos los sectores','All industries')],
    ...sectorList.map(s => [s.id,sectorLabel(s.id)])]);
  const ordered = k => sectors.slice().sort((a,b) => b.all[selection.rule][k] - a.all[selection.rule][k]);
  const number = n => fmt(n,0);
  const percent = n => fmt(n,2) + ' %';
  const points = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n),2) + l(' p.p.', ' pp');
  const old = 'S/ ' + number(event.old), next = 'S/ ' + number(event.new);
  const minimum = old + ' → ' + next;
  const rules = {benchmark:l('Referencia','Benchmark'), between:l('Sensibilidad','Sensitivity')};
  const pay = l('pago','pay');
  const conditions = {benchmark:`0 < ${pay} < ${next}`, between:`${old} ≤ ${pay} < ${next}`};
  const payroll = l('Planilla Electrónica','Electronic payroll');
  const measures = {
    bill: l('Aumento del costo salarial','Wage cost increase'),
    below: l('Puestos-mes expuestos','Exposed job-months')
  };
  const title = metric === 'bill'
    ? l('Aumento simulado del costo salarial por empresa','Simulated increase in wage costs per firm')
    : l('Porcentaje de puestos-mes expuestos por empresa','Share of exposed job-months per firm');
  const other = metric === 'bill' ? 'below' : 'bill';
  const billLabel = l('Aumento simulado del costo salarial','Simulated increase in wage costs');
  const jobs = l('Puestos-mes con remuneración','Job-months with reported pay');
  const firms = l('Empresas','Firms');
  const territory = l('Territorio','Territory');
  const noPart = l('Sin contratos a tiempo parcial','Excluding part-time contracts');
  const csv = l('Descargar CSV','Download CSV');
  const events = {'2025-01':l('Enero de 2025','January 2025'), '2022-05':l('Mayo de 2022','May 2022')};
  const windowChoice = alternatives.length > 1
    ? controls('rmvWindow',l('Periodo previo','Prior period'),
        Object.fromEntries(alternatives.map(e => [e.variant, period(e.months)])), event.variant)
    : '';
  const toolbar = `<div class="tools rmvTools">
    ${controls('rmvEvent',l('Aumento de la RMV','Minimum wage increase'), events, date)}
    ${windowChoice}
    ${controls('rmvRegion',territory,Object.fromEntries(territories.map(c => [c,regionName(c)])), code)}
    ${controls('rmvMetric',l('Indicador','Indicator'),measures, metric)}
    ${sizeMode ? controls('rmvIndustry',sectorTitle,sectorMenu,selection.rmvIndustry) : ''}
    <button data-rmv="csv">${csv}</button>
  </div>`;
  // Match the active sector and the weighting scheme of the industry × size matrix.
  const focus = selected ? {...selected.all,...selected.all[selection.rule]} : local;
  const aggregation = crossMode ? selection.rmvStat : 'mean';
  const suffix = {mean:'',pooled:'Pooled',exposed:'Exposed'}[aggregation];
  const average = aggregation==='pooled'?l('Total agregado','Pooled rate'):
    aggregation==='exposed'?l('Media entre empresas expuestas','Mean among exposed firms'):l('Media por empresa','Average per firm');
  function exposureFinding(){
    const value=percent(focus[metric+suffix]);
    const limit = between ? l(`desde ${old} hasta menos de ${next}`,`from ${old} up to but excluding ${next}`)
      : l(`positivos menores de ${next}`,`above zero and below ${next}`);
    const count=number(aggregation==='exposed'?focus.exposedFirms:focus.firms);
    const pooled=aggregation==='pooled';
    const what=metric==='bill'
      ? l(`es el aumento ${pooled?'de la planilla total':'medio de la planilla por empresa'} si los pagos ${limit} se ajustaran ${between?'a '+next:'a ese monto'}.`,
          `is the ${pooled?'overall wage bill increase':'average increase in each firm’s wage bill'} if pay ${limit} were raised to ${between?next:'that threshold'}.`)
      : l(`es la proporción ${pooled?'agregada':'media por empresa'} de puestos-mes con pagos ${limit} entre los que tienen pago positivo.`,
          `is the ${pooled?'pooled share':'average firm share'} of paid job-months with pay ${limit}.`);
    const alternative=pooled?focus[metric]:focus[metric+'Pooled'];
    const contrast=pooled?l(`La media por empresa es ${percent(alternative)}.`,`The average per firm is ${percent(alternative)}.`):
      l(`Al sumar todas las empresas, la tasa es ${percent(alternative)}.`,`Pooling all firms gives ${percent(alternative)}.`);
    return finding(l,`${what} <strong>${contrast}</strong>
      <small>${scope}, ${count} ${aggregation==='exposed'?l('empresas expuestas','exposed firms'):firms.toLowerCase()}, ${period(months)}. ${l('Simulación con empleo fijo.','Simulation holding employment fixed.')}</small>`,value);
  }
  const modeButton = (id, target, label) =>
    `<button id="${id}" data-rmv="${target}" aria-pressed="${target === 'tamano' ? sizeMode : target === 'cruce' ? crossMode : view === target}">${label}</button>`;
  const views = `<div class="rmvActions viewSwitch" role="group" aria-label="${l('Vista de exposición','Exposure view')}">
    ${modeButton('rmvMap','mapa',l('Mapa','Map'))}
    ${modeButton('rmvView','tabla',l('Tabla regional','Regional table'))}
    ${modeButton('rmvSize','tamano',l('Por tamaño','By firm size'))}
    ${modeButton('rmvSector','sector',l('Por sector','By industry'))}
    ${modeButton('rmvCross','cruce',l('Sector × tamaño','Industry × size'))}
    ${modeButton('rmvProfiles','perfiles',l('Perfiles de empresas','Firm profiles'))}
  </div>`;

  function ruleChoice() {
    const button = (rule, data) => `<button type="button" id="rmv-${rule}" data-rmv="${rule}"
      aria-pressed="${rule === selection.rule}">
      <span>${rules[rule]}<small>${conditions[rule].replaceAll('<','&lt;')}</small></span>
      <b>${percent(data[metric+suffix])}</b></button>`;
    return `<section class="rmvRule">
      <h2>${average} (${scope})</h2>
      <div role="group" aria-label="${l('Criterio de exposición','Exposure definition')}">
        ${button('benchmark',benchmark)}${button('between',sensitivity)}
        <div class="rmvDelta"><span>${l('Cambio','Change')}</span><b>${points(sensitivity[metric+suffix]-benchmark[metric+suffix])}</b></div>
      </div>
    </section>`;
  }

  const map = window.departmentMap({
    shapes, code, regionName, root, l, title,
    colors:['#dfefeb','#b1dfd0','#6cbfb2','#339397','#176477','#103b5e'],
    edges: metric === 'bill' ? (between ? [4.5,5,5.5,6,6.5] : [7,8,9,11,14]) : [60,65,70,75,80],
    get: c => regions[c][metric], format: percent,
    scaleLabel: rules[selection.rule] + l(' (% medio por empresa)',' (mean % per firm)')
  });

  function mapView() {
    const high = ranked[0], low = ranked.at(-1);
    const comparison = code === '00' ? `
      <div>${l('Mayor','Highest')} (${regionName(high)})<b>${percent(regions[high][metric])}</b></div>
      <div>${l('Menor','Lowest')} (${regionName(low)})<b>${percent(regions[low][metric])}</b></div>` : `
      <div>${regionName('00')}<b>${percent(national[metric])}</b></div>
      <div>${l('Diferencia','Difference')}<b>${points(local[metric] - national[metric])}</b></div>`;
    return `<div class="atlasGrid">
      <div class="panel carto"><h2>${title}</h2>${map.drawing()}${map.legend()}</div>
      <div id="preview">
        <section class="panel lead">
          <div><h2>${place}</h2><p class="rmvChange">${minimum}</p>
          <div class="big">${number(local.exposedFirms)}</div><p>${l('empresas con algún pago expuesto','firms with at least one exposed payment')}</p>
          <p class="rmvBasis">${l(
            `El promedio incluye a las empresas sin exposición con 0 %. Entre las expuestas llega a <b>${percent(local[metric + 'Exposed'])}</b>.`,
            `Firms without exposure enter the average at 0%. Among exposed firms the average is <b>${percent(local[metric + 'Exposed'])}</b>.`)}</p></div>
          <div class="previewGap">${comparison}
            <div>${other === 'bill' ? billLabel : measures.below}<b>${percent(local[other])}</b></div>
            <div>${l('Todas las empresas','All firms')}<b>${number(local.firms)}</b></div>
          </div>
          <button class="profileLink" data-rmv="focus">${l('Ver perfil de empresas','View firm profiles')} →</button>
        </section>
        <section class="panel rmvSensitivity">
          <h2>${noPart}</h2>
          <dl>${[metric,other,'firms'].map(k => `
            <div><dt>${measures[k] || firms}</dt><dd>${k === 'firms' ? number(local.firmsNoPart) : percent(local[k+'NoPart'])}</dd></div>`).join('')}
          </dl>
        </section>
      </div>
    </div>`;
  }

  function tableView() {
    const short = {bill:l('Alza del costo salarial','Wage cost increase'), below:l('Expuestos','Exposed')};
    const variant = (full,compact) => '<span class=rmvWide>' + full +
      '</span><span class=rmvSmall>' + compact + '</span>';
    const headers = [variant(territory, l('Contratos','Contracts')), firms,
      ...[metric,other].map(k => variant(measures[k],short[k])),
      ...[firms,measures[metric],measures[other]].map(label => label + '<small>' + noPart + '</small>')];
    const rows = ['00', ...ranked].map(c => {
      const record = regions[c];
      const name = `<button data-rmv-place="${c}">${regionName(c)}</button>
        <span class="rmvSmall">${l('Todos','All')}</span>
        <span class="rmvSmall">${l('Sin tiempo parcial','Excl. part-time')}</span>`;
      return [name, number(record.firms),
        '<b>' + percent(record[metric]) + '</b>', percent(record[other]),
        number(record.firmsNoPart), percent(record[metric+'NoPart']), percent(record[other+'NoPart'])];
    });
    return `<section class="statistics rmvSummary"><h2>${l('Exposición media por empresa','Average exposure per firm')} (${minimum})</h2>
      ${table(headers,rows)}</section>`;
  }

  const sizeLabel = ({lower,upper}) => {
    if (!lower && !upper) return l('Todos los tamaños','All sizes');
    if (!lower) return upper === 1 ? '1' : '1–' + upper;
    if (!upper) return l('Más de ','Over ') + lower;
    return l(`Más de ${lower} a ${upper}`, `Over ${lower} to ${upper}`);
  };
  const sizeRows = group => split && group.detail.length
    ? [...group.detail, ...group.bands.slice(1)] : group.bands;
  const sizeUnit = l('Puestos por mes activo','Jobs per active month');

  const sectorButton = s => `<button class="rmvSectorLink" data-sector-id="${s.id}"
    aria-label="${l('Ver por tamaño','View by size')}, ${sectorLabel(s.id)}">${sectorLabel(s.id)}<span aria-hidden="true">&nbsp;›</span></button>`;
  const splitButton = () => `<button id="rmvSplit" data-rmv="split" aria-pressed="${split}">${split ?
      l('Agrupar de 1 a 10 puestos','Combine 1–10 jobs') : l('Desglosar de 1 a 10 puestos','Split 1–10 jobs')}</button>`;
  const sectorNote = () => {
    const grouped = sectors.find(s => s.id === 'grouped');
    const members = grouped?.members.map(sectorLabel).join(', ');
    return `<p class="precision">${l('El sector es el más frecuente entre los puestos-mes de la empresa durante el periodo previo.',
      'Industry is the most frequent activity across the firm’s job-months in the prior period.')}
      ${grouped && (!selected || selected === grouped) ? l(
        `Para conservar al menos 30 empresas expuestas por grupo, «Sectores agrupados» reúne ${members}.`,
        `The grouped row retains at least 30 exposed firms per group under both definitions and contract samples. It includes ${members}.`) : ''}</p>`;
  };

  function breakdownView() {
    const rows = sectorMode ? ordered(metric) : sizeRows(sizes);
    const current = selected ? {...selected.all,...selected.all[selection.rule]} : local;
    const unit = sectorMode ? sectorTitle : sizeUnit;
    const groupName = sectorMode ? l('sector','industry') : l('tramo','size group');
    const isPay = metric === 'bill', pooled = metric + 'Pooled';
    const avg = l('Media por empresa','Firm mean'), aggregate = l('Agregado','Pooled');
    const weightLabel = isPay ? l('Costo salarial previo','Prior wage costs') : l('Puestos-mes','Job-months');
    const weight = v => isPay ? v.payShare : 100 * v.jobs / current.jobs;
    const share = v => 100 * v.firms / current.firms;
    const reweighted = rows.reduce((sum, {all}) => sum + weight(all) * all[selection.rule][metric] / 100, 0);
    const first = (sectorMode ? rows[0] : sizes.bands[0]).all;
    const firstRate = first[selection.rule];
    const pp = n => fmt(n,2) + l(' p.p.',' pp');
    const meanContribution = pp(share(first)*firstRate[metric]/100);
    const poolContribution = pp(weight(first)*firstRate[pooled]/100);
    const explanation = isPay
      ? l(`Si cada empresa pesa lo mismo, el aumento medio es <b>${percent(current.bill)}</b>. Al dar a cada empresa el peso de su costo salarial previo, el aumento agregado es <b>${percent(current.billPooled)}</b>.`,
          `Giving each firm equal weight yields a mean increase of <b>${percent(current.bill)}</b>. Weighting each firm by its previous wage costs yields a pooled increase of <b>${percent(current.billPooled)}</b>.`)
      : l(`Si cada empresa pesa lo mismo, la exposición media es <b>${percent(current.below)}</b>. Si cada puesto-mes con pago positivo pesa lo mismo, la proporción expuesta es <b>${percent(current.belowPooled)}</b>.`,
          `Giving each firm equal weight yields a mean exposure of <b>${percent(current.below)}</b>. Giving each paid job-month equal weight yields an exposed share of <b>${percent(current.belowPooled)}</b>.`);
    const contribution = s => weight(s.all) * s.all[selection.rule][pooled] / 100;
    const leader = sectorMode && rows.reduce((a,b) => contribution(a) >= contribution(b) ? a : b);
    const firstGroup = sectorMode
      ? l(`En ${sectorLabel(rows[0].id)}, la media es <b>${percent(firstRate[metric])}</b> y el agregado es <b>${percent(firstRate[pooled])}</b>. ${sectorLabel(leader.id)} aporta más al agregado que cualquier otro grupo (<b>${pp(contribution(leader))}</b>). Selecciona un sector para ver sus resultados por tamaño.`,
          `In ${sectorLabel(rows[0].id)}, the firm mean is <b>${percent(firstRate[metric])}</b> and the pooled rate is <b>${percent(firstRate[pooled])}</b>. ${sectorLabel(leader.id)} makes the largest contribution to the pooled result (<b>${pp(contribution(leader))}</b>). Select an industry to see its breakdown by size.`)
      : !sizes.bands[0].upper
        ? l('Solo se puede publicar el total del sector porque hay pocos casos para desglosarlo por tamaño.',
            'There are too few cases for a size breakdown. Only the industry total is shown.')
        : l(
          `Las empresas de hasta ${sizes.bands[0].upper} puestos representan el <b>${percent(share(first))}</b> de las empresas y el <b>${percent(weight(first))}</b> ${isPay ? 'del costo salarial' : 'de los puestos-mes'}. Aportan <b>${meanContribution}</b> a la media y <b>${poolContribution}</b> al agregado.`,
          `Firms with up to ${sizes.bands[0].upper} jobs account for <b>${percent(share(first))}</b> of firms and <b>${percent(weight(first))}</b> of ${isPay ? 'wage costs' : 'paid job-months'}. They contribute <b>${meanContribution}</b> to the mean and <b>${poolContribution}</b> to the pooled figure.`);
    const bar = (value, color) => `${percent(value)}
      <svg aria-hidden="true" viewBox="0 0 100 5" preserveAspectRatio="none">
        <rect width="100" height="5" rx="2" fill="#e6edf1"/>
        <rect width="${value}" height="5" rx="2" fill="${color}"/>
      </svg>`;
    const pair = (rule, r) => `<td data-label="${rules[rule]}, ${avg}">${percent(r[metric])}</td>
      <td data-label="${rules[rule]}, ${aggregate}">${percent(r[pooled])}</td>`;
    const sizeCell = b => {
      if (sectorMode) return sectorButton(b);
      if (!b.lower && !b.upper) return sizeLabel(b);
      return sizeLabel(b) + '<span class="rmvSizeUnit"> ' +
        (b.upper === 1 ? l('puesto','job') : l('puestos','jobs')) + '</span>';
    };
    const body = rows.map(b => {
      const v = b.all;
      return `<tr><th scope="row">${sizeCell(b)}</th>
        <td data-label="${firms}">${bar(share(v),'#226184')}</td>
        <td data-label="${weightLabel}">${bar(weight(v),'#13756c')}</td>
        ${pair('benchmark', v.benchmark)}${pair('between', v.between)}</tr>`;
    }).join('');
    const counts = rows.map(b => {
      const v = b.all, r = v[selection.rule];
      return [sectorMode ? sectorLabel(b.id) : sizeCell(b),number(v.firms),number(r.exposedFirms),number(v.jobs),number(r.belowJobs),
        percent(r.billExposed),percent(r.belowExposed)];
    });
    const pooledSizes = sizes.bands.length < 5 || (split && sizes.detail.length < 3);
    return `<section class="statistics rmvSizes${sectorMode ? ' rmvSectors' : ''}" data-rule="${selection.rule}">
      <div class="rmvProfileHeader">
        <h2>${measures[metric]} (${scope})</h2>
        ${!sectorMode && sizes.detail.length ? splitButton() : ''}
      </div>
      ${unavailable ? `<p class="precision" role="status">${l('El sector seleccionado se agrupa con otras actividades en esta muestra. Se muestran todos los sectores.',
        'The selected industry is grouped with others in this sample. Showing all industries.')}</p>` : ''}
      <p class="rmvWeights">${explanation} ${firstGroup}</p>
      <div class="atlasScroll sizeComparison" tabindex="0">
        <table aria-label="${sectorMode ? sectorTitle : sizeUnit}, ${scope}">
          <thead>
            <tr><th rowspan="2" scope="col">${unit}</th>
              <th colspan="2" scope="colgroup">${l('Participación en el total','Share of total')}</th>
              <th colspan="2" scope="colgroup">${rules.benchmark}</th>
              <th colspan="2" scope="colgroup">${rules.between}</th></tr>
            <tr>${[firms,weightLabel,avg,aggregate,avg,aggregate].map(x => `<th scope="col">${x}</th>`).join('')}</tr>
          </thead>
          <tbody>${body}</tbody>
          ${rows.length === 1 ? '' : `<tfoot><tr><th scope="row">Total</th><td data-label="${firms}">100 %</td><td data-label="${weightLabel}">100 %</td>
            ${pair('benchmark',benchmark)}${pair('between',sensitivity)}</tr></tfoot>`}
        </table>
      </div>
      ${sectorMode || selected ? sectorNote() : ''}
      ${sectorMode ? '' : `<p class="precision">${l(
        'El tamaño es el promedio de puestos por mes activo, incluidos los que carecen de pago publicado. El límite superior de cada tramo está incluido.',
        'Size is the mean number of jobs per active month, including jobs with no published pay. Each interval includes its upper bound.')}
        ${pooledSizes ? l('Se agrupan tramos contiguos para mantener al menos 30 empresas expuestas por tramo en ambos criterios y coberturas.',
          'Adjacent groups are combined to retain at least 30 exposed firms per group in both scenarios and contract samples.') : ''}</p>`}
      ${rows.length === 1 ? '' : `<details class="rmvSteps">
        <summary>${l('Cómo se pasa de la media al agregado','From the firm mean to the pooled rate')} (${rules[selection.rule]})</summary>
        <ol>
          <li><strong>${percent(current[metric])}</strong><span>${l('Cada empresa recibe el mismo peso.','All firms get equal weight.')}</span></li>
          <li><strong>${percent(reweighted)}</strong><span>${l(
            `Cada ${groupName} recibe el peso de ${isPay ? 'su costo salarial previo' : 'sus puestos-mes con pago'}. Las empresas del mismo ${groupName} todavía pesan igual.`,
            `Each ${groupName} is weighted by its share of ${isPay ? 'previous wage costs' : 'paid job-months'}. Firms within a group still get equal weight.`)}
            <b>(${points(reweighted - current[metric])})</b></span></li>
          <li><strong>${percent(current[pooled])}</strong><span>${l(
            `Dentro de cada ${groupName}, cada empresa también recibe el peso de ${isPay ? 'su costo salarial previo' : 'sus puestos-mes con pago'}.`,
            `Within each ${groupName}, firms are now also weighted by ${isPay ? 'previous wage costs' : 'paid job-months'}.`)}
            <b>(${points(current[pooled] - reweighted)})</b></span></li>
        </ol>
        <p class="precision">${l('El valor intermedio depende de la agrupación elegida. Los cambios se calculan antes de redondear.',
          'The intermediate value depends on the grouping shown. Changes are calculated before rounding.')}</p>
      </details>`}
      <details class="rmvCounts"><summary>${l('Conteos y medias entre empresas expuestas','Counts and means among exposed firms')} (${rules[selection.rule]})</summary>
        ${table([unit,firms,l('Empresas expuestas','Exposed firms'),jobs,measures.below,
          l('Aumento medio entre expuestas','Mean increase among exposed firms'),
          l('Proporción media de puestos-mes expuestos entre expuestas','Mean exposed job share among exposed firms')],counts)}
        <p class="precision">${l('Las dos últimas columnas dan igual peso a cada empresa con algún puesto-mes expuesto dentro del grupo.',
          'The last two columns give equal weight to each firm with at least one exposed job-month in the group.')}</p>
      </details>
      ${csvScope()}
    </section>`;
  }

  function csvScope() {
    return `<p class="precision">${l('El CSV reúne ambos aumentos, todos los territorios y los dos criterios, con y sin contratos a tiempo parcial.',
      'The CSV covers both increases, all territories and both definitions, with and without part-time contracts.')}
      ${crossMode || selected ? l('Incluye todos los sectores y los tramos disponibles para cada uno. Los pesos se calculan dentro de cada sector.',
        'All industries and available size groups are included. Shares are calculated within each industry.') : ''}</p>`;
  }

  function matrixView() {
    const stats = {
      mean:l('Media por empresa','Firm mean'), pooled:l('Agregado','Pooled rate'),
      exposed:l('Media entre expuestas','Mean among exposed firms')
    };
    const stat = selection.rmvStat;
    const k = metric + {mean:'', pooled:'Pooled', exposed:'Exposed'}[stat];
    const edges = metric === 'below' ? [10,25,40,60,80] : stat === 'pooled' ? [0.25,0.5,1,3,6] : [1,3,5,7,10];
    const limits = split ? [1,5,10,50,100,500,null] : [10,50,100,500,null];
    const headings = limits.map((upper,i) => {
      const lower = limits[i-1] || 0;
      const short = lower && upper ? `&gt;${lower}–${upper}` : upper ? sizeLabel({lower,upper}) : '&gt;500';
      return `<th scope="col" title="${sizeLabel({lower,upper})}">${short}</th>`;
    }).join('');
    const scale = [...edges,null].map((end,i) => {
      const range = end === null ? '≥ ' + edges.at(-1) : (i ? edges[i-1] + '–' : '') + '&lt;' + end;
      return `<span><i aria-hidden="true" class="heat${i}"></i>${range} %</span>`;
    }).join('');
    const line = (name, groups, total) => {
      const cells = sizeRows(groups).map(b => {
        const v = b.all, r = v[selection.rule], value = r[k];
        const span = limits.indexOf(b.upper) - limits.indexOf(b.lower);
        const degree = edges.filter(x => value >= x).length;
        const label = sizeLabel(b);
        const hint = [label, firms + ' (' + number(v.firms) + ')',
          rules.benchmark + ' ' + percent(v.benchmark[k]),rules.between + ' ' + percent(v.between[k])].join(', ');
        return `<td colspan="${span}" class="heat${degree}" title="${hint}">
          ${percent(value)}${span > 1 ? `<small>${label}</small>` : ''}</td>`;
      }).join('');
      return `<tr><th scope="row">${name}</th>${cells}<td class="rmvRowTotal">${percent(total[k])}</td></tr>`;
    };
    const explanation = stat === 'pooled'
      ? (metric === 'bill' ? l('Se pondera por el costo salarial previo.','Weights reflect prior wage costs.') :
        l('Cada puesto-mes con pago positivo recibe el mismo peso.','Each paid job-month receives equal weight.'))
      : stat === 'exposed' ? l('Solo entran empresas con algún puesto-mes expuesto. Cada una pesa igual.',
        'Only firms with at least one exposed job-month enter the mean. Each receives equal weight.') :
        l('Todas las empresas pesan igual, incluidas las de exposición cero.','Every firm has equal weight, including firms with zero exposure.');
    return `<section class="statistics rmvMatrix">
      <div class="rmvProfileHeader">
        <h2>${measures[metric]} (${place})</h2>
        <div class="tools">${controls('rmvStat',l('Cálculo','Calculation'),stats,stat)}${splitButton()}</div>
      </div>
      <p class="precision"><b>${rules[selection.rule]}</b>. ${explanation}
        ${l('Selecciona un sector para comparar ambos criterios por tamaño.','Select an industry to compare the two definitions by size.')}</p>
      <div class="rmvScale">${scale}</div>
      <div class="atlasScroll" tabindex="0">
        <table aria-label="${measures[metric]}, ${stats[stat]}, ${rules[selection.rule]}">
          <thead><tr><th scope="col">${sectorTitle}<small>${sizeUnit} →</small></th>${headings}<th scope="col">Total</th></tr></thead>
          <tbody>${ordered(k).map(s => line(sectorButton(s),s,s.all[selection.rule])).join('')}</tbody>
          <tfoot>${line('Total',sizes,local)}</tfoot>
        </table>
      </div>
      <p class="precision">${l(
        'Una celda que abarca varias columnas muestra un solo resultado para el tramo indicado. Se agrupan tamaños contiguos para contar con al menos 30 empresas expuestas en cada cálculo. El tamaño es la media de puestos por mes activo, incluidos los que carecen de pago publicado.',
        'A cell spanning multiple columns reports one result for the stated interval. Adjacent size groups are combined to retain at least 30 exposed firms in every calculation. Size is the mean number of jobs per active month, including jobs with no published pay.')}</p>
      ${sectorNote()}
      ${csvScope()}
    </section>`;
  }

  function interpretation() {
    const base = (title, detail) => title + '<small>' + detail + '</small>';
    const simulation = between
      ? l(`Elevamos a ${next} solo los pagos de al menos ${old} y menores que ${next}.`,
          `We raise only payments of at least ${old} and less than ${next} to ${next}.`)
      : l(`Elevamos a ${next} todos los pagos positivos inferiores a ese monto.`,
          `We raise all positive payments below ${next} to that amount.`);
    const estimates = (label, suffix) => [label, ...['bill','below'].map(k => percent(local[k + suffix]))];
    const rates = [
      estimates(base(l('Promedio por empresa','Average per firm'), l(
        `${number(local.firms)} empresas, incluidas ${number(local.firms - local.exposedFirms)} sin exposición`,
        `${number(local.firms)} firms, including ${number(local.firms - local.exposedFirms)} with no exposure`)), ''),
      estimates(base(l('Promedio entre expuestas','Average among exposed firms'), l(
        `${number(local.exposedFirms)} empresas con al menos un puesto-mes expuesto`,
        `${number(local.exposedFirms)} firms with at least one exposed job-month`)), 'Exposed'),
      estimates(base(l('Total agregado','Pooled total'), l(
        `Se suman primero los pagos y los ${number(local.jobs)} puestos-mes`,
        `First sum all pay and count all ${number(local.jobs)} job-months`)), 'Pooled')
    ];
    const bands = [
      [l('Menos de ','Below ') + old, local.belowOldJobs, local.belowOld],
      [l('Exactamente ','Exactly ') + old, local.atOldJobs, local.atOld],
      [l(`Más de ${old} y menos de ${next}`, `Above ${old} and below ${next}`),
        sensitivity.belowJobs - local.atOldJobs, sensitivity.below - local.atOld],
      [rules.benchmark, benchmark.belowJobs, benchmark.below],
      [rules.between, sensitivity.belowJobs, sensitivity.below]
    ];
    const atMinimum = percent(100 * local.atOldJobs / local.belowJobs);
    // Rank by share exposed under the selected rule, even when the profile uses wage costs.
    const small = fmt(local.quartiles[3].size), large = fmt(local.quartiles[0].size);
    return `<section class="statistics rmvReading">
      <h2>${l('Cómo cambia la exposición según el cálculo','How the calculation affects exposure')} (${place})</h2>
      <p>${l(
        `${simulation} Para cada empresa dividimos el aumento entre el costo salarial previo de todos sus puestos con pago positivo. En los promedios por empresa, una empresa pequeña pesa tanto como una grande.`,
        `${simulation} For each firm we divide the increase by its previous wage costs across all jobs with positive pay. Firm averages give small and large firms equal weight.`)}</p>
      ${table([l('Cálculo','Calculation'),measures.bill,measures.below], rates)}
      <p>${l(
        `El cuarto de empresas con mayor proporción de puestos expuestos tenía en promedio ${small} puestos por mes activo, frente a ${large} en el cuarto con menor proporción. De los ${number(local.belowJobs)} pagos expuestos, el ${atMinimum} coincidía con la RMV de ${old}.`,
        `The quarter of firms with the highest share of exposed jobs averaged ${small} jobs per active month, compared with ${large} for the bottom quarter. Of the ${number(local.belowJobs)} exposed payments, ${atMinimum} matched the previous minimum of ${old}.`)}</p>
      <details><summary>${l('Desglose de puestos-mes bajo la nueva RMV','Breakdown of job-months below the new minimum')}</summary>
        ${table([l('Pago mensual','Monthly pay'),l('Puestos-mes','Job-months'),l('Media por empresa','Average per firm'),l('% del total','% of total')],
          bands.map(([label,n,mean]) => [label,number(n),percent(mean),percent(100*n/local.jobs)]))}
        <p class="precision">${inlineCopy(l,'exposure.breakdown')}</p>
      </details>
    </section>`;
  }

  const profileKeys = {
    bill: billLabel,
    below: measures.below,
    size: l('Puestos por empresa al mes','Monthly jobs per firm'),
    commerce: l('Empresas de comercio','Trade firms'),
    services: l('Empresas de servicios','Service firms'),
    manufacturing: l('Empresas manufactureras','Manufacturing firms'),
    temporary: l('Puestos temporales','Temporary jobs'),
    partTime: l('Puestos a tiempo parcial','Part-time jobs')
  };
  const profiles = rank === 'bill' ? 'billQuartiles' : 'quartiles';
  const quartiles = local[profiles];
  function profileView() {
    const cols = [l('Promedio por cuartil','Quartile average'),l('C1 (menor)','Q1 (lowest)'),
      l('C2','Q2'),l('C3','Q3'),l('C4 (mayor)','Q4 (highest)')];
    const rows = Object.entries(profileKeys).map(([key,label]) =>
      [label, ...quartiles.map(q => key === 'size' ? fmt(q[key]) : percent(q[key]))]);
    const tie = quartiles[2][rank] === quartiles[3][rank]
      ? l('Los cuartiles 3 y 4 coinciden por los empates en la exposición.',
          'Quartiles 3 and 4 coincide because firms tie on exposure.') : '';
    return `<section class="statistics rmvProfiles">
      <div class="rmvProfileHeader">
        <h2 tabindex="-1" id="rmvProfileTitle">${l('Perfil de empresas por cuartil','Firm profiles by quartile')} (${place})</h2>
        <div class="tools">${controls('rmvRanking',l('Ordenar empresas por','Rank firms by'),measures,rank)}
          <button data-rmv="profiles">${csv}</button></div>
      </div>
      ${table(cols,rows)}
      <p class="precision">${l('Cada cuartil representa el 25 % de las','Each quartile represents 25% of the')} ${number(local.firms)} ${l('empresas.','firms.')} ${tie}</p>
    </section>`;
  }

  function exportGroups() {
    const crossed = crossMode || Boolean(selected);
    const industry = sectorMode || crossed;
    const sectorCols = industry ? [sectorTitle,l('Clave de sector en Yarpuy','Yarpuy industry key'),
      l('Actividades incluidas','Industries included')] : [];
    const sizeCols = sectorMode ? [] : [sizeUnit,l('Límite inferior excluido','Lower bound excluded'),
      l('Límite superior incluido','Upper bound included')];
    const firmShare = l('Peso en empresas (%)','Share of firms (%)');
    const payShare = l('Peso en el costo salarial previo (%)','Share of prior wage costs (%)');
    const jobShare = l('Peso en puestos-mes con pago (%)','Share of paid job-months (%)');
    const headers = [l('Fuente','Source'),l('Aumento','Increase'),l('Desde','From'),l('Hasta','Through'),
      l('RMV anterior (S/)','Old minimum (S/)'),l('Nueva RMV (S/)','New minimum (S/)'),
      l('Código','Code'),territory,l('Contratos','Contracts'),...sectorCols,...sizeCols,
      l('Criterio','Definition'),l('Pagos expuestos','Exposed payments'),firms,l('Empresas expuestas','Exposed firms'),
      jobs,measures.below,firmShare,payShare,jobShare];
    for (const k of ['bill','below']) {
      headers.push(...[l('media por empresa (%)','firm mean (%)'),l('agregado (%)','pooled (%)'),
        l('media entre expuestas (%)','mean among exposed firms (%)'),
        l('aporte a la media (p.p.)','contribution to mean (pp)'),
        l('aporte al agregado (p.p.)','contribution to pooled rate (pp)')].map(x => measures[k] + ', ' + x));
    }
    const rows = [headers];
    const rounded = n => Number(n.toFixed(8));
    for (const e of payload.events) for (const c of territories) {
      const region = e.regions[c];
      const groups = sectorMode ? e.bySector[c].map(b => [b, b]) :
        crossed ? e.bySector[c].flatMap(s => sizeRows(s).map(b => [s,b])) :
          sizeRows(e.bySize[c]).map(b => [null,b]);
      for (const [coverage, suffix] of [['all',''],['noPart','NoPart']]) {
        for (const rule of ['benchmark','between']) for (const [sector,b] of groups) {
          const v = b[coverage], r = v[rule];
          const firmWeight = v.firms / (crossed ? sector[coverage].firms : region['firms' + suffix]);
          const jobWeight = v.jobs / (crossed ? sector[coverage].jobs : region['jobs' + suffix]);
          const range = (rule === 'benchmark' ? '0 < ' : e.old + ' ≤ ') + pay + ' < ' + e.new;
          const row = ['MTPE, ' + payroll,e.effective,e.months[0],e.months[2],e.old,e.new,c,regionName(c),
            suffix ? noPart : l('Todos','All'),
            ...(industry ? [sectorLabel(sector.id),sector.id,sector.members.map(sectorLabel).join(' | ')] : []),
            ...(sectorMode ? [] : [sizeLabel(b),b.lower,b.upper ?? '']),rules[rule],range,
            v.firms,r.exposedFirms,v.jobs,r.belowJobs,rounded(100 * firmWeight),v.payShare,rounded(100 * jobWeight)];
          for (const k of ['bill','below']) {
            const weight = k === 'bill' ? v.payShare / 100 : jobWeight;
            row.push(r[k],r[k+'Pooled'],r[k+'Exposed'],rounded(r[k]*firmWeight),rounded(r[k+'Pooled']*weight));
          }
          rows.push(row);
        }
      }
    }
    const file = sectorMode ? l('sector','industry') : crossed ? l('sector_tamano','industry_size') : l('tamano','size');
    download('rmv_' + file + (split ? '_1-10' : '') + '.csv',rows);
  }

  function exportData(byQuartile) {
    const columns = [l('Fuente','Source'),l('Aumento','Increase'),l('Desde','From'),l('Hasta','Through'),
      l('RMV previa (S/)','Prior minimum (S/)'),l('Nueva RMV (S/)','New minimum (S/)'),
      l('Código','Code'),territory];
    const base = c => ['MTPE, ' + payroll,date,months[0],months[2],event.old,event.new,c,regionName(c)];
    const file = 'rmv_' + date + '_' + months[0] + (between ? '_between' : '');
    const ruleLabel = l('Criterio de exposición','Exposure definition');
    const definition = rules[selection.rule] + ' (' + conditions[selection.rule] + ')';
    if (byQuartile) {
      const keys = Object.keys(profileKeys);
      const rows = [[...columns,l('Orden','Ranking'),l('Cuartil','Quartile'),l('Empresas equivalentes','Firm equivalents'),
        ...keys.map(k => profileKeys[k] + (k === 'size' ? '' : ' (%)')), ruleLabel]];
      territories.forEach(c => regions[c][profiles].forEach((q,i) =>
        rows.push([...base(c), measures[rank], i+1, q.firms, ...keys.map(k => q[k]), definition])));
      download(file + '_perfil_' + rank + '.csv',rows);
    } else {
      const rows = [[...columns,l('Cobertura','Coverage'),firms,jobs,
        l('Puestos-mes expuestos por empresa (%)','Exposed job-months per firm (%)'),
        l('Aumento del costo salarial por empresa (%)','Wage cost increase per firm (%)'),
        l('Empresas expuestas','Exposed firms'),
        l('Puestos-mes expuestos por empresa expuesta (%)','Exposed job-months per exposed firm (%)'),
        l('Aumento del costo salarial por empresa expuesta (%)','Wage cost increase per exposed firm (%)'),
        l('Puestos-mes expuestos en el total (%)','Exposed job-months in total (%)'),
        l('Aumento del costo salarial agregado (%)','Aggregate wage cost increase (%)'),
        measures.below,l('Puestos-mes bajo la RMV previa','Job-months below prior minimum'),
        l('Puestos-mes en la RMV previa','Job-months at prior minimum'),
        l('Bajo la RMV previa por empresa (%)','Below prior minimum per firm (%)'),
        l('En la RMV previa por empresa (%)','At prior minimum per firm (%)'),ruleLabel,
        ...['bill','below'].flatMap(k => {
          const label = measures[k] + l(' por empresa, ',' per firm, ');
          return [label + rules.benchmark + ' (%)',label + rules.between + ' (%)',label + l('Cambio (p.p.)','Change (pp)')];
        })]];
      const fields = ['firms','jobs','below','bill','exposedFirms','belowExposed','billExposed',
        'belowPooled','billPooled','belowJobs','belowOldJobs','atOldJobs','belowOld','atOld'];
      for (const c of territories) {
        const r = regions[c];
        for (const suffix of ['', 'NoPart']) {
          const changes = ['bill','below'].flatMap(k => {
            const ref = event.regions[c][k + suffix], alt = event.between[c][k + suffix];
            return [ref, alt, Number((alt - ref).toFixed(6))];
          });
          rows.push([...base(c),suffix ? noPart : l('Total','All'),...fields.map(k => r[k + suffix]),definition,...changes]);
        }
      }
      download(file + '.csv',rows);
    }
  }

  const source = l(
    `Cálculos propios con los datos abiertos de la Planilla Electrónica del MTPE (${year}), sector privado. ${rules[selection.rule]} (${conditions[selection.rule].replaceAll('<','&lt;')}). El promedio por empresa da el mismo peso a cada una. La simulación no mide incumplimiento.`,
    `Estimates from MTPE’s open private-sector payroll data (${year}). ${rules[selection.rule]} (${conditions[selection.rule].replaceAll('<','&lt;')}). Averages per firm give each firm equal weight. The simulation does not measure noncompliance.`
  ) + (view !== 'mapa' ? '' : l(' Límites referenciales del IGN (2020), vía OCHA/HDX.',' Approximate boundaries from IGN (2020) via OCHA/HDX.'));
  const coverageNote = selected ? l(
    `En ${scope}, el cálculo incluye ${number(selected.all.firms)} empresas y ${number(selected.all.jobs)} puestos-mes con pago positivo. `,
    `In ${scope}, the calculation includes ${number(selected.all.firms)} firms and ${number(selected.all.jobs)} paid job-months. `) : '';
  const example = l(
    `Ejemplo hipotético. Una empresa paga ${old} y ${next} a dos personas cada mes. En ambos criterios, la mitad de sus puestos-mes está expuesta. Para alcanzar la nueva RMV faltan S/ ${number(event.new-event.old)} al mes sobre una planilla de S/ ${number(event.old+event.new)}, un aumento de ${percent(100*(event.new-event.old)/(event.old+event.new))}.`,
    `Illustration. A firm pays two people ${old} and ${next} each month. Half its job-months are exposed under either rule. Reaching the new minimum adds S/ ${number(event.new-event.old)} to a monthly payroll of S/ ${number(event.old+event.new)}, an increase of ${percent(100*(event.new-event.old)/(event.old+event.new))}.`);
  const method = '<p>'+example+'</p>'+copy(l,'exposure.rule')+ '<p>' + coverageNote + l(
    `${code === '00' ? 'A nivel nacional' : 'En ' + place}, para el conjunto de sectores, ${number(local.jobs)} de ${number(local.allJobs)} puestos-mes tienen remuneración permanente positiva publicada. El costo salarial suma esos pagos, sin aportes adicionales. El MTPE limita los montos en el percentil 99 mensual. El cálculo sin tiempo parcial excluye esos contratos y las empresas que quedan sin pagos válidos. El cambio en puntos porcentuales se calcula antes de redondear las dos medias.`,
    `${code === '00' ? 'Nationally' : 'In ' + place}, across all industries, ${number(local.jobs)} of ${number(local.allJobs)} job-months have positive reported regular pay. Wage costs sum those payments and exclude additional contributions. MTPE caps pay at the monthly 99th percentile. The calculation excluding part-time contracts also removes firms left without valid payments. The change in percentage points is calculated before rounding the two means.`
  ) + '</p>' + copy(l,'exposure.method')+'<p>'+l(
    'Cada empresa se asigna a la región y al sector que reúnen más puestos-mes, con el menor código en caso de empate. Un pago bajo puede corresponder a un mes incompleto o a una jornada parcial. Los datos no permiten identificar infracciones ni efectos causales.',
    'Firms are assigned to the region and industry with the most job-months, breaking ties by the lowest code. Low payments can reflect incomplete months or part-time work. These data cannot establish violations or causal effects.')+'</p>';
  root.innerHTML = heading(l('Exposición al aumento de la RMV','Exposure to the minimum wage increase'),
    payroll + ' (' + period(months) + '), ' + rules[selection.rule]) + toolbar + exposureFinding() + ruleChoice() + views +
    (crossMode ? matrixView() : sizeMode || sectorMode ? breakdownView() : view === 'tabla' ? tableView() :
      view === 'perfiles' ? profileView()+interpretation() : mapView()) + notes(source, method) +
    `<aside class="relatedStudy"><a href="#minimum">${l('Evolución de la remuneración mínima','Minimum wage trends')} →</a>
    ${l('Consulte el monto legal y su poder adquisitivo mes a mes.','Track the statutory rate and its purchasing power month by month.')}</aside>`;

  if (view === 'mapa') map.bindMap();
  root.querySelectorAll('.rmvReading details tbody tr')[between ? 4 : 3]?.classList.add('highlight');
  root.querySelector('[data-rmv-place="'+code+'"]')?.closest('tr').classList.add('highlight');
  root.querySelectorAll('.rmvProfiles tbody tr')[Object.keys(profileKeys).indexOf(rank)]?.classList.add('highlight');

  root.querySelectorAll('select[id^="rmv"]').forEach(el => {
    el.onchange = () => {
      selection[el.id] = el.value;
      if (el.id === 'rmvEvent') selection.rmvWindow = 'calendar';
      rerender();
    };
  });
  function selectRegion(c, keyboard) {
    selection.rmvRegion = c;
    view = 'mapa';
    rerender();
    if (keyboard) {
      const focus = c === '00' ? '#rmvRegion' : '.district[data-code="'+c+'"]';
      root.querySelector(focus)?.focus({preventScroll:true});
    }
    if (root.clientWidth <= 844 && !keyboard) root.querySelector('#preview')?.scrollIntoView({block:'nearest'});
  }
  root.querySelectorAll('[data-code],[data-rmv-place]').forEach(el => {
    el.onclick = e => selectRegion(el.dataset.code || el.dataset.rmvPlace, e.detail === 0);
  });
  root.querySelectorAll('[data-sector-id]').forEach(el => {
    el.onclick = () => {
      selection.rmvIndustry = el.dataset.sectorId;
      view = split ? 'detalle' : 'tamano';
      rerender();
      root.querySelector('#rmvIndustry').focus({preventScroll:true});
      root.querySelector('.rmvTools').scrollIntoView({block:'start'});
    };
  });
  root.querySelectorAll('[data-rmv]').forEach(el => {
    el.onclick = () => {
      switch (el.dataset.rmv) {
        case 'benchmark':
        case 'between': selection.rule = el.dataset.rmv; rerender(); break;
        case 'mapa':
        case 'perfiles':
        case 'tabla':
        case 'sector':
        case 'cruce':
        case 'tamano':
          if (el.getAttribute('aria-pressed') === 'true') break;
          selection.rmvIndustry = 'all';
          view = el.dataset.rmv;
          rerender();
          break;
        case 'split':
          view = crossMode ? (split ? 'cruce' : 'cruce10') : (split ? 'tamano' : 'detalle');
          rerender();
          break;
        case 'csv': sizeMode || sectorMode || crossMode ? exportGroups() : exportData(false); break;
        case 'profiles': exportData(true); break;
        case 'focus': {
          view='perfiles';
          rerender();
          const target = root.querySelector('#rmvProfileTitle');
          target.focus({preventScroll:true});
          target.scrollIntoView({block:'start'});
          break;
        }
      }
    };
  });
}

