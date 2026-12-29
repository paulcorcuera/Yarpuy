import {copy,inlineCopy} from './pageCopy.js';
import {surveyNotes} from './surveyContributions.js';
import {finding} from './market.js';

// Both files start with the total. Bounds are inclusive on the left, except zero.
const limits=[0.5,1,1.5,2,3,5];
const bands=['(0, 0.5)',...limits.map((x,i)=>i===limits.length-1?'≥ '+x:`[${x}, ${limits[i+1]})`)];
const labels = (l) => ({
  payroll:l('Planilla privada','Private payroll'),
  private:l('ENAHO, asalariados privados','ENAHO, private employees'),
  formal:l('ENAHO, asalariados privados formales','ENAHO, formal private employees')
});
const ratio=(r,k)=>r.pay>0&&Number.isFinite(r[k])?100*r[k]/r.pay:null;
const mean=r=>r.count>0&&Number.isFinite(r.pay)?r.pay/r.count:null;

function contributionFinding(l,rows,withFloor,fmt,pct) {
  // ENAHO's first band has limited precision. Use an unflagged subminimum band.
  const focus=rows.slice(1,3).find(r=>!r.flag&&ratio(r,'health')!=null&&ratio(r,'healthNoFloor')!=null);
  if(!focus)return '';
  const band=focus===rows[1]?l('Para pagos inferiores a media RMV','For pay below half the minimum wage'):
    l('Para pagos de media RMV a menos de una RMV','For pay between half and just under one minimum wage');
  const [from,to]=withFloor?[ratio(focus,'healthNoFloor'),ratio(focus,'health')]:
    [ratio(focus,'health'),ratio(focus,'healthNoFloor')];
  const difference=to-from;
  if(Math.abs(difference)<0.005)return '';
  const stat=(difference>0?'+':'−')+fmt(Math.abs(difference),2)+
    `<small class="floorUnit">${l('puntos porcentuales','percentage points')}</small>`;
  return finding(l,l(
    `${band}, ${withFloor?'aplicar':'quitar'} la base mínima ${withFloor?'eleva':'reduce'} el aporte de salud simulado del ${pct(from)} al ${pct(to)} del pago total.`,
    `${band}, ${withFloor?'applying':'removing'} the floor changes the simulated employer health contribution from ${pct(from)} to ${pct(to)} of total pay.`),stat);
}

function payrollNotes(l,data) {
  return copy(l,'contributions.payrollMethod')+'<p>'+
    l(`Con pago positivo, no pudimos asignar un aporte de salud a ${data.unidentifiedHealth.toLocaleString('en-US')} puestos-mes ni una pensión a ${data.unidentifiedPension.toLocaleString('en-US')}. Conservamos sus remuneraciones en el denominador y sumamos solo los aportes que pudimos estimar.`,
      `Among job-months with positive pay, we could not assign health contributions to ${data.unidentifiedHealth.toLocaleString('en-US')} or pension contributions to ${data.unidentifiedPension.toLocaleString('en-US')}. We keep their pay in the denominator and sum only contributions we could model.`)+'</p>';
}

function contributionRules(l,payroll) {
  const link=(url,name)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${name}</a>`;
  const regular=link('https://www.sunat.gob.pe/legislacion/oficios/2007/oficios/i0032007.htm','EsSalud');
  const snp=link('https://orientacion.sunat.gob.pe/3290-07-principales-conceptos-gravados-con-el-aporte-a-la-onp','SNP');
  const spp=link('https://www.sbs.gob.pe/sistema-privado-de-pensiones/deberes-y-derechos-del-afiliado','SPP');
  const law=link('https://busquedas.elperuano.pe/dispositivo/NL/2328060-1',l('Ley 32123, art. 11.3','Law 32123, Art. 11.3'));
  const agriculture=link('https://busquedas.elperuano.pe/dispositivo/NL/2249422-1',l('Ley 31969, art. 9','Law 31969, Art. 9'));
  const fishing=link('https://www3.congreso.gob.pe/Docs/DGP/DIDP/files/ley_30003.pdf',l('Ley 30003','Law 30003'));
  const health=l(
    `En ${regular} regular, el empleador aporta el 9 % de la remuneración afecta. La base mínima de una RMV se mantiene aunque se trabaje a tiempo parcial o se empiece a mitad de mes. Si hay subsidio por incapacidad temporal o maternidad, la base mínima se prorratea por los días sin subsidio.`,
    `Under regular ${regular}, the employer pays 9% of assessable earnings. The one-minimum-wage floor applies even to part-time jobs and mid-month starts. For temporary disability or maternity benefits, the floor is prorated for days without benefits.`);
  const special=payroll?l(
    `En 2024 y 2025, la ${agriculture} fija el aporte agrario sobre las remuneraciones efectivamente abonadas. En pesca, el piso de salud de la ${fishing} puede elevar la tasa efectiva aun cuando el pago supere una RMV. La simulación omite las reglas previsionales especiales de pesca, incluido el aporte del armador.`,
    `In 2024 and 2025, ${agriculture} bases agricultural contributions on pay actually disbursed. The fisheries health floor under ${fishing} can raise the effective rate even when pay exceeds one minimum wage. The simulation omits special fisheries pension rules, including the vessel owner's contribution.`):'';
  const pension=l(
    `El empleador retiene del sueldo los aportes previsionales ordinarios. El sistema público (${snp}) cobra el 13 % de la remuneración asegurable. En el privado (${spp}), el 10 % va a la cuenta individual, con prima de seguro y gastos de administración aparte. En jornadas o meses incompletos se puede aportar sobre un pago menor a una RMV si se respeta el mínimo proporcional aplicable (véase también la ${law}). El selector de salud no modifica el aporte previsional.`,
    `Employers withhold ordinary pension contributions from pay. The public system (${snp}) charges 13% of insurable pay. In the private system (${spp}), 10% goes to the individual account, with insurance and management fees separate. For shorter hours or incomplete months, contributions can be based on pay below one minimum wage if it meets the applicable proportional minimum (see also ${law}). The health selector leaves pension contributions unchanged.`);
  return [health,special,pension].filter(Boolean).map(x=>'<p>'+x+'</p>').join('');
}

export function contributionsPanel({root,payload,shapes,l,fmt,controls,table,download,heading,notes,rerender,session}) {
  const sources=labels(l);
  // Keep January–September ahead of integer-like keys "10", "11" and "12".
  const months=new Map([['all',l('Año completo','Full year')]]);
  const floors={floor:l('Con base mínima','With minimum base'),proportional:l('Sin base mínima','Without minimum base')};
  for(let i=1;i<=12;i++){
    months.set(String(i).padStart(2,'0'),new Date(2025,i-1,1).toLocaleString(l('es-PE','en-US'),{month:'long'}));
  }
  let adjusted=false;
  if(!session.contributions){
    const [,source,year,month,floor]=location.hash.split('/');
    adjusted=source&&!Object.hasOwn(sources,source)||month&&!months.has(month)||
      floor&&!Object.hasOwn(floors,floor)||source&&source!=='payroll'&&month&&month!=='all';
    session.contributions={
      contributionSource:Object.hasOwn(sources,source)?source:'payroll',
      contributionYear:year,
      contributionMonth:months.has(month)?month:'all',
      contributionFloor:Object.hasOwn(floors,floor)?floor:'floor'
    };
  }
  const filters=session.contributions;
  const {contributionSource:source,contributionFloor:floor}=filters;
  const payroll=source==='payroll';
  const years=Object.keys(payroll?payload:shapes).filter(y=>payroll||Object.hasOwn(shapes[y],source));
  const unavailable=filters.contributionYear&&!years.includes(filters.contributionYear);
  if(!years.includes(filters.contributionYear))filters.contributionYear=years.at(-1);
  const year=filters.contributionYear;
  const month=payroll?filters.contributionMonth:'all';
  history.replaceState(null,'',['#contributions',source,year,month,floor].join('/'));
  const data=payroll?payload[year][month]:shapes[year][source];
  const {rows,rmv,rmvMin=rmv}=data;
  const total=rows[0];
  const health=floor==='floor'?'health':'healthNoFloor';
  const num=x=>fmt(x,0), money=x=>'S/ '+num(x);
  const pct=x=>x==null?'—':fmt(x,2)+l(' %','%');
  const unit=payroll?l('Puestos-mes','Job-months'):l('Personas','People');
  const healthTitle=l('Salud estimada','Estimated health');
  const pensionTitle=payroll?l('Pensión estimada','Estimated pension'):l('Pensión declarada','Reported pension');
  const period=month==='all'?year:year+'-'+month;
  const title=l('Aportes de salud y pensiones','Health and pension contributions');
  const toolbar=`<div class="tools contributionTools">
    ${controls('contributionSource',l('Fuente y población','Source and population'),sources,source)}
    ${controls('contributionYear',l('Año','Year'),Object.fromEntries(years.map(y=>[y,y])),year)}
    ${payroll?`<label><span>${l('Período','Period')}</span><select id="contributionMonth">
      ${Array.from(months,([key,name])=>`<option value="${key}"${month===key?' selected':''}>${name}</option>`).join('')}
    </select></label>`:''}
    ${controls('contributionFloor',l('Cálculo de EsSalud','EsSalud calculation'),floors,floor)}
    <button type="button" id="contributionCSV" data-tool="csv">${l('Descargar CSV','Download CSV')}</button>
  </div>`+(unavailable||adjusted?`<p class="routeNotice" role="status">${l(
    'La selección solicitada no está disponible. Se muestra ',
    'The requested selection is unavailable. Showing ')}${sources[source]}, ${period}, ${floors[floor]}.</p>`:'');
  const intro=payroll?inlineCopy(l,'contributions.payroll'):inlineCopy(l,'contributions.enaho');
  const coverage=payroll?l(
    `Hay pago positivo en ${num(total.count)} de ${num(data.jobs)} puestos-mes (${pct(100*total.count/data.jobs)}). Los ${num(data.jobs-total.count)} sin monto publicado quedan fuera del cálculo.`,
    `Positive pay is available for ${num(total.count)} of ${num(data.jobs)} job-months (${pct(100*total.count/data.jobs)}). We exclude ${num(data.jobs-total.count)} without published pay.`):l(
    'Se incluyen asalariados de 14 años a más sin restricción de jornada.',
    'The sample covers employees aged 14 or older, regardless of hours.');
  const rmvNote=rmvMin===rmv?'':
    l(`La RMV del mes anterior a la entrevista fue de ${money(rmvMin)} para enero y de ${money(rmv)} para el resto del año.`,
      `The previous month’s minimum wage (RMV) was ${money(rmvMin)} for January interviews and ${money(rmv)} for the rest of the year.`);
  const names=[l('Total','Total'),...bands];
  const bandNames=[names[0],l('Menos de 0.5','Below 0.5'),...limits.map((x,i)=>i===limits.length-1?
    l('5 o más','5 or more'):x+l(' a &lt;',' to &lt;')+limits[i+1])];
  const rates=rows.map(r=>[ratio(r,health),ratio(r,'pension')]);
  // Keep both scenarios on the same scale. The 9% marker applies only to health.
  const max=Math.max(20,5*Math.ceil(Math.max(...rows.flatMap(r=>[ratio(r,'health'),ratio(r,'pension')]))/5));
  const marker=100*9/max;
  const meter=(x,kind)=>x==null?'—':`<div class="contributionMeter ${kind}"><span>${pct(x)}</span>
    <svg aria-hidden="true" viewBox="0 0 100 14" preserveAspectRatio="none">
      <rect y="3" width="100" height="8" fill="var(--surface)"/><rect y="3" width="${100*x/max}" height="8" fill="currentColor"/>
      ${kind==='health'?`<line x1="${marker}" x2="${marker}" y1="0" y2="14" stroke="var(--ink)" stroke-width="2" vector-effect="non-scaling-stroke"/>`:''}
    </svg></div>`;
  const matrix=table([
    l('Pago en RMV','Pay in RMV'),unit,l('Pago medio','Mean pay'),
    healthTitle+'<small>'+l('Empleador','Employer')+'</small>',
    pensionTitle+'<small>'+l('Trabajador','Employee')+'</small>'
  ],rows.map((r,i)=>[
    bandNames[i]+(r.flag?' *':''),num(r.count),mean(r)==null?'—':money(mean(r)),
    meter(rates[i][0],'health'),meter(rates[i][1],'pension')
  ]));
  const flagged=rows.some(r=>r.flag)?l(' * Estimación referencial por precisión limitada.',' * Interpret with caution due to limited precision.'):'';
  const highlight=contributionFinding(l,rows,floor==='floor',fmt,pct);
  const half='S/ '+fmt(rmv/2,rmv%2?2:0), charge='S/ '+fmt(rmv*0.09,2);
  const example=l(
    `Si alguien gana ${half} por trabajar medio mes, sin subsidios ni créditos, el empleador aporta ${charge} a EsSalud regular. Es el <strong>18 %</strong> del pago porque la base es una remuneración mínima vital (RMV) de ${money(rmv)}. Desde ese umbral equivale al <strong>9 %</strong>.`,
    `On ${half} earned over half a month without subsidies or credits, the employer owes ${charge} to regular EsSalud. That is <strong>18%</strong> of pay because the base is the full minimum wage (RMV) of ${money(rmv)}. At or above that threshold it is <strong>9%</strong>.`);
  const context=payroll?l('La planilla combina regímenes con distintas bases y tasas.','Payroll combines schemes with different bases and rates.'):
    l('El cálculo de salud incluye con aporte cero a quienes no declaran EsSalud a cargo del empleador.',
      'The health estimate counts zero for people who do not report employer-funded EsSalud.');
  const method=copy(l,'contributions.method')+
    l('<p>Restamos las tasas antes de redondear. Los tramos incluyen su límite inferior, salvo el cero. Los pagos de una RMV exacta se incluyen en el tramo de 1 a menos de 1.5 RMV.</p>',
      '<p>We subtract the rates before rounding. Bands include their lower bound, except zero. The table groups pay of exactly one minimum wage with pay up to but excluding 1.5 minimum wages.</p>')+
    l('<h3>Reglas de aporte</h3>','<h3>Contribution rules</h3>')+contributionRules(l,payroll)+
    '<h3>'+sources[source]+' ('+period+')</h3><p>'+intro+' '+coverage+'</p>'+
    (payroll?payrollNotes(l,data):surveyNotes(l,source,data));
  root.innerHTML=heading(title,`${sources[source]}, ${l('Perú','Peru')} ${period}`)+toolbar+highlight+`
    <p class="contributionIntro"><strong>${l('Ejemplo','Example')} (${year}).</strong> ${example}</p>
    <section class="contributionTable">
      <h2>${l('Aportes como porcentaje del pago total de cada tramo','Contributions as a share of total pay in each band')}</h2>
      <p>${context} ${rmvNote} ${l('Barras de 0 a '+max+' %. La marca vertical indica el 9 % de EsSalud regular.',
        'Bars run from 0 to '+max+'%. The vertical mark shows the regular EsSalud rate of 9%.')}${flagged}</p>
      ${matrix}
    </section>
    `+notes(l('Solo pagos positivos. Las cifras no permiten verificar los depósitos ni el cumplimiento de la remuneración mínima vital (RMV).',
      'Positive pay only. These figures cannot verify remittances or compliance with the minimum wage (RMV).'),method);

  root.onchange=e=>{
    if(!Object.hasOwn(filters,e.target.id))return;
    filters[e.target.id]=e.target.value;
    rerender();
  };
  root.querySelector('#contributionCSV').onclick=()=>{
    const base=payroll?l('Pago permanente','Regular pay'):l('Remuneración bruta monetaria','Gross cash earnings');
    const fields=[l('Fuente y población','Source and population'),l('Período','Period'),l('Base','Base'),
      l('RMV menor (S/)','Lower RMV (S/)'),l('RMV mayor (S/)','Upper RMV (S/)'),l('Tramo en RMV','Band in RMV'),
      unit,payroll?l('Puestos-mes registrados en el período','Registered job-months in period'):l('Observaciones','Sample size'),
      l('Remuneración total (S/)','Total pay (S/)'),l('Pago medio (S/)','Mean pay (S/)'),l('Cálculo de EsSalud','EsSalud calculation'),
      healthTitle+' (S/)',healthTitle+' (%)',pensionTitle+' (S/)',pensionTitle+' (%)',
      l('Salud con base mínima (%)','Health with floor (%)'),l('Salud sin base mínima (%)','Health without floor (%)'),
      l('Referencial','Low precision')];
    download('yarpuy-'+source+'-'+period+'-'+floor,[fields,...rows.map((r,i)=>[
      sources[source],period,base,rmvMin,rmv,names[i],r.count,payroll?data.jobs:r.n,r.pay,mean(r),
      floors[floor],r[health],rates[i][0],r.pension,rates[i][1],ratio(r,'health'),ratio(r,'healthNoFloor'),Number(Boolean(r.flag))
    ])]);
  };
}
