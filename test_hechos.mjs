// Ejecutar desde cualquier carpeta con Node 22.7 o posterior.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {factChart} from './public/factsData.js';
import {parseFacts} from './public/factsMarkdown.js';

const read = file => readFileSync(new URL('./public/' + file, import.meta.url), 'utf8');
const files = {movilidad: 'mobility', pobreza: 'poverty', edad: 'ageProfiles', subempleo: 'underemployment', ingresos: 'mobility', contratos: 'payrollContracts'};
Object.assign(files,{temporales:'transitions',tamano:'salariedSize',creacion:'payrollCreation',pensiones:'pensions'});
files.retorno='workerEvents';
const routes = {...files, contratos:'transitions',tamano:'tendencias',creacion:'payroll',retorno:'workers'};
const data = Object.fromEntries([...new Set(Object.values(files))].map(file => [file, JSON.parse(read(file + '.json'))]));
const years = (first, last) => Array.from({length: last - first + 1}, (_, i) => String(first + i));
const round = n => Number(n.toFixed(1));
const pair = (chart, period) => chart.series.map(s => s.values[chart.periods.indexOf(period)]);
const es = (a, b) => a, en = (a, b) => b;
const chart = (id, option, l = es) => factChart(id, option, data[files[id]], l);
const options = {movilidad: ['enaho', 'epen'], pobreza: [], edad: years(2013, 2025).reverse(), subempleo: ['informal', 'formal'], ingresos: [],
  contratos: ['all', ...years(2020, 2025).reverse()], retorno: []};

for (const [id, choices] of Object.entries(options)) {
  assert.equal(chart(id).selected, choices[0] ?? '', id);
  for (const option of choices.length ? choices : ['']) {
    const a = chart(id, option), b = chart(id, option, en);
    for (const model of [a, b]) {
      const label = id + ' ' + option;
      assert.deepEqual(model.options.map(o => o.id), choices, label);
      assert.equal(model.selected, option, label);
      assert.ok([model.axis, model.source, model.title, ...model.options.map(o => o.label),
        ...model.series.map(s => s.name)].every(s => typeof s === 'string' && s.trim()), label);
      assert.equal(model.unit, '%', label);
      assert.equal(model.digits, 1, label);
      assert.equal(model.series.length, id==='retorno'?1:2, label);
      assert.ok(model.series.every(s => s.values.length === model.periods.length && s.values.every(Number.isFinite)), label);
    }
    assert.notEqual(a.title, b.title, id);
    assert.deepEqual(a.periods, b.periods, id);
    assert.deepEqual(a.series.map(s => s.values), b.series.map(s => s.values), id);
  }
}

// Contrastar las afirmaciones con la serie completa y los porcentajes de ambas ediciones.
const figures = {};
const follow = chart('retorno');
assert.deepEqual(follow.periods,['0','1','2']);
const initial = years(2007,2022).reduce((n,y)=>n+data.workerEvents.origin.enaho[y]['informal:formal']
  .find(p=>p.t===0).movers.n,0);
assert.equal(initial,8742);
const [informal]=follow.series;
assert.deepEqual(informal.values.map(round),[0,36.8,40.1]);
assert.deepEqual(informal.samples,[initial,4834,2508]);
assert.deepEqual(follow.retention.counts,[initial,4839,2512]);
assert.deepEqual(follow.retention.totals,[initial,initial,initial]);
assert.deepEqual(follow.retention.values,follow.retention.counts.map(n=>100*n/initial));
const last=data.workerEvents.origin.enaho.pooled['informal:formal'].at(-1);
assert.equal(last.pairs,16);
assert.deepEqual([informal.values[2],informal.low[2],informal.high[2],informal.samples[2]],
  [last.movers.estimate,last.movers.lower,last.movers.upper,last.movers.n]);
figures.retorno=[...informal.values.slice(1),...follow.retention.values.slice(1)];
figures.movilidad = options.movilidad.flatMap(survey => {
  const m = chart('movilidad', survey);
  assert.deepEqual(m.periods, years(survey === 'enaho' ? 2008 : 2023, 2025));
  assert.ok(m.periods.every(y => pair(m, y)[0] > pair(m, y)[1]), survey);
  assert.ok(data.mobility[survey][2024].quarter.total.rows[1].rates[1] > 50, survey);
  return pair(m, '2025');
});
const p = chart('pobreza');
assert.deepEqual(p.periods, years(2013, 2025));
assert.ok(p.periods.every(y => pair(p, y)[0] > 88 && pair(p, y)[1] < 100 / 3));
const [mix, rate] = pair(p, '2025');
figures.pobreza = [mix, rate, 100 - rate];

for (const year of options.edad) {
  const age = chart('edad', year);
  const [w1, i1] = pair(age, '20–24'), [w2, i2] = pair(age, '55–59');
  const factor = year === '2025' ? 3 : 1;
  assert.ok(w1 > factor * i1 && i2 > factor * w2, 'Edad ' + year);
  if (year === '2025') figures.edad = [w1, i1, w2, i2];
}

const u = chart('subempleo');
assert.ok(u.periods.every(y => pair(u, y)[0] > pair(u, y)[1]));
figures.subempleo = [...pair(u, '2024'), ...options.subempleo.map(group => {
  const m = chart('subempleo', group);
  assert.deepEqual(m.periods, years(2022, 2024));
  const [income, hours] = pair(m, '2024');
  assert.equal(round(income + hours), round(data.underemployment.data['00'].total[2024][group].under.rate));
  return income + hours;
})];

const gaps = chart('ingresos');
assert.deepEqual(gaps.periods, ['ENAHO', 'EPEN']);
const [adjusted, raw] = gaps.series;
assert.ok(adjusted.values.every((v, i) => 0 < adjusted.low[i] && adjusted.low[i] < v && v < adjusted.high[i] && v < raw.values[i]));
figures.ingresos = adjusted.values;

// El flujo requiere observar también el mes anterior. El stock incluye todos los puestos.
const payroll = JSON.parse(read('data.json')).datasets.payroll;
const contracts = data.payrollContracts;
assert.deepEqual(contracts.map(r => r.month), payroll.periods.slice(1));
assert.equal(contracts.length, 71);
assert.deepEqual([contracts[0].month, contracts[0].undeterminedHires, contracts[0].hires], ['2020-02', 125153, 290736]);
for (const [i, r] of contracts.entries()) {
  assert.equal(r.jobs, payroll.groups.nacional.raw[i + 1][0], r.month);
  assert.ok([r.hires, r.temporaryHires, r.undeterminedHires, r.temporaryJobs].every(n => Number.isSafeInteger(n) && n >= 0), r.month);
  assert.ok(r.temporaryHires + r.undeterminedHires <= r.hires && r.hires <= r.jobs, r.month);
  assert.ok(r.temporaryHires <= r.temporaryJobs && r.temporaryJobs <= r.jobs, r.month);
  if (i > 0) assert.ok(r.temporaryHires / r.hires > r.temporaryJobs / r.jobs, r.month);
}
for (const option of options.contratos) {
  const rows = contracts.filter(r => option === 'all' || r.month.startsWith(option));
  for (const l of [es, en]) {
    const model = chart('contratos', option, l);
    assert.deepEqual(model.periods, rows.map(r => r.month));
    for (const [series, count, total] of [[model.series[0], 'temporaryHires', 'hires'], [model.series[1], 'temporaryJobs', 'jobs']]) {
      assert.deepEqual(series.counts, rows.map(r => r[count]));
      assert.deepEqual(series.totals, rows.map(r => r[total]));
      assert.ok(series.values.every((v, i) => Math.abs(v - 100 * rows[i][count] / rows[i][total]) < 1e-9));
    }
  }
}
const hires2025 = chart('contratos', '2025').series[0];
const sum = values => values.reduce((a, b) => a + b, 0);
assert.equal(hires2025.values.filter(v => v > 80).length, 10);
assert.deepEqual([sum(hires2025.counts),sum(hires2025.totals)], [3632130,4481529]);
const december = contracts.at(-1);
const change = december.jobs - contracts.at(-2).jobs;
assert.deepEqual([december.temporaryHires, december.hires, december.hires - change, change], [260597, 310878, 356586, -45708]);
figures.contratos = [...pair(chart('contratos'), '2025-12'), 100 * sum(hires2025.counts) / sum(hires2025.totals)];
assert.deepEqual(figures.contratos.map(round), [83.8, 64.3, 81.0]);
assert.equal(round(figures.contratos[0] - figures.contratos[1]), 19.5);

// The denominator is the full temporary cohort. Its destinations partition it.
const annual=chart('temporales','2024-12/contract');
figures.temporales=annual.columns[0].values;
assert.deepEqual(annual.columns[1].values,[1855888,80935,572124,70294]);
assert.deepEqual(figures.temporales.map(round),[72,3.1,22.2,2.7]);
for(const key of data.transitions.periods){
  const initial=data.transitions.data['00'][key];
  for(const group of ['firm','contract']){
    const a=chart('temporales',key+'/'+group);
    assert.equal(a.bars.length,group==='firm'?6:4);
    assert.equal(sum(a.columns[1].values),initial.total.T);
    assert(Math.abs(sum(a.columns[0].values)-100)<1e-8);
    assert.deepEqual(chart('temporales',a.selected,en).columns.map(c=>c.values),a.columns.map(c=>c.values));
  }
}
const size=chart('tamano'),privateSize=chart('tamano','private');
figures.tamano=[size.bars[1].value,size.bars.at(-1).value,privateSize.bars.at(-1).value];
assert.deepEqual(figures.tamano.map(round),[93.5,15.3,10.2]);
assert.deepEqual([size.bars[1],size.bars.at(-1),privateSize.bars.at(-1)].map(b=>Math.round(b.other)),[2515168,546691,200246]);
assert(size.bars.at(-1).other>2*size.bars.at(-2).other);
assert.equal(privateSize.periods[0],'2–5');
for(const [source,periods] of Object.entries(data.salariedSize.data)){
  for(const [year,domains] of Object.entries(periods))for(const [area,rows] of Object.entries(domains)){
    const query=[source,year,area].join('/');
    const rates=chart('tamano',query),counts=chart('tamano',query+'/people',en);
    assert.equal(rates.periods.at(-1),'51+');
    for(const [i,r] of rows.entries()){
      assert(Math.abs(100*r.people/r.salaried-r.rate)<1e-6);
      assert.deepEqual([rates.bars[i].value,rates.bars[i].other],[counts.bars[i].other,counts.bars[i].value]);
      assert(r.rateLow<=r.rate && r.rate<=r.rateHigh && r.peopleLow<=r.people && r.people<=r.peopleHigh);
    }
  }
}
figures.creacion=[];
const stocks=JSON.parse(read('payrollTrends.json'));
for(const [y,d] of Object.entries(data.payrollCreation.data)){
  assert.equal(sum(d.reclassified),0);
  assert.equal(Math.max(...d.net),d.net[0]);
  assert.equal(Math.max(...d.created),d.created[4]);
  const end=stocks.periods.indexOf(y+'-12');
  for(const [i,net] of d.net.entries()){
    const posts=stocks.groups['size'+(i+1)].posts;
    assert.equal(net,d.created[i]-d.destroyed[i]);
    assert.equal(net+d.reclassified[i],d.stockChange[i]);
    assert.equal(d.stockChange[i],posts[end]-posts[end-12]);
  }
  for(const k of ['created','destroyed','net','stockChange'])for(const l of [es,en])
    assert.deepEqual(chart('creacion',y+'/'+k,l).bars.map(b=>b.value),d[k]);
}
assert.deepEqual(chart('creacion').bars.map(b=>b.value),[216354,-6222,-3233,17771,-14890]);

const gap=chart('pensiones');
figures.pensiones=[gap.gap,...gap.bars.flatMap(b=>[b.value,b.other])];
assert.deepEqual(figures.pensiones.map(round),[78.8,39.6,60.4,5.6,94.4]);
assert.equal(gap.total,11796761);
assert.equal(gap.selected,'2025/total');
assert.equal(chart('pensiones','2020/invalid').selected,gap.selected);
for(const year of data.pensions.years)for(const area of ['total','urban','rural']){
  const filter=year+'/'+area;
  const view=chart('pensiones',filter);
  assert.equal(view.selected,filter);
  assert.deepEqual(view.columns.map(c=>c.values),chart('pensiones',filter,en).columns.map(c=>c.values));
  for(const [i,rule] of ['baseline','fietz'].entries()){
    const row=data.pensions.data[rule][area][year].all;
    const [mandated,exempt,mandatedCount,exemptCount,total]=view.columns.map(c=>c.values[i]);
    assert(Math.abs(mandated+exempt-100)<1e-8);
    assert(Math.abs(mandated*view.gap/100-row.mandatedNo.estimate)<1e-6);
    assert(Math.abs(exempt*view.gap/100-row.exemptNo.estimate)<1e-6);
    assert.equal(mandatedCount+exemptCount,total);
    assert.equal(total,Math.round(row.contributes.base*(1-row.contributes.estimate/100)));
  }
}

// Headlines are fixed national comparisons. Check each one separately from the
// supporting prose, where the same numbers can occur in a different order.
const benchmark = {
  movilidad: figures.movilidad.slice(0,2), pobreza: [rate],
  edad: [figures.edad[0], figures.edad[2]], subempleo: figures.subempleo.slice(0,2),
  ingresos: [adjusted.values[0]], contratos: figures.contratos.slice(0,2),
  temporales: [chart('temporales').bars[0].value], tamano: figures.tamano.slice(0,2),
  pensiones: [gap.bars[0].value], retorno: [informal.values[2]]
};
const ratesIn = text => [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(m => Number(m[1].replace(',', '.')));
for (const lang of ['es', 'en']) {
  const page = parseFacts(read('hechos/' + lang + '.md'));
  assert.ok(page.title && page.intro);
  assert.equal(page.facts.length,11);
  assert.equal(page.facts.at(-1).id,'retorno');
  assert.deepEqual(page.facts.slice(5,7).map(f=>f.id),['contratos','temporales']);
  for (const {id, title, lead, body, links} of page.facts) {
    assert.ok(title && lead && links.length && links.every(link => link.label && link.href.split('/')[0]==='#'+routes[id]));
    assert.match(lead, /(?:INEI|MTPE).*202[45]/, id);
    assert.ok(body && !/Cómo leerlo|How to read/i.test(body),id);
    if(id==='creacion'){
      const d=data.payrollCreation.data[2025];
      const counts=title.match(/\d{1,3}(?:[ ,]\d{3})+/g).map(s=>Number(s.replaceAll(/[ ,]/g,'')));
      assert.deepEqual(counts,[d.net[0],sum(d.net)]);
      for(const x of [d.created[0],d.destroyed[0],d.net[0],sum(d.net),sum(d.net.slice(1)),d.created[4],
          d.destroyed[4],d.net[4],d.stockChange[4],d.reclassified[4]]){
        assert((lead+' '+body).includes(Math.abs(x).toLocaleString('en-US').replaceAll(',',lang==='es'?' ':',')));
      }
    } else assert.deepEqual(ratesIn(title),benchmark[id].map(round),lang+' '+id);
    if (id === 'contratos') assert.ok(links.some(link => link.href === '#transitions/00/12/T/2024/all/rate'));
    if (id === 'retorno') assert.equal(links[0].href,'#workers/events/enaho/pooled/informal:formal/gap');
    const values = ratesIn(lead+body);
    for (const value of figures[id].map(round)) {
      assert.ok(values.includes(value), `Revisar ${lang}.md, ${id}. El dato calculado es ${value} %`);
    }
  }
}

// Ejemplo mínimo para probar el formato sin depender de la redacción editorial.
const sections = Object.entries(routes).map(([id, route]) =>
  `<!-- ${id} -->\n## Título\n\n**Texto** <script>\n\n[Ver](#${route}/00)`);
const fixture = '# Título\n\nIntro\n\n' + sections.join('\n\n');
const lead = parseFacts(fixture.replaceAll('\n', '\r\n')).facts[0].lead;
assert.match(lead, /<strong>Texto<\/strong> &lt;script&gt;/);
for (const invalid of [
  fixture.replace(sections[0], ''), fixture + '\n' + sections[0],
  fixture.replace('movilidad', 'constructor'), fixture.replace('## Título', '# Título'),
  fixture.replace('#mobility/00', '#poverty/00'), fixture.replace('#mobility/00', 'javascript:alert(1)'),
  fixture.replace('[Ver]', '[<img>]'), fixture.replace('[Ver]', '| A | B |\n|---|---|\n| X |\n\n[Ver]')
]) assert.throws(() => parseFacts(invalid));

console.log('Hechos verificados en español e inglés. Los datos, filtros y controles de Markdown coinciden.');
