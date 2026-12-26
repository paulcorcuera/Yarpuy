export function surveyNotes(l, group, survey) {
  const n = survey.rows[0].n.toLocaleString('en-US');
  const base = survey.eligibleN.toLocaleString('en-US');
  const coverage = survey.coverage.toFixed(1) + ' %';
  const population = group === 'formal'
    ? l('asalariados privados con empleo formal según el INEI', 'formal private employees as classified by INEI')
    : l('asalariados privados formales e informales', 'formal and informal private employees');
  return [
    l(`Se incluyen ${n} de ${base} entrevistas a ${population}, que representan el ${coverage} de esa población al aplicar el factor anual de la ENAHO. Se exige ingreso bruto positivo y respuesta válida sobre el descuento previsional y EsSalud. Se incluyen quienes declaran cero aportes.`,
      `The estimates use ${n} of ${base} interviews with ${population}, covering ${coverage} of that population after applying annual ENAHO weights. The sample requires positive gross pay and valid pension and EsSalud responses. Reported zeros are included.`),
    l('El ingreso bruto y el descuento previsional corresponden al último pago del empleo principal (P524A y P524B). Se convierten a montos mensuales según la frecuencia de pago y se usa la RMV del mes anterior a la entrevista. El descuento declarado puede incluir primas y cargos de la AFP. La encuesta separa impuestos y otros descuentos.',
      'Gross earnings and pension deductions refer to the last main-job pay period (P524A and P524B). Both are converted to monthly amounts using pay frequency. The minimum wage refers to the month before the interview. Reported deductions may include insurance premiums and AFP fees. Taxes and other deductions are separate.'),
    l('Se estima EsSalud únicamente si la persona identifica a su centro de trabajo como aportante (P419A1). Se aplica el 9 % al sueldo bruto, con o sin el piso de una RMV según la opción elegida. La encuesta no identifica qué empleo genera la cobertura ni cuánto pagó el empleador. Se excluyen otras coberturas y no se ajusta por regímenes especiales.',
      'EsSalud is estimated only when the respondent identifies their workplace as the contributor (P419A1). The estimate applies 9% to gross pay, with or without a one-minimum-wage floor as selected. The survey does not establish which job provides coverage or the amount paid by the employer. Other insurance plans and special regime adjustments are excluded.'),
    l('El asterisco indica menos de 100 entrevistas, menos de 30 unidades primarias de muestreo o un coeficiente de variación superior al 15 % en alguna de las razones. La precisión muestral no recoge la incertidumbre del supuesto sobre EsSalud.',
      'An asterisk indicates fewer than 100 interviews, fewer than 30 primary sampling units or a coefficient of variation above 15% for any ratio. Sampling precision excludes uncertainty about the EsSalud assumption.'),
    l('La figura 7.2 de González-Velosa y coautores (BID, 2026) también considera vacaciones, gratificaciones y costos de separación. Los dos componentes de Yarpuy cubren solo parte de ese concepto.',
      'Figure 7.2 in González-Velosa and coauthors (IDB, 2026) also includes annual leave, bonuses and separation costs. Yarpuy’s two components cover only part of that measure.')
  ].map(p => '<p>' + p + '</p>').join('');
}
