# Empleo y movilidad laboral

Desde la raíz de Yarpuy, ejecute por ejemplo
`python replication/python/0_master.py trends 2022 2025` en una terminal
o `do replication/stata/0_master.do trends 2022 2025` en Stata.
Para cambiar de cálculo sustituya el tema y los dos años de la tabla.

| Tema | Años del comando | Fuentes | Resultado |
| --- | --- | --- | --- |
| `trends` | 2022–2025 | EPEN anual e IPC | Tendencias y atlas territorial |
| `underemployment` | 2022–2024 | EPEN con anexos de subempleo e IMR | Niveles de empleo |
| `employment` | 2022–2025 | EPEN anual y segundo trimestre de 2026 | Tasas de empleo y composición |
| `mobility` | 2008–2025 | ENAHO desde 2007 y EPEN desde 2022, con sus paneles | Transiciones y perfiles |
| `piura` | 2025 | ENAHO 2022–2024 y EPEN 2024–2025 | Destinos de asalariados informales en Piura |

## Tasas, medias e intervalos

Las tasas nacionales usan residentes de 14 años o más con condición de
actividad conocida. La EPEN presenta Lima y Callao juntos bajo el código 15.
El dominio 00 es el Perú. La estimación de cada subgrupo conserva los
estratos y conglomerados del archivo completo, incluidas las unidades sin
observaciones en ese dominio.

Las tendencias trimestrales se calculan con el factor anual y el trimestre
de entrevista. Solo se difunden tasas y medias para esos trimestres.
La observación 2026T2 de la portada usa el archivo trimestral y su propio
factor. Las series de ingresos reales usan el IPC del mes previo a la
entrevista y soles de diciembre de 2025. Para cada concepto se calcula la
media entre quienes reportan un monto positivo.

El atlas y las tendencias presentan la estimación, los límites del intervalo
de confianza del 95 %, la población expandida de la base anual y una marca
de precisión. Con menos de 30 casos se omite la estimación. Se marca como
referencial si hay menos de 100 casos, menos de 30 unidades primarias o un
error estándar superior al 15 % del valor absoluto de la estimación. Por
edad también se marcan intervalos que se reducen a un punto al redondear.
El mapa conserva la geometría de la edición publicada en
`reference/epen_shapes.json`. Las cifras de 2024 mantienen la precisión
del atlas original.

El subempleo se obtiene del anexo oficial del INEI incorporado en
[EPEN-Peru](https://github.com/paulcorcuera/EPEN-Peru). Se mide primero
sobre la población económicamente activa y luego sobre los ocupados de
cada condición de formalidad. También se marca toda celda sin casos
positivos. Si faltan los anexos, este tema se detiene.

## Pares anuales

El año del comando de movilidad corresponde a la **segunda entrevista**.
El archivo de resultados identifica el período con el año de origen. ENAHO
usa el factor longitudinal del par y compara tres ventanas de entrevista
(olas completas, mismo mes y mismo trimestre). EPEN usa la primera entrevista
por persona en el año de origen y el factor de esa visita. En los tres
paneles de EPEN la coincidencia por trimestre implica también el mismo mes.
El visor presenta esa matriz en ambas ventanas.

Cada fila de transición reparte el peso de un estado de origen entre seis
destinos. Se exige un mínimo de 100 observaciones, 30 conglomerados y
50 casos efectivos, calculados como el cuadrado de la suma de pesos
dividido entre la suma de sus cuadrados. Las celdas con uno a cuatro casos
se agrupan. Si la agrupación permite deducir una celda pequeña, se incluye
el menor destino adicional con al menos cinco casos. Se señalan los
destinos visibles con menos de 20 casos.

Los perfiles comparan a quienes cambian de formalidad entre 2024 y 2025
con quienes permanecen en su categoría. Se muestra la mediana ponderada
del ingreso positivo inicial, medias de características y diferencias
de logaritmos de ingresos antes y después de ajustar por escolaridad,
experiencia potencial, horas y características observables del grupo.
ENAHO añade antigüedad. El ajuste incluye términos cuadráticos para
experiencia y antigüedad y agrupa los errores por conglomerado inicial.

## La ficha histórica de Piura

La ficha sigue a asalariados informales residentes en Piura según su
entrevista inicial. Usa el factor transversal inicial de cada encuesta.
Para repetir el ejercicio histórico, conserve dos archivos originales que
las descargas completas dejan en los repositorios de datos.

- ENAHO usa las llaves del módulo 200 de la edición **2020–2024** para
  enlazar 2022 con 2023 y 2023 con 2024. La edición posterior cambia la
  muestra. El programa busca `enaho01-2020-2024-200-panel.dta` dentro de
  `ENAHO-Peru/data/raw/panel/` o en el directorio que indique
  `ENAHO_PANEL`. Las demás variables vienen de los archivos anuales.
- EPEN cuenta visitas separadas por doce meses y permite observaciones
  repetidas de una persona. La base de origen es `entrevistas_2024`.
  Para el destino se lee el DTA de `EPEN-Peru/data/raw/2025/` porque
  nueve visitas de destino carecen de factor propio. El cálculo comprende
  799 pares de entrevistas de 660 personas.

Solo se exportan porcentajes, denominadores y marcas de celdas publicadas.
Los identificadores y visitas permanecen en el equipo local.

## Descomposición de brechas de ingreso en 2025

Los temas `surveyGaps` y `surveyControls` se ejecutan con los años
`2025 2025`. Solo se necesitan los archivos de personas o entrevistas
de ese año. La primera comparación usa el ingreso nominal positivo de la
ocupación principal de la EPEN. Se contrastan empleo formal e informal,
hombres y mujeres y asalariados formales e informales. Los regresores
incluyen edad y edad al cuadrado, educación, sexo cuando corresponde,
área urbana, departamento y mes. La segunda especificación agrega sector.

En `surveyGaps` se descomponen la media del logaritmo del ingreso, las
distancias entre los percentiles 10, 50 y 90 y el Gini. El método estándar
usa coeficientes comunes. El método con reponderación estima las
probabilidades de pertenencia mediante un logit y repondera el primer
grupo hacia el segundo. Los cálculos conservan los términos de error.
Los diagnósticos miden la masa en los percentiles, el balance después de
reponderar y el cambio en las contribuciones al variar el ancho de banda
o suavizar la distribución. Se reservan las descomposiciones con cambios
de signo sustanciales o una variación máxima superior a 0,10.

En `surveyControls` se compara el resultado de la media con el de una
muestra común que permite incorporar horas y experiencia potencial. En
ENAHO se miden las remuneraciones monetarias de asalariados y se añade
antigüedad. Las diferencias entre especificaciones se calculan dentro
de cada réplica.

### Entorno y réplicas

Python usa NumPy y pandas. Stata prepara las matrices de trabajo, llama
mediante Java a los auxiliares C++ de `replication/stata/` y valida la
tabla resultante. Estos dos temas en Stata requieren un compilador
`g++` de 64 bits con C++17, hilos y enteros de 128 bits. La prueba se
realizó con MinGW-w64 GCC 13.2. En Windows x64 se prepara automáticamente una copia portátil verificada. Para usar otro compilador, define `CXX` con su ruta al iniciar Stata.
La opción `YARPUY_WORKERS` ajusta el número de tareas paralelas.

Se reutilizan las mismas 499 extracciones Rao–Wu para todas las
especificaciones de cada encuesta. Las UPM se ordenan dentro de estratos
antes de seleccionar las muestras de ingreso. Cada estrato de tamaño m
aporta m−1 extracciones con reposición, con multiplicidad reescalada por
m/(m−1). Se vuelven a estimar las regresiones, las densidades y los
percentiles en cada réplica. La columna `n` indica 499 en estos ajustes.
La cobertura de personas se informa por separado en las filas `sample`,
`full` y `common`.

Los estados iniciales de PCG64 en `reference/rao_wu.csv` se generan
con `numpy.random.default_rng([24122026, r])` para cada réplica r de
0 a 498. Contienen exclusivamente los estados y los incrementos del
generador. La función `seed_table()` en `python/survey_sample.py`
reproduce la tabla para contrastar los números aleatorios usados por
ambas implementaciones.
