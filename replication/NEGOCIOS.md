# Negocios de trabajadores independientes

## Población y cobertura

Los datos provienen del cuestionario ENAHO.04 del [INEI](https://proyectos.inei.gob.pe/microdatos/), dedicado a la actividad no agropecuaria de los trabajadores independientes y empleadores. El archivo anual de características del negocio incluye tanto el personal como los totales mensuales de las preguntas 14 a 25. El diccionario de 2025 los detalla en el apartado 7.1, páginas 361 a 365.

Se conservan las actividades principales (`activida=1`) de residentes ocupados de 14 años o más cuya categoría principal es empleador o trabajador por cuenta propia (`p507=1,2`). El enlace con el registro laboral de ENAHO usa conglomerado, vivienda, hogar y persona, con verificación del mes. Se utiliza el ámbito urbano o rural de residencia del titular y el factor laboral anual `fac500a`.

Cada observación representa a **un titular y su actividad principal**. El total expandido cuenta titulares con datos utilizables. Una empresa puede involucrar más de un titular. El módulo no representa al conjunto de unidades registradas ni cubre las explotaciones agropecuarias del cuestionario ENAHO.02.

Se muestran los años con doce meses de entrevistas entre 2013 y 2025. En 2020 solo figuran enero a marzo y septiembre a diciembre, por lo que se omite ese año. Los importes son soles corrientes del mes anterior a cada entrevista. Las diferencias de nivel a través de los años incluyen cambios de precios.

## Indicadores

- **Registro tributario.** La pregunta E1 distingue personas naturales registradas y personas jurídicas (1 o 2) frente a quienes declaran carecer de RUC (3). La inscripción de la unidad y la formalidad laboral del titular son conceptos diferentes.
- **Ventas e ingresos por servicios.** Se suman las ventas de producción o extracción (E14T), la venta de mercancías (E17T) y el ingreso por servicios (E20T). Se excluyen el consumo y el suministro al propio hogar. Solo se suman rubros observados. Se requiere al menos uno y se descartan registros con una rama declarada en E13 sin su monto. El código 999999 se trata como faltante en los tres rubros.
- **Ganancia neta.** Se conserva E25T3, incluidas las pérdidas declaradas. Se verifica que sea igual al subtotal del negocio E25ST4 menos mano de obra E25T1 y otros gastos E25T2. Las cuentas del módulo consideran también el uso de la producción en el hogar. La ganancia puede remunerar trabajo y capital del titular. No se recodifican las pérdidas como cero ni se imputan montos adicionales.
- **Familiares sin remuneración.** Se resta al total de personas ocupadas E8A el número de asalariados E8B y un titular. Se exige que el resultado sea no negativo y coincida con E8C. Aunque la etiqueta de E8C menciona al dueño, en las 18 062 actividades de 2025 con personal declarado se verifica exactamente E8A = 1 + E8B + E8C. La media incluye los negocios sin ayudantes. La proporción con algún familiar sin pago cuenta a los titulares con al menos uno. El promedio de trabajadores remunerados usa E8B.
- **Ingreso laboral neto monetario.** Del padrón laboral se toma P530A, el monto mensual en dinero de la ocupación principal. Se comprueba que coincida con el campo `ingreso` de ENAHO-Peru. La comparación conserva los montos observados con valor absoluto inferior a 99 999 soles, según el criterio de ese padrón. Se excluyen los códigos 999999 presentes entre 2013 y 2016 y los faltantes de los años siguientes. No se asigna cero a las respuestas sin monto ni se reconstruye P530A a partir de E25T3.
- **Distribución de los tres montos.** En cada dominio se ordenan por separado las ventas, las ganancias netas y el ingreso laboral neto monetario. Para cada percentil (5, 10, 25, 50, 75, 90 y 95) se toma el primer monto cuyo peso acumulado alcanza el porcentaje correspondiente. Los tres montos de un mismo percentil pueden corresponder a titulares distintos. Su diferencia no mide los costos de un negocio.
- **Ventas nulas y pérdidas.** Se calculan por separado los porcentajes con ventas iguales a cero, ganancia igual a cero, pérdida y ganancia menor o igual a cero. El último suma a quienes registran pérdidas y a quienes no ganan ni pierden. Los faltantes se excluyen y los ceros observados se conservan. En 2025 no se observaron ceros ni pérdidas en la muestra utilizada. Esto no implica que no existieran pérdidas en la población.
- **Muestras.** Los indicadores de empleo usan la muestra original con registro conocido, ventas, ganancia y personal válidos. Para los gráficos de montos se exige además que esos mismos titulares tengan P530A válida. En cada año, ámbito y grupo de registro se vuelven a estimar sobre esta muestra común las tres medias, las tres medianas, los percentiles y la proporción con pérdidas o ganancia nula. Se conserva el mismo factor laboral para las tres series. La cobertura ponderada nacional varía entre 99,54 % y 99,92 % de la muestra original en los años publicados.

Las medias, proporciones y totales se acompañan en las tablas largas de errores estándar por linealización con estratos y conglomerados. Se mantienen las unidades primarias fuera del dominio. La marca de cautela cubre menos de cien observaciones, menos de treinta conglomerados, error estándar nulo o coeficiente de variación superior al 15 %. En los percentiles solo se evalúan los dos criterios de tamaño. En ningún dominio se publican menos de 30 observaciones.

## ¿Cuánto gana el titular y cuánto vende su negocio?

En la [distribución de ingresos laborales](NET_EARNINGS.md) se usa la ganancia monetaria neta de los independientes registrada en P530A del módulo de empleo. Las ventas miden el valor de lo vendido por el negocio antes de descontar gastos. E25T3 recoge el resultado de las cuentas del negocio. Según el [procedimiento del INEI](https://proyectos.inei.gob.pe/iinei/srienaho/Descarga/DocumentosMetodologicos/2023-55/25_Imputacion-Ingreso-Trabajador-Indepen.pdf#page=2), al trasladar la ganancia del negocio a la pregunta sobre el ingreso monetario se deduce el valor del autoconsumo y el autosuministro del hogar.

En 2025, de los 14 134 titulares en la muestra del negocio, 14 121 tienen también P530A válida. Para esos mismos titulares, la mediana mensual ponderada de las ventas fue de S/ 1 500, la de la ganancia del negocio de S/ 866 y la de P530A de S/ 800. E25T3 y P530A coincidieron en 8 928 entrevistas, equivalentes al 68,87 % del total ponderado con ambos datos. El cotejo se limita a esta muestra enlazada. La distribución general del ingreso laboral incluye también a personas fuera de ENAHO.04.

Aunque la cobertura sea alta, las medias son sensibles a la selección. En 2025 las ventas y ganancias medias de la muestra completa fueron S/ 2 817 y S/ 1 204. Al restringir el cálculo a las 14 121 entrevistas con los tres montos, las ventas medias fueron S/ 2 689, la ganancia neta media fue S/ 1 149 y el ingreso laboral neto monetario medio fue S/ 1 090.

## Reproducción

Se requieren los archivos laborales de ENAHO-Peru para Python y Stata descritos en [la guía de réplica](README.md). Para los originales de ENAHO.04 se configura `YARPUY_ENAHO04` con la ruta a un directorio que contiene `raw_AAAA/enaho04-AAAA-1-preg-1-a-13.dta`. Se admite también `AAAA` como nombre de la carpeta anual. En ausencia de esa variable se busca en `ENAHO_RAW`, la subcarpeta `ENAHO` de `PERU_DATABASES` o, por defecto, `ENAHO-Peru/data/raw`, en ese orden. La ruta `YARPUY_SOURCES` apunta al directorio que contiene ENAHO-Peru.

Desde la raíz de Yarpuy en Python, ejecutar `python replication/python/19_businesses.py`. En una sesión nueva de Stata ejecutar `do replication/stata/19_businesses.do 2013 2025`. Las tablas resultantes son `replication/work/python/businesses.csv` y `replication/work/stata/businesses.csv`. Ejecutar `python replication/checks/compare.py businesses` y `python replication/publish/export_json.py businesses` para cotejarlas y generar el JSON candidato. El exportador comprueba los denominadores, el orden de los percentiles y que las particiones por registro y por residencia reproduzcan el total, las medias y las proporciones en cada muestra.

La tabla larga distingue los 24 indicadores originales y los 26 de la muestra común mediante el prefijo `common.`. Las dos implementaciones coinciden dentro de las tolerancias del proyecto en 5 400 filas para los 12 años, tres ámbitos y tres grupos de registro. En el JSON se conservan las estimaciones originales de cada celda y se añade el objeto `common` con sus propios conteos y marcas. Las variables `salesP50`, `profitP50` y `cashP50` de este objeto replican `medianSales`, `medianProfit` y `medianCash`.

Para reproducir el cotejo adicional con P530A, ejecutar desde la raíz en Python.

```python
import importlib
import sys
import numpy as np

sys.path.insert(0, "replication/python")
b = importlib.import_module("19_businesses")
d, keep = b.survey(2025)
v = d[keep & d.cash.notna()]
equal = v.profit.eq(v.cash)
print(len(v), equal.sum(), 100 * np.average(equal, weights=v.peso))
for k in ("sales", "profit", "cash"):
    sorted_v = v.sort_values(k)
    j = sorted_v.peso.cumsum().searchsorted(v.peso.sum() / 2)
    print(k, sorted_v[k].iloc[j])
```
