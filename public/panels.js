import {copy,inlineCopy} from './pageCopy.js';
import {payrollComparison} from './benchmark.js';
import {setServices,serviceRoute} from './serviceComparison.js';
import {compareSurveys} from './compareSurveys.js';
import {methods,methodsNav} from './methods.js';
import {levels} from './levels.js';
import {annualCaption,annualPreview,change,isAnnualChange,previousYear,
  fixedIndex,indexPeriod,indexCaption,indexGuide,indexMethod,periodBars,isIndex,
  wageCaption,wageReference,wageNote,wageSource} from './changes.js';
import {perspective} from './perspective.js';
import {homePanel,landing} from './home.js';
import {showFacts} from './facts.js';
import {businessesPanel} from './businesses.js';
import {pensionsPanel} from './pensions.js';
import {mobilityPanel} from './mobility.js';
import {industryPanel,industryNames,classification,about,geoNote,finding,viewSwitch} from './market.js';
import {exposurePanel} from './exposure.js';
import {contributionsPanel} from './contributions.js';
import {ageProfilesPanel,workHoursPanel,ageLabels} from './profiles.js';
import {workerNav,workerTransitions} from './workerTransitions.js';

import {transitionsPanel,underemploymentPanel} from './employmentDetails.js';
import {povertyPanel} from './poverty.js';
import {surveyGapsPanel} from './surveyGaps.js';
import {variancePanel} from './variance.js';
import {genderPanel} from './gender.js';

const extensions={home:homePanel,mobility:mobilityPanel,industry:industryPanel,exposure:exposurePanel,
  ageProfiles:ageProfilesPanel,workHours:workHoursPanel,contributions:contributionsPanel,
  transitions:transitionsPanel,underemployment:underemploymentPanel,poverty:povertyPanel,
  surveyGaps:surveyGapsPanel,variance:variancePanel,gender:genderPanel,businesses:businessesPanel,pensions:pensionsPanel};
export const studyKeys=['inicio','hechos','perspective','methods','about','tendencias','distribution','workers',...Object.keys(extensions)];
const cache=new Map();
const state={
  epen:{code:'00',area:'total',metric:'informal',frequency:'quarter',basis:'level',scale:'nominal',year:'2025'},
  enaho:{code:'00',area:'total',year:'2025',scale:'national',view:'density',basis:'level',profile:'age',group:'all',industry:'all'}
};
const scoped=key=>state[key==='tendencias'?'epen':'enaho'];
export const file=name=>{
  if(!cache.has(name))cache.set(name,fetch('./'+name+'.json').then(response=>{
    if(!response.ok)throw Error(name);
    return response.json();
  }).catch(error=>{cache.delete(name);throw error}));
  return cache.get(name);
};
let activeSession;
export function leaveStudy(){
  activeSession?.observer?.disconnect();
  activeSession?.dispose?.();
  activeSession=undefined;
}
const byAge=s=>s.age==='young'||s.age==='adult';
const ageControl=(s,l)=>controls('study-age',l('Edad','Age'),ageLabels(l),s.age);
function surveyRoute(key,s){
  const age=byAge(s)?[s.age]:[];
  const parts=['tendencias','methods'].includes(key)?
    [s.metric,s.frequency,s.basis,s.scale,s.year,...serviceRoute(s),...(s.frequency==='compare'?[]:age)]:
    key==='distribution'?[s.year,s.scale,s.view,s.basis,s.group,...age,...(s.pay==='net'?['net']:[])]:
      [s.year,s.profile,...(s.industry==='all'&&!age.length?[]:[s.industry]),...age,...(s.workerView==='trend'?['trend']:[])];
  return '#'+[key,s.code,s.area,...parts].join('/');
}

export function studyRoute(key,previous){
  if(['inicio','hechos','methods','about'].includes(key))return '#'+key;
  const [,region,part,,freq]=location.hash.split('/');
  // A national panel link has no region or area to pass to the next study.
  if(previous==='workers'&&['transitions','events'].includes(region)){
    if(key==='workers')return location.hash;
    previous=null;
  }
  const fromAtlas=['mapa','perfil'].includes(previous);
  if(key==='perspective'){
    if(previous===key)return location.hash;
    if(previous==='distribution')return comparisonRoute(state.enaho);
    if(fromAtlas||previous==='underemployment')return '#perspective/'+(fromAtlas?'epen2025':'epen2024')+'/'+region+'/'+(part==='urban'||part==='urbana'?'urban':'total')+
      (previous==='underemployment'?'/all/4/auto/density/both':'');
    return '#perspective';
  }
  const fromEPEN=fromAtlas||previous==='underemployment'||(previous==='tendencias'&&freq!=='history');
  const shared=fromAtlas||['workers','distribution','poverty','underemployment','tendencias','ageProfiles','workHours'].includes(previous);
  const area=fromAtlas?(part==='urbana'?'urban':'total'):part;
  if(Object.hasOwn(extensions,key)){
    if(key===previous)return location.hash;
    if(['home','mobility','industry','contributions','businesses','pensions'].includes(key))return '#'+key;
    if(key==='surveyGaps')return '#surveyGaps/formal/mean/standard/sector';
    if(key==='variance')return '#variance/pairs/kss/level';
    if(key==='gender')return '#gender';
    if(key==='exposure')return '#exposure';
    if(shared&&region){
      const combined=key==='underemployment';
      const c=combined&&region==='07'?'15':fromEPEN&&!combined&&region==='15'?'00':region;
      const year=['ageProfiles','workHours'].includes(key)&&['ageProfiles','workHours','workers','distribution'].includes(previous)?
        '/'+location.hash.split('/')[3]:'';
      return '#'+key+'/'+c+(key==='transitions'?'':'/'+area)+year;
    }
    if(key==='transitions'&&previous==='exposure')return '#transitions/'+region;
    return '#'+key;
  }
  const s={...scoped(key)};
  if(['mapa','perfil'].includes(previous)){
    const [,code,metric]=location.hash.split('/');
    // EPEN combines Lima and Callao. Never silently substitute either component.
    s.code=key!=='tendencias'&&code==='15'?'00':code;
    s.area=metric==='urbana'?'urban':'total';
    if(key==='tendencias'){
      s.metric=['urbana','cambio'].includes(metric)?'informal':metric;
      if(metric==='peso'||s.frequency==='history')s.frequency='annual';
    }
  }else if(['poverty','underemployment','ageProfiles','workHours'].includes(previous)){
    s.area=area;
    if(['ageProfiles','workHours'].includes(previous))s.year=location.hash.split('/')[3];
    if(key==='tendencias')s.frequency=fromEPEN?'annual':'history';
    s.code=fromEPEN&&key!=='tendencias'&&region==='15'?'00':region;
  }else if(shared&&scoped(previous)!==scoped(key)){
    const from=scoped(previous);
    s.area=from.area;
    s.age=from.age;
    if(key==='tendencias'&&['07','15'].includes(from.code))s.frequency='history';
    s.code=previous==='tendencias'&&from.frequency!=='history'&&from.code==='15'?'00':from.code;
  }
  if(key!=='workers'&&s.area==='rural')s.area='total';
  return surveyRoute(key,s);
}

function comparisonRoute({year,code,area,group}){
  return ['#perspective',year==='2024'?'enaho2024':'enaho2025',code,area,group].join('/');
}

function download(filename,rows){
  const csv=rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  a.download=filename.endsWith('.csv')?filename:filename+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
const controls=(id,label,options,value)=>`<label><span>${label}</span><select id="${id}">${
  (options instanceof Map?[...options]:Object.entries(options)).sort(([a,x],[b,y])=>['study-code','industry-code','rmvRegion','povertyRegion','transitionRegion','underRegion','profileRegion'].includes(id)?(a==='00'?-1:b==='00'?1:x.localeCompare(y,'es')):0).map(([k,name])=>`<option value="${k}" ${k===String(value)?'selected':''}>${name}</option>`).join('')
}</select></label>`;
const table=(headers,rows)=>`<div class="atlasScroll" tabindex="0"><table>
  <thead><tr>${headers.map(v=>`<th scope="col">${v}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(([first,...cells])=>`<tr><th scope="row">${first}</th>${cells.map((v,i)=>`<td data-label="${headers[i+1].replace(/<[^>]*>/g,' ').replaceAll('"','&quot;')}">${v}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
const groupNames=l=>({formal:l('Asalariados formales','Formal employees'),informal:l('Asalariados informales','Informal employees'),independent:l('Independientes','Self-employed')});
const scales=l=>({nominal:l('Soles corrientes','Current soles'),national:l('IPC nacional','National CPI'),lima:l('IPC de Lima','Lima CPI'),rmv:l('Múltiplos de la RMV','Minimum wage multiples')});
const changeNames=(l,base,rate=false,compare=false)=>({level:l('Nivel','Level'),index:indexCaption(l,base),
  ...(compare?{indexRmv:wageCaption(l,base)}:{}),
  yoy:annualCaption(l,rate),...(rate?{yoyPct:annualCaption(l,false)}:{})});
const yearsOf=values=>Object.fromEntries(values.map(y=>[y,y]));
const areaName=(area,l)=>area==='rural'?l('Rural','Rural'):area==='urban'?l('Urbana','Urban'):l('Total','Total');
const priceNote=(s,l)=>['national','lima'].includes(s.scale)?l(' Soles de diciembre de 2025 con el ',' December 2025 soles using the ')+scales(l)[s.scale]+l(' del INEI.',' from INEI.'):'';
const points=(group,periods,basis,base,rate)=>periods.map((p,i)=>{
  const row=group[i],current=row?.[0];
  if(current==null)return null;
  if(basis==='level')return current;
  const other=group[periods.indexOf(isIndex(basis)?base:previousYear(p))];
  if(row[4]||other?.[4]||other?.[0]==null)return null;
  if(isAnnualChange(basis))return change(current,other[0],basis==='yoy'&&rate);
  return fixedIndex(current,other[0]);
});

const studyNotes=l=>(source,method)=>`<footer><strong>${l('Nota:','Note:')}</strong> ${source}</footer>`+
    (method?`<details class="readGuide"><summary>${l('Cómo leerlo','How to read it')}</summary><div class="studyMethod">${method}</div></details>`:'');
export async function showStudy(key,lang,container,restoreTable){
  const l=(es,en)=>lang?en:es;
  const fmt=(v,digits=1)=>v==null?'—':v.toLocaleString('en-US',{
    minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:'always'
  });
  activeSession?.observer?.disconnect();
  activeSession?.dispose?.();
  const parts=location.hash.split('/');
  const diagnostic=key==='methods'?(parts[1]==='levels'?'levels':parts[4]):null;
  const session=activeSession={key,diagnostic,table:restoreTable??(activeSession?.key===key&&activeSession.diagnostic===diagnostic&&activeSession.table)};
  if(key==='methods'&&!['compare','benchmark','levels'].includes(diagnostic)){container.innerHTML=methods(l);return}
  if(key==='about'){container.innerHTML=about(l);return}
  const page=diagnostic||key;
  const heading=(title,subtitle)=>`<div class="pageTitle"><h1>${title}</h1><p class="dataOrigin">${subtitle}</p></div>`+copy(l,page+'.intro');
  const notes=(source,method)=>copy(l,page+'.reading')+studyNotes(l)(source,method);
  const root=document.createElement('div');
  root.className='territorial study';
  root.textContent=l('Cargando datos…','Loading data…');
  container.replaceChildren(root);
  if(diagnostic)root.insertAdjacentHTML('beforebegin',methodsNav(l,diagnostic));
  try{
    if(key==='inicio'){
      const [{annual},market,release]=await Promise.all([file('trends'),file('market'),file('data')]);
      if(session===activeSession&&root.isConnected)landing(container,l,fmt,{annual,market,release});
      return;
    }
    if(key==='hechos'){
      await showFacts({root,session,l,file,download});
      return;
    }
    if(key==='perspective'){
      const [data,imr]=await Promise.all([file('incomeGroups'),file('imr')]);
      if(session===activeSession&&root.isConnected)perspective(root,l,data,imr,session,download);
      return;
    }
    const transitions=key==='workers'&&['transitions','events'].includes(parts[1]);
    const epen=key==='tendencias'||diagnostic==='compare',exposure=key==='exposure';
    const extension=transitions?workerTransitions:extensions[key];
    if(diagnostic==='benchmark'||diagnostic==='levels'){
      const data=await file(diagnostic);
      if(session!==activeSession||!root.isConnected)return;
      const view=diagnostic==='levels'?levels:payrollComparison;
      return view({root,session,l,fmt,controls,heading,notes,table,download},data,buttons);
    }
    const netPay=key==='distribution'&&parts.length>=9&&parts.at(-1)==='net';
    const needCdf=key==='distribution'&&!['mean','median'].includes(parts[5])&&parts[4]!=='rmv';
    const [payload,shapes,historyData,earningsCdf]=await Promise.all(key==='home'?[file('trends'),file('market'),file('data')]:
      transitions?[file(parts[1]==='events'?'workerEvents':'workerTransitions')]:
      key==='contributions'?[file('contributions'),file('surveyContributions')]:
      key==='surveyGaps'?[file('surveyGaps'),file('surveyControls')]:
      key==='mobility'?[file('mobility'),file('piura')]:exposure?[file('exposure'),file('boundaries')]:
      [file(key==='industry'?'market':extension?key:epen?'trends':'earnings'),null,
        epen?file('history'):key==='workers'?file('market'):netPay?file('netEarnings'):null,needCdf?file('earningsCdf'):null]);
    const minimums=epen||key==='distribution'?(await file('minimumReference')).survey:null;
    if(epen){
      payload.history=historyData.annual;
      if(diagnostic==='compare')[payload.lima,payload.breakdown]=await Promise.all([file('jointLima'),file('surveyBreakdown')]);
    }
    if(key==='workers'&&!transitions)payload.market=historyData;
    if(session!==activeSession||!root.isConnected)return;
    const regionName=c=>c==='00'?l('Nacional','National'):key==='underemployment'||diagnostic==='compare'||epen&&state.epen.frequency!=='history'?window.territorialData.regions[c].name.replace(' y ',l(' y ',' and ')):
      extension||epen?(c==='15'?'Lima':c==='07'?'Callao':window.territorialData.regions[c].name):payload.territories[c];
    const deps={root,payload,shapes,historyData,minimums,l,fmt,controls,table,download,heading,notes,rerender,regionName,session,chartBlock,drawPlot,buttons};
    if(transitions){
      deps.byType=surveyRoute(key,state.enaho);
      deps.demographics=demographics(l);
    }
    if(!extension){
      const s=diagnostic==='compare'?{...state.epen,frequency:'compare',basis:'index',year:'2025',scale:'nominal'}:scoped(key);
      const [,code,area,...parts]=location.hash.split('/');
      const codes=Object.keys(epen?payload.history.data:payload.territories);
      s.code=codes.includes(code)?code:'00';
      s.area=key==='workers'&&area==='rural'?'rural':area==='urban'?'urban':'total';
      const choose=(k,v,allowed)=>{if(allowed.includes(v))s[k]=v};
      if(key==='workers'){
        s.workerView=parts.at(-1)==='trend'||restoreTable?'trend':'snapshot';
        if(parts.at(-1)==='trend')parts.pop();
        if(area&&!['total','urban','rural'].includes(area)||parts[1]&&!Object.hasOwn(demographics(l),parts[1])||
          parts[2]&&parts[2]!=='all'&&!Object.hasOwn(industryNames(l),parts[2])||
          parts[3]&&!Object.hasOwn(ageLabels(l),parts[3])||parts.length>4)session.adjusted=true;
      }
      s.age='all';
      choose('age',parts[key==='workers'?3:5],Object.keys(ageLabels(l)));
      if(epen){
        setServices(s,parts[5],parts[6]);
        if(!diagnostic)choose('frequency',parts[1]||'quarter',['annual','quarter','history']);
        if(s.frequency==='compare')s.metric=categoryFields.includes(parts[0])?parts[0]:'n_asal_informal';
        else choose('metric',parts[0],Object.keys(measures(l)));
        choose('basis',parts[2],['level','yoy','yoyPct','index','indexRmv']);
        choose('scale',parts[3],['nominal','national','lima']);
        choose('year',parts[4],payload.history.periods.map(String));
        if(code&&!codes.includes(code)||parts[4]&&s.year!==parts[4])session.adjusted=true;
      }else{
        choose('year',parts[0],payload.years.map(String));
        if(code&&!codes.includes(code)||parts[0]&&s.year!==parts[0])session.adjusted=true;
        if(key==='distribution'){
          s.pay=netPay?'net':'gross';
          deps.netEarnings=historyData;
          choose('scale',parts[1],Object.keys(scales(l)));
          choose('view',parts[2],['density','median','mean']);
          choose('basis',parts[3],['level','yoy','index','indexRmv']);
          choose('group',parts[4],['all',...payload.groups]);
          deps.earningsCdf=earningsCdf;
        }else {
          choose('profile',parts[1],Object.keys(demographics(l)));
          s.industry=Object.keys(industryNames(l)).includes(parts[2])?parts[2]:'all';
        }
      }
      Object.assign(deps,{s,codes});
      root.onchange=e=>{
        const field=e.target.id.replace(/^study-/,'');
        if(diagnostic==='compare'&&field==='unit'){
          s.metric=e.target.value+s.metric.slice(1);
          if(e.target.value==='s'&&s.basis==='yoy')s.basis='yoyPct';
          return rerender();
        }
        if(!Object.hasOwn(s,field))return;
        if(key==='distribution'){
          const next={...s,[field]:e.target.value};
          // Only request extra curves for views that use them.
          if((next.pay==='net'&&!deps.netEarnings)||(next.view==='density'&&next.scale!=='rmv'&&!deps.earningsCdf))
            return window.navigateAtlas(surveyRoute(key,next));
        }
        if(epen&&field==='metric'&&s.basis==='yoy'&&metricUnit(s.metric)!=='%'&&metricUnit(e.target.value)==='%')s.basis='yoyPct';
        s[field]=e.target.value;
        if(epen&&field==='frequency'&&s.frequency==='quarter'&&s.metric==='n_categorias'){
          s.metric='s_categorias';
          if(s.basis==='yoy')s.basis='yoyPct';
          session.toShares=true;
        }
        const changed=epen&&field==='frequency'&&s.frequency==='quarter'&&!hasMeasure(payload.quarter.data[s.code]?.[s.area],s.metric);
        session.adjusted=changed;
        if(changed)s.metric='informal';
        rerender();
      };
      root.onclick=e=>{
        const target=e.target.closest('button');
        if(!target)return;
        if(target.dataset.study==='wages'){
          if(!['national','lima'].includes(s.scale))s.scale='national';
          s.basis='indexRmv';
          rerender();
          root.querySelector('#study-basis').focus({preventScroll:true});
          return;
        }
        if(target.dataset.study==='categories'){
          s.metric='n_categorias';
          s.basis=isAnnualChange(s.basis)?'yoy':'index';
          rerender();
          root.querySelector('#study-metric').focus({preventScroll:true});
          return;
        }
        if(target.dataset.growth){
          s.basis=target.dataset.growth;
          rerender();
          root.querySelector('#study-basis').focus({preventScroll:true});
          return;
        }
        if(target.dataset.study==='sectors')return session.serviceCsv();
        if(target.dataset.study==='csv')return session.save();
        if(key==='workers'&&target.dataset.view){
          s.workerView=target.dataset.view;
          session.table=false;
        }else if(target.dataset.study==='table')session.table=!session.table;
        else if(target.dataset.study==='jump')return window.navigateAtlas(studyRoute(key==='workers'?'distribution':'workers',key));
        else if(target.dataset.select){
          if(s.basis==='yoy'&&metricUnit(s.metric)!=='%')s.basis='yoyPct';
          s.metric=target.dataset.select;
          if(s.frequency!=='history')s.frequency='annual';
          session.table=false;
        }else return;
        rerender();
        if(target.dataset.select)root.querySelector('.studyChart')?.focus();
      };
    }
    function rerender(){
      const focused=document.activeElement;
      const id=root.contains(focused)?focused.id:'';
      const open=Array.from(root.querySelectorAll('details'),el=>el.open);
      session.observer?.disconnect();
      let annualOnly=false;
      if(extension)extension(deps);
      else{
        if(epen){
          const s=deps.s,isHistory=s.frequency==='history';
          const annual=isHistory?payload.history:payload.annual;
          if(!annual.data[s.code]){s.code='15';session.adjusted=true}
          deps.codes=Object.keys(annual.data);
          if(s.frequency==='compare'){
            if(!categoryFields.includes(s.metric))s.metric='n_asal_informal';
            if(!annual.periods.includes(s.year))s.year=annual.periods.at(-1);
          }
          if(!annual.periods.includes(s.year)){s.year=String(annual.periods.at(-1));session.adjusted=true}
          if(!hasMeasure(annual.data[s.code][s.area],s.metric)){s.metric='informal';session.adjusted=true}
          if(s.basis==='yoyPct'&&metricUnit(s.metric)!=='%')s.basis='yoy';
          if(s.frequency==='quarter'&&!hasMeasure(payload.quarter.data[s.code][s.area],s.metric)){s.frequency='annual';annualOnly=true}
        }
        const {s}=deps;
        const ageUnavailable=key==='workers'&&byAge(s)&&(s.industry!=='all'||s.area==='rural');
        if(ageUnavailable||s.frequency==='compare')s.age='all';
        const noRealIncome=s.basis==='indexRmv'&&(!['national','lima'].includes(s.scale)||epen&&!s.metric.startsWith('ingreso'));
        if(noRealIncome)s.basis='index';
        history.replaceState(null,'',surveyRoute(key,deps.s));
        root.classList.toggle('surveyCompare',epen&&s.frequency==='compare');
        if(epen&&s.frequency==='compare')compareSurveys(deps,{
          territories:territories(deps),buttons:buttons(deps),
          groups:categoryMeasures,labels:Object.values(groupNames(l)),points,changeNames,unitValue,criterion
        });
        else if(epen)trends(deps);
        else if(key==='distribution')earnings(deps);
        else profiles(deps);
        if(ageUnavailable)root.querySelector('.pageTitle')?.insertAdjacentHTML('afterend',
          '<p class="routeNotice" role="status">'+l('El perfil por industria o del área rural incluye todas las edades desde los 14 años.',
            'Industry or rural profiles cover all ages 14 and over.')+'</p>');
        if(noRealIncome||session.toShares){
          const note=session.toShares?l('En los trimestres de EPEN se compara la participación de cada categoría en el empleo total. Los conteos de personas son anuales.',
            'EPEN quarters compare shares of total employment. Person counts are available annually.'):
            l('La comparación con la RMV real requiere ingresos a precios constantes. Se muestra el índice sin RMV.',
              'The real minimum wage comparison requires real earnings. Showing the index without the minimum wage.');
          root.querySelector('.pageTitle')?.insertAdjacentHTML('afterend','<p class="routeNotice" role="status">'+note+'</p>');
          session.toShares=false;
        }
      }
      if(annualOnly)root.querySelector('.pageTitle')?.insertAdjacentHTML('afterend',
        '<p class="routeNotice" role="status">'+l('Este indicador usa ponderadores anuales. Se muestra la serie anual de EPEN.',
        'This indicator requires annual weights. Showing the EPEN annual series.')+'</p>');
      if(session.adjusted)root.querySelector('.pageTitle')?.insertAdjacentHTML('afterend',
        '<p class="routeNotice" role="status">'+(key==='mobility'?l('El par o el intervalo anterior no está disponible. Se muestra el par indicado en los controles. La EPEN permite el mismo trimestre o el mismo mes.',
        'The previous year pair or interval is unavailable. The controls show the current pair. EPEN supports the same quarter or month.'):l('La combinación anterior no existe para esta serie. Se muestran el ámbito, el indicador y los años disponibles indicados en los controles. La EPEN reúne Lima y Callao.',
        'The previous combination is unavailable. The controls show the available geography, indicator and years. EPEN groups Lima and Callao.'))+'</p>');
      root.querySelectorAll('details').forEach((el,i)=>{if(open[i])el.open=true});
      if(id)document.getElementById(id)?.focus({preventScroll:true});
    }
    rerender();
  }catch(error){
    root.textContent=l('No se pudo cargar esta vista. Vuelve a cargar la página.','Could not load this view. Please reload the page.');
    console.error(error);
  }
}

function territories({s,codes,l,regionName,session}){
  const names=codes.map(c=>[c,regionName(c)]);
  return controls('study-code',l('Región','Region'),Object.fromEntries(names),s.code)+
    controls('study-area',l('Área','Area'),{total:areaName('total',l),urban:areaName('urban',l),...(session.key==='workers'?{rural:'Rural'}:{})},s.area);
}
const buttons=({l,session})=>`<div class="studyActions">
  <button id="study-table" data-study="table">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button>
  <button data-tool="csv" data-study="csv">${l('Descargar CSV','Download CSV')}</button></div>`;
const wageShortcut=(l,scale)=>`<button type="button" data-study="wages" class="compareLink">${l('Comparar con la RMV real','Compare with the real minimum wage')}${['national','lima'].includes(scale)?'':l(' (IPC nacional)',' (national CPI)')} →</button>`;
const switchPanel=label=>`<button class="profileLink" data-study="jump">${label} →</button>`;
const colors=['var(--formal)','var(--informal)','var(--self)','var(--unpaid)','#a54052','#62758a','#856106'];
const mark=flag=>flag?' *':'';
function unitValue(fmt,u){
  return (v,precision)=>v==null?'—':(u==='S/'?'S/ ':'')+fmt(v,precision??(['S/','count'].includes(u)?0:u==='RMV'?2:1))+
    (['S/','count','index'].includes(u)?'':' '+u);
}
function chartBlock({session,l,fmt},plot){
  const {title,series,periods,labels,format,density}=plot;
  const head=series.map(line=>line.name);
  const point=plot.selected??labels.length-1;
  const label=plot.stamp||labels[point];
  const legend=series.map(({name,values,flags,color,toggle},i)=>{
    const value=density||plot.hideValues?'':'<b>'+format(values[point])+mark(flags?.[point])+'</b>';
    const cls='studyLine c'+(color??i)+(series[i].benchmark?' wageMark':'')+(plot.paired&&series[i].dash?' pairedDash':'');
    const content='<span>'+name+'</span>'+value;
    return toggle?`<button class="${cls}" data-destination="${toggle.key}" title="${toggle.label}" aria-label="${toggle.label}">${content}</button>`:
      `<div class="${cls}">${content}</div>`;
  }).join('');
  const data=session.table?(plot.tableHTML||table([plot.xTitle||l('Periodo','Period'),...head],
    periods.map((p,i)=>[plot.comparison?plot.tipLabels[i]:labels[i],...series.map(line=>format(line.values[i],density?2:undefined)+mark(line.flags?.[i])+
      (line.detail?.[i]?`<small>${line.detail[i]}</small>`:''))]))):
    `<div class="studyChart" role="group" tabindex="0" aria-label="${title}"><svg aria-hidden="true"></svg><div class="studyTip" hidden aria-live="polite"></div></div>`;
  return `<section class="panel plotPanel"><div class="lineHead"><h2>${title}</h2>${density||plot.hideValues?'':'<span>'+label+'</span>'}</div>
    <div class="lineLegend">${plot.legend||legend}</div>${data}${plot.xTitle&&!session.table?'<p class="axisTitle">'+plot.xTitle+'</p>':''}
    </section>`;
}

function drawPlot({root,session,l,fmt},plot){
  const box=root.querySelector('.studyChart');
  if(!box)return;
  // Keep the full levels and the missing first comparisons in the table/CSV.
  // Only the plot begins with the first calendar period with a prior year.
  if(plot.comparison){
    const first=plot.periods.findIndex(p=>plot.periods.includes(previousYear(p)));
    if(first>0)plot={...plot,labels:plot.labels.slice(first),tipLabels:plot.tipLabels.slice(first),
      series:plot.series.map(s=>({...s,...Object.fromEntries(['values','flags','detail','people']
        .filter(k=>s[k]).map(k=>[k,s[k].slice(first)]))}))};
  }
  const {series,labels,format,unit,density,reference,comparison}=plot;
  const svg=box.querySelector('svg'),tip=box.querySelector('.studyTip');
  const all=series.flatMap(s=>s.values).filter(Number.isFinite);
  if(!all.length){
    box.innerHTML='<p>'+(plot.empty||l('Sin comparación precisa para este periodo. Consulte los niveles.','No reliable comparison for this period. See levels.'))+'</p>';
    return;
  }
  if(reference!=null)all.push(reference);
  const low=plot.floor??(density?0:Math.min(...all)),high=plot.ceiling??Math.max(...all);
  const rough=Math.max((high-low)/5,Math.abs(high)*.003,.01);
  const power=10**Math.floor(Math.log10(rough));
  const step=([1,2,2.5,5,10].find(v=>v*power>=rough)||10)*power;
  const min=(Math.floor(low/step)-(low===high?1:0))*step;
  const max=(Math.ceil(high/step)+(low===high?1:0))*step;
  const decimals=[0,1,2,3,4].find(n=>Math.abs(Math.round(step*10**n)-step*10**n)<.00001)??4;
  const tick=v=>fmt(Math.abs(v)<1e-8?0:v,decimals)+(['%','pp','p.p.'].includes(unit)?' '+unit:'');
  const point=plot.selected??labels.length-1;
  let selected=point;
  function draw(){
    const W=box.clientWidth,H=box.clientHeight;
    if(W<160||H<100)return;
    const L=plot.solesDensity?11:Math.max(tick(min).length,tick(max).length)*7+15,R=W-11,T=15,B=H-32;
    const y=v=>B-(v-min)*(B-T)/(max-min);
    const columns=comparison||plot.bars?periodBars(L,R,labels.length,series.length,y,plot.stacked):null;
    const x=columns?.x??(i=>labels.length===1?(R+L)/2:L+i*(R-L)/(labels.length-1));
    let out='';
    for(let i=0;i<=Math.round((max-min)/step);i++){
      const v=min+i*step;
      if(unit==='index'&&Math.abs(y(v)-y(100))<16)continue;
      if(!plot.solesDensity||v===0)out+=`<path stroke="#dce6ed" d="M${L} ${y(v)}H${R}"/>`;
      if(!plot.solesDensity)out+=`<text x="${L-9}" y="${y(v)+4}" text-anchor="end">${tick(v)}</text>`;
    }
    if(columns)out+=columns.axis;
    else if(unit==='index')out+=indexGuide(L,R,y);
    else if(reference!=null)out+=`<path stroke="#71869d" stroke-dasharray="5 4" d="M${L} ${y(reference)}H${R}"/>`;
    if(plot.rmv)out+=`<path stroke="#748699" stroke-dasharray="4 4" d="M${x(10)} ${T}V${B}"/><text x="${x(10)+5}" y="${T+12}">1 RMV</text>`;
    const gaps=labels.length-1;
    const spacing=plot.stacked?46:plot.bars?32:labels[0].length>5?85:56;
    const stride=(density?[5,10,20,30,60]:[1,2,3,4,5,6,8,10,12,15,20,30,60]).find(n=>n*(columns?.step??(R-L)/gaps)>=spacing)||gaps;
    labels.forEach((name,i)=>{
      if(i&&i!==gaps&&(i%stride||x(gaps)-x(i)<spacing*.9))return;
      const anchor=columns?.step>=spacing||!gaps?'middle':!i?'start':i===gaps?'end':'middle';
      out+=`<text text-anchor="${anchor}" x="${x(i)}" y="${H-7}">${name}</text>`;
    });
    if(plot.solesDensity)out+=`<defs><clipPath id="earningThreshold"><rect x="${L}" y="0" width="0" height="${B}"/></clipPath></defs>`;
    series.forEach(({values,color,flags,dash},j)=>{
      const stroke=colors[color??j];
      if(columns){
        values.forEach((v,i)=>out+=columns.bar(i,j,v,stroke));
        return;
      }
      let line='',dots='';
      values.forEach((v,i)=>{
        if(v==null)return;
        line+=(values[i-1]==null?'M':'L')+x(i)+' '+y(v);
        if(!density) dots+=`<circle cx="${x(i)}" cy="${y(v)}" r="${i===point?4.5:3}" fill="${flags?.[i]?'white':stroke}" stroke="${stroke}" stroke-width="2"/>`;
      });
      if(density&&line)out+=`<path d="${line}L${R} ${B}H${L}Z" fill="${stroke}" opacity="0.07"/>`;
      if(plot.solesDensity&&line)out+=`<path d="${line}L${R} ${B}H${L}Z" fill="${stroke}" opacity="0.14" clip-path="url(#earningThreshold)"/>`;
      out+=`<path fill="none" stroke="${stroke}" stroke-width="2.6" stroke-dasharray="${dash||'none'}" stroke-linejoin="round" stroke-linecap="round" d="${line}"/>${dots}`;
    });
    svg.innerHTML=out+'<g class="studyCursor"></g>';
    const cursor=svg.lastElementChild;
    const shade=svg.querySelector('#earningThreshold rect');
    function show(i){
      selected=Math.max(0,Math.min(i,gaps));
      const X=x(selected);
      shade?.setAttribute('width',X-L);
      cursor.innerHTML=columns?columns.focus(selected,T,B):`<path d="M${X} ${T}V${B}" stroke="#7589a0" stroke-dasharray="4 3"/>`+
        series.map(({values,color},k)=>values[selected]==null?'':`<circle cx="${X}" cy="${y(values[selected])}" r="5" fill="${colors[color??k]}" stroke="white" stroke-width="2"/>`).join('');
      tip.innerHTML=plot.tooltip?plot.tooltip(selected):'<strong>'+(plot.tipLabels||labels)[selected]+'</strong>'+series.map(({name,values,flags,people,detail})=>
        `<div>${name} <b>${format(values[selected],density?2:undefined)}${mark(flags?.[selected])}</b></div>`+
          (detail?.[selected]?`<small>${detail[selected]}</small>`:'')+
          (people?.[selected]!=null?`<small>${l('Población estimada','Estimated population')} (${fmt(people[selected],0)})</small>`:'')).join('');
      tip.hidden=false;
      tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,X>W/2?X-tip.offsetWidth-12:X+12))+'px';
    }
    const hide=()=>{tip.hidden=true;cursor.replaceChildren();shade?.setAttribute('width',0)};
    hide();
    box.onpointermove=box.onpointerdown=e=>{
      const px=e.clientX-box.getBoundingClientRect().left;
      show(columns?columns.at(px):Math.round((px-L)*gaps/(R-L)));
    };
    box.onpointerleave=e=>{if(e.pointerType==='mouse')hide()};
    box.onblur=hide;
    box.onkeydown=e=>{
      const k={ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:gaps};
      if(e.key==='Escape')hide();
      if(Object.hasOwn(k,e.key)){e.preventDefault();show(k[e.key])}
    };
  }
  session.observer=new ResizeObserver(draw);
  session.observer.observe(box);
  draw();
}

const categoryMeasures={
  n_categorias:['n_asal_formal','n_asal_informal','n_independiente'],
  s_categorias:['s_asal_formal','s_asal_informal','s_independiente']
};
const categoryFields=Object.values(categoryMeasures).flat();
const seriesSelector=(l,s)=>controls('study-frequency',l('Serie','Series'),{
  quarter:l('EPEN trimestral','EPEN quarterly'),annual:l('EPEN anual','EPEN annual'),
  history:l('ENAHO anual','ENAHO annual')},s.frequency);
const hasMeasure=(source,k)=>!!source&&(categoryMeasures[k]||[k]).every(field=>source[field]);
function measures(l){
  return {
    n_categorias:l('Empleo por categoría (personas)','Employment by status (people)'),
    s_categorias:l('Categorías como % del empleo','Shares of total employment'),
    informal:l('Empleo informal','Informal employment'),
    acceso:l('Empleo formal entre personas de 14+','Formal jobs among people aged 14+'),
    participacion:l('Participación laboral','Labor force participation'),
    ocupacion:l('Tasa de ocupación','Employment rate'),
    desempleo:l('Tasa de desempleo','Unemployment rate'),
    ingreso_principal:l('Ingreso medio del empleo principal','Average main-job earnings'),
    ingreso_secundario:l('Ingreso medio del empleo secundario','Average secondary-job earnings'),
    ingreso:l('Ingreso medio de todos los empleos','Average earnings across jobs'),
    secundaria:l('Ocupados con empleo secundario','Workers with a second job'),
    horas:l('Horas efectivamente trabajadas la semana pasada','Actual hours worked last week'),
    pension:l('Afiliación a pensiones','Pension coverage'),
    mujeres:l('Mujeres en el empleo','Women in employment'),
    asalariado:l('Empleo asalariado','Wage employment'),
    independiente:l('Trabajo independiente','Self-employment'),
    cuenta:l('Trabajo por cuenta propia','Own-account work'),
    patron:l('Empleadores','Employers'),
    informal_asalariado:l('Informalidad de asalariados','Informality among employees'),
    informal_independiente:l('Informalidad de independientes','Informality among the self-employed'),
    informal_2a5:l('Asalariados informales (2 a 5 personas)','Employee informality (2–5 people)'),
    informal_51mas:l('Asalariados informales (51 o más)','Employee informality (51+ people)'),
    empleados:l('Ocupados','Employed people'),
    n_asal_formal:l('Asalariados formales (personas)','Formal employees (people)'),
    n_asal_informal:l('Asalariados informales (personas)','Informal employees (people)'),
    n_independiente:l('Independientes y empleadores (personas)','Self-employed and employers (people)'),
    n_secundaria:l('Ocupados con empleo secundario (personas)','Workers with a second job (people)'),
    formales:l('Ocupados formales','Formal workers'),
    informales:l('Ocupados informales','Informal workers'),
    peso:l('Informales urbanos en el empleo total','Urban informal workers in total employment')
  };
}

const metricUnit=k=>k.startsWith('ingreso')?'S/':k==='horas'?'h':
  k.startsWith('n_')||['empleados','formales','informales'].includes(k)?'count':'%';

function trends(deps){
  const {root,payload,l,fmt,s,session,heading,notes,regionName}=deps;
  const metrics=measures(l);
  const longRun=s.frequency==='history',survey=longRun?'ENAHO':'EPEN';
  if(!longRun){
    metrics.secundaria=l('Ocupados con horas en otra ocupación','Workers reporting hours in a second job');
    metrics.n_secundaria=metrics.secundaria+l(' (personas)',' (people)');
  }
  const ages=ageLabels(l),age=ages[s.age];
  if(byAge(s))metrics.acceso=l('Con empleo formal en el grupo de edad','In formal work within age group');
  const byGroup=block=>byAge(s)?{...block,data:block.ages[s.age]}:block;
  const yearly=byGroup(longRun?payload.history:payload.annual);
  const annualData=yearly.data[s.code][s.area];
  for(const k of Object.keys(metrics))if(!hasMeasure(annualData,k))delete metrics[k];
  const categories=categoryMeasures[s.metric],shares=s.metric==='s_categorias';
  const annual=s.frequency!=='quarter',isIncome=s.metric.startsWith('ingreso');
  const sample=annual?yearly:byGroup(payload.quarter),periods=sample.periods.map(String);
  const label=p=>String(p).replace('Q',l(' T',' Q'));
  const base=indexPeriod(annual?'annual':'quarter'),baseRow=periods.indexOf(base),indexed=isIndex(s.basis);
  const field=isIncome?s.metric+({nominal:'',national:'_nac',lima:'_lima'})[s.scale]:s.metric;
  const u=metricUnit(s.metric);
  const rate=u==='%',basis=changeNames(l,label(base),rate,isIncome&&s.scale!=='nominal');
  const benchmark=s.basis==='indexRmv'?wageReference(l,fmt,deps.minimums[s.scale],base):null;
  const yoy=isAnnualChange(s.basis),asPoints=s.basis==='yoy'&&rate;
  const unit=indexed?'index':yoy?(asPoints?l('p.p.','pp'):'%'):u;
  const refs=periods.map(p=>periods.indexOf(previousYear(p)));
  const tipLabels=periods.map((p,i)=>label(p)+(yoy&&refs[i]>=0?' vs. '+label(previousYear(p)):indexed&&p!==base?' vs. '+label(base):''));
  const levelText=v=>unitValue(fmt,u)(v,u==='count'?0:2);
  const name=(code,area)=>regionName(code)+(area==='urban'?l(' (urbana)',' (urban)'):'');
  const pairs=categories?categories.map(k=>[s.code,s.area,k]):[[s.code,s.area,field]];
  if(!categories){
    if(s.code!=='00')pairs.push(['00',s.area,field]);
    else if(field!=='peso')pairs.push(['00',s.area==='urban'?'total':'urban',field]);
  }
  const names=Object.values(groupNames(l));
  const series=pairs.map(([code,area,indicator],i)=>{
    const raw=sample.data[code][area][indicator];
    const values=points(raw,periods,s.basis,base,rate);
    return {name:categories?names[i]:name(code,area),raw,values,code,area,
      detail:yoy||indexed?values.map((v,j)=>v==null?'':indexed&&j===baseRow?levelText(raw[j][0]):
        levelText(raw[indexed?baseRow:refs[j]][0])+' → '+levelText(raw[j][0])):null,
      people:!categories&&annual&&s.basis==='level'&&u!=='count'?raw.map(v=>v[3]):null,color:categories?i:i?2:0,flags:raw.map(row=>row[4]&&s.basis==='level')};
  });
  const scope=name(s.code,s.area)+(byAge(s)?', '+age:'');
  const unitName=u==='count'?l('personas','people'):u==='S/'?
    (s.scale==='nominal'?scales(l)[s.scale]:l('S/ de dic. 2025, ','Dec 2025 PEN, ')+scales(l)[s.scale]):u;
  const title=categories?scope+' — '+metrics[s.metric]:metrics[s.metric];
  const plot={title:title+(s.basis==='level'?(categories?'':' ('+unitName+')'):' — '+basis[s.basis]),
    series:benchmark?[...series,benchmark.line(periods)]:series,periods,labels:periods.map(label),tipLabels,stamp:tipLabels.at(-1),comparison:yoy,
    unit,format:yoy||indexed?v=>unitValue(fmt,unit)(v,2):unitValue(fmt,unit),reference:indexed?100:yoy?0:null};
  const flags=series.some(line=>line.raw.some(row=>row[4]));
  const prices=scales(l);delete prices.rmv;
  
  const metricOptions=Object.fromEntries(Object.entries(metrics).map(([k,v])=>[k,v+(longRun||hasMeasure(payload.quarter.data[s.code][s.area],k)?'':l(' (anual)',' (annual)'))]));
  const toolbar=seriesSelector(l,s)+
    territories(deps)+ageControl(s,l)+controls('study-metric',l('Indicador','Indicator'),metricOptions,s.metric)+
    (isIncome?controls('study-scale',l('Precios','Prices'),prices,s.scale):'')+
    controls('study-basis',l('Medida','Measure'),basis,s.basis)+
    (categories||categoryFields.includes(s.metric)||benchmark?'':isIncome?wageShortcut(l,s.scale):`<button type="button" data-study="categories" class="compareLink">${l('Comparar empleo por categoría','Compare employment by status')}${annual?'':l(' (anual)',' (annual)')} →</button>`)+buttons(deps);
  const idx=yearly.periods.map(String).indexOf(s.year);
  const byYear=(k)=>annualData[k][idx];
  const facts=[
    [l('Inserción laboral','Labor market access'),[['ocupacion',byAge(s)?l('Con empleo','In work'):l('Población de 14+ con empleo','People aged 14+ in work')],['acceso',l('Con empleo formal','In formal work')]]],
    [l('Empleo informal','Informal employment'),[['informal_asalariado',l('Entre asalariados','Among employees')],['informal_independiente',l('Entre independientes','Among the self-employed')]]],
    [l('Asalariados informales','Employee informality'),[['informal_2a5',l('Empresas de 2 a 5 personas','Firms with 2–5 people')],['informal_51mas',l('Empresas de 51 o más','Firms with 51+ people')]]]
  ];
  const factHTML=facts.map(([title,rows])=>`<div class="factCell"><h3>${title}</h3>${rows.map(([k,text])=>{
    const [v,,,,flag]=byYear(k);
    return `<button data-select="${k}"><span>${text}</span><b>${v==null?'—':fmt(v)+' %'+mark(flag)}</b></button>`;
  }).join('')}</div>`).join('');
  const source=(longRun?l('Cálculos propios con la ENAHO (2013–2025) del INEI.','Estimates using INEI’s ENAHO (2013–2025).'):l('Cálculos propios con la EPEN (2022–2025) del INEI.','Estimates using INEI’s EPEN (2022–2025).'))+
    (byAge(s)?l(' Todos los indicadores se restringen al grupo de edad seleccionado.',' All indicators are restricted to the selected age group.'):'')+
    (annual?'':l(' Trimestres de entrevista con ponderadores anuales.',' Interview quarters use annual weights.'))+
    (categories?l(' Se usa la ocupación principal. Los asalariados incluyen empleo público y privado. Los independientes incluyen empleadores. El trabajo sin pago y otras categorías quedan fuera de las tres series.',
      ' Based on the main job. Employees include public and private workers. The self-employed include employers. Unpaid work and other categories are outside the three series.'):'')+
    (shares?l(' Cada participación divide entre todos los ocupados. Sus cambios reflejan composición, no el número de personas.',
      'Each share uses all employed people as the denominator. Its changes describe composition rather than headcounts.'):'')+
    (benchmark?' '+wageSource(l):'')+
    (['n_asal_formal','n_asal_informal'].includes(s.metric)?l(' Personas según su ocupación principal, incluidos los sectores público y privado. La Planilla cuenta puestos privados registrados.',
      'People classified by main job, covering both public and private sectors. Payroll data count registered private jobs.'):'')+
    (s.metric==='n_secundaria'?(longRun?l(' Se cuentan personas con categoría de ocupación secundaria registrada (P517).',' Counts people with a recorded second-job category (P517).'):
      l(' Se cuentan personas con horas en otra ocupación la semana previa (C328_T).',' Counts people reporting hours in a second job last week (C328_T).')):'')+

    (s.metric==='secundaria'?(longRun?l(' Porcentaje de ocupados con una ocupación secundaria identificada, incluso sin pago (P517, tras P514 y P515).',' Share of employed people with an identified second job, including unpaid work (P517, after P514 and P515).'):
      l(' Porcentaje de ocupados que trabajaron horas en otra ocupación la semana anterior (C328_T). Excluye ausencias temporales en ese empleo.',' Share of employed people with positive hours in a second job last week (C328_T). Excludes temporary absences from that job.')):'')+
    (isIncome&&s.scale==='nominal'?l(' Soles corrientes.',' Current soles.'):'')+
    (isIncome?l(' Media mensual entre perceptores de ingreso positivo en la ocupación elegida.',' Monthly mean among workers with positive earnings for the selected jobs.')+priceNote(s,l):'')+
    (s.code==='15'?(longRun?l(' Lima excluye al Callao.',' Lima excludes Callao.'):l(' Lima incluye el Callao.',' Lima includes Callao.')):'')+
    (factHTML.includes(' *')||flags&&s.basis==='level'?warningNote(l):'')+
    (flags&&s.basis!=='level'?l(' Se omiten comparaciones con estimaciones referenciales.',' Comparisons involving flagged estimates are omitted.'):'')+
    (longRun?l(' En 2020 y 2021 cambió el trabajo de campo.',' Fieldwork changed in 2020 and 2021.'):'');
  const method=longRun?copy(l,'tendencias.enaho')+'<p>'+criterion(l)+'</p>':copy(l,'tendencias.epen');
  function trendText(){
    if(categories){
      const valid=series.filter(a=>a.values.at(-1)!=null&&!a.flags.at(-1));
      if(valid.length<3)return l('La última comparación está incompleta por falta de estimaciones precisas en alguna categoría. Consulta los niveles y las marcas de precisión.',
        'Some groups lack a reliable estimate for the latest comparison. See levels and precision flags.');
      const sorted=valid.slice().sort((a,b)=>b.values.at(-1)-a.values.at(-1));
      const high=sorted[0],low=sorted.at(-1);
      const describe=a=>a.name.toLowerCase()+' ('+plot.format(a.values.at(-1))+')';
      if(s.basis==='level'){
        const ratio=fmt(series[1].values.at(-1)/series[0].values.at(-1)*100,0);
        return l(`En ${label(periods.at(-1))} había ${ratio} asalariados informales por cada 100 asalariados formales.`,
          `In ${label(periods.at(-1))} there were ${ratio} informal employees per 100 formal employees.`);
      }
      const start=label(indexed?base:previousYear(periods.at(-1))),end=label(periods.at(-1));
      const gap=high.values.at(-1)-low.values.at(-1);
      if(asPoints)return l(`Entre ${start} y ${end}, la participación que más aumentó o menos cayó fue la de ${describe(high)}. La menor variación fue la de ${describe(low)}.`,
        `From ${start} to ${end}, the largest change in share was for ${describe(high)}. The smallest was for ${describe(low)}.`);
      return l(`Entre ${start} y ${end}, el crecimiento ${shares?'de la participación':'del número'} de ${high.name.toLowerCase()} superó en ${fmt(gap,2)} puntos porcentuales al de ${low.name.toLowerCase()}.`,
        `From ${start} to ${end}, growth in the ${shares?'share':'number'} of ${high.name.toLowerCase()} exceeded that of ${low.name.toLowerCase()} by ${fmt(gap,2)} percentage points.`);
    }
    const first=series[0].raw[0],last=series[0].raw.at(-1);
    const place=s.code==='00'?(s.area==='urban'?l('En las zonas urbanas del país','In urban Peru'):l('A nivel nacional','Nationally')):
      (s.area==='urban'?l('En las zonas urbanas de ','In urban areas of '):l('En ','In '))+regionName(s.code);
    const subject={
      informal:l('la tasa de empleo informal','the informal employment rate'),
      acceso:l('la proporción de personas con empleo formal','the share of people in formal employment'),
      participacion:l('la participación laboral','labor force participation'),
      ocupacion:l('la tasa de ocupación','the employment rate'),
      desempleo:l('la tasa de desempleo','the unemployment rate'),
      ingreso_principal:l('el ingreso medio del empleo principal','average main-job earnings'),
      ingreso_secundario:l('el ingreso medio del empleo secundario','average secondary-job earnings'),
      ingreso:l('el ingreso medio de todos los empleos','average earnings across jobs'),
      secundaria:longRun?l('la proporción de ocupados con empleo secundario','the share of workers with a second job'):
        l('la proporción de ocupados con horas en otra ocupación','the share of workers reporting hours in a second job'),
      horas:l('el promedio de horas trabajadas por semana','average weekly hours'),
      pension:l('la tasa de afiliación a pensiones','the pension coverage rate'),
      mujeres:l('la proporción de mujeres entre los ocupados','women’s share of employment'),
      asalariado:l('la proporción de asalariados','the share of wage employees'),
      independiente:l('la proporción de independientes','the share of self-employed workers'),
      cuenta:l('la proporción de trabajadores por cuenta propia','the share of own-account workers'),
      patron:l('la proporción de empleadores','the share of employers'),
      informal_asalariado:l('la informalidad entre asalariados','informality among employees'),
      informal_independiente:l('la informalidad entre independientes','informality among the self-employed'),
      informal_2a5:l('la informalidad entre asalariados de empresas de 2 a 5 personas','employee informality in firms with 2–5 workers'),
      informal_51mas:l('la informalidad entre asalariados de empresas de 51 personas o más','employee informality in firms with 51 or more workers'),
      n_asal_formal:l('el número de asalariados formales','the number of formal employees'),
      n_asal_informal:l('el número de asalariados informales','the number of informal employees'),
      n_independiente:l('el número de independientes y empleadores','the number of self-employed workers and employers'),
      n_secundaria:longRun?l('el número de ocupados con empleo secundario','the number of workers with a second job'):l('el número de ocupados con horas en otra ocupación','the number of workers reporting hours in another job'),
      empleados:l('el número de ocupados','the number of employed people'),
      formales:l('el número de trabajadores formales','the number of formal workers'),
      informales:l('el número de trabajadores informales','the number of informal workers'),
      peso:l('la proporción de informales urbanos en el empleo total','urban informal workers’ share of total employment')
    }[s.metric];
    if(indexed){
      const ref=series[0].raw[baseRow],v=series[0].values.at(-1);
      if(v==null)return l('No hay una comparación precisa entre '+label(base)+' y '+label(periods.at(-1))+' para '+scope+'.',
        'A reliable comparison between '+label(base)+' and '+label(periods.at(-1))+' is unavailable for '+scope+'.');
      const start=label(base),end=label(periods.at(-1)),a=levelText(ref[0]),b=levelText(last[0]);
      const relative=(v>100?'+':'')+unitValue(fmt,'%')(v-100,2);
      return l(`${place}, ${subject} pasó de ${a} en ${start} a ${b} en ${end} (${relative} respecto a la base).`,
        `${place}, ${subject} went from ${a} in ${start} to ${b} in ${end} (${relative} relative to the base period).`);
    }
    if(yoy){
      const prior=series[0].raw[refs.at(-1)],v=series[0].values.at(-1);
      if(v==null)return l('La última variación de '+scope+' no se publica por falta de una base comparable o precisa.',
        'The latest change for '+scope+' is unavailable because the comparison is missing or has low precision.');
      const start=label(periods[refs.at(-1)]),end=label(periods.at(-1));
      const a=levelText(prior[0]),b=levelText(last[0]);
      const relative=change(last[0],prior[0]);
      const other=rate&&relative!=null?' ('+(asPoints?unitValue(fmt,'%')(relative,2):unitValue(fmt,l('p.p.','pp'))(last[0]-prior[0],2))+')':'';
      return l(`${place}, ${subject} pasó de ${a} en ${start} a ${b} en ${end}, un cambio interanual de ${plot.format(v)}${other}${asPoints&&!other?"":"."}`,
        `${place}, ${subject} went from ${a} in ${start} to ${b} in ${end}, a year-over-year change of ${plot.format(v)}${other}.`);
    }
    if(first[4]||last[4]||first[0]==null||last[0]==null)return '';
    const a=unitValue(fmt,u)(first[0]),b=unitValue(fmt,u)(last[0]);
    const from=label(periods[0]),to=label(periods.at(-1));
    return l(`${place}, ${subject} pasó de ${a} en ${from} a ${b} en ${to}.`,
      `${place}, ${subject} went from ${a} in ${from} to ${b} in ${to}.`);
  }
  const last=series[0].raw.at(-1),prior=series[0].raw[refs.at(-1)];
  const baseEstimate=series[0].raw[baseRow];
  const preview=!categories&&s.basis==='level'&&!last[4]?
    annualPreview(l,label,v=>fmt(v,2),periods.at(-1),previousYear(periods.at(-1)),last[0],
      prior?.[4]?null:prior?.[0],rate,base,baseEstimate?.[4]?null:baseEstimate?.[0]):'';
  const formula=copy(l,'tendencias.formula');
  root.innerHTML=heading(l('Tendencias del mercado laboral','Labor market trends'),survey+' ('+periods[0].slice(0,4)+'–2025)'+(byAge(s)?', '+age:''))+
    '<div class="tools trendTools">'+toolbar+'</div>'+(benchmark?'':finding(l,trendText()))+chartBlock(deps,plot)+
    preview+(benchmark?benchmark.summary(periods.at(-1),label,series.map(a=>[a.name,a.values.at(-1)])):'')+
    `<section class="annualFacts"><div class="tools"><h2>${l('Indicadores anuales','Annual indicators')} <span class="factsScope">${scope}</span></h2>
      ${controls('study-year',l('Año','Year'),yearsOf(yearly.periods),s.year)}</div>
      <div class="factsGrid">${factHTML}</div></section>`+notes(source,(benchmark?'<p>'+wageNote(l)+'</p>':'')+'<p>'+indexMethod(l)+'</p>'+formula+method+geoNote(l));
  session.save=()=>download([survey,s.metric,s.code,s.area,s.frequency,isIncome?s.scale:s.basis,...(isIncome?[s.basis]:[]),...(byAge(s)?[s.age]:[])].join('_'),[
    [survey,l('Área','Area'),l('Periodo','Period'),l('Indicador','Indicator'),l('Medida','Measure'),l('Valor','Value'),l('Unidad','Unit'),l('Nivel','Level'),l('Unidad original','Original unit'),'IC95 low','IC95 high',l('Población estimada','Estimated population'),l('Referencial','Flagged'),l('Referencia','Reference'),l('Referencia marcada','Flagged reference'),l('Ponderación','Weights'),
      l('Nivel de referencia','Reference level'),l('Periodo interanual','Prior-year period'),l('Nivel un año antes','Year-ago level'),
      annualCaption(l,false),...(rate?[annualCaption(l,true)]:[]),...(benchmark?.headers||[]),l('Edad','Age')],
    ...series.flatMap(a=>periods.map((p,i)=>{
      const [level,lo,hi,population,flag]=a.raw[i];
      const j=indexed?baseRow:yoy?refs[i]:-1;
      const before=a.raw[refs[i]],ok=before&&!before[4]&&!flag;
      return [regionName(a.code),areaName(a.area,l),p,categories?a.name+' ('+unitName+')':metrics[s.metric],basis[s.basis],a.values[i],unit,level,unitName,lo,hi,population,+flag,periods[j],j<0?'':+a.raw[j][4],l('Anual','Annual'),
        a.raw[j]?.[0],periods[refs[i]],before?.[0],ok?change(level,before[0]):null,
        ...(rate?[ok?change(level,before[0],true):null]:[]),...(benchmark?.row(p,a.values[i])||[]),age];
    }))
  ]);
  drawPlot(deps,plot);
}

function earningsData(payload,s,netEarnings){
  const select=source=>(byAge(s)?source.ages[s.age]:source.data)[s.code][s.area];
  const data=select(payload);
  // P530A already measures monetary profit. Only salaried groups change source.
  const net=s.pay==='net'&&netEarnings?select(netEarnings):null;
  if(!byAge(s)&&!net)return data;
  // A small domain may lack a publishable estimate, even for the whole group.
  return Object.fromEntries(payload.years.map(y=>[y,Object.fromEntries(payload.groups.map(g=>
    [g,(net&&g!=='independent'?net:data)[y][g]??{referential:true,profileReferential:[]}]))]));
}
function surveyDescription(l,s){
  if(byAge(s)){
    const age=s.age==='young'?'15–29':'30+';
    return l(`ENAHO del INEI. Ocupados de ${age} años según su empleo principal. Los independientes incluyen empleadores.`,
      `INEI’s ENAHO. Workers aged ${age} by main job. The self-employed include employers.`);
  }
  return l('ENAHO del INEI. Ocupados de 14 años o más en su actividad principal. Los independientes incluyen a empleadores.',
    'INEI’s ENAHO. Workers aged 14+ by main job. Self-employed workers include employers.');
}
function cumulativeEarnings(data,s,g){
  // The independent worker distribution uses P530A for both pay selections.
  const source=data[s.pay==='net'&&g!=='independent'?'net':'gross'];
  return (byAge(s)?source.ages[s.age]:source.data)[s.code]?.[s.area]?.[s.year]?.[g]?.[s.scale];
}
const warningNote=l=>l(' * Estimación referencial.',' * Use estimate with caution.');
const criterion=l=>l('Se marcan celdas con menos de 100 observaciones, menos de 30 conglomerados o un coeficiente de variación superior al 15 %.','Cells with fewer than 100 observations, fewer than 30 clusters or a coefficient of variation above 15% are flagged.');
function earnings(deps){
  const {root,payload,l,fmt,s,session,heading,notes,regionName}=deps;
  const density=s.view==='density',rmv=s.scale==='rmv';
  const baseYear=indexPeriod('annual'),indexed=!density&&isIndex(s.basis);
  const labels=groupNames(l),prices=scales(l),basis=changeNames(l,baseYear,false,['national','lima'].includes(s.scale));
  const benchmark=!density&&s.basis==='indexRmv'?wageReference(l,fmt,deps.minimums[s.scale],baseYear):null;
  const net=s.pay==='net';
  const seriesData=earningsData(payload,s,deps.netEarnings),annual=seriesData[s.year];
  const groups=s.group==='all'?payload.groups:[s.group];
  const views={density:l('Densidad','Density'),median:l('Mediana','Median'),mean:l('Promedio','Mean')};
  const payOptions={gross:l('Ingresos laborales brutos','Gross'),net:l('Ingresos laborales netos','Take-home')};
  const toolbar=controls('study-pay',l('Asalariados','Employee pay'),payOptions,s.pay)+
    territories(deps)+ageControl(s,l)+controls('study-view',l('Serie','Series'),views,s.view)+
    (density?controls('study-year',l('Año','Year'),yearsOf(payload.years),s.year):controls('study-basis',l('Medida','Measure'),basis,s.basis))+
    controls('study-scale',l('Unidad','Unit'),prices,s.scale)+controls('study-group',l('Grupo','Group'),{all:l('Los tres grupos','All groups'),...labels},s.group)+
    (density||benchmark?'':wageShortcut(l,s.scale))+buttons(deps);
  const {step,max}=payload.scales[s.scale];
  const periods=density?Array.from({length:1+Math.round(max/step)},(_,i)=>Math.round(i*step*10)/10):payload.years.map(String);
  const currency=unitValue(fmt,rmv?'RMV':'S/');
  const series=groups.map(g=>{
    const raw=density?[]:periods.map(y=>[seriesData[y][g][s.scale]?.[s.view],null,null,seriesData[y][g].positiveWorkers,seriesData[y][g].referential]);
    const values=density?annual[g][s.scale]?.density||periods.map(()=>null):points(raw,periods,s.basis,baseYear,false);
    return {name:labels[g]+mark(density&&annual[g].referential),color:payload.groups.indexOf(g),raw,values,
      detail:!density&&s.basis!=='level'?values.map((v,j)=>v==null?'':indexed&&periods[j]===baseYear?currency(raw[j][0]):
        currency(raw[periods.indexOf(indexed?baseYear:previousYear(periods[j]))][0])+' → '+currency(raw[j][0])):null,
      flags:raw.map(v=>s.basis==='level'&&v[4])};
  });
  const yoy=!density&&s.basis==='yoy';
  const earningsUnit=rmv?'RMV':'S/',unit=density||s.basis==='yoy'?'%':indexed?'index':earningsUnit;
  const monthly=net?l('Ingresos laborales netos al mes','Monthly take-home earnings'):l('Ingreso mensual','Monthly earnings');
  const xTitle=monthly+(rmv?l(' en RMV',' in minimum wages'):' (S/)');
  const description=rmv?fmt(.1)+' RMV':'S/ 100';
  const plot={density,solesDensity:density&&!rmv,rmv:density&&rmv,periods,labels:density?periods.map(v=>fmt(v,rmv&&v%1?1:0)):periods,
    series:benchmark?[...series,benchmark.line(periods)]:series,
    format:yoy||indexed?v=>unitValue(fmt,unit)(v,2):unitValue(fmt,unit),unit,
    tipLabels:density?periods.map(v=>currency(v,rmv?1:0)):yoy?periods.map((p,i)=>i?p+' vs. '+previousYear(p):p):
      indexed?periods.map(p=>p===baseYear?p:p+' vs. '+baseYear):null,
    stamp:yoy?periods.at(-1)+' vs. '+previousYear(periods.at(-1)):indexed?periods.at(-1)+' vs. '+baseYear:null,comparison:yoy,
    xTitle:density?xTitle:null,reference:density?null:indexed?100:s.basis==='yoy'?0:null,
    title:density?(rmv?l('Densidad (% por ','Density (% per ')+description+')':l('Densidad del ingreso mensual','Monthly earnings density')):views[s.view]+(s.basis==='level'?' ('+prices[s.scale]+')':' — '+basis[s.basis])};
  const cdfLabel=l('Acumulado hasta el umbral, inclusive (%)','Cumulative share at or below threshold (%)');
  const cdf=density?Object.fromEntries(groups.map(g=>[g,rmv?annual[g].rmv?.cdf:cumulativeEarnings(deps.earningsCdf,s,g)])):null;
  const probability=(g,i)=>cdf[g]?.[i];
  const cdfText=(g,i)=>probability(g,i)==null?'—':fmt(probability(g,i),2)+' %';
  if(density){
    plot.tooltip=i=>'<strong>'+l('Ganan hasta ','Earn at most ')+plot.tipLabels[i]+'</strong>'+
      groups.map((g,j)=>'<div>'+series[j].name+' <b>'+cdfText(g,i)+'</b></div>').join('');
    if(session.table)plot.tableHTML=deps.table([rmv?l('Hasta (RMV)','Up to (RMV)'):l('Hasta (S/)','Up to (S/)'),...series.map(line=>line.name)],
      periods.map((p,i)=>[fmt(p,rmv?1:0),...groups.map(g=>cdfText(g,i))]));
    if(session.table)plot.title=cdfLabel;
  }
  if(density)plot.empty=l('Muestra insuficiente para esta selección.','Insufficient sample for this selection.');
  const tailText=l('Por encima de ','Above ')+currency(max,0);
  const year=density?s.year:String(payload.years.at(-1));
  const stats=seriesData[year];
  const reliable=groups.filter(g=>stats[g].rmv?.below!=null&&!stats[g].rmv.belowReferential);
  function belowFact(){
    if(!reliable.length)return '';
    const list=reliable.map(g=>l(`el ${fmt(stats[g].rmv.below)} % de los ${labels[g].toLowerCase()}`,
      `${fmt(stats[g].rmv.below)}% of ${g==='independent'?'the self-employed':labels[g].toLowerCase()}`));
    const items=new Intl.ListFormat(l('es','en')).format(list);
    if(net)return l(`En ${year}, ${items} registraron ingresos laborales netos inferiores a una RMV. La comparación es descriptiva y no mide incumplimiento.`,
      `In ${year}, ${items} had take-home earnings below the monthly minimum wage. This comparison does not measure compliance.`);
    return l(`En ${year} percibía${list.length===1?'':'n'} menos de una RMV ${items}.`,
      `In ${year}, ${items} earned less than the monthly minimum wage.`);
  }
  const columns=[l('Grupo','Group'),views.median,views.mean,l('Menos de 1 RMV','Below 1 minimum wage'),tailText,l('Trabajadores estimados','Estimated workers')];
  const details=groups.map(g=>{
    const d=stats[g],v=d[s.scale],star=mark(d.referential);
    if(!v)return [labels[g],...Array(columns.length-1).fill('—')];
    return [labels[g],currency(v?.median)+star,currency(v?.mean)+star,fmt(d.rmv?.below)+' %'+mark(d.rmv?.belowReferential),fmt(v?.tail)+' %'+star,fmt(d.positiveWorkers,0)];
  });
  const source=surveyDescription(l,s)+(benchmark?' '+wageSource(l):'')+l(' Trabajadores con ingreso monetario mensual positivo.',' Workers with positive monthly cash earnings.')+priceNote(s,l)+
    (rmv?l(' Se usa la RMV vigente en el mes del ingreso.',' Uses the minimum wage in the earnings month.'):'')+
    (groups.some(g=>!stats[g][s.scale])?l(' Un guion indica una base insuficiente.',' A dash indicates an insufficient sample.'):'')+
    (density?l(' El porcentaje acumulado incluye a quienes ganan exactamente el monto elegido. El total incluye a quienes ganan más de ',
      'Cumulative shares include those earning exactly the selected amount. The denominator includes those earning more than ')+currency(max,0)+'.':'')+
    (groups.some(g=>stats[g].referential||stats[g].rmv?.belowReferential)||s.basis==='level'&&series.some(a=>a.raw.some(v=>v[4]))?warningNote(l):'')+
    (!density&&s.basis!=='level'&&series.some(a=>a.raw.some(v=>v[4]))?l(' Se omiten comparaciones con estimaciones referenciales.',' Comparisons involving flagged estimates are omitted.'):'');
  const method=copy(l,'distribution.method')+'<p>'+criterion(l)+'</p>';
  const definition=(s.group==='independent'?'':net?
    l('Los ingresos laborales netos son lo que recibe el asalariado después de los descuentos. ','Take-home pay is what employees receive after deductions. '):
    l('El pago bruto es el sueldo antes de descuentos. ','Gross pay is the wage before deductions. '))+
    (groups.includes('independent')?l('Para independientes se usa siempre la ganancia neta en dinero.','Both views use net cash profit for the self-employed.'):'');
  const businesses=groups.includes('independent')&&year!=='2020'?
    ` <a href="#businesses/${s.area}/all/percentiles/${year}">${l('Ventas y ganancias de negocios no agropecuarios','Sales and profits of nonfarm businesses')} →</a>`:'';
  const title=net?l('Ingresos laborales netos por tipo de trabajador','Take-home earnings by worker type'):
    l('Ingresos por tipo de trabajador','Earnings by worker type');
  root.innerHTML=heading(title,'ENAHO ('+(density?s.year:'2013–2025')+')')+
    '<div class="tools">'+toolbar+'</div><p class="studyHint payDefinition">'+definition+businesses+'</p>'+(benchmark?'':finding(l,belowFact()))+chartBlock(deps,plot)+
    (density&&!session.table?'<p class="studyHint cdfGuide">'+l(
      `La altura de la curva indica dónde se concentran los ingresos. Toca el gráfico, mueve el puntero o usa las flechas para consultar qué porcentaje gana hasta cada monto, en pasos de ${description}.`,
      `The curve peaks where earnings are most concentrated. Tap, hover or use the arrow keys to see the share earning up to each amount in ${description} steps.`)+'</p>':'')+
    (net?'':`<button class="sectionJump" id="toPerspective">${l('Mi ingreso en perspectiva','My earnings in perspective')} (ENAHO ${s.year==='2024'?'2024':'2025'}${byAge(s)?l(', todas las edades',', all ages'):''}) →</button>`)+
    (benchmark?benchmark.summary(year,String,series.map(a=>[a.name,a.values.at(-1)])):'')+
    `<section class="detailBlock"><div class="lineHead"><h2>${monthly} (${year})</h2>
    ${switchPanel(l('Perfiles','Worker profiles'))}</div>${table(columns,details)}</section>`+notes(source,(benchmark?'<p>'+wageNote(l)+'</p>':'')+method+(indexed?'<p>'+indexMethod(l)+'</p>':''));
  if(!net)root.querySelector('#toPerspective').onclick=()=>window.navigateAtlas(comparisonRoute(s));
  session.save=()=>download([net?'ENAHO_net':'ENAHO',s.code,s.area,s.scale,s.view,density?s.year:s.basis,s.age].join('_'),[
    ['ENAHO',l('Área','Area'),l('Año','Year'),columns[0],l('Precios','Prices'),l('Serie','Series'),l('Medida','Measure'),l('Ingreso','Earnings'),l('Valor','Value'),l('Unidad','Unit'),...columns.slice(1),l('Referencial','Flagged'),l('Bajo RMV referencial','Below minimum flagged'),l('Referencia','Reference'),l('Referencia marcada','Flagged reference'),l('Nivel de referencia','Reference level'),...(benchmark?.headers||[]),l('Edad','Age'),...(net?[l('Concepto','Earnings definition')]:[]),...(density?[cdfLabel]:[])],
    ...groups.flatMap((g,k)=>periods.map((p,i)=>{
      const y=density?s.year:p,d=seriesData[y][g],v=d[s.scale];
      const base=density||s.basis==='level'?null:indexed?baseYear:periods.includes(previousYear(p))?previousYear(p):null;
      return [regionName(s.code),areaName(s.area,l),y,labels[g],prices[s.scale],views[s.view],density?l('Densidad (% por ','Density (% per ')+description+')':basis[s.basis],density?p:'',series[k].values[i],unit,v?.median,v?.mean,d.rmv?.below,v?.tail,d.positiveWorkers,+d.referential,d.rmv?+d.rmv.belowReferential:null,base,base?+seriesData[base][g].referential:'',base?seriesData[base][g][s.scale]?.[s.view]:null,
        ...(benchmark?.row(p,series[k].values[i])||[]),ageLabels(l)[s.age],
        ...(net?[g==='independent'?l('Ganancia neta monetaria (P530A)','Net cash profit (P530A)'):payOptions.net+' (P524E1)']:[]),
        ...(density?[probability(g,i)]:[])];
    }))
  ]);
  drawPlot(deps,plot);
}
const demographics=l=>({
  age:l('Edad promedio','Average age'),female:l('Mujeres','Women'),male:l('Hombres','Men'),
  secondary:l('Secundaria completa o más','At least secondary school'),
  higher:l('Superior completa','Completed tertiary education'),married:l('Casados','Married')
});
function profiles(deps){
  const {root,payload,l,fmt,s,session,heading,notes,regionName}=deps;
  const names=groupNames(l),fields=demographics(l),periods=payload.years.map(String);
  const groups=payload.groups;
  const industryOptions={all:l('Todas las industrias','All industries'),...industryNames(l)};
  const filtered=s.industry!=='all'||s.area==='rural';
  const data=filtered?Object.fromEntries(periods.map(y=>{
    const cells=payload.market.data[y][s.code][s.area]?.profiles;
    return [y,Object.fromEntries(groups.map((g,i)=>[g,cells?.[s.industry+'.'+i]??{profileReferential:[]}]))];
  })):earningsData(payload,s);
  const row=data[s.year];
  const evolution=s.workerView==='trend';
  const reliable=groups.filter(g=>row[g][s.profile]!=null&&!row[g].profileReferential.includes(s.profile));
  function profileText(){
    if(reliable.length<2)return '';
    const [low,...others]=reliable.sort((a,b)=>row[a][s.profile]-row[b][s.profile]);
    const high=others.at(-1);
    const a='<strong>'+fmt(row[high][s.profile])+'</strong>',b='<strong>'+fmt(row[low][s.profile])+'</strong>';
    const english={formal:'formal employees',informal:'informal employees',independent:'the self-employed'};
    const spanish={formal:'los asalariados formales',informal:'los asalariados informales',independent:'los independientes'};
    if(s.profile==='age')return l(
      `En ${s.year}, ${spanish[high]} tenían en promedio ${a} años, frente a ${b} años entre ${spanish[low]}.`,
      `In ${s.year}, average age ranged from ${b} years for ${english[low]} to ${a} years for ${english[high]}.`);
    const subject={female:l('mujeres','women'),male:l('hombres','men'),
      secondary:l('personas con al menos secundaria completa','workers with at least secondary education'),
      higher:l('personas con educación superior completa','workers with completed tertiary education'),
      married:l('personas casadas','married workers')}[s.profile];
    return l(
      `En ${s.year}, la proporción de ${subject} fue de ${a} % entre ${spanish[high]} y de ${b} % entre ${spanish[low]}.`,
      `In ${s.year}, the share of ${subject} was ${a}% among ${english[high]} and ${b}% among ${english[low]}.`);
  }
  const toolbar=territories(deps)+controls('study-year',evolution?l('Año destacado','Highlight year'):l('Año','Year'),yearsOf(periods),s.year)+
    (filtered?'':ageControl(s,l))+controls('study-industry',l('Industria','Industry'),industryOptions,s.industry)+
    '<button data-tool="csv" data-study="csv">'+l('Descargar CSV','Download CSV')+'</button>';
  const measure=k=>k==='age'?l('años','years'):'%';
  const headers=[l('Característica','Characteristic'),...groups.map(g=>names[g])];
  const rows=Object.entries(fields).map(([k,name])=>[name,...groups.map((g,i)=>{
    const v=row[g][k],text=unitValue(fmt,measure(k))(v)+mark(row[g].profileReferential.includes(k));
    if(k==='age'||v==null)return text;
    return `<div class="profileMeter">${text}<svg aria-hidden="true" viewBox="0 0 100 3" preserveAspectRatio="none">
      <rect width="100" height="3" fill="#ebf0f5"/><rect width="${v}" height="3" fill="${colors[i]}"/></svg></div>`;
  })]);
  rows.push([l('Trabajadores estimados','Estimated workers'),...groups.map(g=>fmt(row[g].workers,0))]);
  const series=groups.map(g=>({name:names[g],values:periods.map(y=>data[y][g][s.profile]??null),flags:periods.map(y=>data[y][g].profileReferential.includes(s.profile))}));
  const unit=measure(s.profile),plot={xTitle:l('Año','Year'),selected:periods.indexOf(s.year),title:fields[s.profile]+' ('+unit+')',periods,labels:periods,series,unit,format:unitValue(fmt,unit)};
  const source=surveyDescription(l,s)+l(' Incluye a quienes no declararon ingresos positivos.',' Includes workers without positive earnings.')+
    (groups.some(g=>row[g].profileReferential.length)||series.some(a=>a.flags.some(Boolean))?warningNote(l):'');
  const method=copy(l,'workers.method')+'<p>'+criterion(l)+'</p>';
  const views={snapshot:l('Perfil anual','Snapshot'),trend:l('Evolución','Trends')};
  const range=periods[0]+'–'+periods.at(-1);
  const empty=groups.every(g=>row[g][s.profile]==null);
  const message=empty?`<p role="status" class="routeNotice">${l('Sin muestra suficiente para esta característica en ','Insufficient sample for this characteristic in ')+s.year}.</p>`:'';
  const focus=controls('study-profile',l('Característica','Characteristic'),fields,s.profile);
  const comparison=evolution?chartBlock(deps,plot):`<section class="workerMatrix">${table(headers,rows)}</section>`;
  root.innerHTML=heading(l('Perfil del trabajador','Worker profiles'),'ENAHO ('+(evolution?range:s.year)+')')+
    workerNav(l,'type',null,'enaho/'+(s.year-1))+
    '<div class="tools workerFilters">'+toolbar+'</div>'+
    `<div class="workerViews">${viewSwitch(l,'worker',views,s.workerView)}
      <div class="tools">${focus}${evolution?`<button id="study-table" data-study="table">${session.table?l('Ver gráfico','Show chart'):l('Ver tabla','Show table')}</button>`:''}</div></div>`+
    message+finding(l,profileText())+comparison+
    (filtered?'':switchPanel(l('Ingresos','Earnings')))+
    notes(source+(periods.some(y=>groups.some(g=>data[y][g][s.profile]==null))?l(' Un guion indica una muestra insuficiente.',' A dash indicates an insufficient sample.'):''),
      method+copy(l,'workers.threshold')+classification(l)+geoNote(l));
  if(!evolution)root.querySelectorAll('.workerMatrix tbody tr')[Object.keys(fields).indexOf(s.profile)].classList.add('highlight');
  else root.querySelector('.plotPanel')?.classList.add('workerTrend');
  session.save=()=>download(['ENAHO',s.code,s.area,'profiles',s.industry,s.age].join('_'),[
    ['ENAHO',l('Área','Area'),l('Año','Year'),l('Grupo','Group'),headers[0],l('Valor','Value'),l('Unidad','Unit'),l('Trabajadores estimados del grupo','Estimated workers in group'),l('Referencial','Flagged'),l('Industria','Industry'),l('Edad','Age')],
    ...periods.flatMap(y=>groups.flatMap(g=>Object.entries(fields).map(([k,label])=>[regionName(s.code),areaName(s.area,l),y,names[g],label,data[y][g][k],measure(k),data[y][g].workers,+data[y][g].profileReferential.includes(k),industryOptions[s.industry],ageLabels(l)[s.age]])))
  ]);
  if(evolution)drawPlot(deps,plot);
}


// A separate, explicitly national comparison. Its base year belongs to this exhibit.
const growthSession={start:'2019',table:false};
export function growthPanel(root,levels,lang,params=null){
  if(Object.hasOwn(levels,params?.get('base'))&&params.get('base')!==Object.keys(levels).at(-1)){
    growthSession.start=params.get('base');
    growthSession.table=params.get('growth')==='table';
  }
  const session=growthSession, years=Object.keys(levels);
  const l=(es,en)=>lang?en:es;
  const fmt=(x,d=1)=>x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const base=years.indexOf(session.start),periods=years.slice(base);
  const lines=['P10','P50','P90',l('RMV real','Real minimum wage')].map((name,j)=>({
    name,color:[1,0,2,4][j],benchmark:j===3,dash:j===3?'7 4':null,
    values:periods.map(y=>100*(levels[y][j]/levels[session.start][j]-1))
  }));
  const format=v=>fmt(v,1)+' %';
  const span=i=>lines[i].values.at(-1);
  const spread=100*((1+span(2)/100)/(1+span(0)/100)-1);
  const gap=span(1)-span(3);
  const plot={title:l('Variación acumulada desde ','Cumulative change since ')+session.start,labels:periods,periods,
    series:lines,unit:'%',format,reference:0};
  session.observer?.disconnect();
  const notes=studyNotes(l);
  const deps={root,session,l,fmt};
  root.innerHTML=`<div class="lineHead"><h2>${l('Poder adquisitivo por percentil','Purchasing power by percentile')}</h2>
    <span>ENAHO (2012–2025)</span></div>
    <p>${inlineCopy(l,'earnings.growth')}</p>
    <div class="tools">${controls('growthBase',l('Año base','Base year'),yearsOf(years.slice(0,-1)),session.start)}
    <div class="studyActions"><button id="growthMode">${session.table?l('Gráfico','Chart'):l('Tabla','Table')}</button>
    <button id="growthCSV">CSV</button></div></div>
    ${chartBlock(deps,plot)}
    <p>${l(`Entre ${session.start} y 2025 la razón P90/P10 cambió ${format(spread)}. La mediana varió ${fmt(Math.abs(gap))} puntos porcentuales ${gap<0?'menos':'más'} que la RMV real.`,
      `From ${session.start} to 2025 the P90/P10 ratio changed by ${format(spread)}. Median growth was ${fmt(Math.abs(gap))} percentage points ${gap<0?'below':'above'} real minimum wage growth.`)}</p>
    ${notes(l('Yarpuy con ENAHO, IPC nacional del INEI y RMV general. Muestras anuales distintas.','Yarpuy using ENAHO, INEI national CPI and statutory minimum pay. Separate annual samples.'),
    copy(l,'earnings.growthMethod'))}`;
  const update=id=>{growthPanel(root,levels,lang);root.querySelector('#'+id).focus({preventScroll:true})};
  root.querySelector('#growthBase').onchange=e=>{e.stopPropagation();session.start=e.target.value;update('growthBase')};
  root.querySelector('#growthMode').onclick=()=>{session.table=!session.table;update('growthMode')};
  root.querySelector('#growthCSV').onclick=()=>download('ENAHO_growth_'+session.start,[
    [l('Año','Year'),l('Base','Base'),l('Serie','Series'),'S/ (2025-12)','%'],
    ...periods.flatMap((y,i)=>lines.map((line,j)=>[y,session.start,line.name,levels[y][j],line.values[i]]))
  ]);
  drawPlot(deps,plot);
}
export function resetGrowth(){growthSession.observer?.disconnect()}
export function studyTable(){return !!activeSession?.table}
