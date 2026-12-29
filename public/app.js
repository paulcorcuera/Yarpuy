import {copy,loadPageCopy} from './pageCopy.js';
import {observeFigures} from './figures.js';
import {annualCaption,annualPreview,change as relativeChange,isAnnualChange,previousYear,
  fixedIndex,indexPeriod,indexCaption,indexGuide,indexMethod,periodBars,isIndex,
  wageCaption,wageReference,wageNote,wageSource} from './changes.js';
import {finding,viewSwitch} from './market.js';
import {studyTable,leaveStudy,growthPanel,resetGrowth,showStudy,studyRoute,studyKeys,file} from './panels.js';
import {labels,topics} from './labels.js';

const $ = id => document.getElementById(id);
const paths = {
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  calendar:'M3 6h18v15H3zM7 3v6M17 3v6M3 11h18',
  showChart:'M3 4v16h18M7 16v-5M12 16V6M17 16V9',
  showTable:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
  method:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15',
  local:'M3 4h18v13H3zM8 21h8M12 17v4',
  navigation:'M3 6h18M3 12h18M3 18h18', close:'M5 5l14 14M19 5 5 19',
  down:'M6 9l6 6 6-6', info:'M21 12a9 9 0 11-18 0 9 9 0 1118 0M12 11v5m0-9v.5',
  globe:'M21 12a9 9 0 11-18 0 9 9 0 1118 0M3 12h18M12 3q-8 9 0 18 8-9 0-18'
};
const icon = name => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
// Keep the two image elements alive across menu and language changes.
const logos=['.brand','.compactBrand'].map(selector=>{
  const image=new Image(40,40);
  image.alt='';
  image.className='logo';
  image.src='./marca.svg';
  return {selector,image};
});
const state = {};
let growth,annual,employmentQuality,restoreTable,shared,release, lang=0, key='inicio', table=false, menu=false;
const t = k => labels[k]?.[lang] ?? k;
const locale = () => lang ? 'en-US' : 'es-ES';
const date = v => new Date(v+'T00:00:00').toLocaleDateString(locale(),{day:'numeric',month:'short',year:'numeric'});
const period = p => p.includes('-') ? new Date(p+'-01T00:00:00').toLocaleDateString(locale(),{month:'short',year:'numeric'})
  : p.replace('Q',lang?' Q':' T');
const value = (v,precision) => v.toLocaleString('en-US',{minimumFractionDigits:precision,maximumFractionDigits:precision});
function fmt(x,unit) {
  if(!Number.isFinite(x))return '—';
  if(unit==='index')return value(x,2);
  if(unit==='pp'||unit==='pct')return value(x,2)+' '+(unit==='pp'?t('ppShort'):'%');
  return (unit==='jobs'?'':'S/ ')+value(x,0);
}
const choice = (list,i) => Array.isArray(list)?list[i]:list;
const label = id => t(id==='employment'?'employmentRate':id);
let market,payrollSheets,minimums;
const local=(es,en)=>lang?en:es;
const payMetrics=['posts','meanReal','medianReal','mean','median'];
const frequencies={month:1,quarter:3,annual:12};
const paySeries=()=>key==='payroll'&&state.payroll.payMetric!=='posts';
function payrollViews(jobs,extra){
  // Period means and CPI adjustments have already been calculated by Python.
  if(extra.periods.join()!==jobs.periods.join())throw Error('Payroll period mismatch');
  const views={};
  for(const metric of payMetrics){
    const posts=metric==='posts';
    const byFrequency=views[metric]={};
    for(const [frequency,width] of Object.entries(frequencies)){
      if(!posts&&width>1)continue;
      const periods=jobs.periods.filter((_,i)=>i%width===0).map((p,i)=>width===1?p:
        p.slice(0,4)+(width===3?'Q'+(i%4+1):''));
      const groups={};
      for(const [id,group] of Object.entries(extra.groups)){
        const original=jobs.groups[id];
        const series=posts?(width>1?group[frequency]:group.posts):group[metric];
        const raw=series?series.map(v=>[v]):original.raw;
        if(raw.length!==periods.length)throw Error('Incomplete payroll series');
        groups[id]={raw,dimension:original?.dimension||'size',valid:posts?null:group.valid};
      }
      const unit=posts?'jobs':metric.endsWith('Real')?'real2025':'pen';
      byFrequency[frequency]={...jobs,groups,periods,frequency,unit,population:posts?'posts':'payPopulation',
        indicators:[posts?(width>1?'averagePosts':'posts'):'pay_'+metric],
        computation:jobs.computation+' + build_payroll_trends.py'};
    }
  }
  return views;
}
function setPayrollView(s,metric,frequency){
  const oldWidth=frequencies[s.payFrequency],newWidth=frequencies[frequency];
  const start=s.start*oldWidth,stop=(s.end+1)*oldWidth;
  s.start=Math.floor(start/newWidth);
  s.end=Math.ceil(stop/newWidth)-1;
  const reset=s.transform==='mom'&&newWidth!==1;
  if(reset)s.transform='yoy';
  if(reset||start%newWidth||stop%newWidth){
    $('selectionNotice').hidden=false;
    $('selectionNotice').textContent=[
      reset&&local('La variación mensual solo está disponible con datos mensuales. Se muestra la interanual.',
        'Month-over-month change requires monthly data. Showing year-over-year change.'),
      (start%newWidth!==0||stop%newWidth!==0)&&local('El intervalo se amplió para incluir periodos completos.',
        'The range was expanded to include complete periods.')
    ].filter(Boolean).join(' ');
  }else $('selectionNotice').hidden=true;
  Object.assign(s,{payMetric:metric,payFrequency:frequency,category:'all'});
}
const mainPay=()=>key==='earnings'&&state.earnings.concept==='mainPay';
const realSeries=()=>['earnings','minimum'].includes(key);
const sheet = () => key==='payroll'?payrollSheets[state.payroll.payMetric][state.payroll.payFrequency]:mainPay()?market.earnings:key==='minimum'?market[state.minimum.calendar]:release.datasets[key];
const seriesKey = () => mainPay()?state[key].mode+'_'+state[key].stat:state[key].mode;
const comparingWages=()=>key==='earnings'&&state.earnings.transform==='indexRmv';
const earningsFloor=()=>comparingWages()?wageReference(local,value,
  minimums[mainPay()?'survey':'percentiles'][state.earnings.mode],basePeriod()):null;
const indicators=()=>{
  const category=state[key].category;
  const ids=category==='all'?sheet().indicators:mainPay()&&category==='groups'?sheet().indicators.slice(0,3):[category];
  return comparingWages()?[...ids,'realRmv']:ids;
};
const color = id => comparingWages()&&id==='realRmv'?'wageMark':'c'+sheet().indicators.indexOf(id);
const isProfile = () => ['employment','structure'].includes(key);
const isHours = () => key==='hours';
const source = () => ({ENAHO:'INEI (ENAHO)',EPEN:'INEI (EPEN)',PLAME:'MTPE ('+t('payrollSource')+')',RMV:t('rmvSource')})[sheet().survey];
const nameOf = g => t(g);
function button(action,id,text,active=false) {
  const accessible=action==='view'?`aria-label="${t(id?'showTable':'showChart')}"`:action==='lang'?`lang="${id?'en':'es'}" aria-label="${labels.langName[id]}"`:'';
  return `<button data-action="${action}" data-id="${id}" aria-pressed="${active}" ${accessible}>${text}</button>`;
}
function select(id,title,items,selected,display=t) {
  return `<label class="${id}"><span>${t(title)}</span><span class="pick"><select id="${id}">${items.map(i=>
    `<option value="${i}" ${i===selected?'selected':''}>${display(i)}</option>`).join('')}</select>${icon('down')}</span></label>`;
}
function segment(id,title,items,selected) {
  return `<div class="seg"><span>${t(title)}</span><div class="toggle">${items.map(i=>button(id,i,t(i),i===selected)).join('')}</div></div>`;
}
const seriesUnit = () => {
  const mode=state[key].transform;
  if(mode==='level')return key==='earnings'&&state[key].mode!=='raw'?'real2025':sheet().unit;
  if(isIndex(mode))return 'index';
  return sheet().unit==='pct'&&mode!=='yoyPct'?'pp':'pct';
};
const priceLabel = mode=>t('cpi_'+mode);
const firstPriceYear = mode=>sheet().groups.nacional[mainPay()?mode+'_'+state[key].stat:mode].findIndex(row=>row!==null);
const basePeriod = () => indexPeriod(sheet().frequency);
function measureLabel(mode) {
  if(mode==='level')return t(mode);
  if(isAnnualChange(mode))return annualCaption(local,mode==='yoy'&&sheet().unit==='pct');
  if(mode==='indexRmv')return wageCaption(local,period(basePeriod()));
  if(mode==='index')return indexCaption(local,period(basePeriod()));
  const unit=sheet().unit==='pct'?t('ppShort'):'%';
  return t(mode)+' ('+unit+')';
}
function comparison(p,mode) {
  if(isIndex(mode))return basePeriod();
  if(isAnnualChange(mode))return previousYear(p);
  if(mode==='mom'){
    const [year,month]=p.split('-').map(Number);
    return month===1?(year-1)+'-12':year+'-'+String(month-1).padStart(2,'0');
  }
}
function rows() {
  const d=sheet(), s=state[key], g=d.groups[s.group], series=g[seriesKey()];
  const minimum=earningsFloor();
  const columns=indicators().map(id=>d.indicators.indexOf(id));
  const pick = a=>columns.map(j=>a?.[j]);
  const all=(d.hours || d.periods).map((p,i)=>{
    const ref=comparison(p,s.transform), base=ref?d.periods.indexOf(ref):-1;
    const level=pick(series[i]),previous=pick(series[base]);
    if(minimum){
      level[level.length-1]=minimum.levels[p];
      previous[previous.length-1]=minimum.levels[ref];
    }
    const y=level.map((v,j)=>{
      if(!ref)return v;
      const b=previous[j];
      if(!Number.isFinite(v)||!Number.isFinite(b))return null;
      if(isIndex(s.transform))return fixedIndex(v,b);
      return relativeChange(v,b,seriesUnit()==='pp');
    });
    const flags=g.flags?.[i].map((flag,k)=>flag||g.flags[base]?.[k]);
    return {x:d.hours?p+' h':period(p), period:d.hours?'2025':p, i, y, ref, level,previous,payments:g.valid?.[i],priorPayments:g.valid?.[base],workers:g.workers&&pick(g.workers[i]), n:g.n&&pick(g.n[i]), flags};
  });
  // Keep the comparison period even when it falls outside the displayed range.
  return d.hours?all:all.slice(s.start,s.end+1);
}
function cautions(r) {
  if(key==='employment'&&state[key].group==='rural'&&r.period==='2026Q2')return ['ruralRate'];
  if(key==='payroll'){
    const flagged=['2022-07','2023-07','2024-01','2024-03','2024-06','2024-08'];
    if([r.period,r.ref].some(p=>p&&flagged.some(m=>p===m||p===m.slice(0,4)||
        p===m.slice(0,4)+'Q'+Math.ceil(Number(m.slice(5))/3))))return ['auditJobs'];
  }
  if(!r.flags) return [];
  const [field,extension,end,a,b]=r.flags;
  const issues=[field && 'field',extension && 'extension'];
  if(state[key].mode==='adjusted') issues.push(end && 'end', a?'weak':b && 'caution');
  return issues.filter(Boolean);
}
const isStudy=()=>studyKeys.includes(key);
const isTerritory=()=>key==='mapa'||key==='perfil';
const territorialRoutes={mapa:'#mapa/00/urbana',perfil:'#perfil/20/urbana/00'};

function acceptRoute(){
  const [original,query]=location.hash.slice(1).split('?');
  // Keep links shared before the source comparisons moved to Methods.
  const path=original.startsWith('tendencias/')&&['compare','benchmark'].includes(original.split('/')[4])?
    'methods'+original.slice('tendencias'.length):original;
  if(path!==original&&!query)history.replaceState(null,'','#'+path);
  const route=path.split('/')[0];
  shared=query?new URLSearchParams(query):null;
  $('selectionNotice').hidden=true;
  delete $('selectionNotice').dataset.reason;
  if(shared){
    history.replaceState(null,'','#'+path);
    if(shared.has('lang'))lang=shared.get('lang')==='en'?1:0;
    restoreTable=shared.get('view')==='table';
  }
  key=studyKeys.includes(route)||Object.hasOwn(territorialRoutes,route)||Object.hasOwn(release.datasets,route)?route:'inicio';
  if(shared&&!isTerritory()&&!isStudy())restoreSeries();
  if(isTerritory()){
    if(!location.hash.startsWith('#'+key+'/'))history.replaceState(null,'',territorialRoutes[key]);
    territorialRoutes[key]=location.hash;
  }
}

function navigate(hash){
  const previous=key;
  if(hash!==location.hash)history.pushState(null,'',hash);
  menu=false;
  acceptRoute();
  render();
  if(previous!==key)window.scrollTo(0,0);
}

function navRoute(id){
  if(id==='workHours'&&isHours())return '#workHours/00/'+(state.hours.group==='urbano'?'urban':'total')+'/2025/main/sex';
  if(['exposure','transitions'].includes(id)&&key==='payroll'&&state.payroll.dim==='departamento'){
    const name=state.payroll.group;
    const c=name==='Callao'?'07':name==='Lima'?'15':
      Object.keys(window.territorialData.regions).find(c=>window.territorialData.regions[c].name===name);
    if(c)return '#'+id+'/'+c;
  }
  if(studyKeys.includes(id))return studyRoute(id,key);
  if(key==='tendencias'&&Object.hasOwn(territorialRoutes,id)){
    const [,code,area]=studyRoute(key,key).split('/');
    const c=code==='07'?'15':code;
    return '#'+id+'/'+c+'/'+(area==='urban'?'urbana':'informal')+(id==='perfil'?'/'+(c==='00'?'20':'00'):'');
  }
  if(!Object.hasOwn(territorialRoutes,id))return '#'+id;
  if(!isTerritory()||id===key)return territorialRoutes[id];
  const [,code,metric]=location.hash.split('/');
  if(!code||!metric)return territorialRoutes[id];
  if(id==='perfil'){
    const ref=territorialRoutes.perfil.split('/')[3];
    const compare=ref&&ref!==code?ref:(code==='00'?'20':'00');
    return '#perfil/'+code+'/'+metric+'/'+compare;
  }
  return '#mapa/'+code+'/'+metric;
}

let shellState='';
function shell(){
  const screen=[lang,key,menu].join('/');
  if(screen===shellState)return;
  const shellWasOpen=document.body.classList.contains('open');
  shellState=screen;
  const nav = keys => keys.map(k=>button('nav',k,'<span>'+t(k)+'</span>',k===key)).join('');
  document.documentElement.lang=lang?'en':'es';
  const sidebar=$('sidebar');
  const samePage=document.body.dataset.page===key;
  const wasOpen=sidebar.querySelector('details[open]')?.dataset.topic;
  document.body.dataset.page=key;
  document.title=t(key)+' | '+t('brand');
  document.body.classList.toggle('open',menu);
  const section=topics.find(group=>group.pages.includes(key))?.id;
  const expanded=samePage&&(!menu||shellWasOpen)?wasOpen:section??(key==='inicio'?'territories':null);
  const topicMenu=topics.map(({id,pages,hint})=>`<details data-topic="${id}" name="topic"
      ${id===expanded?'open':''} class="${section===id?'selectedTopic':''}">
      <summary><span>${t(id)}</span>${icon('down')}<small>${hint[lang]}</small></summary>
      ${nav(pages)}</details>`).join('');
  const evidence=['surveyGaps','variance','gender','mobility','transitions','exposure','contributions'].includes(key)?t('research'):
      key==='minimum'?t('officialRate'):!section?t('methods'):t('calculation');
  const lockup=`<span>Yarpuy<small>${t('subtitle')}</small></span>`;
  $('skip').textContent=lang?'Skip to content':'Ir al contenido';
  sidebar.innerHTML=`<a class="brand" href="#inicio">${lockup}</a>
    <nav aria-label="${lang?'Main navigation':'Navegación principal'}">
      ${nav(['inicio','hechos'])}${topicMenu}</nav>
    <footer>${nav(['methods','about'])}<small>${lang?'Edition of':'Edición del'} ${date(release.vintage)}</small></footer>`;
  const current=$('sidebar').querySelector('[aria-pressed=true]');
  current?.setAttribute('aria-current','page');

  $('header').innerHTML=`<button data-action="menu" aria-label="${t(menu?'menuClose':'navigation')}" aria-controls="sidebar" aria-expanded="${menu}">${icon(menu?'close':'navigation')}</button>
    <div class="crumb">${section?`<a href="#inicio">${t('inicio')}</a><b>/</b><span>${t(section)}</span><b>/</b>`:''}<strong>${t(key)}</strong></div>
    <a class="compactBrand" href="#inicio">${lockup}</a>
    <a href="#methods" class="privateMode" title="${t('methods')}">${evidence}</a>
    <button id="share" title="${lang?'Copy link':'Copiar enlace'}" aria-label="${lang?'Copy link':'Copiar enlace'}">
      <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 15l6-6M7 11l-2 2a5 5 0 0 0 7 7l3-3M17 13l2-2a5 5 0 0 0-7-7L9 7"/></svg>
      <span>${lang?'Copy link':'Copiar enlace'}</span></button>
    <div class="language" role="group" aria-label="${lang?'Language':'Idioma'}">${button('lang',0,'ES',!lang)}<i></i>${button('lang',1,'EN',!!lang)}</div>`;
  for(const {selector,image} of logos)document.querySelector(selector).prepend(image);
  if(current&&window.innerWidth>=976)current.scrollIntoView({block:'nearest'});
}

function render(){
  const active=document.activeElement, focus=active?.dataset.action;
  const notice=$('selectionNotice');
  if(!notice.hidden&&notice.dataset.reason)notice.textContent=t(notice.dataset.reason);
  shell();
  if(key!=='earnings'){resetGrowth();$('growth').replaceChildren();$('growth').hidden=true;}
  $('atlas').hidden=!isTerritory();
  $('series').hidden=isTerritory()||isStudy();
  $('studies').hidden=!isStudy();
  if(!isStudy()){leaveStudy();$('studies').replaceChildren();}
  if(isTerritory()){
    $('atlas').replaceChildren();
    window.renderAtlas(key,lang?'en':'es',$('atlas'),annual,employmentQuality,copy,{finding,viewSwitch});
    territorialRoutes[key]=location.hash;
  } else {
    $('atlas').replaceChildren();
    if(isStudy())showStudy(key,lang,$('studies'),restoreTable);
    else renderSeries();
    restoreTable=undefined;
  }
  if(focus==='menu')$('header').querySelector('[data-action=menu]').focus({preventScroll:true});
  else if(focus)document.querySelector(`[data-action="${focus}"][data-id="${active.dataset.id}"]`)?.focus({preventScroll:true});
  else if(active?.id)$(active.id)?.focus({preventScroll:true});
}

function selectionYears(){
  const s=state[key],p=sheet().periods;
  if(isProfile())return period(p[s.end]);
  const years=[p[s.start].slice(0,4),p[s.end].slice(0,4)];
  return [...new Set(years)].join('–');
}

function citation(){
  const d=sheet(),years=selectionYears();
  const src={ENAHO:'enahoSource',EPEN:'epenSource',PLAME:'mtpeSource',RMV:'rmvSource'}[d.survey];
  return t(src)+' ('+years+')'+(['EPEN','ENAHO'].includes(d.survey)?t('institution'):'')+'.';
}

function sampleNote(){
  const i=state.earnings.end,g=sheet().groups.nacional;
  const year=sheet().periods[i];
  if(!mainPay()){
    const [zeros,negative,absent]=g.excluded[i].map(v=>value(v,0));
    const positive=value(g.n[i][0],0);
    return `<p>${lang?
      `In ${year}, ${positive} respondents reported positive earnings. The sample excludes ${zeros} zero earnings observations (including unpaid work), ${negative} losses and ${absent} missing amounts.`:
      `En ${year}, ${positive} personas declararon ingresos positivos. Se excluyeron ${zeros} ingresos iguales a cero (incluido el trabajo sin pago), ${negative} pérdidas y ${absent} montos faltantes.`}</p>`;
  }
  const [unpaid,zeros,losses,missing]=g.exclusions[i].map(x=>value(x,0));
  const n=value(g.n[i].at(-1),0);
  return `<p>${lang?
    `In ${year}, ${n} respondents across the three groups reported positive earnings. The sample excludes ${unpaid} unpaid workers, ${zeros} other zero earnings observations, ${losses} losses and ${missing} missing amounts.`:
    `En ${year}, ${n} personas de los tres grupos declararon ingresos positivos. Se excluyeron ${unpaid} trabajadores sin pago, ${zeros} ingresos adicionales iguales a cero, ${losses} pérdidas y ${missing} montos faltantes.`}</p>`;
}
function legalNote(){
  return '<dl>'+sheet().changes.map(([start,amount,decree])=>`<dt>${date(start)}</dt><dd>S/ ${value(amount,0)} (DS ${decree})</dd>`).join('')+'</dl>';
}
function seriesFact(data){
  const s=state[key],last=data.at(-1),ids=indicators(),d=sheet();
  const amount=(v)=>fmt(v,'pen'),pct=v=>value(v,1)+' %';
  const [a,b,c]=last.y;
  if(isProfile()){
    if(key==='employment'&&cautions(last).includes('ruralRate'))return '';
    if(key==='employment'&&last.period==='2025'&&s.group==='nacional'){
      const prior=d.groups.nacional.raw[s.end-1];
      const change=k=>value(Math.abs(last.y[k]-prior[k]),2);
      return lang?`From 2024 to 2025 the employment rate increased by ${change(1)} percentage points while participation declined by ${change(0)} points. The unemployment rate fell by ${change(2)} points.`:
        `Entre 2024 y 2025, la tasa de empleo aumentó ${change(1)} puntos porcentuales mientras la participación bajó ${change(0)} puntos. El desempleo se redujo en ${change(2)} puntos.`;
    }
    if(key==='employment')return lang?
      `of residents aged 14+ were employed in ${last.x} (${t(s.group)}). Unemployment stood at ${pct(c)} of the labor force.`:
      `de los residentes de 14 años o más trabajaba en ${last.x} (${t(s.group)}). El desempleo alcanzó al ${pct(c)} de la fuerza laboral.`;
    return lang? `of workers were employees in ${last.x} (${t(s.group)}). Own-account workers and employers together accounted for ${pct(b+c)}.`:
      `de los ocupados eran asalariados en ${last.x} (${t(s.group)}). Los trabajadores por cuenta propia y los empleadores sumaban el ${pct(b+c)}.`;
  }
  if(isHours()){
    const r=data.find(r=>r.x==='48 h');
    if(!r||!r.y.every(Number.isFinite))return '';
    return (lang?`At 48 hours per week, ${t(s.mode).toLowerCase()} monthly earnings were `:`Con una jornada de 48 horas semanales, la ${t(s.mode).toLowerCase()} del ingreso mensual fue de `)+
      ids.map((id,j)=>amount(r.y[j])+(lang?' for ':' para ')+label(id).toLowerCase()).join(lang?' and ':' y de ')+'.';
  }
  const indexed=isIndex(s.transform);
  if(indexed||isAnnualChange(s.transform)||s.transform==='mom'){
    const reference=period(last.ref);
    if(!last.y.some(Number.isFinite))return local(
      'No hay datos comparables para '+reference+'.','No comparable data for '+reference+'.');
    const original=sheet().unit;
    if(indexed&&last.period===last.ref)return local(
      'En '+reference+' el índice vale 100 por definición. Los demás periodos se comparan con este nivel.',
      'By definition the index equals 100 in '+reference+'. Other periods are measured against this level.');
    const difference=j=>{
      const v=last.y[j]-(indexed?100:0);
      return (v>0?'+':'')+fmt(v,indexed?'pct':seriesUnit());
    };
    if(key==='payroll'){
      const area=t(s.group);
      const where=s.dim==='total'?local('A nivel nacional','Nationally'):
        s.dim==='size'?local('En empresas con ','In firms with ')+area:
        s.dim==='sexo'?local('Entre ','Among ')+area.toLowerCase():
        local('En ','In ')+(s.dim==='departamento'?area:area.toLowerCase());
      const amount=v=>paySeries()?'S/ '+value(v,2):fmt(v,original);
      const now=amount(last.level[0]),prior=amount(last.previous[0]);
      const delta=difference(0);
      const description=paySeries()?label(ids[0]).toLowerCase():
        d.frequency==='month'?local('número de puestos','number of jobs'):local('promedio mensual de puestos','monthly average number of jobs');
      const lead=paySeries()?'la ':'el ';
      if(indexed)return local(
        `${where}, ${lead}${description} fue de ${now} en ${last.x} (${delta} respecto a los ${prior} de ${reference}).`,
        `${where}, the ${description} was ${now} in ${last.x} (${delta} compared with ${prior} in ${reference}).`);
      return local(`${where}, ${lead}${description} pasó de ${prior} en ${reference} a ${now} en ${last.x} (${delta}).`,
        `${where}, the ${description} went from ${prior} in ${reference} to ${now} in ${last.x} (${delta}).`);
    }
    const detail=ids.map((id,j)=>{
      if(last.y[j]==null)return '';
      const levelUnit=key==='minimum'&&id==='realRmv'?'real2025':original;
      return label(id)+' '+fmt(last.previous[j],levelUnit)+' → '+fmt(last.level[j],levelUnit)+' ('+difference(j)+')';
    }).filter(Boolean).join('. ');
    return reference+' → '+last.x+'. '+detail+'.';
  }
  const level=d.groups[s.group][seriesKey()],i=s.end;
  const base=level[i],before=level[s.start];
  if(!base||!before)return '';
  if(key==='informality'){
    if(s.mode==='raw')return lang?`In ${last.x}, ${pct(100*base[1]/base[0])} of informal jobs were in informal production units. The remainder includes domestic work and informal jobs in formal firms.`:
      `En ${last.x}, el ${pct(100*base[1]/base[0])} de los empleos informales correspondía a unidades del sector informal. El resto incluye trabajo del hogar y empleos informales en empresas formales.`;
    return lang?`In ${last.x}, the seasonally adjusted informality rate was ${pct(base[0])}. Informal jobs in informal production units accounted for ${pct(base[1])} of all employment after separate seasonal adjustment.`:
      `En ${last.x}, la tasa de informalidad desestacionalizada fue de ${pct(base[0])}. Con su propio ajuste estacional, el empleo informal en unidades informales representó el ${pct(base[1])} del empleo total.`;
  }
  const change=j=>{const n=100*(base[j]/before[j]-1);return (n>0?'+':'')+pct(n)};
  if(mainPay()&&s.category==='all'){
    const ratio=value(base[0]/base[1],2);
    const growth=s.start===s.end?'':lang?
      ` From ${data[0].x} to ${last.x}, real earnings changed by ${change(0)} for formal employees, ${change(1)} for informal employees and ${change(2)} for the self-employed.`:
      ` Entre ${data[0].x} y ${last.x}, la variación real fue de ${change(0)} para los asalariados formales, ${change(1)} para los informales y ${change(2)} para los independientes.`;
    return (lang?`In ${last.x}, ${t(s.stat).toLowerCase()} monthly earnings for formal employees were ${ratio} times those of informal employees. The self-employed earned ${amount(base[2])} on the same measure.`:
      `En ${last.x}, la ${t(s.stat).toLowerCase()} del ingreso mensual de los asalariados formales equivalía a ${ratio} veces la de los informales. Entre independientes fue de ${amount(base[2])}.`)+growth;
  }
  if(key==='earnings'&&!mainPay())return lang?`In ${last.x}, earnings at the 90th percentile were ${value(base[2]/base[0],1)} times earnings at the 10th percentile.`:
    `En ${last.x}, el ingreso en el percentil 90 equivalía a ${value(base[2]/base[0],1)} veces el del percentil 10.`;
  if(key==='minimum'){
    if(s.category==='nominalRmv')return s.start===s.end?'':lang?
      `From ${data[0].x} to ${last.x}, the statutory minimum changed by ${change(0)} in nominal terms.`:
      `Entre ${data[0].x} y ${last.x}, la RMV nominal varió ${change(0)}.`;
    if(s.start===s.end)return lang?`The ${amount(base[0])} statutory minimum in ${last.x} was equivalent to ${amount(base[1])} in December 2025 soles.`:
      `La RMV de ${amount(base[0])} en ${last.x} equivalía a ${amount(base[1])} de diciembre de 2025.`;
    return lang?`From ${data[0].x} to ${last.x}, the nominal minimum changed by ${change(0)} and its purchasing power by ${change(1)}.`:
      `Entre ${data[0].x} y ${last.x}, la variación de la RMV fue de ${change(0)} en términos nominales y de ${change(1)} en términos reales.`;
  }
  const j=d.indicators.indexOf(ids[0]);
  const unit=key==='payroll'?d.unit:'pen',opening=fmt(before[j],unit),closing=fmt(base[j],unit);
  if(key==='payroll'){
    const group=t(s.group);
    if(paySeries()||d.frequency!=='month'){
      const metric=label(ids[0]);
      const n=paySeries()?local(' Se observaron '+value(last.payments,0)+' pagos válidos en '+last.x+'.',
        ' There were '+value(last.payments,0)+' valid pay records in '+last.x+'.'):'';
      return group+'. '+metric+' '+(s.start===s.end?closing+' ('+last.x+').':
        opening+' ('+data[0].x+') → '+closing+' ('+last.x+').')+n;
    }
    const scope=s.dim==='total'?(lang?' nationwide':' a nivel nacional'):
      s.dim==='sexo'?(lang?' held by ':' ocupados por ')+group.toLowerCase():
      (lang?' in ':' en ')+(s.dim==='departamento'?group:group.toLowerCase());
    if(s.start===s.end)return lang?
      `In ${last.x}, there were ${closing} private payroll jobs${scope}.`:
      `En ${last.x} se registraron ${closing} puestos en la planilla privada${scope}.`;
    return lang?
      `Private payroll jobs${scope} went from ${opening} in ${data[0].x} to ${closing} in ${last.x} (${change(j)}).`:
      `Los puestos en la planilla privada${scope} pasaron de ${opening} en ${data[0].x} a ${closing} en ${last.x} (${change(j)}).`;
  }
  const group=ids[0]==='allPaid'?(lang?'all positive earners':'todos los ocupados con ingresos positivos'):
    ids[0]==='selfEmployed'&&lang?'self-employed workers':label(ids[0]).toLowerCase();
  const subject=lang?`${t(s.stat)} real monthly earnings for ${group}`:
    `La ${t(s.stat).toLowerCase()} del ingreso mensual real de ${ids[0]==='allPaid'?'':'los '}${group}`;
  if(s.start===s.end)return lang?`${subject} were ${closing} in ${last.x}.`:`${subject} fue de ${closing} en ${last.x}.`;
  return lang?`${subject} went from ${opening} in ${data[0].x} to ${closing} in ${last.x} (${change(j)}).`:
    `${subject} pasó de ${opening} en ${data[0].x} a ${closing} en ${last.x} (${change(j)}).`;
}

function renderSeries(){
  const d=sheet(),s=state[key],p=d.periods,groups=Object.keys(d.groups);
  const surveyName=d.survey==='PLAME'?t('payrollSource'):d.survey;
  const intro=paySeries()?'payHeading':key==='earnings'&&s.mode!=='raw'?'intro_earnings2025':'intro_'+key;
  $('seriesIntro').innerHTML=copy(local,key+'.intro');
  $('heading').innerHTML=`<h1>${comparingWages()?local('Ingresos reales y remuneración mínima','Real earnings and the minimum wage'):t(intro)}</h1><p>${surveyName} (${selectionYears()})</p>`;
  let controls='';
  if(key==='structure')controls=`<button class="industryJump" data-action="nav" data-id="industry">${t('industry')} →</button>`;
  if(key==='earnings'){
    controls+=select('concept','payConcept',['mainPay','legacyPay'],s.concept);
    if(mainPay())controls+=select('payStat','measure',['median','mean'],s.stat)+
      select('category','payGroup',['all','groups',...d.indicators],s.category,x=>x==='all'?t('allPay'):
        x==='groups'?local('Las tres categorías sin el total','Three groups excluding the total'):t(x));
  }
  if(key==='minimum')controls+=select('calendar','frequency',['minimum','december'],s.calendar,
    x=>x==='minimum'?t('month'):lang?'December each year':'Diciembre de cada año')+
    select('category','scope',['all',...d.indicators],s.category,x=>x==='all'?t('seriesMinimum'):t(x));
  if(key==='payroll'){
    controls=select('payMetric','indicator',payMetrics,s.payMetric,k=>t('pay_'+k));
    if(!paySeries())controls+=select('payFrequency','frequency',Object.keys(frequencies),s.payFrequency);
    controls+=select('dimension','dimension',['total','sexo','departamento','sector_economico','size'],s.dim);
    if(s.dim!=='total') controls+=select('group',s.dim,groups.filter(g=>d.groups[g].dimension===s.dim),s.group);
  } else if(isProfile()){
    controls+=select('profile','period',p,p[s.end],x=>period(x)+' ('+t(choice(d.frequency,p.indexOf(x)))+')');
    if(s.end>=3) controls+=select('group','group',groups,s.group,g=>['women','men'].includes(g)?t('nacional')+' ('+t(g)+')':t(g));
  } else if(groups.length>1){
    controls=select('group','area',groups,s.group);
  }
  if(key==='informality') controls+=segment('mode','adjustment',['raw','adjusted'],s.mode);
  if(realSeries()&&!(key==='minimum'&&s.category==='nominalRmv')) controls+=select('deflator','cpi',mainPay()||key==='minimum'?['national','lima']:['raw','national','lima'],s.mode,priceLabel);
  if(isHours()) controls+=select('category','category',['all',...d.indicators],s.category)+segment('mode','measure',['median','mean'],s.mode);
  if(isHours()||key==='payroll'){
    const target=isHours()?'workHours':'contributions';
    controls+='<button class="industryJump" data-action="nav" data-id="'+target+'">'+t(target)+' →</button>';
  }
  if(!isProfile() && !isHours()){
    const modes=seriesModes(d);
    controls+=select('transform','transform',modes,s.transform,measureLabel);
    const available=realSeries()?p.slice(firstPriceYear(s.mode)):p;
    controls+=`<div class="range">${select('from','from',available,p[s.start],period)}${select('to','to',available,p[s.end],period)}</div>`;
  }
  $('controls').innerHTML=controls+`<button id="csv" data-action="csv" aria-label="${t('download')}">${icon('download')}<span>${t('download')}</span><b>CSV</b></button>`;
  const data=rows(),last=data.at(-1),point=!isHours()&&!isProfile();
  const legend=isProfile()?'':indicators().map((ind,i)=>`<div class="metric ${color(ind)}"><div><i></i>${label(ind)}</div>${point?'<strong>'+fmt(last.y[i],seriesUnit())+'</strong>':''}</div>`).join('');
  const rmvBasis=s.category==='realRmv'?t('real2025'):s.category==='nominalRmv'?t('pen'):
    (lang?'current and Dec 2025 soles':'soles corrientes y de dic. 2025');
  const group=mainPay()?t(s.stat)+(lang?' monthly earnings':' del ingreso mensual'):
    key==='minimum'?t(s.calendar==='december'?'endDecember':'endMonth'):key==='payroll'?nameOf(s.group):key==='hours'?t('byHours'):t('basis_'+key);
  const title=s.transform==='level'?group:measureLabel(s.transform);
  const stamp=(isAnnualChange(s.transform)||isIndex(s.transform)&&last.period!==last.ref)?last.x+' vs. '+period(last.ref):last.x;
  const detail=[s.transform!=='level'&&group,mainPay()?t('positive14'):key==='minimum'?rmvBasis:''].filter(Boolean).join('. ');
  $('summary').innerHTML=`<div class="plotTitle"><span>${title}${detail?`<small>${detail}</small>`:''}</span>
    <div class="toggle view">${['showChart','showTable'].map((v,i)=>button('view',i,icon(v)+'<span>'+t(v)+'</span>',i===+table)).join('')}</div></div>
    ${legend?'<div class="legend">'+legend+(point?'<div class="stamp">'+icon('calendar')+stamp+'</div>':'')+'</div>':''}`;
  const warnings=[...new Set(data.flatMap(cautions))];
  const issues=warnings.filter(k=>['weak','caution','end','ruralRate','auditJobs'].includes(k)).map(t);
  if(key==='earnings'&&!mainPay())issues.push(t('priceNote_'+s.mode));
  if(data.some(r=>r.y.includes(null)))issues.push(isAnnualChange(s.transform)?
    local('Se omite la variación cuando falta el mismo periodo del año anterior.',
      'Changes are omitted when the same period a year earlier is missing.'):'— '+t('noComparison'));
  const note=paySeries()?t('payNote')+(d.unit==='real2025'?' '+t('payRealNote'):''):
    key==='payroll'&&d.frequency!=='month'?t('pooledJobs'):mainPay()?(lang?'Self-employed workers include employers. The total pools all three groups.':'Los independientes incluyen empleadores. El total reúne a los tres grupos.'):
    key==='minimum'?(lang?'The statutory rate applies nationwide. Real values use the selected monthly CPI.':'La tasa legal es nacional. El cálculo real usa el IPC mensual seleccionado.'):t('note_'+key);
  const prior=key==='payroll'?d.periods.indexOf(previousYear(last.period)):-1;
  const preview=key==='payroll'&&s.transform==='level'?annualPreview(local,period,v=>value(v,2),
    last.period,d.periods[prior],last.level[0],d.groups[s.group].raw[prior]?.[0],false,
    basePeriod(),d.groups[s.group].raw[d.periods.indexOf(basePeriod())]?.[0]):'';
  const benchmark=earningsFloor();
  const summary=benchmark?.summary(last.period,period,indicators().slice(0,-1).map((id,j)=>[label(id),last.y[j]]));
  const shortcut=key==='earnings'&&!benchmark?`<button type="button" class="compareLink" data-growth="indexRmv">${local('Comparar los ingresos con la RMV real','Compare earnings with the real minimum wage')} →</button>`:'';
  // Keep the headline separate from the downloadable figure.
  const employment=key==='employment'&&!(last.period==='2025'&&s.group==='nacional');
  const stat=employment?fmt(last.y[1],'pct'):key==='structure'?fmt(last.y[0],'pct'):'';
  $('seriesFinding').innerHTML=summary?'':finding(local,seriesFact(data),stat);
  $('seriesInsights').innerHTML=preview+shortcut+(summary||'')+copy(local,key+'.reading');
  if(benchmark)issues.push(wageSource(local)+' '+local('La referencia es el promedio del periodo.','The reference is the period average.'));
  $('note').innerHTML=`<strong>${t('note')}</strong> ${citation()} ${note} ${issues.join(' ')}`;
  const jump={minimum:'exposure',payroll:'exposure',earnings:'distribution',hours:'distribution',
    employment:'tendencias',structure:'tendencias',informality:'tendencias'}[key];
  if(jump){
    const link=document.createElement('button');
    link.className='relatedSeries';
    link.textContent=t(jump)+' →';
    link.onclick=()=>{
      const area=['urbano','urban'].includes(s.group)?'urban':'total';
      const metric={employment:'ocupacion',structure:'asalariado',informality:'informal'}[key];
      if(metric)return navigate('#tendencias/00/'+area+'/'+metric+'/'+(key==='informality'?'history':'quarter')+'/level');
      if(jump==='distribution')return navigate('#distribution/00/'+area+'/2025/national/density/level/all');
      navigate(navRoute('exposure'));
    };
    $('note').append(link);
  }
  $('method').innerHTML=`<summary>${icon('method')}${local('Cómo leerlo','How to read it')}${icon('down')}</summary><div>
    ${methodText(true)}${key==='earnings'?sampleNote():key==='minimum'?legalNote():''}${warnings.filter(x=>['field','extension'].includes(x)).map(k=>'<p>'+t(k)+'</p>').join('')}
    <dl>
      <dt>${t('survey')}</dt><dd>${source()}</dd>
      <dt>${t('updated')}</dt><dd>${date(d.source_date)}</dd>
      <dt>${t('weights')}</dt><dd>${t(choice(d.weighting,s.end))}</dd>
      <dt>${t('vintage')}</dt><dd>${date(release.vintage)}</dd>
    </dl>
    <code>${d.computation} → ${d.source}</code></div>`;
  draw();
  if(key==='earnings'){
    $('seriesInsights').insertAdjacentHTML('beforeend',`<button class="sectionJump" id="toGrowth">${lang?'Purchasing power by percentile':'Poder adquisitivo por percentil'} ↓</button>`);
    $('toGrowth').onclick=()=>{$('growth').scrollIntoView();$('growthBase').focus({preventScroll:true})};
    $('growth').hidden=false;
    growthPanel($('growth'),growth,lang,shared);
    shared=null;
  }
}
function methodText(forPage=false) {
  const design={ENAHO:'household',EPEN:'laborSurvey'}[sheet().survey];
  const mode=state[key].transform;
  const transform=isIndex(mode)?measureLabel(mode)+'. '+indexMethod(local)
    :isAnnualChange(mode)?seriesUnit()==='pp'?t('quarterChange'):
      local('La variación interanual es 100 × (nivel actual / nivel del mismo periodo del año anterior − 1).',
        'Year-over-year change is 100 × (current level / level in the same period a year earlier − 1).'):
      mode==='mom'?t('previousMonth'):'';
  const price=key==='earnings'&&!mainPay()&&t('priceNote_'+state[key].mode);
  const spec=mainPay()?'mainPay':key==='minimum'?'monthRmv':key;
  const december=key==='minimum'&&state.minimum.calendar==='december'&&(lang?'Annual observations refer to December, at the end of each year.':'Las observaciones anuales corresponden al cierre de diciembre.');
  const before=[transform,comparingWages()&&wageNote(local,!mainPay())].filter(Boolean).join(' ');
  const after=[
    paySeries()&&t('payNote'),paySeries()&&sheet().unit==='real2025'&&t('payRealNote'),
    key==='payroll'&&sheet().frequency!=='month'&&t('pooledJobs'),december,price,design&&t(design),state[key].mode==='adjusted'&&t('x13')].filter(Boolean).join(' ');
  // CSV metadata stays independent of editorial changes on the page.
  if(!forPage)return [before,paySeries()?t('payMethod'):t('method_'+spec),after].filter(Boolean).join(' ');
  const name=paySeries()?'payroll.pay':mainPay()?'earnings.main':key+'.method';
  return (before?'<p>'+before+'</p>':'')+copy(local,name)+(after?'<p>'+after+'</p>':'');
}
function download() {
  const d=sheet(),s=state[key],g=d.groups[s.group];
  const lines=[['indicator','period','area','dimension','group','hourly','measure','value','unit','represented','subject','survey','frequency','weights','dataFile','code','sourceDate','vintage','flags','method'].map(t)];
  if(key==='earnings')lines[0].push(t('sample'));
  if(key==='minimum')lines[0].push(t('decree'),t('effective'));
  const measure=realSeries()?(mainPay()?t(s.stat)+', ':'')+priceLabel(s.mode):s.mode==='raw'&&key!=='informality'?'':t(s.mode);
  if(s.transform!=='level')lines[0].push(t('transform'),t('referencePeriod'),
    t('level'),local('Nivel de referencia','Reference level'),local('Unidad del nivel','Level unit'));
  if(paySeries())lines[0].push(t('payments'),local('Pagos válidos de referencia','Reference pay records'));
  if(key==='payroll'||key==='informality'){
    lines[0].push(local('Periodo interanual','Prior-year period'),local('Nivel un año antes','Year-ago level'),annualCaption(local,false));
    if(key==='informality')lines[0].push(annualCaption(local,true));
  }
  const benchmark=earningsFloor();
  if(benchmark)lines[0].push(...benchmark.headers);
  for(const r of rows()) indicators().forEach((id,j)=>{
    if(benchmark&&id==='realRmv')return;
    const area = ['women','men'].includes(s.group)||g.dimension ? 'nacional':s.group;
    const dim=g.dimension||(['women','men'].includes(s.group)?'sexo':'area');
    const population=id==='jobless'?(lang?'Labor force aged 14+':'Fuerza laboral de 14 años o más'):t(d.population);
    const warnings=cautions(r).filter(k=>k!=='ruralRate'||id==='jobless').map(t);
    if(r.y[j]===null)warnings.push(t('noComparison'));
    const seriesMeasure=id==='nominalRmv'?t('nominalRmv'):measure;
    const prev=previousYear(r.period),prior=d.periods.indexOf(prev);
    const prevLevel=g[seriesKey()][prior]?.[d.indicators.indexOf(id)];
    const previous=key==='payroll'||key==='informality'?[prior>=0?prev:'',prevLevel,
      relativeChange(r.level[j],prevLevel),...(key==='informality'?[relativeChange(r.level[j],prevLevel,true)]:[])]:[];
    lines.push([label(id),r.period,t(area),t(dim),nameOf(s.group),d.hours?d.hours[r.i]:'',seriesMeasure,
      r.y[j]??'',t(key==='minimum'&&s.transform==='level'&&id==='realRmv'?'real2025':seriesUnit()),r.workers?.[j]??'',population,source(),t(choice(d.frequency,r.i)),t(choice(d.weighting,r.i)),
      d.source,d.computation,d.source_date,release.vintage,warnings.join(' '),methodText(),
      ...(key==='earnings'?[r.n?.[j]??'']:key==='minimum'?[d.decrees[r.i],d.effective[r.i]]:[]),
      ...(r.ref?[measureLabel(s.transform),r.ref,r.level[j],r.previous[j],
        t(id==='realRmv'||key==='earnings'&&s.mode!=='raw'?'real2025':d.unit)]:[]),
      ...(paySeries()?[r.payments,r.priorPayments]:[]),...previous,
      ...(benchmark?benchmark.row(r.period,r.y[j]):[])]);
  });
  const csv=lines.map(line=>line.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  a.download=[key,s.payMetric,s.payFrequency,s.group,s.transform!=='level'&&s.transform,lang?'en':'es'].filter(Boolean).join('_')+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
$('series').addEventListener('change',ev=>{
  const {id,value:v}=ev.target, s=state[key], d=sheet(), i=d.periods.indexOf(v);
  if(id==='payFrequency')setPayrollView(s,s.payMetric,v);
  if(id==='payMetric')setPayrollView(s,v,v==='posts'?s.payFrequency:'month');
  if(id==='concept'||id==='calendar'){
    s.category='all';
    if(id==='concept'){
      s.concept=v;
      s.mode=mainPay()?'national':'lima';
    }else s.calendar=v;
    s.start=firstPriceYear(s.mode);
    s.end=sheet().periods.length-1;
    if(id!=='concept'||!isIndex(s.transform))s.transform='level';
  }
  if(id==='payStat')s.stat=v;
  if(id==='group') s.group=v;
  if(id==='transform') s.transform=v;
  if(id==='deflator'){
    if(s.start<firstPriceYear(v)){
      $('selectionNotice').hidden=false;
      $('selectionNotice').dataset.reason='priceRange';
      $('selectionNotice').textContent=t('priceRange');
    }else $('selectionNotice').hidden=true;
    const first=firstPriceYear(v);
    // Keep a custom date range if it is covered by both price series.
    s.start=s.start===firstPriceYear(s.mode)?first:Math.max(first,s.start);
    if(s.end<s.start)s.end=d.periods.length-1;
    s.mode=v;
  }
  if(id==='category')s.category=v;
  if(id==='dimension'){
    s.dim=v;
    s.group=Object.keys(d.groups).find(g=>d.groups[g].dimension===v);
  }
  if(id==='profile'){
    s.start=s.end=i;
    if(i<3&&s.group!=='nacional'){
      s.group='nacional';$('selectionNotice').hidden=false;
      $('selectionNotice').dataset.reason='totalOnly';
      $('selectionNotice').textContent=t('totalOnly');
    }else $('selectionNotice').hidden=true;
  }
  if(id==='from'){s.start=i;s.end=Math.max(s.end,i);}
  if(id==='to'){s.end=i;s.start=Math.min(s.start,i);}
  render();
});
document.addEventListener('click',ev=>{
  if(key==='inicio'&&ev.target.closest('a[href="#inicio"]')){
    ev.preventDefault();
    if(menu){menu=false;shell();}
    window.scrollTo(0,0);
    $('main').focus({preventScroll:true});
    return;
  }
  const b=ev.target.closest('button');
  if(b?.dataset.growth&&b.closest('#series')){
    state[key].transform=b.dataset.growth;
    render();
    $('transform').focus({preventScroll:true});
    return;
  }
  if(!b?.dataset.action) return;
  const {action,id}=b.dataset;
  if(action==='skip'){
    if(menu){menu=false;shell();}
    $('main').focus({preventScroll:true});
    window.scrollTo(0,0);
    return;
  }
  if(action==='csv') return download();
  if(action==='nav'){
    const [,oldCode,oldArea]=location.hash.split('/');
    const route=navRoute(id),[,newCode,newArea]=route.split('/');
    const geo=['mapa','perfil','tendencias','underemployment','distribution','workers','poverty','transitions','ageProfiles','workHours'];
    const change=geo.includes(key)&&geo.includes(id)&&
      ((['15','07'].includes(oldCode)&&oldCode!==newCode)||(oldArea==='rural'&&oldArea!==newArea));
    navigate(route);
    if(change){
      $('selectionNotice').hidden=false;
      $('selectionNotice').dataset.reason='zoneChange';
      $('selectionNotice').textContent=t('zoneChange');
    }
    $('main').focus({preventScroll:true});
    return;
  }
  if(action==='lang'){
    lang=+id;
    try{sessionStorage.setItem('language',lang?'en':'es')}catch{}
  }
  if(action==='view') table=!!+id;
  if(action==='mode') state[key].mode=id;
  if(action==='menu'){
    menu=!menu;shell();
    (menu?$('sidebar').querySelector('[aria-pressed=true]'):$('header').querySelector('button')).focus();
    return;
  }
  render();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu){menu=false;shell();$('header').querySelector('button').focus();}
});
document.addEventListener('pointerdown',e=>{
  if(menu&&!e.target.closest('#sidebar,#header')){menu=false;shell();}
});
function draw(){
  const box=$('visual'),d=sheet(), ids=indicators();
  const mode=state[key].transform, unit=seriesUnit();
  const data=rows().filter(row=>table||!isAnnualChange(mode)||d.periods.includes(row.ref));
  if(table){
    const delta=mode!=='level';
    const head=[isHours()?t('hourly'):t('period'),...ids.map(id=>label(id)+(unit==='index'?' ('+t('index')+')':''))];
    if(delta)head.push(t('referencePeriod'));
    if(paySeries())head.push(t('payments'));
    if(isHours()) head.push(...ids.map(i=>t('represented')+' ('+label(i)+')'));
    box.innerHTML='<div class="scroll"><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
      data.slice().reverse().map(r=>'<tr><th>'+r.x+'</th>'+r.y.map((y,j)=>'<td>'+fmt(y,unit)+(delta&&y!=null?'<small>'+fmt(r.previous[j],ids[j]==='realRmv'?'real2025':d.unit)+' → '+fmt(r.level[j],ids[j]==='realRmv'?'real2025':d.unit)+'</small>':'')+(r.n?.[j]!=null?'<small>n = '+value(r.n[j],0)+'</small>':'')+'</td>').join('')+
        (delta?'<td>'+period(r.ref)+'</td>':'')+(paySeries()?'<td>'+value(r.payments,0)+'</td>':'')+
        (isHours()?r.workers:[]).map(n=>'<td>'+value(n,0)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    return;
  }
  if(isProfile()){
    box.innerHTML='<div class="bars">'+ids.map((id,i)=>{
      const score=data[0].y[i];
      return `<div class="bar"><div>${label(id)}<strong>${fmt(score,d.unit)}${id==='jobless'&&cautions(data[0]).includes('ruralRate')?' *':''}</strong></div>
        <svg viewBox="0 0 100 2" preserveAspectRatio="none"><rect width="${score}" height="2"/></svg></div>`;
    }).join('')+'</div>';
    return;
  }
  const all=data.flatMap(r=>r.y).filter(Number.isFinite);
  if(!all.length){
    box.innerHTML='<div id="plot" role="status"><p>'+t('noComparison')+'</p></div>';
    return;
  }
  box.innerHTML='<div id="plot" role="group" tabindex="0"><svg id="chart" aria-hidden="true"></svg><div id="tip" hidden aria-live="polite"></div></div>';
  const plot=$('plot'), tip=$('tip'),chart=$('chart');
  plot.setAttribute('aria-label',t(key)+'. '+(mode==='level'?'':measureLabel(mode)+'. ')+t('guide'));
  const width=plot.clientWidth,small=width<460;
  // The resize observer can fire during navigation before layout is available.
  if(width<120 || plot.clientHeight<80)return;
  const bars=isAnnualChange(mode),signed=bars||mode==='mom';
  // Keep adjacent monthly bars distinguishable even for the long minimum-wage series.
  const dense=bars&&d.frequency==='month'&&(width-72)<data.length*ids.length*2;
  const W=dense?72+data.length*ids.length*3:width;
  if(dense){
    plot.classList.add('wideHistory');
    chart.style.width=W+'px';
    plot.insertAdjacentHTML('afterend','<small class="scrollHelp">'+
      local('Desliza el gráfico para ver más meses o acota el intervalo de fechas.',
        'Scroll the chart to see more months or narrow the date range.')+'</small>');
  }
  const H=plot.clientHeight;
  if(signed)all.push(0);
  if(isIndex(mode))all.push(100);
  const hi=Math.max(...all),lo=isHours()?0:Math.min(...all);
  const target=Math.max((hi-lo)*1.05,hi*.09,1)/6;
  const scale=10**Math.floor(Math.log10(target));
  const step=([1,2,2.5,5,10].find(x=>x*scale>=target) || 10)*scale;
  let min=Math.floor((lo-(hi-lo)*.05)/step)*step, max=Math.ceil((hi+(hi-lo)*.05)/step)*step;
  if(max-min<step*2){min-=step;max+=step;}
  if(!signed)min=Math.max(0,min);
  else if(min===0&&max===0){min=-1;max=1;}
  if(bars&&hi>lo){
    if(lo===0)min=0;
    if(hi===0)max=0;
  }
  if(mode==='level' && unit==='pct')max=Math.min(max,100);
  const suffix=unit==='pct'?' %':unit==='pp'?' '+t('ppShort'):'';
  const tick=v=>value(+v.toFixed(2),Number.isInteger(+v.toFixed(2))?0:step<.1||step===.25?2:1)+suffix;
  const ticks=Array.from({length:Math.floor((max-min)/step+1.000001)},(_,i)=>min+i*step);
  const l=Math.max(...ticks.map(v=>tick(v).length))*7.8+12,r=W-15,top=17,bottom=H-33;
  const y=v=>bottom-(v-min)*(bottom-top)/(max-min);
  const columns=bars?periodBars(l,r,data.length,ids.length,y):null;
  const delta=columns?.step??(r-l)/(isHours()?data.length:Math.max(1,data.length-1));
  const x=columns?.x??(i=>isHours()?l+delta*(i+.5):data.length===1?(r+l)/2:l+delta*i);
  let svg='';
  for(const v of ticks)if(!isIndex(mode)||Math.abs(y(v)-y(100))>=16)svg+=`<path class="grid" d="M${l} ${y(v)}H${r}"/><text x="${l-10}" y="${y(v)+4}" text-anchor="end">${tick(v)}</text>`;
  if(isIndex(mode))svg+=indexGuide(l,r,y);
  if(columns)svg+=columns.axis;
  if(mode==='mom')svg+=`<path class="guide" d="M${l} ${y(0)}H${r}"/>`;
  const space=d.frequency==='annual'?55:small?90:102;
  const strides=d.frequency==='month'?[1,2,3,4,6,12,24,36,48,60,72,84,96,108,120,144,180]:d.frequency==='quarter'?[1,2,4,8,12,16,24,32,48,56]:[1,2,3,4,6,12,24,36,48,72];
  const stride=strides.find(n=>n*delta>=space)||data.length;
  const positions=new Set([0,data.length-1]);
  for(let i=stride;i<data.length-1;i+=stride){
    if((data.length-1-i)*delta>space*.85) positions.add(i);
  }
  data.forEach((row,i)=>{
    if(isHours()||positions.has(i)){
      const anchor=isHours()||data.length===1||bars&&delta>=space?'middle':!i?'start':i===data.length-1?'end':'middle';
      svg+=`<text x="${x(i)}" y="${H-7}" text-anchor="${anchor}">${isHours()&&small?row.x.split(' ')[0]:row.x}</text>`;
    }
  });
  ids.forEach((id,j)=>{
    if(columns){
      data.forEach((row,i)=>svg+=columns.bar(i,j,row.y[j],'currentColor',color(id)));
    }else if(isHours()){
      const width=Math.min(28,delta*.34);
      const offset=ids.length===1?-width/2:j?1:-width-1;
      data.forEach((row,i)=>svg+=`<rect class="${color(id)}" fill="currentColor" rx="2" x="${x(i)+offset}" width="${width}" y="${y(row.y[j])}" height="${bottom-y(row.y[j])}"/>`);
    } else {
      // A missing comparator breaks the line. Never connect the two sides of a gap.
      const valid=i=>Number.isFinite(data[i]?.y[j]);
      let pts=[];
      data.forEach((row,i)=>{
        if(!valid(i))return;
        if(key==='minimum'&&id==='nominalRmv'&&mode==='level'&&d.frequency==='month'&&valid(i-1))
          pts.push(x(i)+','+y(data[i-1].y[j]));
        pts.push(x(i)+','+y(row.y[j]));
        if(!valid(i+1)){
          svg+=`<polyline class="series ${color(id)}" points="${pts.join(' ')}"/>`;
          pts=[];
        }
      });
      data.forEach((row,i)=>{
        if(!valid(i))return;
        const end=i===data.length-1,atBase=isIndex(mode)&&row.period===row.ref;
        if(atBase||end||data.length<=20||!valid(i-1)||!valid(i+1)) svg+=`<circle class="dot ${color(ids[j])}" cx="${x(i)}" cy="${y(row.y[j])}" r="${end||atBase?5:3.5}"/>`;
      });
    }
  });
  chart.innerHTML=svg+'<g id="cursor"></g>';
  let selected=data.length-1;
  function highlight(i,keyboard=false){
    selected=Math.max(0,Math.min(i,data.length-1));
    const row=data[selected],px=x(selected);
    if(dense&&keyboard){
      if(px-plot.scrollLeft<l)plot.scrollLeft=px-l;
      else if(px-plot.scrollLeft>width-15)plot.scrollLeft=px-width+15;
    }
    $('cursor').innerHTML=columns?columns.focus(selected,top,bottom):isHours()?'':`<path class="guide" d="M${px} ${top}V${bottom}"/>`+
      row.y.map((v,j)=>Number.isFinite(v)?`<circle class="dot ${color(ids[j])}" cx="${px}" cy="${y(v)}" r="5"/>`:'').join('');
    tip.innerHTML='<b>'+row.x+(row.ref&&row.ref!==row.period?' vs. '+period(row.ref):'')+'</b>'+ids.map((id,j)=>`<div class="${color(id)}"><i></i><span>${label(id)}${row.n?.[j]!=null?' (n = '+value(row.n[j],0)+')':row.workers?.[j]!=null?' ('+value(row.workers[j],0)+' '+t('estimatedWorkers')+')':''}</span><strong>${fmt(row.y[j],unit)}</strong></div>`).join('')+
      (key==='payroll'&&row.ref&&row.y[0]!=null?'<small>'+(row.period===row.ref?'':fmt(row.previous[0],d.unit)+' → ')+fmt(row.level[0],d.unit)+'</small>':'')+
      (paySeries()?'<small>'+value(row.payments,0)+' '+t('payments').toLowerCase()+'</small>':'')+
      cautions(row).filter(k=>k==='extension').map(k=>'<small>'+t(k)+'</small>').join('');
    tip.hidden=false;
    const start=plot.scrollLeft;
    tip.style.left=Math.max(start,Math.min(start+width-tip.offsetWidth, px-start>width/2?px-tip.offsetWidth-13:px+13))+'px';
  }
  const hide=()=>{tip.hidden=true;$('cursor').innerHTML='';};
  plot.onpointermove=plot.onpointerdown=e=>{
    const px=e.clientX-chart.getBoundingClientRect().left;
    highlight(columns?columns.at(px):Math.round((px-l)/delta-(isHours()?.5:0)));
  };
  plot.onpointerleave=e=>{if(e.pointerType==='mouse')hide();};
  plot.onpointercancel=hide;
  plot.onblur=hide;
  plot.onkeydown=e=>{
    if(e.key==='Escape') hide();
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();
      highlight(({ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:data.length-1})[e.key],true);
    }
  };
}

async function start(){
  try{lang=sessionStorage.getItem('language')==='en'?1:0}catch{}
  let pay;
  [release,market,growth,{annual},{data:employmentQuality},pay,minimums]=await Promise.all([file('data'),file('market'),file('growth'),file('trends'),file('underemployment'),file('payrollTrends'),file('minimumReference'),loadPageCopy()]);
  payrollSheets=payrollViews(release.datasets.payroll,pay);
  observeFigures($('main'));
  const m=market.minimum,december=a=>a.filter((_,i)=>i%12===11);
  market.december={...m,frequency:'annual',periods:december(m.periods).map(p=>p.slice(0,4)),
    decrees:december(m.decrees),effective:december(m.effective),
    groups:{nacional:{national:december(m.groups.nacional.national),lima:december(m.groups.nacional.lima)}}};
  if(release.schema!==1)throw Error('schema');
  for(const [id,d] of Object.entries(release.datasets)){
    const end=d.periods.length-1;
    state[id]={start:['employment','structure'].includes(id)?end:0,end,group:'nacional',category:'all',dim:'total',transform:'level',mode:id==='hours'?'median':'raw'};
  }
  Object.assign(state.payroll,{payMetric:'posts',payFrequency:'month'});
  Object.assign(state.earnings,{concept:'mainPay',stat:'median',mode:'national',start:6,end:market.earnings.periods.length-1});
  Object.assign(state.minimum,{calendar:'minimum',mode:'lima',start:0,end:market.minimum.periods.length-1});
  window.navigateAtlas=navigate;
  window.addEventListener('hashchange',()=>{
    menu=false;
    acceptRoute();
    render();
    window.scrollTo(0,0);
  });
  acceptRoute();
  render();
  new ResizeObserver(()=>{if(!isTerritory()&&!isStudy()&&!table)draw();}).observe($('visual'));
}
start().catch(e=>{$('main').textContent=t('failure'); console.error(e);});



// Only known filter values enter a shared fragment. Personal amounts are never read.
function seriesModes(d){
  return isHours()||isProfile()?['level']:['level','index',...(key==='earnings'?['indexRmv']:[]),'yoy',...(d.unit==='pct'?['yoyPct']:[]),
    ...(d.frequency==='month'?['mom']:[])];
}
function restoreSeries(){
  const get=k=>shared.get(k),old=state[key],s=state[key]={...old};
  const invalid=()=>{
    state[key]=old;
    const box=$('selectionNotice');
    box.hidden=false;
    box.textContent=lang?'This combination is unavailable. The previous selection is shown.':'Combinación no disponible. Se conserva la selección anterior.';
  };
  if(key==='earnings'){
    if(!['mainPay','legacyPay'].includes(get('concept'))||!['median','mean'].includes(get('stat')))return invalid();
    s.concept=get('concept');s.stat=get('stat');
  }
  if(key==='minimum'){
    if(!['minimum','december'].includes(get('calendar')))return invalid();
    s.calendar=get('calendar');
  }
  if(key==='payroll'){
    const metric=get('payMetric')||'posts',frequency=get('payFrequency')||'month';
    if(!payMetrics.includes(metric)||!Object.hasOwn(payrollSheets[metric],frequency))return invalid();
    s.payMetric=metric;s.payFrequency=frequency;
  }
  const d=sheet(),g=get('group'),m=get('mode'),cat=get('category');
  const modes=mainPay()||key==='minimum'?['lima','national']:key==='earnings'?['raw','national','lima']:
    isHours()?['mean','median']:key==='informality'?['raw','adjusted']:['raw'];
  const transforms=seriesModes(d);
  if(!Object.hasOwn(d.groups,g)||!modes.includes(m)||!transforms.includes(get('transform'))||
    !['all',...(mainPay()?['groups']:[]),...d.indicators].includes(cat))return invalid();
  Object.assign(s,{group:g,mode:m,category:cat,transform:get('transform'),dim:d.groups[g].dimension||'total',
    start:d.periods.indexOf(get('from')),end:d.periods.indexOf(get('to'))});
  if(s.start<0||s.end<s.start||!d.groups[g][seriesKey()]||
    (realSeries()&&s.start<firstPriceYear(m))||(isProfile()&&(s.start!==s.end||!d.groups[g].raw[s.end])))return invalid();
  table=restoreTable;
}

async function copyLink(button){
  const query=new URLSearchParams({lang:lang?'en':'es'});
  if(!isTerritory()&&!isStudy()){
    const s=state[key],p=sheet().periods;
    for(const k of ['concept','calendar','stat','payMetric','payFrequency','group','mode','category','transform'])if(s[k])query.set(k,s[k]);
    query.set('from',p[s.start]);query.set('to',p[s.end]);
    if(key==='earnings'){
      query.set('base',$('growthBase').value);
      if($('growth').querySelector('table'))query.set('growth','table');
    }
  }
  if(isStudy()?studyTable():!isTerritory()&&table)query.set('view','table');
  const link=location.href.split('#')[0]+(location.hash||'#inicio')+'?'+query;
  try{
    await navigator.clipboard.writeText(link);
    button.dataset.copied=lang?'Link copied':'Enlace copiado';
    button.setAttribute('aria-live','polite');
    setTimeout(()=>delete button.dataset.copied,2500);
  }catch{
    window.prompt(lang?'Copy the link':'Copie el enlace',link);
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('#share');
  if(button)copyLink(button);
});
