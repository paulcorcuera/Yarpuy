// Aplanar los insumos del visor para las dos implementaciones de sus cálculos.
// Este paso copia niveles y etiquetas. Las fórmulas se ejecutan por separado.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const WORK = resolve(ROOT, 'replication/work');
export const site = resolve(ROOT,'public');
export const candidate = resolve(WORK,'candidate');
export const read = name => readFileSync(name, 'utf8');
export const digest = text => createHash('sha256').update(text).digest('hex');

// Con niveles de un lenguaje, no leer ni los JSON ni los artículos del sitio.
export function inputs(folder, tables=null){
  const hashes = {}, data = {};
  function load(name){
    if (tables) {
      assert(Object.hasOwn(tables, name), 'Faltan los niveles de ' + name);
      return data[name] = tables[name];
    }
    const text = read(resolve(folder,name+'.json'));
    hashes[name] = digest(text);
    return data[name] = JSON.parse(text);
  }
  const columns = ['period','region','area','group','item','x','y','z','w','u','v','s','t','h','j','k','m'];
  const rows = [columns];
  const put = (period,region,area,group,item,...values) => {
    assert(values.every(v=>v==null || Number.isFinite(v)),[period,region,area,group,item].join('/'));
    const row = [period,region,area,group,item,...values];
    assert(row.length <= columns.length);
    row.length = columns.length;
    rows.push(row);
  };
  const nat = (period,kind,item,...values) => put(period,'00','total',kind,item,...values);
  const panel = load('mobility');
  for (const survey of ['enaho','epen']) {
    for (const [year,wave] of Object.entries(panel[survey])) {
      const origin = wave.quarter.total.rows[1];
      nat(+year+1,'mobility',survey,...origin.rates);
    }
    const v=panel[survey]['2024'].quarter.total.profiles.wageIF.model;
    nat(2025,'wages',survey,v.adjusted,v.raw,v.low,v.high,v.movers,v.stayers);
  }
  // Las ediciones históricas tienen cinco o seis artículos. Los cuadros de
  // tamaño y negocios ya se verifican por separado con sus dos tablas largas.
  const archived=folder===site;
  const surveysOnly=tables?.surveysOnly===true;
  const hasContracts=tables ? !surveysOnly : existsSync(resolve(folder,'payrollContracts.json'));
  const hires=surveysOnly || (archived && !hasContracts) ? [] : load('payrollContracts');
  const sizeFacts=!tables && (!archived || existsSync(resolve(folder,'salariedSize.json')));
  if(sizeFacts)for(const file of ['salariedSize','payrollCreation','businesses','transitions','netEarnings'])load(file);
  if(!tables&&(!archived||existsSync(resolve(folder,'earningsCdf.json'))))load('earningsCdf');
  const pensions=!tables&&(!archived||existsSync(resolve(folder,'pensions.json')))&&load('pensions');
  const events=!tables&&(!archived||existsSync(resolve(folder,'workerEvents.json')))&&load('workerEvents');
  if(!tables) for(const lang of ['es','en']) {
    const article=read(resolve(site,'hechos/'+lang+'.md'));
    hashes[lang]=digest(article);
    const count=article.match(/<!--\s*[\w-]+\s*-->/g)?.length;
    assert.equal(count,events?.followup?11:pensions?.data?.baseline?10:sizeFacts?9:hasContracts?6:5,'Artículos y datos deben pertenecer a la misma edición');
  }
  for (let i=0;i<hires.length;i++) {
    const r=hires[i];
    nat(r.month,'contracts','jobs',r.temporaryHires,r.hires,r.temporaryJobs,r.jobs,r.undeterminedHires,hires[i-1]?.jobs);
  }
  const poverty=load('poverty');
  for (const y of poverty.years) {
    const row=poverty.data['00'].total[y];
    nat(y,'poverty','informal',row.informal.poor,row.all.poor,row.informal.total);
  }
  const ages=load('ageProfiles');
  assert.deepEqual(ages.states,['formal','informal','independent','family','unemployed','inactive','other']);
  for (const [year,areas] of Object.entries(ages.data))
    for (const [age,r] of Object.entries(areas['00'].total.all))
      if (age!=='14') nat(year,'age',age,...r.people);
  const under=load('underemployment');
  for (const year of under.years) for (const group of ['formal','informal']) {
    const v=under.data['00'].total[year][group];
    nat(year,'under',group,v.income.people,v.hours.people,v.workers);
  }

  // Índices y cambios. Se transfiere la serie completa, previa a recortar fechas.
  const trends=load('trends'), history=load('history');
  const series=(periods,points,region,area,source,id)=>{
    for(let i=0;i<periods.length;i++){
      const point=points[i];
      put(periods[i],region,area,'series',source+'.'+id,point?.[0],Number(!!point?.[4]));
    }
  };
  for (const [name,d] of [['epen',trends.annual],['quarter',trends.quarter],['enaho',history.annual]]) {
    for(const [id,sample] of [['all',d.data],...Object.entries(d.ages)])
      for (const [code,area] of Object.entries(sample)) for(const [scope,metrics] of Object.entries(area))
        for (const [indicator,points] of Object.entries(metrics))
          series(d.periods,points,code,scope,name,id+'.'+indicator);
  }
  if(!surveysOnly) {
    const payroll=load('payrollTrends');
    for(const key of ['mean','median','meanReal','medianReal'])
      series(payroll.periods,payroll.groups.nacional[key].map(v=>[v]),'00','total','month',key);
  }
  const minimum=load('minimumReference');
  for(const [year,base] of Object.entries(minimum.survey.national)){
    const block=year.includes('Q') ? trends.quarter : trends.annual;
    const i=block.periods.indexOf(year);
    if(i===-1) continue;
    const values=block.data['00'].total.ingreso_principal_nac;
    nat(year,'wageIndex','national',values[i][0],values[0][0],base,minimum.survey.national[block.periods[0]]);
  }

  const earnings=load('earnings');
  for (const year of earnings.years) for(const group of earnings.groups) {
    const scale=earnings.data['00'].total[year][group].rmv;
    assert.equal(scale.cdf.length,61);
    for(let i=0;i<=60;i++)
      nat(year,'threshold',group+'.'+i,scale.cdf[i],scale.cdf[i-1]??0,scale.below,scale.density[i],i);
  }
  const deciles=load('deciles');
  for (const [group,row] of Object.entries(deciles.groups))
    for(const [i,cut] of row.cuts.entries())
      nat(2025,'decile',group+'.'+i,cut.cents,cut.below,cut.through,...row.cuts.map(c=>c.cents));
  const imr=load('imr');
  for (const year of [imr,imr.estimates['2025']]) {
    for(const [zone,series] of Object.entries(year.levels))
      series.forEach((v,i)=>nat(year.year+'Q'+(i+1),'imr',zone,v,Number(zone==='g')));
  }
  const exposure=surveysOnly ? {events:[]} : load('exposure');
  for (const e of exposure.events) {
    for(const [code,parts] of Object.entries(e.bySector)) for(const [i,part] of parts.entries())
      for (const coverage of ['all','noPart']) {
        const v=part[coverage], suffix=coverage==='all'?'':'NoPart',region=e.regions[code];
        if(!v)continue;
        for (const rule of ['benchmark','between']) {
          const r=v[rule];
          put(e.effective,code,coverage,'shares',[e.variant,rule,i].join('.'),
            v.firms,region['firms'+suffix],v.jobs,region['jobs'+suffix],v.payShare,
            r.bill,r.billPooled,r.below,r.belowPooled);
        }
      }
  }
  // Puntajes sobre ramas comparables. Los totales se evalúan aparte.
  const bm=surveysOnly ? {data:{}} : load('benchmark');
  for(const [code,years] of Object.entries(bm.data)) {
    for(const from of Object.keys(years)) for(const to of Object.keys(years)) {
      if (+from>=+to) continue;
      for (const [cut,keys] of Object.entries(bm.sets)) for (const ref of ['puestos','personas','proporcional','stable']) {
        if(ref==='stable' && (from!=='2023'||to!=='2024'||years[from].ALL.stable==null)) continue;
        for(const branch of ['ALL', ...keys]) {
          const levels = [from,to].flatMap(year=>{
            const d=years[year], g=d[branch];
            return [g[ref==='proporcional'?'puestos':ref],g.enaho?.[0],g.epen?.[0],d.ALL.puestos,d.unknown.puestos];
          });
          put(from+'-'+to,code,cut,'benchmark',ref+'.'+branch,...levels,Number(ref==='proporcional'&&branch!=='ALL'));
        }
      }
    }
  }
  const text=rows.map(row=>row.join(',')).join('\n')+'\n';
  return {hashes,data,text,rows};
}

// Solo cambian al preparar insumos. Un cálculo independiente puede convivir
// con los cuadros del otro lenguaje sin cambiar su selección.
export function selectSource(language,mode){
  const path=resolve(WORK,language,'browser_source.txt');
  if(mode==='edition'&&!existsSync(path))return;
  writeFileSync(path,mode+'\n');
}

if (process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const folder=process.argv.includes('--archive') ? site : candidate;
  const {rows,text,hashes}=inputs(folder);
  mkdirSync(WORK,{recursive:true});
  writeFileSync(resolve(WORK,'browser_inputs.csv'),text);
  writeFileSync(resolve(WORK,'browser_inputs.json'),JSON.stringify({hashes,sha256:digest(text),archive:folder===site}));
  // Una candidata se coteja con los dos cálculos independientes ya terminados.
  if(folder===site)for(const lang of ['python','stata'])selectSource(lang,'edition');
  console.log(rows.length-1,'filas de entrada',folder);
}
