// Ejecutar después de comparar las dos tablas browser.csv.
// Se ejercitan directamente las funciones del visor. Los selectores y las
// descargas se sustituyen por objetos en memoria sin tocar el sitio.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import {WORK,site,candidate,inputs,read,digest} from '../checks/browser_inputs.mjs';
import {checkPublication} from '../checks/browser_tables.mjs';
import {factChart} from '../../public/factsData.js';
import {parseFacts} from '../../public/factsMarkdown.js';
import {payrollComparison,benchmarkRoute,industries} from '../../public/benchmark.js';
import * as changes from '../../public/changes.js';

const archive=process.argv.includes('--archive'),folder=archive ? site : candidate;
const {hashes,rows,text,data}=inputs(folder);
assert.deepEqual(JSON.parse(read(resolve(WORK,'browser_inputs.json'))),{hashes,sha256:digest(text),archive});
assert.equal(digest(read(resolve(WORK,'browser_inputs.csv'))),digest(text),'Cambió la base del visor');

const results=new Map();
for(const lang of ['python','stata']){
  if(!archive)await checkPublication(lang,rows);
  const csv=read(resolve(WORK,lang,'browser.csv')).trim().split(/\r?\n/);
  assert.equal(csv.shift(),'period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag');
  const keys=new Set();
  for(const line of csv){
    const cells=line.split(','),id=cells.slice(0,5).join(',');
    assert(!keys.has(id),id);
    keys.add(id);
    assert.equal(cells.length,13);
    const value=cells[8]===''?null:Number(cells[8]);
    assert(value===null||Number.isFinite(value),id);
    assert.equal(Number(cells[12]),Number(value===null),id);
    if(lang==='python') results.set(id,value);
    else same(value,results.get(id),id);
  }
  assert.equal(keys.size,results.size);
}

const es=(a,b)=>a,en=(a,b)=>b;
function same(a,b,id){
  if(a===null||b===null) assert.equal(a,b,id);
  else assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-6+Math.abs(a)*1e-10,id+' ('+a+' / '+b+')');
}
function get(period,group,key,region='00',area='total'){
  const id=[period,region,area,group,key].join(',');
  assert(results.has(id),id);
  return results.get(id);
}
function fragment(file,first,last){
  const js=read(resolve(site,file)),i=js.indexOf(first),j=js.indexOf(last,i+1);
  assert(i>=0 && j>i,'No se reconoce '+file+' '+first);
  return js.slice(i,j);
}
const points=runInNewContext(fragment('panels.js','const points=','const studyNotes=')+'; points',{...changes});
const funcs=fragment('perspective.js','const number =','function comparisonPlot(')+
            fragment('perspective.js','function assess(','export function perspective(');
const {position,assess,cents}=runInNewContext(funcs+'; ({position,assess,cents})');
const figures=fragment('facts.js','function renderFigure(','function drawSeries(');
const renderFigure=runInNewContext(figures+'; renderFigure',{factChart,history:{replaceState(){}},location:{hash:''}});

const expected={
  retorno:(opt,p)=>{
    const row=data.workerEvents.followup[+p],initial=data.workerEvents.followup[0].linked;
    return [row.estimate,row.lower,row.upper,row.n,100*row.linked/initial,row.linked,initial];
  },
  movilidad:(opt,p)=>['independent','formal'].map(m=>get(p,'mobility.'+opt,m)),
  contratos:(opt,p)=>{
    const v=data.payrollContracts.find(x=>x.month===p);
    return [get(p,'contracts.jobs','hires'),v.temporaryHires,v.hires,get(p,'contracts.jobs','jobs'),
            v.temporaryJobs,v.jobs,v.undeterminedHires];
  },
  pobreza:(opt,p)=>['mix','rate'].map(m=>get(p,'poverty.informal',m)),
  edad:(opt,p)=>['informal','independent'].map(m=>get(opt,'age.'+p.replace('–','-'),m)),
  subempleo:(opt,p)=>['income','hours'].map(m=>get(p,'under.'+opt,m)),
  ingresos:(opt,p)=>['adjusted','low','high','raw'].map(m=>get(2025,'wages.'+p.toLowerCase(),m))
};
const sources={movilidad:'mobility',contratos:'payrollContracts',pobreza:'poverty',
               edad:'ageProfiles',subempleo:'underemployment',ingresos:'mobility'};
if(data.workerEvents?.followup)sources.retorno='workerEvents';
const hasContracts=Object.hasOwn(data,'payrollContracts');
if (!hasContracts) {
  assert(archive);
  delete sources.contratos;
}
let csvRows=0;
for(const l of [es,en]) for(const [id,file] of Object.entries(sources)){
  const payload=data[file], options=factChart(id,'',payload,l).options.map(o=>o.id);
  for(const option of options.length?options:['']){
    let csv;
    const button={}, figure={querySelector:selector=>selector==='[data-fact-csv]'?button:null};
    renderFigure({figure,session:{table:true},l,id,option,payload,download:(name,rows)=>{csv=rows;}});
    button.onclick();
    const model=factChart(id,option,payload,l);
    assert.deepEqual(Array.from(csv.slice(1),r=>r[0]),model.periods);
    const numRows={movilidad:option==='epen'?3:18, contratos:option==='all'?71:option==='2020'?11:12,
                   pobreza:13,edad:11,subempleo:3,ingresos:2,retorno:3};
    assert.equal(csv.length,numRows[id]+1,id);
    for(const [p,...cells] of csv.slice(1)){
      const values=expected[id](option,p);
      assert.equal(cells.pop(),model.source);
      assert.equal(cells.length,values.length);
      cells.forEach((value,i)=>same(value,values[i],id+' '+option+' '+p));
      csvRows++;
    }
  }
}

// Las comparaciones de nivel y de crecimiento usan el período de calendario,
// también al mostrar un intervalo que excluye la base.
const series=new Map();
for(const [p,code,area,group,item,x,flag] of rows.slice(1)) if(group==='series'){
  const id=[code,area,item].join(',');
  if(!series.has(id))series.set(id,[]);
  series.get(id).push([String(p),[x,null,null,null,!!flag]]);
}
for(const [id,items] of series){
  const [region,area,item]=id.split(',');
  const periods=items.map(row=>row[0]),raw=items.map(row=>row[1]);
  const frequency=item.startsWith('month.')?'month':item.startsWith('quarter.')?'quarter':'annual';
  const base=changes.indexPeriod(frequency);
  assert(periods.includes(base));
  for(const [mode,key] of [['index','index'],['yoy','points'],['yoyPct','growth']]){
    const output=points(raw,periods,mode,base,true);
    output.forEach((v,i)=>same(v,get(periods[i],'series.'+item,key,region,area),id+' '+mode));
  }
}
assert.equal(changes.fixedIndex(12,0),null);
assert.equal(changes.change(12,0),null);
assert.equal(changes.change(12,0,true),12);
assert.equal(changes.previousYear('2024Q1'),'2023Q1');
for(const [p,, ,kind,item,x,y,z,w,u] of rows.slice(1)){
  if(kind==='threshold'){
    const [label,i]=item.split('.');
    const d=data.earnings.data['00'].total[p][label].rmv;
    const val=k=>get(p,'threshold.'+item,k);
    same(val('through'),d.cdf[i],item);
    same(val('density'),d.density[i],item);
    same(val('mass'),d.cdf[i]-(d.cdf[i-1]??0),item);
    if(u===10){
      same(val('below'),d.below,item);
      same(val('ties'),d.cdf[i]-d.below,item);
      assert(val('ties')>=-1e-5);
    }
  }
  if(kind==='wageIndex'){
    const base=changes.indexPeriod(p.includes('Q')?'quarter':'annual');
    const index=changes.fixedIndex(x,y), wage=changes.wageReference(es,String,data.minimumReference.survey.national,base);
    const line=wage.row(p,index);
    same(index,get(p,'wageIndex.'+item,'earnings'),p);
    same(line[2],get(p,'wageIndex.'+item,'rmv'),p);
    same(line[3],get(p,'wageIndex.'+item,'gap'),p);
  }
  if(kind==='decile'){
    const cuts=data.deciles.groups[item.split('.')[0]].cuts;
    for(const [k,v] of [['below',x-1],['equal',x],['above',x+1]])
      assert.equal(position(v,cuts,es)[0],get(p,'decile.'+item,k));
    same(z-y,get(p,'decile.'+item,'mass'),item);
  }
  if(kind==='imr'){
    const year=p.slice(0,4);
    for(const [key,amount] of [['below',x-.01],['equal',x],['above',x+.01],['hours',x-.01]]){
      const answer=assess(en,amount,[x],[item],key==='hours'?'short':'full','yes',year)[0];
      const codes=['','Consistent with hours-related underemployment','Consistent with income-related underemployment',
                   'Consistent with adequate employment',year==='2024'?'At or above the supplement threshold':'At or above the estimated IMR'];
      assert.equal(answer,codes[get(p,'imr.'+item,key)],p+' '+item);
    }
  }
}
assert.equal(cents('S/ 1,130.00'),113000);
assert.equal(cents('1.130,00'),113000);
assert.equal(cents('1 130,01'),113001);
assert.equal(cents('1,130.001'),null);
assert.equal(cents('0'),null);
assert.match(assess(en,950,[900,1000],['a','b'],'full','no')[0],/Depends/);

// Ejecutar los 76 cortes de la comparación con Planilla, incluido el reparto
// proporcional de ramas desconocidas y la restricción de rama estable.
globalThis.document={activeElement:{id:''}};
globalThis.history={replaceState(){}};
const cuts=new Set(rows.filter(r=>r[3]==='benchmark').map(r=>[r[0],r[1],r[2],r[4].split('.')[0]].join(',')));
for(const option of cuts){
  const [pair,code,cut,ref]=option.split(',');
  globalThis.location={hash:benchmarkRoute(code,pair,ref,cut)};
  const root={classList:{add(){}},querySelector(){return null;}};
  const vars=industries(en);
  let diagnostic, csv;
  const blank=()=>'';
  payrollComparison({root,session:{},l:en,fmt:(x,d)=>x.toFixed(d),controls:blank,heading:blank,notes:blank,
    table:(h,body)=>{diagnostic=body;return '';},download:(name,rows)=>{csv=rows;}},data.benchmark,blank);
  root.onclick({target:{closest:()=>({dataset:{study:'csv'}})}});
  const score=k=>get(pair,'score.'+ref,k,code,cut);
  const displayed=diagnostic[1].slice(1).map(x=>parseFloat(x));
  assert.deepEqual(displayed,[+score('enaho').toFixed(2),+score('epen').toFixed(2)]);
  if(option==='2023-2024,15,grouped,puestos'){
    assert.deepEqual(displayed,[5.92,8.61]);
    assert.equal(score('branches'),7);
  }
  assert.equal(csv.length,1+3*(score('branches')+1));
  const [from,to]=pair.split('-');
  for(const row of csv.slice(1)){
    const id=Object.keys(vars).find(k=>vars[k]===row[4]);
    const source=row[5]==='Planilla'?'payroll':row[5].toLowerCase();
    const measure=k=>get(pair,'benchmark.'+ref+'.'+id,k,code,cut);
    same(row[9],measure(source),option+' '+id);
    same(row[9],changes.change(row[8],row[7]),option);
    if(source!=='payroll'){
      same(row[10],measure(source==='enaho'?'distanceEnaho':'distanceEpen'),option);
      for(const [i,year] of [from,to].entries()) {
        const [level,lo,hi]=data.benchmark.data[code][year][id][source];
        same(row[7+i],level,id);
        same(row[11+2*i],lo,id);
        same(row[12+2*i],hi,id);
      }
    }
    csvRows++;
  }
}

// Reconstruir el CSV sectorial generado por la función del visor y distinguir
// pesos por empresa, puesto-mes y masa salarial previa.
const exportGroups=fragment('exposure.js','function exportGroups()','function exportData(');
for(const event of data.exposure.events){
  let exported;
  const territories=Object.keys(event.bySector);
  runInNewContext(exportGroups+'; exportGroups();',{
    crossMode:false,selected:false,sectorMode:true,sectorTitle:'sector',l:en,territory:'region',jobs:'jobs',
    firms:'firms',measures:{below:'below',bill:'bill'},payload:{events:[event]},territories,pay:'earnings',
    payroll:'payroll',regionName:String,noPart:'noPart',sectorLabel:String,rules:{benchmark:'benchmark',between:'between'},
    split:false,download:(name,csv)=>{exported=csv;}
  });
  let i=1;
  for(const code of territories) for(const area of ['all','noPart']) for(const rule of ['benchmark','between']){
    let wage=0,jobs=0,firms=0;
    for(const [j,sector] of event.bySector[code].entries()){
      const key='shares.'+[event.variant,rule,j].join('.');
      const row=exported[i++];
      assert.equal(row[10],sector.id);
      const val=k=>get(event.effective,key,k,code,area);
      for(const [metric,offset] of [['firms',18],['pay',19],['jobs',20],['bill',24],['pooled',25],
                                     ['below',29],['jobPooled',30]]) same(row[offset],val(metric),key+' '+metric);
      wage+=val('pay'); jobs+=val('jobs'); firms+=val('firms'); csvRows++;
    }
    for(const sum of [wage,jobs,firms])same(sum,100,code+' '+rule);
  }
  assert.equal(i,exported.length);
}

// Las cifras de cada párrafo y de la tabla se cotejan en el orden de lectura.
// También se revisan porcentajes escritos en palabras y recuentos de contratos.
const M=(item,field)=>get(2025,'mobility.'+item,field);
const D=field=>get('2025-12','contracts.jobs',field);
const A=field=>get(2025,'contracts.annual',field);
const U=(group,field)=>get(2024,'under.'+group,field);
const pct={
  movilidad:['enaho','epen'].flatMap(s=>[M(s,'independent'),M(s,'formal')]),
  ...(hasContracts?{contratos:[D('hires'),D('jobs'),A('share'),80]}:{}),
  pobreza:['mix','rate','rest'].map(m=>get(2025,'poverty.informal',m)).concat(88),
  edad:['20-24','55-59'].flatMap(g=>['informal','independent'].map(m=>get(2025,'age.'+g,m))),
  subempleo:[U('informal','income'),U('informal','hours'),U('informal','under'),U('formal','under')],
  ingresos:['enaho','epen'].map(s=>get(2025,'wages.'+s,'adjusted'))
};
if(data.workerEvents?.followup){
  const [start,one,two]=data.workerEvents.followup;
  pct.retorno=[one.estimate,two.estimate,100*one.linked/start.linked,100*two.linked/start.linked];
}
if(data.salariedSize){
  const {T,total}=data.transitions.data['00']['2024-12'];
  assert.deepEqual(data.transitions.destinations,['T_mismo','P_mismo','T_otro','P_otro','sin_planilla','otro_o_incierto']);
  pct.temporales=[T[0]+T[2],T[0],T[2],T[1]+T[3],T[4],T[5]].map(n=>100*n/total.T);
  const sizes=data.salariedSize.data.epen[2025].total;
  pct.tamano=[sizes[1],sizes.at(-1),data.salariedSize.private2025.at(-1)].map(r=>100*r.people/r.salaried);
  pct.creacion=[];
  if(data.pensions?.data.baseline){
    const rules=['baseline','fietz'].map(k=>data.pensions.data[k].total[2025].all);
    const missing=100-rules[0].contributes.estimate;
    pct.pensiones=[missing,...rules.map(r=>100*r.mandatedNo.estimate/missing),
      ...rules.map(r=>100*r.exemptNo.estimate/missing)];
  }
  // Las descargas incluyen el denominador y todos los componentes, aun si solo
  // una serie determina el largo de cada barra.
  for(const l of [es,en])for(const [id,file] of Object.entries({
    temporales:'transitions',tamano:'salariedSize',creacion:'payrollCreation',
    ...(pct.pensiones?{pensiones:'pensions'}:{})
  })){
    const payload=data[file],model=factChart(id,'',payload,l);
    let csv;
    const button={},figure={querySelector:key=>key==='[data-fact-csv]'?button:null};
    renderFigure({figure,session:{table:true},l,id,option:'',payload,download:(name,rows)=>{csv=rows}});
    button.onclick();
    assert.equal(csv.length,model.periods.length+1);
    for(const [i,row] of csv.slice(1).entries()){
      assert.equal(row[0],model.periods[i]);
      for(const [j,c] of model.columns.entries())same(row[j+1],c.values[i],id);
      if(id==='pensiones'){
        same(row[1]+row[2],100,id);
        same(row[3]+row[4],row[5],id);
        same(row[1],pct.pensiones[1+i],id);
        same(row[2],pct.pensiones[3+i],id);
      }else if(id!=='creacion')same(row[1],100*row[2]/row[3],id);
      else {
        same(row[1],row[2]-row[3],id);
        same(row[4],row[1]+row[5],id);
      }
      csvRows++;
    }
  }
}
for(const survey of ['enaho','epen']){
  assert(M(survey,'stay')>50);
  for(const y of Object.keys(data.mobility[survey]))assert(get(+y+1,'mobility.'+survey,'gap')>0);
}
for(const year of data.poverty.years){
  assert(get(year,'poverty.informal','mix')>88 && get(year,'poverty.informal','rate')<100/3);
  const multiple=year===2025?3:1;
  assert(get(year,'age.20-24','informalRatio')>multiple && get(year,'age.55-59','informalRatio')<1/multiple);
}
for(const y of data.underemployment.years)
  assert(get(y,'under.informal','income')>get(y,'under.informal','hours'));
if(hasContracts){
  const dates=data.payrollContracts.filter(r=>r.month.startsWith('2025'));
  assert.equal(A('above80'),dates.filter(r=>100*r.temporaryHires/r.hires>80).length);
  assert(data.payrollContracts.slice(1).every(r=>get(r.month,'contracts.jobs','gap')>0));
}
for(const language of ['es','en']){
  const article=read(resolve(site,'hechos',language+'.md'));
  const parsed=parseFacts(article);
  assert.deepEqual(parsed.facts.map(row=>row.id).sort(),Object.keys(pct).sort());
  for(const {id,lead,body} of parsed.facts){
    const text=lead+' '+body;
    const percentages=[...text.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)].map(m=>Number(m[1].replace(',','.')));
    assert.deepEqual(percentages,pct[id].map(x=>+x.toFixed(1)),id+' '+language);
    if(id==='contratos'){
      const december=data.payrollContracts.at(-1);
      const counts=[december.temporaryHires,december.hires,A('temporary'),A('hires'),D('separations'),Math.abs(D('net'))];
      for(const x of counts)assert(text.includes(x.toLocaleString('en-US').replaceAll(',',language==='es'?' ':',')),String(x));
      assert(text.includes(D('gap').toFixed(1).replace('.',language==='es'?',':'.')+(language==='es'?' puntos porcentuales':' percentage points')));
      assert(text.includes(String(data.payrollContracts.length-1)));
    }
  }
}
console.log('Verificados',results.size,'cálculos,',csvRows,'filas de CSV,',cuts.size,'comparaciones y',Object.keys(pct).length,'hechos en ES/EN.');
// La columna de densidad, el porcentaje estrictamente inferior y la acumulada
// con empates provienen de tres series distintas en la descarga de ingresos.
const earningsJS=fragment('panels.js','function earningsData(','const demographics=');
if(data.netEarnings){
  const select=runInNewContext(earningsJS+'; earningsData',{byAge:s=>s.age!=='all'});
  const {earnings,netEarnings}=data;
  assert.deepEqual(earnings.years,netEarnings.years);
  assert.deepEqual(earnings.scales,netEarnings.scales);
  assert.deepEqual(netEarnings.groups,['formal','informal']);
  for(const age of ['all','young','adult'])for(const code in earnings.data)for(const area of ['total','urban']){
    const s={age,code,area,pay:'net'};
    const shown=select(earnings,s,netEarnings);
    const usual=select(earnings,{...s,pay:'gross'},netEarnings);
    const target=(age==='all'?netEarnings.data:netEarnings.ages[age])[code][area];
    for(const y of earnings.years){
      assert.deepEqual(shown[y].independent,usual[y].independent);
      for(const g of netEarnings.groups){
        const actual=shown[y][g],expected=target[y][g];
        if(!expected){assert(actual.referential&&!actual.nominal);continue}
        assert.equal(actual,expected);
        if(actual.nominal)assert.equal(actual.rmv.cdf.length,61);
      }
    }
  }
}
let incomeRows=0;
for(const l of [en,es])for(const year of data.earnings.years){
  let exported,plot,table;
  const blank=()=>'', names=Object.fromEntries(data.earnings.groups.map(g=>[g,g]));
  const earnings=runInNewContext(earningsJS+'; earnings',{...changes,points,
    territories:blank,ageControl:blank,controls:blank,buttons:blank,switchPanel:blank,
    groupNames:()=>names,ageLabels:()=>({all:'all'}),byAge:()=>false,scales:()=>({rmv:'RMV'}),
    changeNames:()=>({level:'level'}),yearsOf:()=>({}),unitValue:()=>String,mark:blank,
    priceNote:blank,copy:blank,regionName:blank,chartBlock:blank,table:blank,
    areaName:blank,finding:blank,drawPlot:(d,p)=>{plot=p;},download:(name,csv)=>{exported=csv;}
  });
  const s={view:'density',scale:'rmv',group:'all',area:'total',code:'00',age:'all',year,basis:'level'};
  const session={table:true},root={querySelector:()=>({})};
  const deps={root,payload:data.earnings,l,fmt:(x,d=2)=>Number(x).toFixed(d),s,session,heading:blank,notes:blank,
    netEarnings:data.netEarnings,earningsCdf:data.earningsCdf,
    regionName:blank,table:(columns,rows)=>{table=rows;return '';}};
  earnings(deps);
  session.save();
  assert.equal(exported.length,1+data.earnings.groups.length*61);
  assert.equal(table.length,61);
  for(const [j,group] of data.earnings.groups.entries())for(let i=0;i<=60;i++){
    const key='threshold.'+group+'.'+i,row=exported[1+j*61+i],value=get(year,key,'through');
    assert.equal(row[3],group);
    same(row[7],i/10,key);
    same(row[8],get(year,key,'density'),key);
    same(row[12],get(year,'threshold.'+group+'.10','below'),key);
    same(row.at(-1),value,key);
    assert.equal(table[i][j+1],value.toFixed(2)+' %');
    assert(plot.tooltip(i).includes(value.toFixed(2)+' %'));
    incomeRows++;
  }
  if(data.earningsCdf)for(const pay of ['gross','net'])for(const scale of ['nominal','national','lima']){
    Object.assign(s,{pay,scale});
    earnings(deps);
    session.save();
    assert.equal(table.length,61);
    for(const [j,group] of data.earnings.groups.entries()){
      const measure=group==='independent'?'gross':pay;
      const source=measure==='gross'?data.earnings:data.netEarnings;
      const cdf=data.earningsCdf[measure].data['00'].total[year][group][scale];
      for(const [i,share] of cdf.entries()){
        const row=exported[1+j*61+i];
        assert.equal(row[7],i*100);
        assert.equal(row[8],source.data['00'].total[year][group][scale].density[i]);
        assert.equal(row.at(-1),share);
        assert.equal(table[i][j+1],share.toFixed(2)+' %');
        assert(plot.tooltip(i).includes(share.toFixed(2)+' %'));
      }
    }
  }
}
console.log('Ingresos en RMV,',incomeRows,'filas adicionales de CSV, tablas y etiquetas ES/EN.');
