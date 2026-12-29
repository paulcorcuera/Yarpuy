import {parseFacts} from './factsMarkdown.js';
import {factChart} from './factsData.js';
import {exportImage} from './figures.js';

const topics = {
  movilidad: ['Movilidad de asalariados', 'Employee transitions'],
  contratos: ['Nuevos contratos', 'New hires'],
  pobreza: ['Informalidad y pobreza', 'Informality and poverty'],
  edad: ['Empleo por edad', 'Jobs by age'],
  subempleo: ['Subempleo', 'Underemployment'],
  ingresos: ['Ingresos antes del cambio', 'Earnings before the move'],
  temporales: ['Con contrato temporal', 'Temporary workers'],
  tamano: ['Informalidad por tamaño', 'Informality by workplace size'],
  creacion: ['Creación de puestos', 'Job creation'],
  pensiones: ['Sin aporte a pensiones', 'Pension contribution gaps'],
  retorno: ['Retorno a la informalidad', 'Return to informality']
};
const datasets = {movilidad:'mobility', contratos:'payrollContracts', pobreza:'poverty', edad:'ageProfiles',
  subempleo:'underemployment', ingresos:'mobility', temporales:'transitions', tamano:'salariedSize', creacion:'payrollCreation',
  pensiones:'pensions', retorno:'workerEvents'};
const num = i => String(i+1).padStart(2,'0');
const local = ['127.0.0.1','localhost','[::1]'].includes(location.hostname);

// Headlines remain editable as plain text, including ones without a leading figure.
function headline(heading, title) {
  const number = title.match(/^(?:\d+(?:[.,]\d+)?\s*%|\d{1,3}(?:[ ,]\d{3})+)\s/);
  if (!number) {
    heading.textContent = title;
    return;
  }
  const statistic = document.createElement('strong');
  statistic.textContent = number[0].trim();
  heading.replaceChildren(statistic, title.slice(statistic.textContent.length));
}

export async function showFacts({root, session, l, file, download}) {
  const [,requested,...params] = location.hash.split('/');
  const option = params.join('/');
  const path = l('hechos/es.md','hechos/en.md');
  root.className = 'facts';
  root.innerHTML = `<p class="factWarning" role="alert" hidden></p><div class="factContent">${l('Cargando…','Loading…')}</div>`;
  const warning = root.querySelector('.factWarning');
  const content = root.querySelector('.factContent');
  let source, id, timer, stopped = false;
  session.dispose = () => {stopped = true; clearTimeout(timer)};

  async function refresh() {
    try {
      const response = await fetch('./'+path, {cache:'no-store'});
      if (!response.ok) throw Error(l('No se pudo leer el archivo.','Unable to read the file.'));
      const text = await response.text();
      if (stopped) return;
      if (source !== text) {
        const page = parseFacts(text);
        const first = !id;
        const selected = page.facts.find(f=>f.id===(id || requested)) || page.facts[0];
        if (first) {
          const payload = await file(datasets[selected.id]);
          if (stopped) return;
          id = selected.id;
          content.innerHTML = `<div class="factsHead"><h1></h1><div></div></div>
            <nav class="factNav" aria-label="${l('Elegir un hecho','Choose a fact')}"></nav>
            <article class="factArticle" data-id="${id}">
              <div class="factStory">
                <div class="factLead"></div><h2></h2>
                <details class="readGuide">
                  <summary>${l('Cómo leerlo','How to read it')}</summary>
                  <div class="factBody"></div><div class="factLinks"></div>
                </details>
              </div>
              <figure class="factFigure"></figure>
            </article>`;
          const figure = content.querySelector('figure');
          renderFigure({figure, session, l, id, option, payload, download});
          const [,current,...applied] = location.hash.split('/');
          if ((requested && requested !== current) || params.some((v,i) => v && v !== applied[i])) {
            const notice = document.createElement('p');
            notice.className = 'factWarning';
            notice.setAttribute('role','status');
            notice.textContent = l('La selección del enlace no está disponible. Se muestran los filtros indicados abajo.',
              'The linked selection is unavailable. The filters below show the selection in use.');
            figure.prepend(notice);
          }
        }
        // Replace only editorial content. Preserve focus, filters and chart selection while editing.
        content.querySelector('h1').textContent = page.title;
        content.querySelector('.factsHead div').innerHTML = page.intro;
        const nav = content.querySelector('.factNav');
        nav.innerHTML = page.facts.map((fact,i)=>`<a href="#hechos/${fact.id}" ${fact.id===id?'aria-current="page"':''}>
          <span>${num(i)}</span> ${l(...topics[fact.id])}</a>`).join('') +
          `<span class="factSelected" aria-hidden="true">${num(page.facts.indexOf(selected))} — ${l(...topics[id])}</span>
          <select aria-label="${l('Elegir un hecho','Choose a fact')}">${page.facts.map((f,i)=>
            `<option value="${f.id}" ${f.id===id?'selected':''}>${num(i)} — ${l(...topics[f.id])}</option>`
          ).join('')}</select>`;
        nav.querySelector('select').onchange = e=>{location.hash = '#hechos/'+e.target.value};
        headline(content.querySelector('h2'), selected.title);
        content.querySelector('.factLead').innerHTML = selected.lead;
        content.querySelector('.factBody').innerHTML = selected.body;
        content.querySelector('.factLinks').replaceChildren(...selected.links.map(({href,label})=>{
          const a = document.createElement('a');
          a.href = href;
          a.textContent = label+' →';
          return a;
        }));
        source = text;
      }
      warning.hidden = true;
    } catch (error) {
      if (stopped) return;
      if (!id) content.textContent = '';
      warning.textContent = local ? path+' · '+error.message :
        l('No se pudo cargar la sección. Vuelve a intentarlo.','Unable to load this section. Please retry.');
      warning.hidden = false;
    } finally {
      if (local && !stopped) timer = setTimeout(check, 1800);
    }
  }
  function check() {
    if (document.hidden) timer = setTimeout(check, 1800);
    else refresh();
  }
  await refresh();
}

function renderFigure({figure, session, l, id, option, payload, download}) {
  let chart = factChart(id, option, payload, l);
  if (chart.bars) return renderBars({figure,session,l,id,payload,download},chart);
  const format = v => v.toFixed(chart.digits).replace('.',l(',','.'))+l(' %','%');
  const integer = n => n.toLocaleString('en-US').replaceAll(',',l(' ', ','));
  const counts = (s,i) => integer(s.counts[i])+l(' de ',' of ')+integer(s.totals[i]);
  const ci = l('IC del 95 %','95% CI');
  const view = (key, name, active) =>
    `<button data-fact-view="${key}" aria-pressed="${active}">${name}</button>`;
  function draw() {
    session.observer?.disconnect();
    const {periods, series, title, options, selected, axis, source, retention} = chart;
    const readings = retention ? [...series, retention] : series;
    const detail = (s,i) => {
      if (s.counts) return counts(s,i);
      if (!s.samples) return '';
      const interval = i ? ci+' '+format(s.low[i])+' – '+format(s.high[i]) : l('Por definición','By definition');
      return interval+'\nn = '+integer(s.samples[i]);
    };
    const route = '#hechos/'+id+(selected?'/'+selected:'');
    if (location.hash !== route) history.replaceState(null,'',route);
    const filters = !options.length ? '' : id==='edad' || id==='contratos' ?
      `<label>${l('Año','Year')} <select>${options.map(o=>
        `<option ${o.id===selected?'selected':''} value="${o.id}">${o.label}</option>`).join('')}</select></label>` :
      `<div class="factSwitch">${options.map(o=>
        `<button data-option="${o.id}" aria-pressed="${o.id===selected}">${o.label}</button>`).join('')}</div>`;
    const table = `<div class="factTable" tabindex="0" role="region" aria-label="${title}"><table><thead><tr><th scope="col">${retention?l('Año','Year'):axis}</th>
      ${readings.map(s=>`<th scope="col">${s.name}${s.low&&!s.samples?' ('+ci+')':''}</th>`).join('')}</tr></thead>
      <tbody>${periods.map((p,i)=>`<tr><th scope="row">${p}</th>${readings.map(s=>
        `<td>${format(s.values[i])}${s.counts||s.samples?`<small>${detail(s,i)}</small>`:''}${s.low&&!s.samples?`<small>${format(s.low[i])} – ${format(s.high[i])}</small>`:''}</td>`
      ).join('')}</tr>`).join('')}</tbody></table></div>`;
    const plot = `<div class="factReading"><b></b>${readings.map((s,j)=>
        `<div class="${s===retention?'factRetention':'fs'+j}"><span>${s.name}</span><strong></strong>${s.counts||s.samples?'<small></small>':''}</div>`).join('')}</div>
      <div class="factCanvas" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="${periods.length-1}"
        aria-label="${title}. ${l('Usa las flechas para recorrer los datos.','Use arrow keys to explore the data.')}">
        <svg aria-hidden="true"></svg>
      </div><div class="factAxis">${axis}</div>`;
    figure.innerHTML = `<div class="factTools">${filters}
      <div class="factSwitch">${view('chart',l('Gráfico','Chart'),!session.table)}${view('table',l('Tabla','Table'),!!session.table)}</div></div>
      <figcaption>${title}</figcaption>
      <div class="factPlot">${session.table?table:plot}</div>
      ${chart.note?`<p class="factCI">${chart.note}</p>`:''}
      ${series[0].low&&!retention&&!session.table?`<p class="factCI">${l('Las líneas verticales muestran el IC del 95 % de la brecha ajustada.','Whiskers show the 95% CI of the adjusted gap.')}</p>`:''}
      <div class="factSource"><span>${source}</span><button data-fact-csv>${l('Descargar CSV','Download CSV')}</button>
        ${session.table?'':`<button data-fact-png>${l('Descargar PNG','Download PNG')}</button>`}</div>`;
    if (session.table) tableHint(figure, session, l);
    else {
      drawSeries(figure, session, chart, {format, readings, detail, id, l});
      const png = figure.querySelector('[data-fact-png]');
      png.onclick = async ()=>{
        png.disabled = true;
        try {await exportImage(figure.querySelector('.factPlot'))}
        catch {png.textContent = l('PNG no disponible','PNG unavailable')}
        finally {png.disabled = false}
      };
    }
    figure.querySelector('[data-fact-csv]').onclick = ()=>{
      const columns = [];
      for (const s of series) {
        columns.push({name:(s.countLabel || s.name)+' (%)',values:s.values});
        if (s.counts) columns.push({name:s.countLabel,values:s.counts},{name:s.name,values:s.totals});
        if (s.low) columns.push({name:ci+l(' inferior',' lower')+' (%)',values:s.low},
          {name:ci+l(' superior',' upper')+' (%)',values:s.high});
      }
      if (retention) columns.push(
        {name:l('Situación conocida','Known employment status'),values:series[0].samples},
        {name:retention.name+' (%)',values:retention.values},
        {name:l('Entrevistas enlazadas','Linked interviews'),values:retention.counts},
        {name:l('Muestra inicial','Initial sample'),values:retention.totals});
      if (chart.extraColumns) columns.push(...chart.extraColumns);
      download(['Yarpuy',id,selected].filter(Boolean).join('-'), [[axis,...columns.map(c=>c.name),l('Fuente','Source')],
        ...periods.map((p,i)=>[p,...columns.map(c=>c.values[i]),source])]);
    };
  }
  function change(value, focus) {
    if (value && value!==chart.selected) {
      chart = factChart(id, value, payload, l);
      session.factIndex = undefined;
    }
    draw();
    figure.querySelector(focus)?.focus({preventScroll:true});
  }
  figure.onchange = e=>change(e.target.value,'select');
  figure.onclick = e=>{
    const {option,factView} = e.target.dataset;
    if (option) change(option,'[data-option="'+option+'"]');
    if (factView) {
      session.table = factView==='table';
      change(null,'[data-fact-view="'+factView+'"]');
    }
  };
  draw();
}

function tableHint(figure, session, l) {
  const box = figure.querySelector('.factTable');
  if (!box) return;
  const hint = document.createElement('p');
  hint.className = 'scrollHelp';
  hint.textContent = l('Desliza la tabla o usa las flechas para ver más columnas.',
    'Scroll across the table or use the arrow keys for more columns.');
  box.before(hint);
  session.observer = new ResizeObserver(() => {
    hint.hidden = box.scrollWidth <= box.clientWidth;
  });
  session.observer.observe(box);
}

function splitBars({bars,columns,total,gap},fmt,l){
  const summary=l('Sin aporte reciente','No recent contribution');
  return `<div class="pensionGap">
    <div class="gapTotal">${summary} <strong>${fmt(total,'count')}</strong>
    <span>${fmt(gap,'pct')}${l(' de los trabajadores clasificados',' of classified workers')}</span></div>
    ${bars.map(({name,value,other},i)=>`<div class="gapRule">
      <h3>${name}</h3>
      <svg aria-hidden="true" viewBox="0 0 100 10" width="100%" height="20" preserveAspectRatio="none">
        <rect width="${value}" height="10" fill="var(--informal)"/>
        <rect x="${value}" width="${other}" height="10" fill="var(--formal)"/>
      </svg>
      ${[0,1].map(j=>`<div><span>${columns[j].name}</span>
        <strong>${fmt(columns[j].values[i],'pct')}</strong>
        <small>${fmt(columns[j+2].values[i],'count')}${l(' personas',' workers')}</small></div>`).join('')}
    </div>`).join('')}
  </div>`;
}

function renderBars({figure,session,l,id,payload,download},chart) {
  const fmt=(v,type)=>{
    if(v==null)return '—';
    if(type==='pct')return v.toFixed(1).replace('.',l(',','.'))+l(' %','%');
    const sign=v<0?'−':type==='signed'&&v>0?'+':'';
    return sign+Math.round(Math.abs(v)).toLocaleString('en-US').replaceAll(',',l(' ', ','));
  };
  function draw(){
    session.observer?.disconnect();
    const {selected,fields,axis,bars,main,other,columns,source,flags}=chart;
    history.replaceState(null,'','#hechos/'+id+'/'+selected);
    const mark=i=>flags?.[i]?' *':'';
    const filters=fields.map(({label,value,items},i)=>items.length===1?'':`<label>${label}
      <select data-field="${i}">${items.map(([k,n])=>`<option value="${k}" ${k===value?'selected':''}>${n}</option>`).join('')}</select></label>`).join('');
    const view=(key,name,active)=>`<button data-fact-view="${key}" aria-pressed="${active}">${name}</button>`;
    const toggle=`<div class="factSwitch">${view('chart',l('Gráfico','Chart'),!session.table)}${view('table',l('Tabla','Table'),!!session.table)}</div>`;
    let content;
    if(session.table){
      content=`<div class="factTable" tabindex="0" role="region" aria-label="${chart.title}"><table><thead><tr><th scope="col">${axis}</th>
        ${columns.map(c=>`<th scope="col">${c.name}</th>`).join('')}</tr></thead><tbody>
        ${bars.map(({name},i)=>`<tr><th scope="row">${name}${mark(i)}</th>${columns.map(c=>`<td>${fmt(c.values[i],c.type)}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div>`;
    }else if(chart.split){
      content=splitBars(chart,fmt,l);
    }else{
      const values=bars.map(b=>b.value);
      const min=Math.min(0,...values), max=chart.ceiling??Math.max(0,...values);
      // Use one numeric coordinate system for every row. Only the outer SVG
      // depends on the viewport, so resizing cannot change relative lengths.
      const span=500,scale=v=>span*(v-min)/(max-min||1),zero=scale(0);
      content=`<div class="categoryBars">
        <div class="barHeader"><span>${axis}</span><span>${columns[main].name}</span>${other==null?'':`<span>${columns[other].name}</span>`}</div>
        ${bars.map(({name,value,other:secondary},i)=>{
          const x=scale(value);
          return `<div class="categoryBar ${chart.tones?.[i]||'informal'}">
            <span>${name}${mark(i)}</span>
            <b>${fmt(value,columns[main].type)}</b>${other==null?'':`<span>${fmt(secondary,columns[other].type)}</span>`}
            <svg aria-hidden="true" width="100%" height="10" viewBox="0 0 ${span} 10" preserveAspectRatio="none">
              <rect class="barTrack" width="${span}" height="10" rx="2"/>
              <rect class="barValue" x="${Math.min(zero,x)}" width="${Math.abs(x-zero)}" height="10" rx="1.5"/>
              ${min<0?`<line x1="${zero}" x2="${zero}" y1="0" y2="10" vector-effect="non-scaling-stroke"/>`:''}
            </svg></div>`;
        }).join('')}</div>`;
    }
    figure.innerHTML=`<div class="factTools categoryTools">${filters}${toggle}</div>
      <figcaption>${chart.title}</figcaption><div class="factPlot">${content}</div>
      <p class="factCI">${chart.note}</p><div class="factSource"><span>${source}</span>
      <button data-fact-csv>${l('Descargar CSV','Download CSV')}</button>
      ${session.table?'':`<button data-fact-png>${l('Descargar PNG','Download PNG')}</button>`}</div>`;
    if (session.table) tableHint(figure, session, l);
    figure.querySelector('[data-fact-csv]').onclick=()=>{
      const headers=columns.map(c=>c.name+(c.type==='pct'?' (%)':''));
      const rows=bars.map(({name},i)=>[name,...columns.map(c=>c.values[i]),...(flags?[Number(flags[i])]:[]),source]);
      download('Yarpuy-'+id+'-'+selected.replaceAll('/','-'),[
        [axis,...headers,...(flags?[l('Referencial','Caution')]:[]),l('Fuente','Source')],...rows]);
    };
    const png=figure.querySelector('[data-fact-png]');
    if(png)png.onclick=async()=>{
      png.disabled=true;
      try{await exportImage(figure.querySelector('.factPlot'))}
      catch{png.textContent=l('PNG no disponible','PNG unavailable')}
      finally{png.disabled=false}
    };
  }
  figure.onchange=e=>{
    const idx=e.target.dataset.field;
    const options=chart.fields.map(f=>f.value);
    options[idx]=e.target.value;
    chart=factChart(id,options.join('/'),payload,l);
    draw();
    figure.querySelector('[data-field="'+idx+'"]')?.focus({preventScroll:true});
  };
  figure.onclick=e=>{
    const view=e.target.dataset.factView;
    if(!view)return;
    session.table=view==='table';
    draw();
    figure.querySelector('[data-fact-view="'+view+'"]').focus({preventScroll:true});
  };
  draw();
}

// Use one focusable cursor for mouse, touch and keyboard. Values stay above the plot.
function drawSeries(figure, session, {periods,series,axis,retention}, {format,readings,detail,id,l}) {
  const canvas = figure.querySelector('.factCanvas'), svg = canvas.querySelector('svg');
  const stamp = figure.querySelector('.factReading b'), values = figure.querySelectorAll('.factReading strong');
  const details = figure.querySelectorAll('.factReading small');
  const bars = id==='subempleo' || id==='ingresos';
  const n = periods.length;
  const monthly = id==='contratos';
  const monthName = monthly && new Intl.DateTimeFormat(l('es-PE','en'), {month:'short',timeZone:'UTC'});
  const months = monthly && periods.map(p=>monthName.format(new Date(p+'-01T00:00:00Z')).replace('.',''));
  // Keep the same percentage scale when zooming in on a single payroll year.
  const floor = monthly ? 40 : 0;
  const max = Math.max(...series.flatMap(s=>s.high || s.values));
  const step = monthly ? 10 : [2,5,10,20,25,50].find(v=>max/v<=5.5);
  const ceiling = monthly ? 90 : Math.ceil(max/step)*step;
  // Start on the published comparison and keep the cursor when returning from the table.
  let active = session.factIndex ?? (id==='edad'?1:id==='ingresos'?0:n-1);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const left = 46, right = w-(retention?36:23), top = 12, bottom = h-26;
    const interval = (right-left)/(bars?n:n-1);
    const x = i=>left+interval*(i+(bars ? 0.5 : 0));
    const y = v=>bottom-(bottom-top)*(v-floor)/(ceiling-floor);
    const line = (x1,y1,x2,y2,cls)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
    let html = '';
    for (let v=floor;v<=ceiling;v+=step) {
      html += line(left,y(v),right,y(v),'factGrid')+`<text x="${left-8}" y="${y(v)+4}" text-anchor="end">${v}%</text>`;
    }
    const tick = (i,label)=>`<text x="${x(i)}" y="${h-5}" text-anchor="middle">${label}</text>`;
    if (monthly && n>12) {
      periods.forEach((p,i)=>{
        if (!i || (p.endsWith('-01') && (interval*11>=40 || Number(p.slice(0,4))%2===0))) html += tick(i,p.slice(0,4));
      });
    } else {
      const stride = Math.ceil((monthly?36:50)/interval);
      const count = bars ? n : Math.max(2, Math.floor((n-1)/stride)+1);
      for (let k=0;k<count;k++) {
        const i = Math.round(k*(n-1)/(count-1));
        html += tick(i,monthly?months[i]:periods[i]);
      }
    }
    html += '<g class="factFocus"></g>';
    const width = Math.min(45,interval*.31);
    for (const [j,s] of series.entries()) {
      html += `<g class="fs${j}">`;
      if (bars) {
        s.values.forEach((v,i)=>{
          const cx = x(i)+(j-.5)*(width+4);
          html += `<rect x="${cx-width/2}" y="${y(v)}" width="${width}" height="${bottom-y(v)}" rx="2"/>`;
          if (s.low) {
            const lo = y(s.low[i]), hi = y(s.high[i]);
            html += line(cx,lo,cx,hi,'whisker')+line(cx-5,lo,cx+5,lo,'whisker')+line(cx-5,hi,cx+5,hi,'whisker');
          }
        });
      } else {
        html += `<polyline points="${s.values.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>`;
        if (retention) html += s.values.map((v,i)=>
          `<text class="factRate" x="${x(i)}" y="${y(v)-14}" text-anchor="middle">${format(v)}</text>`).join('');
        if (!monthly || n<=12) html += s.values.map((v,i)=>j===0 ? `<circle cx="${x(i)}" cy="${y(v)}" r="3.4"/>` :
          `<rect class="factSquare" x="${x(i)-3}" y="${y(v)-3}" width="6" height="6"/>`).join('');
      }
      html += '</g>';
    }
    svg.innerHTML = html+'<g class="factPoints"></g>';
    function select(i) {
      active = Math.max(0,Math.min(i,n-1));
      session.factIndex = active;
      stamp.textContent = monthly ? months[active]+' '+periods[active].slice(0,4) :
        (retention?l('Año ','Year '):'')+periods[active];
      readings.forEach((s,j)=>{
        values[j].textContent = format(s.values[active]);
        if (s.counts||s.samples) details[j].textContent = detail(s,active);
      });
      canvas.setAttribute('aria-valuenow',active);
      canvas.setAttribute('aria-valuetext',axis+' '+stamp.textContent+', '+
        readings.map((s,j)=>s.name+' '+values[j].textContent+(s.counts||s.samples?', '+details[j].textContent:'')).join(', '));
      const cx = x(active);
      svg.querySelector('.factFocus').innerHTML = bars ?
        `<rect x="${cx-interval*.46}" width="${interval*.92}" y="${top}" height="${bottom-top}"/>` :
        line(cx,top,cx,bottom,'guide');
      if (!bars) svg.querySelector('.factPoints').innerHTML = series.map((s,j)=>
        `<circle class="fs${j}" cx="${cx}" cy="${y(s.values[active])}" r="5.5"/>`).join('');
    }
    canvas.onpointermove = canvas.onpointerdown = e=>{
      const i = Math.round((e.clientX-canvas.getBoundingClientRect().left-x(0))/interval);
      if (i!==active) select(i);
    };
    canvas.onkeydown = e=>{
      const keys = {Home:0,End:n-1,ArrowLeft:active-1,ArrowRight:active+1,ArrowUp:active+1,ArrowDown:active-1};
      if (Object.hasOwn(keys,e.key)) {e.preventDefault(); select(keys[e.key])}
    };
    select(active);
  }
  session.observer = new ResizeObserver(resize);
  session.observer.observe(canvas);
  resize();
}
