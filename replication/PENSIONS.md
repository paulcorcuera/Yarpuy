# Obligación y aportes a pensiones

La serie cruza dos preguntas. ¿A quién clasifica el estudio como obligado a aportar? ¿Quién declaró un aporte reciente a pensiones? Se sigue el capítulo 2 de [Fietz y coautores (2025), *(In)Formalizing Jobs in Latin America and the Caribbean*](https://hdl.handle.net/10986/43535), en particular el bloque de Perú de 2022 en `Do files/Chapter 2/INF_PER.do` del [paquete de reproducción del Banco Mundial](https://reproducibility.worldbank.org/catalog/330).

Esta aproximación permite comparar grupos de trabajadores. La ENAHO no acredita la obligación legal de cada persona, el pago efectivo del empleador ni la cobertura de salud. La falta de aporte entre quienes quedan fuera de la obligación estimada no indica incumplimiento.

## Población y clasificación

Se incluyen residentes de 15 a 65 años, con `P203` distinto de 8 y 9, que responden afirmativamente al menos una de las preguntas `P501`, `P502` o `P503`. Se usa el factor poblacional `facpob07`. Para cada ámbito (nacional, urbano y rural) se presenta el total y se distingue entre asalariados formales, asalariados informales e independientes, incluidos los empleadores (`estado` de 1 a 3). El resto, que incluye a trabajadores sin remuneración, también forma parte del total.

* **Obligación estimada.** Se incluyen todos los asalariados públicos (`P507` en 3, 4 o 6 y `P510` en 1, 2 o 3). Los demás asalariados y los empleadores (`P507 = 1`) se consideran obligados solo en unidades de más de 100 personas. El programa de 2022 trata el valor 9998 de `P512B` como faltante. Se excluye de la clasificación al asalariado no público cuyo tamaño de empresa se desconoce.
* **Aporte reciente.** El último aporte (`P558B1` y `P558B2`) corresponde al mes de la entrevista o al anterior, incluido diciembre para las entrevistas de enero. Se excluye a los afiliados (`P558A5 = 0`) con fecha desconocida o `P558B3 = 1`. Los no afiliados sin fecha se cuentan entre quienes no aportan.

Yarpuy aplica la regla de 2022 a todos los años para mantener el mismo criterio. El programa del Banco Mundial para 2019 excluye a los empleadores del grupo obligado y trata 9999 como faltante en lugar de 9998. Por eso la serie de Yarpuy puede diferir de aquella estimación de 2019.

## Denominadores

Las cuatro categorías suman 100 % de las personas clasificadas de cada grupo, año y ámbito. En 2022 se clasificaron 50 523 de 52 494 entrevistados elegibles, equivalentes a 14 681 064 personas y al 95,32 % de la población elegible ponderada. Los resultados coinciden con la réplica de la Comisión de Informalidad a partir de la ENAHO. Difieren en menos de 0,05 puntos porcentuales de los del Banco Mundial con la base armonizada de SEDLAC.

| Situación en 2022, total nacional | Indicador | Yarpuy (%) | Banco Mundial (%) |
|---|---|---:|---:|
| Obligado, aporta | `mandatedYes` | 12,3734 | 12,3667 |
| Obligado, no aporta | `mandatedNo` | 3,4229 | 3,4132 |
| Sin obligación, aporta | `exemptYes` | 7,5559 | 7,5283 |
| Sin obligación, no aporta | `exemptNo` | 76,6478 | 76,6918 |

Los porcentajes de obligados (`mandated`) y aportantes (`contributes`) también usan como base a todos los clasificados. Las tasas de aporte entre obligados (`compliance`) y entre quienes no tienen obligación estimada (`voluntary`) usan como base solo al grupo respectivo. En 2025, los obligados sin aporte reciente representaron el 4,40 % de los clasificados y el 25,43 % de los obligados. La cobertura de la clasificación (`coverage`) divide el número expandido de clasificados por el de elegibles.

Se calculan errores estándar por linealización de Taylor con todas las unidades primarias de muestreo (UPM) de cada estrato e intervalos del 95 %. Se reserva la tasa si el denominador tiene menos de 30 observaciones. En 2025 solo dos independientes de la muestra nacional quedaron en el grupo obligado. Se marca como referencial una tasa con menos de 100 observaciones o menos de 30 UPM en el denominador, error estándar nulo o coeficiente de variación superior al 15 %.

## Reproducción

Prepara las bases anuales de personas de [ENAHO-Peru](README.md#preparar-las-fuentes-para-la-edición-completa). Desde la raíz de Yarpuy ejecuta el segundo comando en Stata y los demás en la terminal.

```text
python replication/python/0_master.py pensions 2013 2025
do replication/stata/0_master.do pensions 2013 2025
python replication/checks/compare.py pensions
python replication/publish/export_json.py pensions
```

Cada archivo `pensions.csv` conserva 1 755 filas (13 años, tres ámbitos, cinco grupos y nueve indicadores). El [exportador](publish/pensions.py) comprueba las sumas por ámbito y grupo y los denominadores de las tasas. Omite 2020 en `pensions.json` porque faltan las fechas de aporte de abril a agosto entre los afiliados elegibles. En febrero de 2021 hubo una proporción inusualmente alta de fechas faltantes. Conviene interpretar con cautela las comparaciones que incluyen ese año.
