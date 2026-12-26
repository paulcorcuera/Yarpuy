# Ingresos laborales netos de la ocupación principal

## Qué se compara

La distribución de ingresos de Yarpuy usa el módulo 500 de la [ENAHO del INEI](https://proyectos.inei.gob.pe/microdatos/). Para los asalariados formales e informales permite elegir entre los ingresos laborales brutos y los ingresos laborales netos de la ocupación principal. El [diccionario de la ENAHO de 2024](https://proyectos.inei.gob.pe/iinei/srienaho/Descarga/DocumentosMetodologicos/2024-55/20_Diccionario_2024.pdf#page=223) y el de 2025, página 180, detallan las preguntas P523 y P524. El cuestionario denomina «ingreso líquido» al monto neto.

| Campo | Concepto |
| --- | --- |
| P523 | Frecuencia de pago |
| P524A1 | Ingreso total del período, incluidas horas extra, bonificaciones y comisiones |
| P524B1 | Descuentos de ley |
| P524C1 | Impuestos |
| P524D1 | Otros descuentos |
| P524E1 | Ingreso líquido del período |

El líquido incluye el efecto de los otros descuentos. La distancia entre el bruto y el líquido, por tanto, no mide la carga tributaria. Para expresar los pagos en soles mensuales se aplican los mismos factores a ambos montos. Los pagos diarios se multiplican por 260/12, los semanales por 52/12 y los quincenales por 2. El pago mensual se conserva.

Para los trabajadores por cuenta propia y empleadores, la serie de ingreso laboral ya recoge la ganancia neta declarada en P530A. Se mantiene la misma serie en las dos vistas. El [módulo del negocio](NEGOCIOS.md) permite comparar por separado las ventas con la ganancia calculada en E25T3. Las ventas incluyen recursos que el titular destina a cubrir costos. Además, la cobertura de ENAHO.04 es más acotada que la del módulo de empleo.

## Muestra y controles

Se conserva el padrón laboral anual de residentes de 14 años o más, la clasificación de la ocupación principal y el peso `fac500a` de ENAHO-Peru. Se enlaza cada registro con el módulo 500 por conglomerado, vivienda, hogar y persona. Se comprueban el mes y el ingreso bruto mensual del padrón. Cuando los dos montos son válidos se verifica que el líquido no exceda el bruto.

Cada distribución usa las respuestas positivas a la pregunta correspondiente. Se excluyen los faltantes, el indicador de desconocimiento P524E2 igual a 1 y los importes fuera del rango de 0 a 99 998 soles por período empleado para el bruto. El ingreso líquido procede de P524E1 incluso si falta el bruto o la resta de los descuentos arroja otra cifra. No se imputa el líquido cuando falta.

En 2013–2025 hay 326 077 observaciones de asalariados en estos dos grupos. Se registran 320 129 respuestas positivas para cada concepto, con 47 personas que solo tienen líquido y otras 47 que solo tienen bruto. En 1 155 casos el líquido difiere del resultado de restar P524B1, P524C1 y P524D1 a P524A1. En 2025, de 24 644 asalariados, 24 222 tienen bruto positivo y 24 219 tienen líquido positivo. Las diferencias entre percentiles de dos distribuciones no estiman el descuento individual de un trabajador.

## Estimación

Los cuadros cubren el país y los 25 departamentos, incluido el Callao, para el ámbito total y el urbano. Se ofrecen cortes de 15 a 29 años y de 30 años a más. Las personas de 14 años solo se incluyen en el total. El denominador de las curvas es la población expandida con respuesta positiva. La población del grupo (`workers`) incluye también a quienes carecen de un monto positivo. Los perfiles sociodemográficos se consultan una sola vez en `earnings.json`.

Los dos programas reutilizan las rutinas de `04_earnings` para medias, medianas, densidades, colas y distribución acumulada en múltiplos de la RMV. Los IPC nacional y de Lima expresan los importes a precios de diciembre de 2025. Se usa el mes anterior a la entrevista. La RMV sirve como referencia de escala. Una remuneración líquida inferior a la RMV no demuestra incumplimiento de la norma.

Se conservan los umbrales de publicación de 30 observaciones, 10 conglomerados y tamaño efectivo de 20, tanto para el grupo como para las respuestas positivas. Los errores estándar de las medias y de la proporción inferior a una RMV respetan estratos y conglomerados. Las curvas se calculan con núcleo gaussiano y reflexión en cero. El ancho de banda es S/ 150 o 0,15 RMV según la escala. Las observaciones por encima del límite del gráfico cuentan en la normalización.

## Reproducción

Se necesitan los padrones para Python y Stata de [la guía de réplica](README.md) y los archivos originales `enaho01a-AAAA-500.dta`. `YARPUY_SOURCES` indica el directorio que contiene ENAHO-Peru. Para este módulo coloca cada archivo directamente en la carpeta de su año (`raw_AAAA` o `AAAA`). Define `YARPUY_ENAHO500` como la carpeta que contiene esos directorios anuales. Si se omite, se busca en `ENAHO_RAW`, la subcarpeta `ENAHO` de `PERU_DATABASES` o, por defecto, `ENAHO-Peru/data/raw`, en ese orden.

```text
python replication/python/0_master.py netEarnings 2013 2025
do replication/stata/0_master.do netEarnings 2013 2025
python replication/checks/compare.py netEarnings
python replication/publish/export_json.py netEarnings
```
