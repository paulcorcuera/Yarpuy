// Ejecutar desde cualquier carpeta con Node 22.7 o posterior.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {factChart} from './public/factsData.js';
import {parseFacts} from './public/factsMarkdown.js';

const read = file => readFileSync(new URL('./public/' + file, import.meta.url), 'utf8');
const files = {movilidad: 'mobility', pobreza: 'poverty', edad: 'ageProfiles', subempleo: 'underemployment', ingresos: 'mobility'};
const data = Object.fromEntries([...new Set(Object.values(files))].map(file => [file, JSON.parse(read(file + '.json'))]));
const years = (first, last) => Array.from({length: last - first + 1}, (_, i) => String(first + i));
const round = n => Number(n.toFixed(1));
const pair = (chart, period) => chart.series.map(s => s.values[chart.periods.indexOf(period)]);
const es = (a, b) => a, en = (a, b) => b;
const chart = (id, option, l = es) => factChart(id, option, data[files[id]], l);
const options = {movilidad: ['enaho', 'epen'], pobreza: [], edad: years(2013, 2025).reverse(), subempleo: ['informal', 'formal'], ingresos: []};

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
      assert.equal(model.series.length, 2, label);
      assert.ok(model.series.every(s => s.values.length === model.periods.length && s.values.every(Number.isFinite)), label);
    }
    assert.notEqual(a.title, b.title, id);
    assert.deepEqual(a.periods, b.periods, id);
    assert.deepEqual(a.series.map(s => s.values), b.series.map(s => s.values), id);
  }
}

// Contrastar las afirmaciones con la serie completa y los porcentajes de ambas ediciones.
const figures = {};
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

for (const lang of ['es', 'en']) {
  const page = parseFacts(read('hechos/' + lang + '.md'));
  assert.ok(page.title && page.intro);
  for (const {id, title, lead, body, links} of page.facts) {
    assert.ok(title && lead && links.length && links.every(link => link.label && link.href.startsWith('#' + files[id] + '/')));
    const values = [...(lead + body).matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(m => Number(m[1].replace(',', '.')));
    for (const value of figures[id].map(round)) {
      assert.ok(values.includes(value), `Revisar ${lang}.md, ${id}. El dato calculado es ${value} %`);
    }
  }
}

// Ejemplo mínimo para probar el formato sin depender de la redacción editorial.
const sections = Object.entries(files).map(([id, route]) =>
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
