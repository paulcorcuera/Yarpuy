# Obligación y aportes a pensiones

La serie cruza dos preguntas. ¿A quién se considera obligado a aportar? ¿Quién declaró un aporte reciente a pensiones? El visor permite cambiar el supuesto de obligación manteniendo fijos los trabajadores, sus pesos y los aportes declarados.

## Dos reglas de obligación

* **[Base](https://yarpuy.pe/#pensions/total/mix/all/2025?lang=es).** Se considera obligados a todos los asalariados (`P507` en 3, 4 o 6), formales o informales, de cualquier sector y tamaño de empresa. Quedan fuera de la obligación los independientes, incluidos los empleadores, y los demás ocupados.
* **[Fietz y coautores](https://yarpuy.pe/#pensions/total/mix/all/2025/fietz?lang=es).** Se considera obligados a todos los asalariados públicos (`P510` en 1, 2 o 3). Los demás asalariados y los empleadores (`P507 = 1`) se consideran obligados solo en unidades de más de 100 personas. Se sigue el capítulo 2 de [Fietz y coautores (2025), *(In)Formalizing Jobs in Latin America and the Caribbean*](https://hdl.handle.net/10986/43535), en particular el bloque de Perú de 2022 en `Do files/Chapter 2/INF_PER.do` del [paquete de reproducción del Banco Mundial](https://reproducibility.worldbank.org/catalog/330).

Las dos reglas son supuestos de análisis. La ENAHO no acredita la obligación legal de cada persona, el pago efectivo del empleador ni la cobertura de salud. La falta de aporte entre quienes quedan fuera de la obligación estimada no indica incumplimiento.

Yarpuy mantiene cada regla fija a lo largo del período. El programa del Banco Mundial para 2019 excluye a los empleadores del grupo obligado y trata 9999 como faltante en lugar de 9998. Por eso la alternativa de Yarpuy puede diferir de aquella estimación de 2019.

## Población y clasificación

Se incluyen residentes de 15 a 65 años, con `P203` distinto de 8 y 9, que responden afirmativamente al menos una de las preguntas `P501`, `P502` o `P503`. Se usa el factor poblacional `facpob07`. Para cada ámbito (nacional, urbano y rural) se presenta el total y se distingue entre asalariados formales, asalariados informales e independientes, incluidos los empleadores (`estado` de 1 a 3). El resto, que incluye a trabajadores sin remuneración, también forma parte del total.

* **Muestra común.** Solo la regla de Fietz y coautores necesita el tamaño de empresa. Para mantener la misma muestra al cambiar de regla, en ambas se excluye de la clasificación al asalariado no público cuyo tamaño de empresa se desconoce. El programa de 2022 trata el valor 9998 de `P512B` como faltante.
* **Aporte reciente.** El último aporte (`P558B1` y `P558B2`) corresponde al mes de la entrevista o al anterior, incluido diciembre para las entrevistas de enero. Se excluye a los afiliados (`P558A5 = 0`) con fecha desconocida o `P558B3 = 1`. Los no afiliados sin fecha se cuentan entre quienes no aportan.

## Qué cambia en 2025

En la muestra nacional se clasificaron 46 793 personas, equivalentes a 14 966 419 trabajadores y al 94,80 % de la población elegible ponderada. Con la regla base, los 7,71 millones de asalariados se consideran obligados. Con la alternativa quedan 2,59 millones de obligados. El cambio de composición de ese grupo explica la diferencia en la tasa de cumplimiento.

| Indicador nacional en 2025 | Base (%) | Fietz y coautores (%) |
|---|---:|---:|
| Obligados entre los clasificados | 51,55 | 17,31 |
| Aportantes entre los clasificados | 21,18 | 21,18 |
| Obligados sin aporte entre los clasificados | 31,22 | 4,40 |
| Aportantes entre los obligados | 39,43 | 74,57 |
| Aportantes entre los asalariados formales obligados | 86,51 | 89,13 |
| Aportantes entre los asalariados informales obligados | 4,74 | 15,95 |

## Décimo hecho estilizado

El [gráfico de trabajadores sin aporte reciente](https://yarpuy.pe/#hechos/pensiones/2025/total?lang=es) muestra las dos reglas juntas. En cada año y ámbito toma como denominador a todos los trabajadores clasificados que no declararon un aporte en el mes de la entrevista ni en el anterior. En 2025 fueron 11,80 millones, el 78,82 % de los clasificados en el país.

| Entre quienes no declararon un aporte reciente en 2025 | Base (%) | Fietz y coautores (%) |
|---|---:|---:|
| Obligados sin aporte (incumplimiento según la regla) | 39,61 | 5,58 |
| Sin obligación de aportar según la regla | 60,39 | 94,42 |

Para reproducirlo en `pensions.json`, elige la regla, el ámbito, el año y el grupo `all`. Llama `M` a `mandatedNo.estimate` y `E` a `exemptNo.estimate`. Las dos cifras del gráfico son `100 × M / (M + E)` y `100 × E / (M + E)`. Redondea solo al final. El cambio de regla modifica la clasificación de las mismas personas. La comparación no identifica por qué no aportaron ni cuánto aumentaría la cobertura con otra norma.

## Denominadores y precisión

Las cuatro categorías suman 100 % de las personas clasificadas de cada grupo, año y ámbito. Los porcentajes de obligados (`mandated`) y aportantes (`contributes`) también usan como base a todos los clasificados. Las tasas de aporte entre obligados (`compliance`) y entre quienes no tienen obligación estimada (`voluntary`) usan como base solo al grupo respectivo. La cobertura de la clasificación (`coverage`) divide el número expandido de clasificados por el de elegibles.

Un **cero por definición** es distinto de una tasa que **no aplica**. Por ejemplo, bajo la regla base el 0 % de los independientes está obligado, por lo que no existe un denominador para calcular el cumplimiento de ese grupo. En cambio, con la regla de Fietz y coautores se observaron dos independientes obligados en 2025 y se reserva la tasa por muestra insuficiente.

Se calculan errores estándar por linealización de Taylor con todas las unidades primarias de muestreo (UPM) de cada estrato e intervalos del 95 %. Se reserva la tasa si el denominador tiene entre 1 y 29 observaciones. Para las tasas estimadas se marca como referencial una cifra con menos de 100 observaciones o menos de 30 UPM en el denominador, error estándar nulo o coeficiente de variación superior al 15 %.

## Cotejo de la alternativa con el Banco Mundial

En 2022 se clasificaron 50 523 de 52 494 entrevistados elegibles, equivalentes a 14 681 064 personas y al 95,32 % de la población elegible ponderada. Los resultados de la regla de Fietz y coautores coinciden con la réplica de la Comisión de Informalidad a partir de la ENAHO. Difieren en menos de 0,05 puntos porcentuales de los del Banco Mundial con la base armonizada de SEDLAC.

| Situación en 2022, total nacional | Indicador | Yarpuy (%) | Banco Mundial (%) |
|---|---|---:|---:|
| Obligado, aporta | `mandatedYes` | 12,3734 | 12,3667 |
| Obligado, no aporta | `mandatedNo` | 3,4229 | 3,4132 |
| Sin obligación, aporta | `exemptYes` | 7,5559 | 7,5283 |
| Sin obligación, no aporta | `exemptNo` | 76,6478 | 76,6918 |

## Reproducción

Prepara las bases anuales de personas de [ENAHO-Peru](README.md#preparar-las-fuentes-para-la-edición-completa). Desde la raíz de Yarpuy ejecuta el segundo comando en Stata y los demás en la terminal.

```text
python replication/python/0_master.py pensions 2013 2025
do replication/stata/0_master.do pensions 2013 2025
python replication/checks/compare.py pensions
python replication/publish/export_json.py pensions
```

Cada archivo `pensions.csv` conserva 3 510 filas (13 años, tres ámbitos, dos reglas, cinco grupos y nueve indicadores). El campo `group` identifica la regla y el grupo, por ejemplo `baseline:formal` o `fietz:formal`. El [exportador](publish/pensions.py) comprueba las sumas por ámbito y grupo y los denominadores de las tasas. Omite 2020 en `pensions.json` porque faltan las fechas de aporte de abril a agosto entre los afiliados elegibles. En febrero de 2021 hubo una proporción inusualmente alta de fechas faltantes. Conviene interpretar con cautela las comparaciones que incluyen ese año.
