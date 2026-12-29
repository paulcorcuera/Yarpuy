# Replicar la planilla privada

La fuente es [PLAME-Peru-public](https://github.com/paulcorcuera/PLAME-Peru-public). Guarda ambos repositorios en la misma carpeta o define `YARPUY_SOURCES` como la carpeta que contiene el repositorio de datos. Desde la raíz de PLAME ejecuta **una** de las rutas de preparación. Para la edición 2020–2025 se necesitan los 72 meses.

~~~stata
do code/stata/0_master.do 202001 202512
~~~

~~~sh
python -m pip install -r requirements.txt
python code/python/0_master.py 202001 202512
~~~

En Yarpuy, cada lenguaje lee exclusivamente los archivos de su ruta, `output/stata/*.dta` u `output/python/*.csv`. La referencia temporal de la remuneración es el mes del puesto. [El calendario de Yarpuy](reference/README.md) determina el IPC y la RMV.

**Espacio en disco.** Los 72 originales ocupan 116,3 GB. Las bases intermedias ocupan otros 113,7 GB en Stata o 123,2 GB en Python. Si vas a comparar ambas rutas, puedes compartir los originales y necesitarás unos 353 GB en total, más espacio para los archivos temporales y los resultados de Yarpuy.

## Un primer cálculo

Para un ejercicio acotado, usa solo los tres originales de octubre a diciembre de 2024 en PLAME, con argumentos `202410 202412`. En la raíz de Yarpuy ejecuta el cálculo de exposición al aumento de enero de 2025.

~~~stata
do replication/stata/0_master.do exposure 2025 2025
~~~

~~~sh
python -m pip install -r replication/requirements.txt
python replication/python/0_master.py exposure 2025 2025
~~~

Los archivos `replication/work/stata/exposure.csv` y `replication/work/python/exposure.csv` guardan los resultados antes del redondeo. Si ejecutaste ambas rutas, puedes cotejar el ejercicio con `python replication/checks/compare.py --partial exposure`. Para una publicación hay que recalcular la serie completa.

## Indicadores y programas

Usa el nombre del tema después de `do replication/stata/0_master.do` o de `python replication/python/0_master.py`. Si omites los años, el maestro toma todo el intervalo disponible.

| Tema | Insumos | Cálculo | Código |
|---|---|---|---|
| `payroll` | Puestos de 2020 a 2025 | Puestos, medias, medianas, modalidades de contrato, nuevos contratos y transiciones | [Stata](stata/08_payroll.do) · [Python](python/08_payroll.py) |
| `contributions` | Puestos de 2024 y 2025 | Aportes simulados por tramo de RMV y cobertura de los regímenes | [Stata](stata/09_contributions.do) · [Python](python/09_contributions.py) |
| `exposure` | Enero a abril de 2022 y octubre a diciembre de 2024 | Brecha frente a la nueva RMV por empresa, tamaño, ubicación y sector | [Stata](stata/10_exposure.do) · [Python](python/10_exposure.py) |
| `gender` | Seis selecciones de febrero y 72 padrones | Brecha salarial, distribución entre empresas y continuidad de identificadores | [Stata](stata/11_gender.do) · [Python](python/11_gender.py) |
| `variance` | Seis selecciones y padrones de febrero | Descomposición de la varianza del logaritmo del pago real | [Stata](stata/11_variance.do) · [Python](python/11_variance.py) |
| `benchmark` | Puestos de PLAME y encuestas ENAHO y EPEN | Comparaciones del empleo por rama de actividad y ámbito geográfico | [Stata](stata/16_benchmark.do) · [Python](python/16_benchmark.py) |

**Puestos y contratos.** Los niveles cuentan puestos. Las remuneraciones excluyen pagos faltantes y se presentan en soles nominales y de diciembre de 2025. Las transiciones enlazan el puesto principal de una persona a doce meses y separan las salidas de la planilla de los destinos inciertos. Se aplican reservas a celdas pequeñas y a otras celdas que permitirían reconstruirlas por diferencia.

**Aportes y exposición.** Los aportes son simulaciones sobre remuneraciones positivas y regímenes declarados. Los cálculos usan céntimos para pagos y centésimas de céntimo para aportes. La exposición se mide antes de cada cambio de la RMV. En 2022 se comparan también los tres meses inmediatamente anteriores con el trimestre calendario anterior. El análisis de empresas admite una variante que excluye pagos de contratos a tiempo parcial.

## Nuevos contratos y total de puestos

El sexto hecho usa los 72 padrones mensuales de PLAME. Enero de 2020 sirve de referencia para febrero. Desde la raíz de Yarpuy ejecuta el programa de tu lenguaje.

~~~stata
do replication/stata/0_master.do payroll 2020 2025
~~~

~~~sh
python replication/python/0_master.py payroll 2020 2025
~~~

En `replication/work/stata/payroll.csv` o `replication/work/python/payroll.csv`, selecciona las filas con `group` igual a `contracts`. Hay cinco conteos por mes de febrero de 2020 a diciembre de 2025.

| Medida | Cálculo |
|---|---|
| Temporales entre los nuevos contratos | `100 × temporaryHires / hires` |
| Temporales en el total de puestos | `100 × temporaryJobs / jobs` |
| Nuevos contratos sin modalidad determinada | `undeterminedHires`, incluidos en el denominador |

Para identificar un nuevo contrato se compara cada vínculo trabajador–empresa con identificadores completos y únicos con los del mes anterior. Se incluyen reingresos y segundos empleos. Un cambio de modalidad sin interrupción mantiene el vínculo. El total de puestos incluye los nuevos contratos. Ambas proporciones cuentan las nueve modalidades temporales del D. Leg. 728 en el numerador y todas las modalidades en el denominador.

El porcentaje anual divide las sumas de los doce meses. En 2025 se obtienen 3 632 130 contratos temporales entre 4 481 529 nuevos contratos (81,0 %). Las separaciones se deducen de la variación de puestos. En diciembre hubo 310 878 nuevos contratos y 45 708 puestos menos que en noviembre, lo que implica 356 586 separaciones.

Los programas del visor en [Stata](stata/18_browser.do) y [Python](python/18_browser.py) reproducen los porcentajes y las diferencias del artículo. Si ejecutaste ambas rutas, estos comandos cotejan la planilla completa, generan el JSON desde Python y lo contrastan con el archivo publicado.

~~~sh
python replication/checks/compare.py payroll
python replication/publish/export_json.py payrollContracts
python replication/checks/dashboard.py payrollContracts.json
~~~

## Modelos de trabajador y empresa

La [preparación en Stata](stata/11_panel.do) y la [preparación en Python](python/february_panel.py) seleccionan el empleador con mayor pago anual y después exigen pago positivo en febrero en esa empresa. Se usa el pago de febrero en soles de junio de 2026. El código de trabajador publicado por el MTPE se interpreta como estable entre meses y empresas. La continuidad de los atributos conocidos es una comprobación de esa hipótesis.

### Reproducir la descomposición de varianza con Stata

La ruta de referencia para `variance.json` requiere **Stata 17 o posterior** con el JDK incluido. Instala `fereg` para los efectos fijos y `fevc` para la corrección KSS y sus errores de simulación. Las versiones utilizadas son 0.5.0 y 0.6.0, respectivamente. Comprueba las versiones con `which` y conserva el registro de la sesión. Estos comandos se instalan una sola vez.

~~~stata
ssc install fereg
net install fevc, from("https://raw.githubusercontent.com/johannes-schmieder/fevc/v0.6.0")
which fereg
which fevc
~~~

Primero genera los 72 padrones mensuales y las seis selecciones de febrero en PLAME. Después, desde la raíz de Yarpuy, ejecuta el modelo. Para probar solo un par de febreros usa `2020 2021` en lugar de `2020 2025`. La corrida completa produce los cinco pares consecutivos y la estimación conjunta de seis años.

~~~stata
do replication/stata/0_master.do variance 2020 2025
import delimited "replication/work/stata/variance.csv", clear asdouble stringcols(1/5)
isid period region area group metric
assert _N == 432
list group metric estimate if period=="2020-2025" & group=="fits.kss", noobs
~~~

La columna `group` identifica la muestra o el método. Compara `fits.largest` en la mayor red conectada con `fits.plugin`, `fits.ho` y `fits.kss` en la red que admite la exclusión de vínculos. Las filas `mcse` miden la incertidumbre de la simulación.

El cuadro II presenta los componentes en niveles, como en [Kline, Saggio y Sølvsten (2020, sección 9.2)](https://eml.berkeley.edu/~pkline/papers/KSS2020.pdf#page=26). Para calcular la varianza explicada (`total`), suma `worker`, `firm` y `sorting`. Este último término equivale al doble de la covarianza del cuadro II y conserva su signo.

Para reproducir los porcentajes del visor y del CSV, divide cada componente entre `adjusted` y multiplica por 100. El denominador es la varianza del logaritmo del pago tras descontar el efecto del año en la misma red y período. El cuadro I muestra la varianza antes de ese ajuste. Los tres aportes suman `100 × r2`, donde `r2 = total / adjusted`. La parte sin explicar es `100 × (1 − r2)`.

### Comprobación en Python

Con las bases de Python preparadas, ejecuta `python replication/python/0_master.py variance 2020 2025`. Después de terminar ambos cálculos, `python replication/checks/compare.py variance` verifica las 432 filas antes de redondear. El comando `python replication/publish/export_json.py variance` crea una copia de prueba en `replication/work/candidate/variance.json`. La publicación exige la comparación de la edición completa.

**Instalación en Python.** Se usa `g++` con C++17 y OpenMP. En Windows de 64 bits el maestro prepara [un compilador portátil](python/compiler.py) si hace falta. Para KSS, [la interfaz de Python](python/fevc.py) obtiene el motor Rust de [fevc 0.6.0](https://github.com/johannes-schmieder/fevc/tree/v0.6.0) y verifica su SHA-256. Si ya tienes la biblioteca oficial para tu plataforma, puedes indicar el archivo mediante `YARPUY_FEVC`. Consulta [su licencia](python/FEVC-LICENSE.txt). Python no requiere una instalación de Stata.

**Brechas por sexo.** Se estiman efectos de persona y de empresa por sexo, para grupos de edad de 20 a 64 años, con indicadores de año y edad interactuados con la escolaridad inicial. La comparación principal utiliza empresas con al menos cinco trabajadores móviles de cada sexo. Las variantes cambian el soporte común, el período, el pago mínimo y la ponderación. Una partición de trabajadores con semilla 24122026 permite estimar en una mitad y evaluar en la otra.

**Varianza.** Se estiman cinco pares de febreros consecutivos y el panel de seis años. Cada ruta reconstruye la red, distingue la mayor componente de la muestra apta para excluir vínculos y ajusta efectos de persona, empresa y año. Se presentan los momentos directos en ambas muestras y dos correcciones en la segunda.

- La corrección homocedástica (HO) usa 1 024 proyecciones por par y 256 para el panel completo, con semilla inicial 24102026. Se usan 384 proyecciones adicionales para seleccionar candidatos al máximo apalancamiento y se resuelve el sistema para los candidatos. Los cálculos independientes están en [Java para Stata](stata/Projection.java) y [C++ para Python](python/akm_projection.cpp).
- La corrección de Kline, Saggio y Sølvsten (KSS) usa el mismo motor numérico Rust en ambos lenguajes. Cada ruta prepara sus propios datos y controles. Stata llama al comando `fevc` y Python invoca la biblioteca mediante su interfaz C. Se usan bloques de trabajador y empresa para quienes cambian de empleador, ambos componentes para quienes permanecen, efecto de año fijo, 200 proyecciones, semilla 24102026 y 12 hilos. El motor admite 9 GiB por par y 32 GiB para el panel completo, además de la memoria de los datos y del programa anfitrión. Los errores de simulación miden precisión numérica.

## Pruebas y alcance

Desde Yarpuy, con las dependencias anteriores, ejecuta las dos pruebas sobre datos ficticios. Omite `--stata` y su argumento para ejercitar solo Python. Si los paquetes de Stata están en un directorio aparte, `test_models.py` admite `--ado RUTA`.

~~~sh
python replication/tests/test_payroll.py --stata "RUTA_AL_EJECUTABLE_DE_STATA"
python replication/tests/test_models.py --stata "RUTA_AL_EJECUTABLE_DE_STATA"
~~~

La segunda prueba incluye 4 800 trayectorias, una clave duplicada fuera del panel y 360 empresas en las estimaciones. Contrasta las 178 celdas de brechas y las 432 de varianza, incluidos los errores numéricos. Solo [el exportador de Python](publish/payroll.py) prepara los objetos del tablero a partir de resultados agregados.

### Qué se verificó con datos reales

Se reconstruyeron los 72 meses de enero de 2020 a diciembre de 2025 desde los CSV originales del [catálogo del MTPE en Datos Abiertos](https://www.datosabiertos.gob.pe/dataset/puestos-de-trabajo-registrados-en-el-sector-formal-asalariado-privado-periodo-primer-0). Las 72 URL únicas coincidieron con el [inventario de PLAME](https://github.com/paulcorcuera/PLAME-Peru-public/blob/904334e55c1dc2a9fe4035cd462357a259291d2e/spec/sources.csv). El catálogo enumera dos veces la misma URL de agosto de 2024. Se usa una sola vez. Para esta corrida se tomaron copias locales de los originales y se verificó su SHA-256 contra el inventario antes de procesarlas.

El [cotejo por archivo](../releases/plame-inputs.json) abarca 279 637 571 puestos mensuales y 245 530 730 pagos declarados. Los 72 padrones y las seis bases de selección de febrero coincidieron en claves, filas, categorías, marcas y montos. La mayor diferencia monetaria fue cero. En las bases de febrero se conserva la unión de las selecciones mensual y anual. Los modelos usan el indicador `primero_anual`.

Para repetir el cotejo ejecuta `python tests/comparar.py` desde PLAME. El [ensayo histórico con archivos ya preparados](../releases/plame-archive.json) se conserva por separado. En la reconstrucción completa cada lenguaje determina los empleadores principales a partir de los originales.

### Comparación de Stata y Python

Los 228 820 resultados de los seis temas coincidieron dentro de las [tolerancias](spec/tolerances.csv). El [informe del cotejo](../releases/plame.json) contiene las huellas de las tablas, las diferencias por columna y el detalle de KSS por período. La última columna de este cuadro mide la mayor diferencia absoluta en `estimate`, antes de redondear.

| Tema | Filas | Diferencia máxima |
|---|---:|---:|
| Puestos, contratos y transiciones | 44 833 | 3,76 × 10⁻⁹ |
| Aportes | 1 144 | 0 |
| Exposición a la RMV | 181 223 | 3,29 × 10⁻¹⁰ |
| Comparaciones sectoriales | 1 010 | 5,17 × 10⁻⁹ |
| Brechas por sexo | 178 | 3,11 × 10⁻¹¹ |
| Varianza | 432 | 2,69 × 10⁻¹¹ |

En KSS la mayor diferencia fue 4,88 × 10⁻¹³. La referencia es Stata. El cotejo comprueba que las dos preparaciones de datos y las llamadas a `fevc` dan el mismo resultado dentro de la precisión numérica. Ambas usan el mismo motor para KSS.

### Corrección de los modelos de febrero

La [edición 70b65c1](https://github.com/paulcorcuera/Yarpuy/tree/70b65c1/public) conservaba los dos JSON de la [edición 83316a9](../releases/83316a9.json). El cotejo entre lenguajes ya usaba la regla corregida. La opción de publicar solo los cuadros añadidos seguía copiando los modelos anteriores. Ahora [el constructor de la edición](publish/edition.py) toma ambos modelos de las tablas cotejadas y conserva las demás series históricas.

**Qué cambió en la muestra.** La selección antigua sumaba en doble precisión los pagos nominales de cada empresa. Dos totales monetarios iguales podían diferir en sus últimos dígitos binarios según el orden de suma. En ese caso se imponía el total numérico mayor antes de aplicar el desempate por código de empresa.

La revisión [904334e de PLAME](https://github.com/paulcorcuera/PLAME-Peru-public/tree/904334e55c1dc2a9fe4035cd462357a259291d2e/code) suma unidades enteras de una millonésima de sol. Compiten todas las empresas con pago anual positivo. Ante un empate, se elige el código menor en orden textual. Solo después se exige un pago positivo de febrero en esa empresa. Si falta, se excluye la observación de ese año aunque otra empresa haya pagado en febrero.

| Año | Observaciones anteriores | Observaciones corregidas | Cambios de empresa | Altas | Bajas |
|---|---:|---:|---:|---:|---:|
| 2021 | 2 598 382 | 2 598 383 | 1 | 1 | 0 |
| 2022 | 2 925 709 | 2 925 708 | 3 | 0 | 1 |
| Seis febreros, 2020–2025 | 18 038 251 | 18 038 251 | 4 | 1 | 1 |

El control anterior comparaba la suma histórica de Stata con otra suma en doble precisión en orden calendario. Detectó los cuatro cambios de empresa y omitió el alta y la baja. El cotejo con los decimales de los 24 CSV originales de 2021 y 2022 confirma seis empates exactos. En los seis casos el resultado decimal coincide con la regla de millonésimas. Se verificó que distintos órdenes de suma en doble precisión permiten las elecciones anteriores. El orden interno exacto de aquella ejecución de Stata no quedó registrado.

Los 18 038 250 registros trabajador–año comunes tienen el mismo pago de febrero en ambas versiones. Cambiar la empresa puede alterar las características del puesto, la movilidad y las conexiones que permiten identificar los efectos. La selección alternativa por el pago más alto del mes sigue idéntica.

**Brecha por sexo.** Con los mismos padrones y código, sustituir solo los selectores anuales reproduce los 29 campos que diferían en el visor. Son 15 resultados de los modelos, ocho valores de los deciles, tres recuentos de cobertura y tres diagnósticos de la partición aleatoria. Los 16 indicadores de continuidad mensual y anual, calculados aparte, coinciden y se mantuvieron fijos en esta prueba.

| Referencia de 19 384 empresas | Anterior | Corregida |
|---|---:|---:|
| Pagos | 10 507 235 | 10 507 236 |
| Brecha en puntos logarítmicos | 0,184833591 | 0,184833445 |
| Asignación entre empresas | 0,064065737 | 0,064065097 |
| Resto | 0,120767854 | 0,120768348 |

La asignación representa el 34,7 % de la brecha en ambas versiones al redondear. El diagnóstico de muestra dividida cambia más. [La numeración por primera aparición](python/february_panel.py) cambia de posición a 237 099 personas. Con la misma [semilla 24122026](python/worker_effects.py), 118 260 de 5 616 868 trabajadores quedan en la otra mitad. El soporte común del diagnóstico pasa de 17 919 a 17 922 empresas. La estimación principal usa la muestra completa.

**Varianza.** El [comparador del visor](checks/dashboard.py) encontró 103 campos fuera de la tolerancia original. Por tipo son 44 estadísticas de las muestras, 13 estimaciones directas en la red mayor, ocho en la de exclusión, nueve de HO, 21 de KSS y ocho errores de Monte Carlo. La fracción de la empresa se calcula como 100 veces el componente de empresa de KSS dividido por la varianza del logaritmo del pago ajustado por año en la red de exclusión.

| Febreros | Campos distintos | Pagos en la red de exclusión, antes → ahora | Fracción de empresa, antes → ahora |
|---|---:|---:|---:|
| 2020–2021 | 12 | 2 383 458 → 2 383 458 | 8,3183 % → 8,3183 % |
| 2021–2022 | 37 | 2 324 406 → 2 324 386 | 7,5462 % → 7,5613 % |
| 2022–2023 | 43 | 2 593 312 → 2 593 314 | 7,0426 % → 7,0366 % |
| 2023–2024 y 2024–2025 | 0 | Sin cambios | Sin cambios |
| 2020–2025 agrupado | 11 | 13 377 802 → 13 377 802 | 12,9953 % → 12,9921 % |

En 2020–2021 cambia la red mayor pero se conserva la de exclusión. En el panel agrupado, el número de pagos retenidos coincide y hay un trabajador móvil menos. La matriz de vínculos cambia incluso cuando el recuento total permanece fijo. Las proyecciones de KSS se aplican a esa matriz con la misma semilla, número de proyecciones y motor. Los cambios pequeños en los componentes deben leerse junto con los errores de simulación.

**Control con la muestra anterior.** Se aplicó el código actual a la selección anterior para la brecha y al panel anterior para la varianza. Se reprodujeron los 29 y 103 campos identificados, respectivamente, incluidos los errores de simulación afectados. La diferencia absoluta máxima frente a los valores publicados anteriormente fue de 6,44 × 10⁻¹⁴ para esos campos de brecha y 2,71 × 10⁻¹¹ para los de varianza. Con la selección corregida, los dos JSON coinciden con los cuadros de Python y de Stata dentro de las tolerancias del visor.

### Repetir el cotejo

Con los 72 padrones y los seis selectores preparados según las instrucciones iniciales, ejecuta en Stata los dos temas y luego sus equivalentes en Python. El directorio de trabajo es la raíz de Yarpuy.

~~~stata
do replication/stata/0_master.do gender 2020 2025
do replication/stata/0_master.do variance 2020 2025
~~~

~~~sh
python replication/python/0_master.py gender 2020 2025
python replication/python/0_master.py variance 2020 2025
python replication/checks/compare.py gender variance
python replication/publish/export_json.py gender variance
python replication/checks/dashboard.py gender.json variance.json
~~~

El resultado esperado es cero diferencias en ambos archivos, con las tolerancias originales. [Los resultados de referencia](../releases/plame.json) incluyen las huellas de las 178 y 432 celdas de cada lenguaje. Para generar el sitio completo sigue la [guía de edición](README.md).

Para contrastar las versiones con los mismos padrones, se puede usar una copia local aislada de la salida de Stata y cambiar únicamente los seis archivos de selección anual. [El lector de febrero](stata/11_panel.do) cruza cada selección con el mismo padrón mensual por persona y empresa. Se mantienen fijos los controles, el deflactor, los criterios de red y las semillas. Compara los resultados con [los JSON anteriores](https://github.com/paulcorcuera/Yarpuy/tree/70b65c1/public) y los corregidos mediante `differences` de [dashboard.py](checks/dashboard.py). El ejercicio histórico no se usa para construir la edición.

El diagnóstico histórico es opcional. Requiere los seis archivos originales `febrero_AAAA.dta` de la ejecución anterior. [El verificador](checks/payroll_ties.py) valida su huella conjunta, compara los dos selectores en los seis años, verifica las huellas de los CSV de los años afectados y reconstruye las sumas con aritmética decimal. Solo informa recuentos por año. Los archivos históricos no son necesarios para estimar ni publicar los resultados corregidos.

~~~sh
python replication/checks/payroll_ties.py RUTA_SELECTORES_HISTORICOS RUTA_PLAME_PERU_PUBLIC
~~~
