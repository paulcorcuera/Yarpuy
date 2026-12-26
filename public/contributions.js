import {surveyNotes} from './surveyContributions.js';

// Both files start with the total. Bounds are inclusive on the left, except zero.
const bands = ['(0, 0.5)', '[0.5, 1)', '[1, 1.5)', '[1.5, 2)', '[2, 3)', '[3, 5)', '≥ 5'];
const labels = (l) => ({
  payroll:l('Planilla privada','Private payroll'),
  private:l('ENAHO, asalariados privados','ENAHO, private employees'),
  formal:l('ENAHO, asalariados privados formales','ENAHO, formal private employees')
});

function payrollNotes(l,data) {
  return [
    l('Usamos la remuneración mensual permanente como aproximación a la remuneración bruta. El MTPE limita el pago publicado al percentil 99 mensual. Puede cubrir parte del mes. Faltan las bases imponibles, los días subsidiados y los montos aportados.',
      'Regular monthly pay approximates gross earnings. The MTPE caps published pay at the monthly 99th percentile. Pay can cover part of a month. Assessment bases, subsidized days and actual contributions are unavailable.'),
    l('Salud del empleador. Simulamos 9 % para EsSalud regular, con o sin EPS, antes de créditos y sin primas adicionales. La base mínima es una RMV y para el seguro de pescadores es 4.4 RMV. La variante sin piso elimina ambos mínimos. En los dos escenarios usamos 6 % del pago para el régimen agrario de la Ley 31110 y S/ 15 mensuales para el SIS Microempresas.',
      'Employer health contributions. We simulate 9% for regular EsSalud, with or without EPS, before credits and excluding additional premiums. The assessment floor is one minimum wage, or 4.4 for fishery insurance. The alternative removes both floors. Both scenarios use 6% of pay for the agricultural scheme under Law 31110 and S/ 15 per month for SIS Microempresas.'),
    l('Pensión del trabajador. Aplicamos al pago observado el 13 % para la ONP o el 10 % para el fondo privado, sin primas ni cargos por administración. Asignamos cero a quienes figuran sin régimen aplicable. Esta aproximación omite bases mínimas previsionales y reglas especiales.',
      'Employee pensions. We apply 13% of published pay for ONP or 10% for private pension funds, excluding insurance and management fees. We assign zero when no scheme applies. This approximation omits pension assessment floors and special rules.'),
    l(`Con pago positivo, no pudimos asignar un aporte de salud a ${data.unidentifiedHealth.toLocaleString('en-US')} puestos-mes ni una pensión a ${data.unidentifiedPension.toLocaleString('en-US')}. Conservamos sus remuneraciones en el denominador y sumamos solo los aportes que pudimos estimar.`,
      `Among job-months with positive pay, we could not assign health contributions to ${data.unidentifiedHealth.toLocaleString('en-US')} or pension contributions to ${data.unidentifiedPension.toLocaleString('en-US')}. We keep their pay in the denominator and sum only contributions we could model.`)
  ].map(note=>`<p>${note}</p>`).join('');
}

export function contributionsPanel({root,payload,shapes,l,fmt,controls,table,download,heading,notes,rerender,session}) {
  const sources=labels(l);
  // Keep January–September ahead of integer-like keys "10", "11" and "12".
  const months=new Map([['all',l('Año completo','Full year')]]);
  const floors={floor:l('Con base mínima','With minimum base'),proportional:l('Sin base mínima','Without minimum base')};
  for(let i=1;i<=12;i++){
    months.set(String(i).padStart(2,'0'),new Date(2025,i-1,1).toLocaleString(l('es-PE','en-US'),{month:'long'}));
  }
  if(!session.contributions){
    const [,source,year,month,floor]=location.hash.split('/');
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
  if(!payroll)filters.contributionMonth='all';
  const {contributionYear:year,contributionMonth:month}=filters;
  history.replaceState(null,'',['#contributions',source,year,month,floor].join('/'));
  const data=payroll?payload[year][month]:shapes[year][source];
  const {rows,rmv,rmvMin=rmv}=data;
  const total=rows[0];
  const health=floor==='floor'?'health':'healthNoFloor';
  const num=x=>fmt(x,0), money=x=>'S/ '+num(x);
  const pct=x=>fmt(x,2)+l(' %','%');
  const ratio=(r,k)=>100*r[k]/r.pay;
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
  </div>`+(unavailable?`<p class="routeNotice" role="status">${l(
    'El año elegido no está disponible en esta fuente. Se muestra '+year+'.',
    'The selected year is unavailable for this source. Showing '+year+'.')}</p>`:'');
  const intro=payroll?l(
    'La Planilla Electrónica abierta identifica el régimen de cada puesto. Simulamos los aportes sobre el pago mensual permanente porque el MTPE no publica la remuneración bruta completa ni los aportes pagados.',
    'Open payroll records identify each job’s scheme. We simulate contributions on regular monthly pay because the MTPE does not publish full gross earnings or actual contributions.'):l(
    'La ENAHO recoge el descuento previsional declarado por el trabajador. Estimamos el aporte de salud cuando la persona indica que su empleador paga EsSalud. Usamos la remuneración bruta monetaria del empleo principal.',
    'ENAHO records the pension deduction reported by the worker. We estimate health contributions when respondents say their employer pays for EsSalud. The base is gross cash earnings from the main job.');
  const coverage=payroll?l(
    `Hay pago positivo en ${num(total.count)} de ${num(data.jobs)} puestos-mes (${pct(100*total.count/data.jobs)}). Los ${num(data.jobs-total.count)} sin monto publicado quedan fuera del cálculo.`,
    `Positive pay is available for ${num(total.count)} of ${num(data.jobs)} job-months (${pct(100*total.count/data.jobs)}). We exclude ${num(data.jobs-total.count)} without published pay.`):l(
    `${num(total.n)} observaciones de asalariados de 14 años a más con pago positivo, sin restricción de jornada. Cada persona representa a la población que le asigna su factor de expansión.`,
    `${num(total.n)} observations of employees aged 14 or older with positive pay, regardless of hours. The estimates use the survey population weights.`);
  const rmvNote=rmvMin===rmv?l(`Una RMV equivale a ${money(rmv)}.`,`One minimum wage (RMV) equals ${money(rmv)}.`):
    l(`La RMV del mes anterior a la entrevista fue de ${money(rmvMin)} para enero y de ${money(rmv)} para el resto del año.`,
      `The previous month’s minimum wage (RMV) was ${money(rmvMin)} for January interviews and ${money(rmv)} for the rest of the year.`);
  const names=[l('Total','Total'),...bands];
  const rates=rows.map(r=>[ratio(r,health),ratio(r,'pension')]);
  // Keep both scenarios and both sources on the same scale.
  const max=Math.max(20,5*Math.ceil(Math.max(...rows.flatMap(r=>[ratio(r,'health'),ratio(r,'pension')]))/5));
  const meter=(x,kind)=>`<div class="contributionMeter ${kind}"><span>${pct(x)}</span>
    <svg aria-hidden="true" viewBox="0 0 100 6" preserveAspectRatio="none">
      <rect width="100" height="6" fill="var(--surface)"/><rect width="${100*x/max}" height="6" fill="currentColor"/>
    </svg></div>`;
  const matrix=table([
    l('Pago en RMV','Pay in RMV'),unit,l('Pago medio','Mean pay'),
    healthTitle+'<small>'+l('Empleador','Employer')+'</small>',
    pensionTitle+'<small>'+l('Trabajador','Employee')+'</small>'
  ],rows.map((r,i)=>[
    names[i]+(r.flag?' *':''),num(r.count),money(r.pay/r.count),
    meter(rates[i][0],'health'),meter(rates[i][1],'pension')
  ]));
  const flagged=rows.some(r=>r.flag)?l(' * Estimación referencial por precisión limitada.',' * Interpret with caution due to limited precision.'):'';
  const first=rows[1];
  const finding=l(
    `Para pagos inferiores a media RMV${first.flag?' *':''}, el aporte de salud equivale al ${pct(ratio(first,'health'))} del pago con la base mínima de EsSalud y al ${pct(ratio(first,'healthNoFloor'))} sin ella.`,
    `For pay below half the minimum wage${first.flag?' *':''}, health contributions amount to ${pct(ratio(first,'health'))} of pay with the EsSalud assessment floor and ${pct(ratio(first,'healthNoFloor'))} without it.`);
  const method=`<p>${l(
    'En cada fila dividimos la suma de aportes entre la suma de remuneraciones y multiplicamos por 100. Cada sol de remuneración pesa lo mismo. Las pensiones se descuentan del sueldo y no se suman a los aportes de salud como costo adicional de la empresa.',
    'For each row we divide total contributions by total pay and multiply by 100. Each sol of pay has equal weight. Pension deductions come out of wages and do not add to the employer’s health costs.')}</p>`+
    (payroll?payrollNotes(l,data):surveyNotes(l,source,data));
  root.innerHTML=heading(title,`${sources[source]}, ${l('Perú','Peru')} ${period}`)+toolbar+`
    <p class="contributionIntro">${intro}</p>
    <section class="contributionTable">
      <h2>${l('Aportes como porcentaje de la remuneración','Contributions as a share of pay')}</h2>
      <p>${rmvNote} ${l('Solo se incluyen pagos positivos. El límite superior queda fuera de cada tramo.','Only positive pay is included. Each band excludes the upper bound.')}
        ${l('Las barras van de 0 a '+max+' %.','Bars run from 0 to '+max+'%.')}</p>
      ${matrix}
      <p>${coverage}${flagged}</p>
    </section>
    <p class="contributionReading">${finding}</p>
    `+notes(l('El empleador aporta a salud y el trabajador a pensiones. Sumar ambos sobreestimaría el costo de estos aportes para el empleador. Planilla cuenta puestos por mes y ENAHO cuenta personas en su empleo principal.',
      'Health contributions fall on the employer and pensions on the employee. Their sum does not measure the additional cost of hiring. Payroll counts jobs each month and ENAHO counts people in their main job.'),method);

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
      sources[source],period,base,rmvMin,rmv,names[i],r.count,payroll?data.jobs:r.n,r.pay,r.pay/r.count,
      floors[floor],r[health],rates[i][0],r.pension,rates[i][1],ratio(r,'health'),ratio(r,'healthNoFloor'),Number(Boolean(r.flag))
    ])]);
  };
}
