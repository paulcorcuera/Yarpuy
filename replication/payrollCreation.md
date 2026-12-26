# Creación de puestos por tamaño de empresa

**Fuente y cobertura.** Planilla Electrónica del MTPE, sector privado nacional. Se utilizan los 61 padrones de diciembre de 2020 a diciembre de 2025 preparados por [PLAME-Peru-public](PLAME.md). Cada puesto corresponde a un vínculo trabajador–empresa con identificadores completos y únicos en el mes. Se excluye una fila con clave incompleta de agosto de 2024. Las personas con dos empleadores aportan dos puestos.

## Cálculo

Se cuenta la plantilla de cada empresa al inicio y al final de cada mes. Si crece, el incremento suma a la creación bruta. Si se reduce, la disminución suma a la destrucción bruta, que se presenta en valor absoluto. Se incluyen las empresas que aparecen y desaparecen del registro. Un reemplazo que conserva el número de puestos no genera creación ni destrucción.

El tramo se determina con los puestos del mes anterior. Para una empresa que entra se usa la plantilla de llegada. La clasificación se actualiza mensualmente. Al cruzar un umbral, la plantilla final completa se resta del tramo inicial y se agrega al de llegada. Por ejemplo, pasar de 500 a 501 puestos genera un puesto en el tramo 101–500 y reclasifica 501 puestos al tramo superior.

| Campo en `payrollCreation.json` | Suma de enero a diciembre |
|---|---|
| `created` | Aumentos mensuales de las plantillas |
| `destroyed` | Disminuciones mensuales de las plantillas |
| `net` | Creación menos destrucción según tamaño inicial de cada mes |
| `reclassified` | Saldo de puestos que cambian de tramo al reclasificar empresas |
| `stockChange` | Saldo neto más reclasificación, equivalente al cambio de puestos entre diciembres |

En el CSV de réplica, `n` suma los puestos iniciales de los doce meses en cada tramo. Las empresas entrantes aportan cero al inicio. Los conteos son movimientos acumulados y pueden incluir la expansión y la posterior contracción de una misma empresa.

## Reproducción

Desde la raíz de Yarpuy, con los repositorios hermanos o la variable `YARPUY_SOURCES` descrita en la [guía de planilla](PLAME.md), ejecutar cada ruta con su propio padrón. La ruta de Python genera también el JSON candidato en `replication/work/candidate`.

~~~stata
do replication/stata/payroll_creation.do 2021 2025
~~~

~~~sh
python replication/python/payroll_creation.py
python replication/checks/compare.py --partial payrollCreation
python replication/checks/dashboard.py payrollCreation.json
~~~

La opción `--tables CARPETA` del programa Python permite contrastar los resultados con `planilla_puestos_tamano.csv` y `planilla_reclasificacion.csv` de la Comisión de Informalidad. Es una ruta opcional para los cuadros ya agregados.

**Controles.** Los ajustes por cambio de tramo suman cero cada mes. Para los cinco tamaños y cinco años, los 25 cambios entre diciembres se concilian con `payrollTrends.json`. Esa otra serie usa la etiqueta de tamaño de la fuente. En julio de 2023, marzo, junio y agosto de 2024 hay diferencias de hasta 68 puestos por tramo entre esa etiqueta y el recuento de vínculos elegibles. Ninguno de esos meses es un cierre anual. En 2025 la planilla privada registró 2 374 046 puestos creados y 2 164 266 destruidos, con un saldo de 209 780 puestos.
