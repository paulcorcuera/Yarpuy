import {copy} from './pageCopy.js';
import {finding} from './market.js';
// The two mutually exclusive partitions each sum to all employed residents.
const formal = ['formal','informal'];
const types = ['formalEmployee','informalEmployee','independent','other'];
const modes = {
  share: ['poorShare','nonpoorShare','totalShare'],
  people: ['poor','nonpoor','total'],
  rate: ['poorRate','nonpoorRate'],
  mix: ['poorMix','nonpoorMix','totalShare']
};

export function povertyPanel({root,payload,l,fmt,controls,table,download,heading,notes,rerender,regionName,session}) {
  if (!session.poverty) {
    const [,place,scope,period,mode] = location.hash.split('/');
    session.poverty = {
      povertyRegion:Object.hasOwn(payload.data,place) ? place : '00',
      povertyArea:scope === 'urban' ? 'urban' : 'total',
      povertyYear:payload.years.map(String).includes(period) ? period : String(payload.years.at(-1)),
      povertyMeasure:Object.hasOwn(modes,mode) ? mode : 'share'
    };
  }
  const filters = session.poverty;
  const {povertyRegion:code,povertyArea:area,povertyYear:year,povertyMeasure:measure} = filters;
  history.replaceState(null,'',['#poverty',code,area,year,measure].join('/'));
  const data = payload.data[code][area][year];
  const region = regionName(code);
  const areas = {total:l('Total','Total'),urban:l('Urbana','Urban')};
  const years = Object.fromEntries(payload.years.map(y=>[y,y]));
  const territories = Object.fromEntries(Object.keys(payload.data).map(c=>[c,regionName(c)]));
  const labels = {
    all:l('Total','Total'),
    formal:l('Empleo formal','Formal employment'),
    informal:l('Empleo informal','Informal employment'),
    formalEmployee:l('Asalariados formales','Formal employees'),
    informalEmployee:l('Asalariados informales','Informal employees'),
    independent:l('Independientes','Self-employed'),
    other:l('Otros ocupados','Other workers')
  };
  const measures = {
    share:l('% del empleo total','% of all workers'),
    people:l('Personas','People'),
    rate:l('% de cada grupo laboral','% within each worker group'),
    mix:l('% de cada columna','% within each column')
  };
  const axes = [l('Hogar pobre','Poor household'),l('Hogar no pobre','Nonpoor household'),labels.all];
  const byFormality = l('Formalidad del empleo','Employment formality');
  const byType = l('Tipo de trabajador','Worker type');
  const toolbar = `<div class="tools povertyTools">
    ${controls('povertyRegion',l('Territorio','Territory'),territories,code)}
    ${controls('povertyArea',l('Área','Area'),areas,area)}
    ${controls('povertyYear',l('Año','Year'),years,year)}
    ${controls('povertyMeasure',l('Medida','Measure'),measures,measure)}
    <button data-tool="csv" data-poverty="csv">${l('Descargar CSV','Download CSV')}</button>
  </div>`;

  let cautions = false;
  let missing = false;
  function display(group,key) {
    const row = data[group];
    if (row[key] == null) {
      missing = true;
      return '—';
    }
    const flag = row.flagged.includes(key);
    if (flag) cautions = true;
    const count = modes.people.includes(key);
    return fmt(row[key],count ? 0 : 2) + (count ? '' : ' %') + (flag ? ' *' : '');
  }

  function matrix(className,first,groups) {
    const keys = modes[measure];
    const rows = [...groups,'all'].map(g=>[labels[g],...keys.map(key=>display(g,key))]);
    return `<section class="povertyMatrix ${className}" aria-label="${first}">
      ${table([first,...axes.slice(0,keys.length)],rows)}
    </section>`;
  }

  const scope = region + (area === 'urban' ? l(' (urbana)',' (urban)') : '');
  const headline = `<section class="panel lead povertyLead">
    <h2>${scope}</h2>
    <div><div class="big">${display('all','poorRate')}</div>
      <p>${l('de los ocupados viven en hogares por debajo de la línea de pobreza','of workers live in households below the poverty line')}</p></div>
    <div class="previewGap">
      <div>${l('Ocupados','Workers')}<b>${display('all','total')}</b></div>
      <div>${l('En hogares pobres','In poor households')}<b>${display('all','poor')}</b></div>
    </div>
  </section>`;

  // Rates always use the worker group as the denominator, regardless of table units.
  const bars = groups => groups.map(g=>{
    const rate = data[g].poorRate;
    return `<div class="povertyBar">
      <span>${labels[g]}</span><b>${display(g,'poorRate')}</b>
      <svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
        <rect width="100" height="4" fill="${rate==null?'none':'#e9eff5'}"/>
        <rect width="${rate??0}" height="4" fill="${groups===formal?'#22746f':'#235085'}"/>
      </svg>
    </div>`;
  }).join('');
  const compare = `<section class="panel povertyRates">
    <h2>${l('Pobreza en cada grupo laboral','Poverty within each worker group')}</h2>
    <div class="povertyBars">${bars(formal)}</div><div class="povertyBars">${bars(types)}</div>
  </section>`;
  const panels = `<div class="povertyGrid ${measure==='rate'?'povertyRateMode':''}">
    ${matrix('povertyFormal',byFormality,formal)}
    ${headline}
    ${matrix('povertyTypes',byType,types)}
    ${compare}
  </div>`;
  const source = l(
    `Cálculos propios con la ENAHO (${year}) del INEI. Ocupados de 14 años o más según su empleo principal y la pobreza monetaria de su hogar.`,
    `Estimates from INEI’s ENAHO (${year}). Workers aged 14+ by main job and household monetary poverty status.`
  ) + (cautions ? l(' * Estimación referencial.',' * Use estimate with caution.') : '') +
    (missing ? l(' — Base insuficiente.',' — Insufficient support.') : '');
  const method=copy(l,'poverty.method');
  const reliable=g=>data[g]?.poorRate!=null&&!data[g].flagged.includes('poorRate');
  const compareRates=formal.every(reliable);
  const lead=compareRates?l(
    `de los trabajadores informales vivía en hogares por debajo de la línea de pobreza en ${year}, frente al ${fmt(data.formal.poorRate,2)} % de los formales.`,
    `of informal workers lived in households below the poverty line in ${year}, compared with ${fmt(data.formal.poorRate,2)}% of formal workers.`):
    reliable('all')?l(`de los ocupados vivía en hogares por debajo de la línea de pobreza en ${year}.`,
                      `of workers lived in households below the poverty line in ${year}.`):'';
  root.innerHTML = heading(l('Empleo y pobreza monetaria','Employment and monetary poverty'),'ENAHO ('+year+')')+
    toolbar+finding(l,lead,lead?fmt(data[compareRates?'informal':'all'].poorRate,2)+' %':'')+panels+notes(source,method);

  root.querySelectorAll('.povertyTools select').forEach(el=>{
    el.onchange = () => {
      filters[el.id] = el.value;
      rerender();
    };
  });
  root.querySelector('[data-poverty="csv"]').onclick = () => {
    const keys = ['total','poor','nonpoor','totalShare','poorShare','nonpoorShare',
                  'poorRate','nonpoorRate','poorMix','nonpoorMix'];
    const titles = [labels.all,axes[0],axes[1],...['Total',axes[0],axes[1]].map(t=>t+' ('+measures.share+')'),
      ...axes.slice(0,2).map(t=>t+' ('+measures.rate+')'),...axes.slice(0,2).map(t=>t+' ('+measures.mix+')')];
    const header = [l('Fuente','Source'),l('Año','Year'),l('Territorio','Territory'),l('Área','Area'),
      l('Clasificación','Classification'),l('Grupo','Group'),...titles,l('Referenciales','Flagged estimates')];
    const rows = ['all',...formal,...types].map(g=>{
      const row = data[g], category = g==='all' ? labels.all : formal.includes(g) ? byFormality : byType;
      return ['INEI (ENAHO)',year,region,areas[area],category,labels[g],...keys.map(k=>row[k]),
        titles.filter((_,i)=>row.flagged.includes(keys[i])).join(' | ')];
    });
    download('ENAHO_'+code+'_'+area+'_'+year+'_pobreza',[header,...rows]);
  };
}
