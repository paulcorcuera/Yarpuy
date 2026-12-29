// Encuesta Permanente de Empleo Nacional (EPEN). El paquete contiene solo datos agregados.
// 00 = nacional. La geometría 15 representa el dominio conjunto de Lima y Callao.
(() => {
  'use strict';

  const {regions, shapes} = window.territorialData;
  const codes = Object.keys(shapes).sort((a,b) => regions[a].name.localeCompare(regions[b].name,'es'));
  const profileKeys = ['informal','urbana','peso','participacion','ocupacion','desempleo',
    'cuenta','mujeres','pension','horas','ingreso'];
  const urbanBins = [30,40,50,60,65,70,75];
  const bins = {
    informal:[50,60,65,70,75,80,85], urbana:urbanBins, peso:urbanBins,
    cambio:[-2,-1,-.5,.5,1,2], participacion:[65,68,71,74,77], ocupacion:[62,65,68,71,74],
    cuenta:[30,34,38,42,46], pension:[20,30,40,50,60], ingreso:[1200,1400,1600,1800,2000]
  };
  const palette = k => k==='cambio' ? ['#11596c','#268292','#9bd1cf','#eee9dc','#eac2a2','#ce794c','#9d4635']
    : bins[k].length===7 ? ['#ecf5f2','#d0e9df','#9ed8c6','#68bcaf','#389699','#217582','#105568','#102f50']
    : ['#dfefeb','#b1dfd0','#6cbfb2','#339397','#176477','#103b5e'];

  // Posiciones verticales de las etiquetas de los 24 dominios en el lienzo 660 × 557.
  const left = {'24':99,'20':135,'14':171,'06':207,'13':243,'02':279,'15':325,'09':361,'11':397,'05':433,'04':475};
  const right = {'01':65,'16':103,'22':155,'10':197,'19':233,'25':269,'12':302,'17':336,'08':370,'03':404,'21':441,'18':482,'23':522};
  const datum = (c,k) => {
    const r = regions[c];
    if (k!=='cambio') return r[k];
    // La diferencia no hereda el intervalo ni la población estimada de los niveles.
    return [r.informal[0]-r.previous.informal[0], null, null, null, r.informal[4] || r.previous.informal[4]];
  };
  const gap = (a,b) => !b || a[4] || b[4] ? null : a[0]-b[0];
  const peer = (c,requested) => Object.hasOwn(regions,requested) && requested!==c ? requested : c==='00'?'20':'00';
  let sortBy='name', descending=false;
  let lastReference='00';

  function departmentMap({shapes,code,colors,regionName,title,edges:cuts,get,format,root,l,scaleLabel}){
    const codes=Object.keys(shapes).sort((a,b)=>regionName(a).localeCompare(regionName(b),'es'));
    const westGuides=shapes['07']?{...left,'15':311,'07':341,'09':373,'11':405,'05':437}:left;
    const national=code==='00';
    const find=selector=>root.querySelector(selector);
    function drawing(){
      const sorted=[...codes.filter(c=>c!==code),...(national?[]:[code])];
      let paths='',labels='';
      for(const c of sorted){
        const {path,center:[x,y]}=shapes[c],v=get(c);
        const selected=code===c,west=!!westGuides[c],ty=west?westGuides[c]:right[c];
        const tx=west?130:530,ex=west?tx+7:tx-7;
        const label=regionName(c)+', '+format(v);
        const fill=colors[cuts.filter(t=>v>=t).length];
        paths+=`<g class="district" role="button" aria-pressed="${selected}" tabindex="0" data-code="${c}" aria-label="${label}"><path fill="${fill}" fill-rule="evenodd" d="${path}"/></g>`;
        const bend=west?Math.min(x-12,ex+30):Math.max(x+12,ex-30);
        labels+=`<g aria-hidden="true" class="guide${selected?' selected':''}" data-code="${c}">
          <path d="M${x} ${y} L${bend} ${ty} H${ex}"/><circle cx="${x}" cy="${y}" r="${selected?4.4:2.15}"/>
          <text x="${tx}" y="${ty+4.6}" text-anchor="${west?'end':'start'}">${regionName(c)}</text></g>`;
      }
      return `<button type="button" class="mapZoom" aria-pressed="false">${l("Ampliar mapa","Enlarge map")}</button><div class="mapWindow"><div class="mapbox"><svg viewBox="0 0 660 557" role="group" aria-label="${title}">${paths}${labels}</svg><div id="mapTip" hidden></div></div></div>`;
    }

    function bindMap(){
      const box=find('.mapbox'), tip=find('#mapTip');
      root.querySelectorAll('.scale span').forEach((span,i)=>span.style.backgroundColor=colors[i]);
      const clear=()=>{tip.hidden=true;box.querySelector('.hovered')?.classList.remove('hovered')};
      function show(e){
        const c=e.target.closest('[data-code]')?.dataset.code;
        clear();
        if(!c)return;
        find('.district[data-code="'+c+'"]').classList.add('hovered');
        const rect=box.getBoundingClientRect(),[x,y]=shapes[c].center;
        tip.textContent=regionName(c)+' ('+format(get(c))+')';
        tip.hidden=false;
        tip.style.left=Math.max(0,Math.min(rect.width-tip.offsetWidth,x*rect.width/660-tip.offsetWidth/2))+'px';
        tip.style.top=Math.max(0,y*rect.height/557-tip.offsetHeight-10)+'px';
      }
      const zoom=find('.mapZoom');
      zoom.onclick=e=>{
        e.stopPropagation();
        const active=box.parentNode.classList.toggle('enlarged');
        zoom.setAttribute('aria-pressed',active);
        zoom.textContent=active?l('Ver mapa completo','Fit map'):l('Ampliar mapa','Enlarge map');
        if(active)box.parentNode.scrollLeft=(box.offsetWidth-box.parentNode.clientWidth)/2;
      };
      box.onpointerover=show;
      box.onfocusin=show;
      box.onpointerleave=clear;
      box.onfocusout=clear;
      box.onkeydown=e=>{
        if(e.key==='Escape')clear();
        if(['Enter',' '].includes(e.key) && e.target.matches('g[data-code]')){
          e.preventDefault();
          e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
        }
      };
    }

    function legend(){
      const edges=cuts.map(v=>v.toLocaleString('en-US'));
      const label=scaleLabel;
      return `<div class="scaleTitle">${label}</div><div class="scale">${colors.map((_,i)=>
        `<div><span></span>${i===0?'&lt; '+edges[0]:i===edges.length?'≥ '+edges[i-1]:edges[i-1]+'–&lt;'+edges[i]}</div>`).join('')}</div>`;
    }


    return {drawing,bindMap,legend};
  }
  window.departmentMap=departmentMap;
  // Reuse the map's thresholds and colors in the introduction.
  window.informalScale={edges:bins.informal,colors:palette('informal')};

  function renderAtlas(view,lang,container,annual,employmentQuality,copy,{finding,viewSwitch}) {
    const en = lang==='en';
    const l = (es,english) => en ? english : es;
    const map = view==='mapa';
    const [,place,measure,ref,mode] = location.hash.slice(1).split('/');
    // Evitar que un enlace con un dominio ausente muestre un total nacional como sustituto.
    const unknownPlace = place && !Object.hasOwn(regions,place);
    const unknownRef = !map && ref && !Object.hasOwn(regions,ref);
    const unknownMetric = measure && !Object.hasOwn(bins,measure);
    if(unknownPlace || unknownRef || unknownMetric){
      const grouped = place==='07' || (!map && ref==='07');
      const heading = grouped ? l('Lima y Callao','Lima and Callao')
        : l('Selección no disponible','Selection unavailable');
      const reason = grouped ? l('La EPEN agrupa Lima y Callao.','EPEN reports Lima and Callao together.')
        : l('El enlace no corresponde a una serie disponible.','This link does not match an available series.');
      container.innerHTML = `<div class="territorial"><div class="pageTitle"><h1>${heading}</h1></div>
        <p>${reason}</p><div class="tools"><button>${grouped?l('Ver Lima y Callao','View Lima and Callao'):l('Ver mapa','Show map')}</button></div></div>`;
      container.querySelector('button').onclick=()=>window.navigateAtlas(grouped?'#perfil/15/urbana/00':'#mapa/00/urbana');
      return;
    }
    const code = Object.hasOwn(regions,place) ? place : map?'00':'20';
    const metric = Object.hasOwn(bins,measure) ? measure : 'urbana';
    const evolution=!map&&mode==='trend';
    const table = map && ref==='tabla';
    const other = peer(code, map?lastReference:ref);
    if (!map) lastReference = other;
    const urban = metric==='urbana';
    const trend = metric==='cambio';
    const regionName = c => c==='00' ? l('Nacional','National') : en && c==='15' ? 'Lima and Callao' : regions[c].name;
    const titles = {
      informal:l('Empleo informal total','Informal employment (total)'),
      urbana:l('Empleo informal urbano','Urban informal employment'),
      peso:l('Informales urbanos en el empleo total','Urban informal workers as a share of all workers'),
      cambio:l('Cambio en el empleo informal','Change in the informal employment rate'),
      participacion:l('Participación laboral','Labor force participation'),
      ocupacion:l('Tasa de ocupación','Employment rate'),
      cuenta:l('Trabajo por cuenta propia','Own-account work'),
      pension:l('Afiliación a pensiones','Pension coverage'),
      ingreso:l('Ingreso laboral mensual','Monthly labor income'),
      desempleo:l('Tasa de desempleo','Unemployment rate'),
      horas:l('Horas semanales promedio','Average weekly hours'),
      mujeres:l('Mujeres en el empleo','Women’s share of employment')
    };
    const rowNames = {...titles,
      informal:l('Empleo informal (total)','Informal employment (total)'),
      urbana:l('Empleo informal (área urbana)','Informal employment (urban)'),
      peso:l('Informales urbanos sobre el empleo total','Urban informal workers as a share of all workers'),
      cuenta:l('Ocupados por cuenta propia','Own-account workers'),
      ingreso:l('Ingreso mensual medio (ingresos positivos)','Mean monthly income (positive incomes)')
    };
    const bases = {
      informal:l('Porcentaje de ocupados con empleo informal','Share of all workers in informal employment'),
      urbana:l('Porcentaje de ocupados urbanos con empleo informal','Share of urban workers in informal employment'),
      peso:l('Porcentaje de todos los ocupados que viven en el área urbana y tienen empleo informal',
        'Share of all workers who live in urban areas and have informal jobs'),
      cambio:l('Variación de la tasa total de empleo informal de 2024 a 2025','Change in the overall informal employment rate from 2024 to 2025'),
      participacion:l('Porcentaje de residentes de 14 años o más que trabajan o buscan empleo','Share of residents aged 14 or older who work or seek work'),
      ocupacion:l('Porcentaje de residentes de 14 años o más que trabajan','Share of residents aged 14 or older who work'),
      cuenta:l('Porcentaje de ocupados que trabajan por cuenta propia','Share of employed people who work on their own account'),
      pension:l('Porcentaje de ocupados afiliados a pensiones entre quienes respondieron','Share of employed respondents enrolled in a pension plan'),
      ingreso:l('Promedio en soles corrientes entre ocupados con ingresos positivos','Mean in current soles for workers with positive earnings'),
      desempleo:l('Porcentaje de la fuerza laboral sin empleo y en búsqueda de trabajo','Share of the labor force unemployed and looking for work'),
      horas:l('Horas efectivamente trabajadas la semana pasada en las ocupaciones principal y secundaria','Actual hours worked last week in main and secondary jobs'),
      mujeres:l('Porcentaje de mujeres entre todos los ocupados','Share of women among all workers')
    };

    const pp=l('p.p.','pp');
    const unit=k=>({ingreso:'S/',horas:'h',cambio:pp})[k] || '%';
    const gapUnit=k=>unit(k)==='%' ? pp : unit(k);
    const num=(v,digits=0)=>v.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
    const display=(v,u,signed=false)=>{
      if (v==null) return '—';
      const sign=v<0?'−':signed && v>0?'+':'';
      const x=num(Math.abs(v),v!==0&&Math.abs(v)<0.005?3:2);
      return sign+(u==='S/'?'S/ '+x:x+' '+u);
    };
    const fmt=(k,val)=>display(val,unit(k),k==='cambio');
    const marked=(k,a)=>fmt(k,a[0])+(a[4]?' *':'');
    const comparison=(k,a,b)=>display(gap(a,b),gapUnit(k),true);
    const interval=(k,a)=>unit(k)==='S/' ? 'S/ '+num(a[1],2)+' – '+num(a[2],2)
      : num(a[1],2)+' – '+num(a[2],2)+' '+unit(k);
    const national=code==='00';
    const name=regionName(code), benchmark=regionName(other);
    const current=regions[code], comparisonRegion=regions[other];
    const nationalLabel=urban?l('Promedio urbano nacional','National urban average'):regionName('00');
    const years=map&&!trend?'2025':'2024–2025';
    const title=map?titles[metric]+l(' por región',' by region') :
      national?l('Perfil nacional','National profile'):l('Perfil de '+name,name+' profile');
    const selectable=['00',...codes];
    const select=(id,label,values,selected,format)=>`<label id="${id}Label"><span>${label}</span>
      <select id="${id}">${values.map(v=>`<option value="${v}"${v===selected?' selected':''}>${format(v)}</option>`).join('')}</select></label>`;
    const tools=`<div class="tools">
      ${select('territory',l('Región','Region'),selectable,code,regionName)}
      ${map?select('metric',l('Indicador','Indicator'),Object.keys(bins),metric,k=>en&&k==='peso'?'Urban informal share of all workers':titles[k])
        :select('area',l('Área destacada','Featured area'),['0','1'],urban?'1':'0',v=>v==='1'?l('Urbana','Urban'):l('Total','Total'))
          +(evolution?'':select('compare',l('Comparar con','Compare with'),selectable.filter(c=>c!==code),other,regionName))}
      <div id="atlasTools">
        <button data-tool="history">${l('Tendencias','Trends')}</button>
        ${map?`<button data-tool="toggle">${table?l('Ver mapa','Show map'):l('Ver tabla','Show table')}</button>`
          :`<button data-tool="back">${l('Ver mapa','Show map')}</button><button data-tool="print">${l('Imprimir','Print')}</button>`}
        <button data-tool="csv">${l('Descargar CSV','Download CSV')}</button>
      </div>
    </div>`;
    const sourceYears=map&&!table?'2024–2025':years;
    const source=l('Cálculos propios con la EPEN ('+sourceYears+') del INEI. Residentes de 14 años o más.',
      'Estimates based on INEI’s EPEN ('+sourceYears+'). Residents aged 14 and over.')+
      (map||code==='15'||other==='15'?l(' Lima y Callao se presentan juntos.',' Lima and Callao are grouped together.'):'')+
      (map&&!table?l(' Límites referenciales del IGN (2020), vía OCHA/HDX.',' Approximate boundaries from IGN (2020) via OCHA/HDX.'):'');
    const root=document.createElement('div');
    root.className=map?'territorial':'territorial profile';
    const find=selector=>root.querySelector(selector);
    const sortedCodes=()=>[...codes].sort((a,b)=>(descending?-1:1)*(sortBy==='value'?
      datum(a,metric)[0]-datum(b,metric)[0]:regionName(a).localeCompare(regionName(b),lang)));
    const intro=`<h2>${bases[metric]}</h2>`;
    const colors=palette(metric);
    const ic=l('Intervalo de confianza (95 %)','95% confidence interval');
    const population=l('Población estimada','Estimated population');
    const difference=l('Diferencia','Difference');
    const ascending=key=>sortBy!==key?'none':descending?'descending':'ascending';
    const rowLabel=l('Indicador','Indicator');

    function mapTable(){
      const sort=(id,text)=>`<th scope="col" aria-sort="${ascending(id)}"><button data-sort="${id}">${text} ${sortBy!==id?'↕':descending?'↓':'↑'}</button></th>`;
      const columns=trend?'<th>2024</th><th>2025</th>'+sort('value',l('Cambio anual','Annual change')):
        sort('value','2025')+`<th>${ic}</th><th>${population}</th><th>${l('Diferencia con el promedio nacional','Difference from national average')}</th>`;
      const rows=['00',...sortedCodes()].map(c=>{
        const t=regions[c],a=datum(c,metric);
        const values=trend?`<td>${marked('informal',t.previous.informal)}</td><td>${marked('informal',t.informal)}</td><td><b>${marked(metric,a)}</b></td>`:
          `<td><b>${marked(metric,a)}</b></td><td>${interval(metric,a)}</td><td>${num(a[3])}</td><td>${c==='00'?'—':comparison(metric,a,datum('00',metric))}</td>`;
        return `<tr class="${c===code?'highlight':''}"><th scope="row"><button data-code="${c}" data-nav="perfil">${regionName(c)}</button></th>${values}</tr>`;
      }).join('');
      return `<section class="panel statistics">${intro}<div class="atlasScroll" tabindex="0"><table aria-label="${title}"><thead><tr>${sort('name',l('Región','Region'))}${columns}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
    }

    const {drawing,bindMap,legend}=departmentMap({shapes,code,colors,regionName,title,
      edges:bins[metric],get:c=>datum(c,metric)[0],format:v=>fmt(metric,v),root,l,
      scaleLabel:trend?l('Cambio en puntos porcentuales','Change in percentage points'):
        metric==='ingreso'?l('Soles corrientes','Current soles'):l('Porcentaje','Percent')});

    function mapPanel(){
      const a=datum(code,metric), b=datum('00',metric);
      const foot=trend?`<p>${marked('informal',current.previous.informal)} ${l('en 2024 y','in 2024 and')} ${marked('informal',current.informal)} ${l('en','in')} 2025</p>`:
        `<p>${titles[metric]}</p><details><summary>${ic}</summary>${interval(metric,a)}</details>`;
      const urbanCount=['urbana','peso'].includes(metric);
      const baseLabel=urban?l('Ocupados urbanos','Urban workers'):l('Total de ocupados','All workers');
      const context=urbanCount?`<div class="previewGap">
          <div>${l('Informales urbanos','Urban informal workers')}<b>${num(current.counts[2])}</b></div>
          <div>${baseLabel}<b>${num(current.counts[urban?1:0])}</b></div>
        </div>`:'';
      const gapBox=national?context:`<div class="previewGap"><div>${nationalLabel}<b>${fmt(metric,b[0])}</b></div>
        <div>${difference}<b>${comparison(metric,a,b)}</b></div></div>`;
      const link=national?l('Ver perfil nacional','View national profile'):l('Ver perfil de '+name,'View '+name+' profile');
      const focusLabels=[
        l('Entre todos los ocupados','Among all workers'),
        l('Entre los ocupados urbanos','Among urban workers'),
        l('Informales urbanos sobre el total','Urban informal workers among all workers'),
        l('Cambio de la tasa total desde 2024','Change in the overall rate since 2024')
      ];
      const rates=['informal','urbana','peso','cambio'].map((k,i)=>
        `<button data-metric="${k}" aria-pressed="${k===metric}"><span>${focusLabels[i]}</span><b>${marked(k,datum(code,k))}</b></button>`).join('');
      return `<div class="atlasGrid">
        <div class="panel carto">${intro}${drawing()}${legend()}</div>
        <div id="preview"><div class="panel lead"><div><h2>${name}</h2>
          <div class="big">${marked(metric,a)}</div>${foot}</div>${gapBox}
          <button class="profileLink" data-nav="perfil">${link} &nbsp; →</button>
        </div>
        <div class="panel focusRates"><h2>${l('Empleo informal','Informal employment')} (2025)</h2>
          ${rates}<a class="bookLink" href="./perfiles-departamentales.pdf" target="_blank" rel="noopener">${l('24 perfiles regionales (PDF)','24 regional profiles (PDF, Spanish)')}</a>
        </div></div>
      </div>`;
    }

    const scope=urban?'urban':'total';
    // EPEN trends also reports the urban rate missing from the 2024 profile.
    const previous={...current.previous,urbana:annual.data[code].urban.informal[annual.periods.indexOf('2024')]};
    const informalCount=c=>annual.data[c][scope].informales.at(-1);
    const amount=informalCount(code),nationalCount=informalCount('00')[0];
    const countryShare=100*amount[0]/nationalCount;
    const shareLabel=urban?l('Participación en el empleo informal urbano del país','Share of nationwide urban informal employment'):
      l('Participación en el empleo informal del país','Share of nationwide informal employment');
    const shareBase=urban?l('Ocupados informales urbanos del Perú','Informal urban workers in Peru'):
      l('Ocupados informales del Perú','Informal workers in Peru');
    const quality=c=>employmentQuality[c][scope]['2024'];
    const statuses={adequate:l('Empleo adecuado','Adequate employment'),under:l('Subempleo','Underemployment'),unemployed:l('Desempleo','Unemployment')};
    const laborForce=urban?l('PEA urbana de 14 años o más','Urban labor force aged 14+'):l('PEA de 14 años o más','Labor force aged 14+');
    function qualityBlock(){
      const keys=Object.keys(statuses);
      const bars=[code,other].map(c=>{
        const data=quality(c);
        return `<div class="qualityRow"><h3>${regionName(c)}</h3>
          <div class="qualityBar" aria-hidden="true">${keys.map(k=>`<span class="q-${k}" data-width="${data[k].rate}"></span>`).join('')}</div>
          <dl>${keys.map(k=>`<div><dt><i class="q-${k}"></i>${statuses[k]}</dt><dd>${display(data[k].rate,'%')}${data[k].flag?' *':''}</dd></div>`).join('')}</dl>
        </div>`;
      }).join('');
      const flagged=[code,other].some(c=>keys.some(k=>quality(c)[k].flag));
      return `<section class="regionalQuality">
        <h2>${l('Empleo adecuado y subempleo','Adequate employment and underemployment')} (2024)</h2>
        <p>${urban?l('Porcentaje de la población económicamente activa urbana de 14 años o más','Share of the urban labor force aged 14+'):l('Porcentaje de la población económicamente activa de 14 años o más','Share of the labor force aged 14+')} (INEI, EPEN 2024)</p>
        <div class="qualityPair">${bars}</div>
        ${flagged?`<p>* ${l('Estimación referencial por precisión limitada.','Low precision. Interpret with caution.')}</p>`:''}
        <a href="#underemployment/${code}/${scope}/2024/rate">${l('Ver subempleo por horas y por ingresos','Explore hours- and income-related underemployment')} →</a>
      </section>`;
    }
    function profile(){
      const key=urban?'urbana':'informal',a=current[key];
      const annualKeys=profileKeys.filter(k=>previous[k]);
      const flagged=profileKeys.some(k=>current[k][4] || previous[k]?.[4] || comparisonRegion[k][4]);
      const row=(k,overTime)=>{
        const cur=current[k],ref=overTime?previous[k]:comparisonRegion[k];
        const local=`<td><b>${marked(k,cur)}</b>${overTime?'':'<small class="onPaper">'+interval(k,cur)+'</small>'}</td>`;
        const otherCell=`<td>${marked(k,ref)}</td>`;
        const highlight=(overTime&&metric==='cambio'?'informal':metric)===k;
        return `<tr class="${highlight?'highlight':''}"><th scope="row">${rowNames[k]}</th>
          ${overTime?otherCell+local:local+otherCell}<td>${comparison(k,cur,ref)}</td></tr>`;
      };
      const panel=(caption,keys,overTime=false)=>{
        const headings=overTime?`<th>2024</th><th>2025</th><th>${l('Cambio','Change')}</th>`:
          `<th>${name}<small class="onPaper">${l('IC del 95 %','95% CI')}</small></th><th>${benchmark}</th><th>${difference}</th>`;
        return `<section class="panel statistics${overTime===evolution?'':' printOnly'}"><h2>${caption}</h2>
          <div class="atlasScroll" tabindex="0"><table aria-label="${caption}"><thead><tr><th>${rowLabel}</th>${headings}</tr></thead>
          <tbody>${keys.map(k=>row(k,overTime)).join('')}</tbody></table></div></section>`;
      };
      const detail=profileKeys.map(k=>`<tr><th scope="row">${rowNames[k]}</th><td>${interval(k,current[k])}</td><td>${num(current[k][3])}</td>
        <td>${interval(k,comparisonRegion[k])}</td><td>${num(comparisonRegion[k][3])}</td></tr>`).join('');
      const ref=other==='00'?(urban?l('al promedio nacional urbano','the national urban average'):l('al promedio nacional','the national average')):
        l('a ','')+benchmark+(urban?l(' (urbana)',' (urban)'):'');
      const employed=num(current.counts[urban?1:0]);
      const base=l('de '+employed+' ocupados'+(urban?' urbanos':'')+' en 2025','of '+employed+(urban?' urban':'')+' workers in 2025');
      const bars=(evolution?['2024','2025']:[code,other]).flatMap(c=>['informal','urbana'].map(k=>{
        const scope=k==='urbana'?l('urbana','urban'):'total';
        const estimate=evolution?(c==='2024'?previous:current)[k]:regions[c][k];
        return `<div class="barline${(evolution?c==='2025':c===code)&&k===key?' active':''}"><span class="bl">${evolution?c:regionName(c)} (${scope})</span>
          <div class="track" aria-hidden="true"><div class="val" data-width="${estimate[0]}"></div></div>
          <span class="num">${marked(k,estimate)}</span></div>`;
      })).join('');
      const annualHeading=national?l('Evolución anual nacional','National annual changes'):l('Evolución anual en '+name,'Annual changes in '+name);
      const views={compare:l('Comparación territorial','Compare regions'),trend:l('Evolución anual','Annual change')};
      const against=evolution?l('frente a 2024','compared with 2024'):l('frente ','compared with ')+ref;
      return viewSwitch(l,'regional',views,evolution?'trend':'compare')+`<div class="profileTop">
        <section class="panel lead"><div><h2>${titles[key]}</h2>
          <div class="big">${marked(key,a)}</div><p>${base}</p></div>
          <p class="small">${comparison(key,a,evolution?previous[key]:comparisonRegion[key])} ${against}</p>
        </section>
        <section class="panel profilePlot"><h2>${l('Empleo informal por área','Informal employment by area')} (${evolution?'2024–2025':'2025'})</h2>
          <div class="rows">${bars}</div>
        </section>
      </div>
      ${national||evolution?'':`<section class="shareNote">
        <h2>${shareLabel} (2025)</h2>
        <p><strong>${fmt('informal',countryShare)}${amount[4]?' *':''}</strong>
        ${l(`de los ${num(nationalCount)} ${shareBase.replace('Ocupados','ocupados')} residía en ${name} (${num(amount[0])} personas). La tasa de arriba se calcula entre los ocupados${urban?' urbanos':''} de la región.`,
          `of the ${num(nationalCount)} ${shareBase} lived in ${name} (${num(amount[0])} people). The rate above uses ${urban?'urban ':''}workers in the region as its denominator.`)}</p>
        <a href="#tendencias/${code}/${scope}/informales/annual/level/nominal/2025">${l('Ver evolución 2022–2025','Explore changes in 2022–2025')} →</a>
      </section>`}
      ${evolution?'':qualityBlock()}
      ${panel(l('Indicadores de 2025','2025 indicators')+', '+name+' / '+benchmark,profileKeys)}
      ${panel(annualHeading+' (2024–2025)',annualKeys,true)}
      ${flagged?`<p class="small precision">* ${l('Estimación referencial. Se omite la diferencia por su baja precisión.','Low precision. Differences for this estimate are omitted.')}</p>`:''}
      <details class="${evolution?'printOnly':''}"><summary>${l('Intervalos de confianza del 95 % y población estimada','95% confidence intervals and estimated populations')} (2025)</summary>
        <div class="atlasScroll" tabindex="0"><table><thead><tr><th>${rowLabel}</th><th>${name}</th><th>${population}</th><th>${benchmark}</th><th>${population}</th></tr></thead>
          <tbody>${detail}</tbody></table></div>
      </details>`;
    }

    function download(){
      const rows=[en ?
        ['source','code','territory','period','indicator','population','value','unit','ci95_low','ci95_high','estimated_population','precision','reference','difference','annual_change','difference_unit'] :
        ['fuente','codigo','territorio','periodo','indicador','base','valor','unidad','ic95_inf','ic95_sup','poblacion_estimada','precision','referencia','diferencia','cambio_anual','unidad_diferencia']];
      const add=(c,k,period,a,reference=null,prior=null)=>{
        const flag=a[4]?l('Referencial','Low precision'):k==='cambio'?l('Descriptivo','Descriptive'):'OK';
        rows.push(['INEI, EPEN',c==='15'?'15+07':c,regionName(c),period,titles[k],bases[k],a[0],unit(k),a[1],a[2],a[3],flag,
          reference?regionName(reference):'',reference?gap(a,datum(reference,k)):'',gap(a,prior),reference||prior?gapUnit(k):'']);
      };
      if(map){
        for(const c of ['00',...sortedCodes()]){
          if(trend){
            add(c,'informal','2024',regions[c].previous.informal);
            add(c,'informal','2025',regions[c].informal);
          }
          add(c,metric,trend?'2024-2025':'2025',datum(c,metric),c==='00'?null:'00');
        }
      }else{
        if(!national)rows.push(['INEI, EPEN',code==='15'?'15+07':code,name,'2025',shareLabel,shareBase,countryShare,'%',null,null,nationalCount,
          amount[4]?l('Referencial','Low precision'):l('Descriptivo','Descriptive'),null,null,null,null]);
        for(const k of profileKeys){
          if(previous[k])add(code,k,'2024',previous[k]);
          add(code,k,'2025',current[k],other,previous[k]);
          add(other,k,'2025',comparisonRegion[k]);
        }
        for(const c of [code,other])for(const [k,label] of Object.entries(statuses)){
          const a=quality(c)[k],ref=quality(other)[k];
          const delta=c===code&&!a.flag&&!ref.flag?a.rate-ref.rate:null;
          rows.push(['INEI, EPEN',c==='15'?'15+07':c,regionName(c),'2024',label,laborForce,a.rate,'%',null,null,
            quality(c).pea,a.flag?l('Referencial','Low precision'):'OK',c===code?benchmark:'',delta,null,delta==null?'':l('p.p.','pp')]);
        }
      }
      const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
      link.download=(map?'mapa_'+metric:'perfil_'+code+'_vs_'+other)+'_epen_'+years.replace('–','-')+'_'+lang+'.csv';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    }

    const focusMetric=map?metric:urban?'urbana':'informal';
    const ordered=codes.filter(c=>!datum(c,focusMetric)[4]).sort((a,b)=>datum(a,focusMetric)[0]-datum(b,focusMetric)[0]);
    const low=ordered[0],high=ordered.at(-1),refCode=map?'00':other;
    const areaText=c=>c==='00'?l('a nivel nacional','nationally'):l('en ','in ')+regionName(c);
    const subject={
      informal:l('La tasa de empleo informal','The informal employment rate'),
      urbana:l('La tasa de empleo informal urbano','The urban informal employment rate'),
      peso:l('La proporción de informales urbanos en el empleo total','Urban informal workers’ share of total employment'),
      cambio:l('El cambio anual de la tasa de empleo informal','The annual change in the informal employment rate'),
      participacion:l('La tasa de participación laboral','The labor force participation rate'),
      ocupacion:l('La tasa de ocupación','The employment rate'),
      cuenta:l('La proporción de trabajadores por cuenta propia','The share of own-account workers'),
      pension:l('La tasa de afiliación a pensiones','The pension coverage rate'),
      ingreso:l('El ingreso laboral mensual promedio','Mean monthly earnings')
    }[focusMetric];
    const differenceValue=gap(datum(code,focusMetric),datum(refCode,focusMetric));
    const inWords=u=>u===pp?l('puntos porcentuales','percentage points'):u;
    const figure=c=>display(datum(c,focusMetric)[0],inWords(unit(focusMetric)),focusMetric==='cambio');
    const distance=display(Math.abs(differenceValue),inWords(gapUnit(focusMetric)));
    const fact=map&&national?l(
      `Entre las regiones con estimaciones precisas, ${subject.toLowerCase()} varió de ${figure(low)} en ${regionName(low)} a ${figure(high)} en ${regionName(high)}.`,
      `Across regions with reliable estimates, ${subject.toLowerCase()} ranged from ${figure(low)} in ${regionName(low)} to ${figure(high)} in ${regionName(high)}.`):
      differenceValue==null?'':l(
        `${subject} fue de ${figure(code)} ${areaText(code)} y de ${figure(refCode)} ${areaText(refCode)}, una diferencia de ${distance}.`,
        `${subject} ${focusMetric==='ingreso'?'were':'was'} ${figure(code)} ${areaText(code)} and ${figure(refCode)} ${areaText(refCode)}, a difference of ${distance}.`);
    root.innerHTML=`<div class="pageTitle"><h1 tabindex="-1">${title}</h1><p id="context">EPEN (${years})</p></div>
      ${copy(l,view+'.intro')}
      ${tools}${map?finding(l,fact):''}
      <section id="facts">${map?(table?mapTable():mapPanel()):profile()}</section>
      ${copy(l,view+'.reading')}
      <footer><strong>${l('Nota:','Note:')}</strong> ${source}</footer>
      <details class="geoNote"><summary>${l('Cobertura regional','Regional coverage')}</summary>${copy(l,'mapa.coverage')}</details>`;
    container.replaceChildren(root);
    if(map&&!table)bindMap();
    root.querySelectorAll('[data-width]').forEach(e=>e.style.width=e.dataset.width+'%');

    const mapHash=(c=code,k=metric,tab=table)=>'#mapa/'+c+'/'+k+(tab?'/tabla':'');
    const profileHash=(c=code,k=metric,ref=other,overTime=evolution)=>'#perfil/'+c+'/'+k+'/'+peer(c,ref)+(overTime?'/trend':'');
    function navigate(hash,focus){
      window.navigateAtlas(hash);
      if(focus)container.querySelector(focus)?.focus({preventScroll:true});
    }
    root.onchange=e=>{
      const {id,value}=e.target;
      if(id==='territory')navigate(map?mapHash(value):profileHash(value),'#territory');
      if(id==='metric')navigate(mapHash(code,value),'#metric');
      if(id==='area')navigate(profileHash(code,value==='1'?'urbana':'informal'),'#area');
      if(id==='compare')navigate(profileHash(code,metric,value),'#compare');
    };
    root.onclick=e=>{
      const target=e.target.closest('button,[data-code]');
      if(!target)return;
      const {tool,sort,nav,metric:k,code:c}=target.dataset;
      if(target.dataset.view)return navigate(profileHash(code,metric,other,target.dataset.view==='trend'),'#'+target.id);
      if(tool==='history')return navigate('#tendencias/'+code+'/'+(urban?'urban':'total')+'/'+(urban||metric==='cambio'?'informal':metric)+'/'+(metric==='peso'?'annual':'quarter')+'/level/nominal/2025');
      if(tool==='csv')return download();
      if(tool==='print')return window.print();
      if(tool==='toggle')return navigate(mapHash(code,metric,!table),'[data-tool=toggle]');
      if(tool==='back')return navigate(mapHash(code,metric,false),'h1');
      if(sort){
        descending=sort===sortBy?!descending:sort==='value';
        sortBy=sort;
        find('#facts').innerHTML=mapTable();
        find('[data-sort="'+sort+'"]').focus({preventScroll:true});
        return;
      }
      if(nav==='perfil')return navigate(profileHash(c||code,metric,lastReference),'h1');
      if(k)return navigate(mapHash(code,k,false),'[data-metric="'+k+'"]');
      if(c){
        navigate(mapHash(c),e.detail===0?'.district[data-code="'+c+'"]':null);
        if(innerWidth<=850&&e.detail!==0)container.querySelector('#preview')?.scrollIntoView({block:'nearest'});
      }
    };
  }

  window.renderAtlas=renderAtlas;
})();
