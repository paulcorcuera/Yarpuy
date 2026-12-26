// Shared, aggregate-only ENAHO cross-tabs. Row percentages have their own base.
export const finding=(l,copy)=>copy?`<section class="findings"><h2>${l('Hechos destacados','Key findings')}</h2><p>${copy}</p></section>`:'';
export const geoNote=l=>l('La EPEN reúne Lima y Callao en uno de sus 24 dominios regionales. La ENAHO y la planilla distinguen los 24 departamentos y la Provincia Constitucional del Callao. En las encuestas se usa la residencia.',
  'EPEN combines Lima and Callao in one of 24 regional domains. ENAHO and payroll data distinguish the 24 departments and the Constitutional Province of Callao. Survey geography refers to residence.');
export const industryNames=l=>[
  l('Agricultura, silvicultura y pesca','Agriculture, forestry and fishing'),l('Minería','Mining'),l('Manufactura','Manufacturing'),
  l('Construcción','Construction'),l('Comercio','Trade'),l('Transporte y almacenamiento','Transport and storage'),
  l('Servicios','Services'),l('Servicios básicos','Utilities')];
export const classification=l=>l('Industria de la ocupación principal según la actividad de la unidad productiva (P506R4, CIIU Rev. 4). La sección A incluye agricultura, ganadería, caza, silvicultura, pesca y acuicultura (01–03). Minería B (05–09), manufactura C (10–33), servicios básicos D–E (electricidad, gas, agua y saneamiento, 35–39), construcción F (41–43), comercio y reparación de vehículos G (45–47), transporte y almacenamiento H (49–53) y servicios I–U (55–99). La ocupación describe las tareas de la persona.',
  'Industry is the economic activity of the main job’s production unit (P506R4, ISIC Rev. 4). Section A includes agriculture, livestock, hunting, forestry, fishing and aquaculture (01–03). Mining B (05–09), manufacturing C (10–33), utilities D–E (electricity, gas, water and waste management, 35–39), construction F (41–43), trade and vehicle repair G (45–47), transport and storage H (49–53) and services I–U (55–99). Occupation describes the tasks a person performs.');

const colors=['var(--formal)','var(--informal)','var(--self)','var(--unpaid)'];
function stackedIndustries(order,industries,groups,within,share,l) {
  const legend=groups.map((name,i)=>`<span class="status${i}"><i aria-hidden="true"></i>${name}</span>`).join('');
  const bars=order.map(i=>{
    const row=within[i];
    const name=`<span>${industries[i]}</span>`;
    if(!row)return `<div class="industryStack">${name}<small>${l('Base insuficiente','Insufficient sample')}</small></div>`;
    const labels=groups.map((group,j)=>group+' '+share(row,j));
    let x=0;
    const pieces=row[0].map((width,j)=>{
      const rect=`<rect x="${x}" width="${width}" height="4" fill="${colors[j]}"><title>${labels[j]}</title></rect>`;
      x+=width;
      return rect;
    }).join('');
    return `<div class="industryStack">${name}<svg viewBox="0 0 100 4" preserveAspectRatio="none" role="img"
      aria-label="${industries[i]} · ${labels.join(', ')}">${pieces}</svg></div>`;
  }).join('');
  return `<div class="industryLegend">${legend}</div><div class="industryStacks">${bars}</div>`;
}
export function about(l){
  return `<article class="about"><h1>${l('Acerca de Yarpuy','About Yarpuy')}</h1>
    <p>${l('Yarpuy es una iniciativa académica independiente de alcance nacional. Busca entender mejor el mercado laboral peruano mediante el análisis empírico riguroso y transparente de los trabajadores, las empresas, los ingresos, la informalidad, la movilidad y la desigualdad.',
      'Yarpuy is an independent academic initiative covering all of Peru. It aims to deepen understanding of the Peruvian labor market through rigorous, transparent empirical research on workers, firms, earnings, informality, mobility and inequality.')}</p>
    <p>${l('En quechua norteño, <em>yarpuy</em> significa «idea» o «pensamiento». En la variedad Inkawasi-Kañaris, hablada en zonas de Lambayeque y Piura, también significa «pensar». El nombre une la vocación de investigación del observatorio con sus raíces en el norte del Perú.',
      'In northern Quechua, <em>yarpuy</em> means “idea” or “thought”. In the Inkawasi-Kañaris variety spoken in parts of Lambayeque and Piura, it also means “to think”. The name connects the observatory’s research mission to its roots in northern Peru.')}</p>
    <p>${l('Las estimaciones son propias y no expresan posiciones oficiales.','The estimates are the authors’ own and do not represent official positions.')}</p>
    <h2>${l('Cómo reutilizar y citar','Reuse and attribution')}</h2>
    <p>${l('Puedes compartir y adaptar los artículos originales de Yarpuy y el diseño de sus gráficos bajo','You can share and adapt Yarpuy’s original articles and chart designs under')} <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer" target="_blank">CC BY 4.0</a>.
      ${l('Da crédito a Paul J. Corcuera y a Yarpuy, enlaza la vista original y la licencia e indica los cambios que hagas.',
        'Credit Paul J. Corcuera and Yarpuy, link to the original view and license, and describe any changes.')}</p>
    <p>${l('El código original de Yarpuy, incluido el que genera los gráficos, se distribuye bajo la','Yarpuy’s original code, including the charting code, is available under the')} <a href="./LICENSE.txt" target="_blank" rel="noreferrer">${l('licencia MIT','MIT License')}</a>.</p>
    <p>${l('Estas licencias excluyen los datos, el PDF de perfiles departamentales, la marca, los logotipos, los iconos, las tipografías y el material de terceros. La tipografía Montserrat conserva su',
      'These licenses exclude data, the regional profiles PDF, branding, logos, icons, fonts and third-party materials. Montserrat retains its')} <a href="./fonts/OFL.txt" target="_blank" rel="noreferrer">SIL Open Font License 1.1</a>.</p>
    <h2>${l('Fuentes lingüísticas','Language references')}</h2>
    <p>Ministerio de Educación (2024). <a href="https://repositorio.minedu.gob.pe/handle/20.500.12799/11159" target="_blank" rel="noreferrer">Vocabulario Pedagógico Quechua Norteño</a>, p. 41.</p>
    <p>Ministerio de Cultura. <a href="https://bdpi.cultura.gob.pe/pueblos/quechuas" target="_blank" rel="noreferrer">Quechuas</a>, Base de Datos Oficial de Pueblos Indígenas u Originarios.</p></article>`;
}

export function industryPanel(deps){
  const {root,payload,l,fmt,controls,table,download,heading,notes,rerender,session,regionName}=deps;
  const [,region,area,year,group,mode]=location.hash.split('/');
  const years=Object.keys(payload.data),industries=industryNames(l);
  const groups=[l('Todo el empleo','All employment'),l('Asalariados formales','Formal employees'),
    l('Asalariados informales','Informal employees'),l('Independientes','Self-employed'),l('Sin pago y otros','Unpaid and other')];
  const areas={total:l('Total','Total'),urban:l('Urbana','Urban'),rural:l('Rural','Rural')};
  const codes=Object.keys(payload.territories);
  if((region&&!codes.includes(region))||(area&&!Object.hasOwn(areas,area))||
      (year&&!years.includes(year))||(group&&!/^[0-4]$/.test(group))||
      (mode&&mode!=='table')){
    root.innerHTML=heading(l('Empleo por industria','Employment by industry'),'ENAHO')+
      `<p class="unavailable" role="status">${l('La selección del enlace no está disponible.','The linked selection is unavailable.')}</p>
       <button type="button" data-market="back">${l('Ver el total nacional de ','View national totals for ')}${years.at(-1)}</button>`;
    root.querySelector('button').onclick=()=>window.navigateAtlas('#industry');
    return;
  }
  if(!session.selection&&mode==='table')session.table=true;
  const s=session.selection??={
    code:codes.includes(region)?region:'00',area:Object.hasOwn(areas,area)?area:'total',
    year:years.includes(year)?year:years.at(-1),group:['0','1','2','3','4'].includes(group)?group:'0'};
  history.replaceState(null,'',['#industry',s.code,s.area,s.year,s.group].join('/')+(session.table?'/table':''));
  const data=payload.data[s.year][s.code][s.area], row=data?.mix[s.group];
  const toolbar=`<div class="tools">${controls('industry-code',l('Región','Region'),Object.fromEntries(codes.map(c=>[c,regionName(c)])),s.code)}
    ${controls('industry-area',l('Área','Area'),areas,s.area)}
    ${controls('industry-year',l('Año','Year'),Object.fromEntries(years.map(y=>[y,y])),s.year)}
    ${controls('industry-group',l('Categoría laboral','Employment status'),groups,s.group)}
    <button type="button" data-market="view">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button>
    <button type="button" data-market="csv" data-tool="csv" ${row?'':'disabled'}>${l('Descargar CSV','Download CSV')}</button></div>`;
  const share=(r,i)=>r?fmt(r[0][i],2)+' %'+(r[1].includes(i)?' *':''):'—';
  const order=industries.map((_,i)=>i);
  const base=l('Distribución por industria','Distribution by industry');
  let body=`<p class="unavailable" role="status">${l('Sin muestra suficiente para esta selección. Cambie de región, área o categoría.','Insufficient sample for this selection. Choose another region, area or employment status.')}</p>`;
  if(row){
    order.sort((a,b)=>row[0][b]-row[0][a]);
    const headers=[l('Industria','Industry'),base];
    const chart=`<div class="industryBars">${order.map(i=>`<div class="industryBar">${s.group==='0'&&[0,1,2].some(k=>data.profiles[i+'.'+k])?`<button data-industry="${i}" title="${l('Ver perfil del trabajador','View worker profile')}">${industries[i]} ↗</button>`:`<span>${industries[i]}</span>`}
      <svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect width="${row[0][i]}" height="4"${s.group==='0'?'':` fill="${colors[+s.group-1]}"`}/></svg>
      <strong>${share(row,i)}</strong></div>`).join('')}</div>`;
    const main=session.table?table(headers,order.map(i=>[industries[i],share(row,i)])):chart;
    const top=order[0], second=order[1], sum=fmt(row[0][top]+row[0][second]);
    const formal=data.mix[1], sector=data.within[top];
    const canCompare=s.group==='0'&&sector&&formal&&!row[1].includes(top)&&
      !sector[1].includes(0)&&!formal[1].includes(top);
    const fact=canCompare?finding(l,l(
      `Del total de asalariados formales, el ${fmt(formal[0][top])} % trabaja en ${industries[top].toLowerCase()}. Dentro de esa rama, el ${fmt(sector[0][0])} % de los ocupados tiene un empleo asalariado formal.`,
      `Of all formal wage employees, ${fmt(formal[0][top])}% work in ${industries[top].toLowerCase()}. Within this industry, ${fmt(sector[0][0])}% of workers hold formal wage jobs.`))
      :row[1].includes(top)||row[1].includes(second)?'':finding(l,l(
        `Las dos ramas con más empleo en ${s.year} concentran el ${sum} % de los ocupados de la selección.`,
        `The two largest industries in ${s.year} account for ${sum}% of workers in the selected group.`));
    const breakdown=s.group==='0'?`<section class="detailBlock industryComposition"><h2>${l('Categorías laborales dentro de cada industria','Employment status within each industry')}</h2>
      <p class="studyHint">${l('Cada fila representa el 100 % del empleo de la rama.','Each row represents 100% of employment within that industry.')}</p>
      ${session.table?table([headers[0],...groups.slice(1)],order.map(i=>[industries[i],...payload.status.map((_,j)=>share(data.within[i],j))])):
        stackedIndustries(order,industries,groups.slice(1),data.within,share,l)}</section>`:'';
    const hint=l('Porcentaje del grupo seleccionado que trabaja en cada rama. Las ramas suman 100 %.',
      'Share of the selected group working in each industry. Industries add up to 100%.');
    body=`<section class="panel"><h2>${base}${s.group==='0'?'':' ('+groups[s.group].toLowerCase()+')'}</h2><p class="studyHint">${hint}</p>${main}</section>${fact}${breakdown}`;
  }
  root.innerHTML=heading(l('Empleo por industria','Employment by industry'),'ENAHO ('+s.year+')')+
    `<button class="profileLink" data-market="back">${l('Ver categorías laborales en la EPEN','Show EPEN employment status')} →</button>`+toolbar+body+
    notes(l('Cálculo de Yarpuy con la ENAHO del INEI. Ocupados de 14 años o más, ponderados con fac500a. Los independientes incluyen empleadores. * Estimación referencial. — Base insuficiente.',
        'Yarpuy calculations using INEI’s ENAHO. Employed residents aged 14+, weighted by fac500a. Self-employed workers include employers. * Low precision. — Insufficient sample.'),
      '<p>'+classification(l)+'</p><p>'+geoNote(l)+'</p><p>'+l('La distribución por rama suma 100 dentro de la selección. La composición de cada rama incluye el trabajo familiar sin pago y otros ocupados. Se requieren 30 observaciones, 10 conglomerados y tamaño efectivo de Kish de 20 por denominador. Se marca n menor de 100, menos de 30 conglomerados, varianza no positiva o CV superior a 15 %.',
      'Industry shares sum to 100 within the selection. The breakdown includes unpaid family workers and other employment. Denominators require 30 observations, 10 clusters and a Kish effective sample size of 20. Flags indicate fewer than 100 observations or 30 clusters, nonpositive variance or a CV above 15%.')+'</p>');
  root.onchange=e=>{s[e.target.id.slice(9)]=e.target.value;rerender()};
  root.onclick=e=>{
    const button=e.target.closest('button');
    if(button?.dataset.industry)return window.navigateAtlas(['#workers',s.code,s.area,s.year,'age',button.dataset.industry].join('/'));
    const action=button?.dataset.market;
    if(action==='back')window.navigateAtlas('#structure');
    if(action==='view'){session.table=!session.table;rerender()}
    if(action==='csv'&&row){
      const sections=['A','B','C','F','G','H','I–U','D–E'];
      const line=(i,j,r,k)=>[s.year,regionName(s.code),areas[s.area],industries[i],groups[j],
        k==='industry'?l('Por industria','Across industries'):l('Dentro de cada industria','Within industry'),
        r?.[0][k==='industry'?i:j-1],r?.[2],r?.[3],r?+r[1].includes(k==='industry'?i:j-1):null,
        sections[i],'INEI (ENAHO) · Yarpuy','fac500a'];
      download(['ENAHO','industry',s.code,s.area,s.year,s.group].join('_'),[
        [l('Año','Year'),l('Región','Region'),l('Área','Area'),l('Industria','Industry'),l('Categoría','Status'),
          l('Distribución','Distribution'),'%', 'n',l('Denominador ponderado','Weighted base'),l('Referencial','Flagged'),
          l('Sección CIIU Rev. 4','ISIC Rev. 4 section'),l('Fuente','Source'),l('Factor','Weight')],
        ...order.map(i=>line(i,+s.group,row,'industry')),
        ...(s.group==='0'?order.flatMap(i=>payload.status.map((_,j)=>line(i,j+1,data.within[i],'status'))):[])
      ]);
    }
  };
}
