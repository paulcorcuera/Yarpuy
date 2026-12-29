# Replicar Yarpuy

Elige una ruta y usa ese lenguaje desde los archivos originales hasta los cuadros. Para consultar un resultado basta una ruta. Los mantenedores ejecutan las dos para verificar una edición. La [matriz de cobertura](spec/coverage.csv) distingue los cuadros cotejados en todo el período (`paired`), las pruebas parciales (`sampled`), las pruebas con datos ficticios (`synthetic`), los borradores (`draft`), la cartografía (`geometry`) y los resultados aún pendientes (`pending`).

## Primer ejercicio con la ENAHO de 2025

Coloca [Yarpuy](https://github.com/paulcorcuera/Yarpuy) y [ENAHO-Peru](https://github.com/paulcorcuera/ENAHO-Peru) uno al lado del otro. Puedes descargar los ZIP de código de GitHub y quitar el sufijo `-main` de las carpetas. Para usar otra ubicación, define `YARPUY_SOURCES` como la carpeta que contiene los tres repositorios de datos. Stata también acepta esa carpeta como cuarto argumento.

### Stata

Desde la raíz de ENAHO-Peru, en una sesión nueva de Stata 17 o posterior, ejecuta

~~~stata
do master.do 2025 2025
cd "../Yarpuy"
do replication/stata/0_master.do poverty 2025 2025
import delimited "replication/work/stata/poverty.csv", clear asdouble stringcols(2)
list metric n num den estimate se if region=="00" & area=="total" & group=="informal" & inlist(metric,"poorRate","poorMix")
~~~

En Windows de 64 bits, el descargador prepara una copia portátil de Python en `.tools/` y verifica su SHA-256. En otros sistemas requiere `python3` o la ruta del intérprete en `YARPUY_PYTHON`. Este auxiliar solo descarga, comprueba y extrae los originales. Stata construye su propia base `output/stata/personas_2025.dta` y estima los resultados sin llamar a la ruta estadística de Python.

### Python

Desde la raíz de ENAHO-Peru, con Python 3.12 y un entorno virtual activado, ejecuta

~~~sh
python -m pip install -r requirements.txt
python master.py 2025 2025
cd ../Yarpuy
python -m pip install -r replication/requirements.txt
python replication/python/0_master.py poverty 2025 2025
~~~

La entrada es `output/python/personas_2025.csv`. Abre `replication/work/python/poverty.csv` y selecciona `00`, `total` e `informal` en las columnas `region`, `area` y `group`. Conserva los ceros de los códigos al leer los CSV.

### Interpretación

Se seleccionan residentes ocupados de 14 años o más con factor de expansión de empleo válido. La condición de pobreza corresponde al hogar. La formalidad se refiere al empleo principal.

| Indicador | Denominador expandido | Estimación | Error estándar en puntos porcentuales |
|---|---:|---:|---:|
| `poorMix`, proporción de informales entre ocupados en pobreza | 3 912 828,13 | 88,378394 % | 0,630173 |
| `poorRate`, proporción en pobreza entre ocupados informales | 13 334 218,38 | 25,933988 % | 0,518096 |

El numerador es el mismo en ambas filas, 3 458 094,66 personas expandidas. Las columnas `n`, `num` y `den` distinguen el tamaño muestral de los totales expandidos. `estimate` contiene el resultado, `se` el error estándar y `lower` y `upper` los límites del intervalo. `flag` identifica resultados referenciales o reservados según el indicador. Un campo vacío no equivale a cero.

Para comparar el ejercicio tras ejecutar las dos rutas, usa `python replication/checks/compare.py --partial poverty`. La opción parcial permite explorar un año. Para validar toda la serie repite la preparación y el cálculo de 2013 a 2025 y omite `--partial`.


## Preparar las fuentes para la edición completa

Usa las [revisiones de referencia](spec/sources.csv) de los tres repositorios. Cada comando se ejecuta en la raíz del repositorio de la primera columna. Con Python instala primero los paquetes de su `requirements.txt`. La ejecución completa de la planilla requiere 116,29 GB solo para los originales, más espacio para temporales y resultados. Las encuestas admiten intervalos anuales. El ejemplo inicial permite comprobar el entorno antes de reservar espacio para la planilla.

| Repositorio | Stata | Python |
|---|---|---|
| [ENAHO-Peru](https://github.com/paulcorcuera/ENAHO-Peru) | `do master.do 2007 2025` | `python master.py 2007 2025` |
| ENAHO, vivienda e índices para el IMR | `do master.do 2025 2025 fetch quarterly` | `python master.py 2025 2025 --target quarterly` |
| [EPEN-Peru](https://github.com/paulcorcuera/EPEN-Peru) | `do code/stata/master.do 2022 2026` | `python code/python/master.py 2022 2026` |
| [PLAME-Peru-public](https://github.com/paulcorcuera/PLAME-Peru-public) | `do code/stata/0_master.do 202001 202512` | `python code/python/0_master.py 202001 202512` |

Los anexos de subempleo de la EPEN de 2022 a 2024 se solicitan al INEI. Los [nombres y las ubicaciones](https://github.com/paulcorcuera/EPEN-Peru#incorporar-subempleo-e-ingreso-m%C3%ADnimo-referencial) están en el repositorio de la encuesta. Mientras se obtienen puedes usar `do code/stata/master.do 2022 2026 descargar base` o `python code/python/master.py 2022 2026 --no-imr` y calcular los temas que no dependen del anexo. Conserva los archivos originales para reproducir los enlaces de Piura.

## Calcular en Yarpuy

Desde la raíz de Yarpuy ejecuta `do replication/stata/0_master.do` o `python replication/python/0_master.py`. Ambos maestros permiten seleccionar un tema y un intervalo. El modo `surveys` ejecuta los temas de encuestas sin necesitar la planilla. El modo `all` incluye también los temas de planilla implementados. Consulta los archivos [Stata](stata/0_master.do) y [Python](python/0_master.py) para ver las fechas y el orden de ejecución.

| Tema | Qué buscar |
|---|---|
| `prices` y `growth` | [IPC, RMV y fechas de referencia](reference/README.md) y percentiles del ingreso de todos los empleos |
| `poverty`, `history`, `trends`, `employment` y `jointLima` | Tasas y totales laborales por encuesta y dominio, incluida la unión de Lima y Callao |
| `earnings`, `market`, `deciles`, `profiles` y `incomeGroups` | Perfiles de trabajadores, horas y distribución de ingresos |
| `underemployment`, `mobility` y `piura` | Clasificación oficial y enlaces entre años. En movilidad el año identifica el destino |
| `workerTransitions` y `workerEvents` | [Perfil inicial y estudios de eventos del ingreso mensual](WORKER_TRANSITIONS.md) en paneles de ENAHO y EPEN. Se indica el año de destino |
| `surveyContributions` | Aportes sobre la masa salarial privada de la ENAHO |
| `pensions` | [Obligación y aportes a pensiones por categoría ocupacional](PENSIONS.md), ENAHO 2013–2025 |
| `imr`, `hours` e `informality` | Umbrales del IMR, salarios por jornada e informalidad trimestral con ajuste X-13 |
| `surveyBreakdown`, `surveyGaps` y `surveyControls` | Empleo en servicios, brechas salariales y controles con 499 réplicas |
| `payroll`, `contributions` y `exposure` | Puestos, altas, transiciones, aportes y exposición a cambios de RMV |
| `salariedSize` | [Empleo asalariado informal por tamaño](SALARIED_SIZE.md), EPEN y ENAHO |
| `payrollCreation` | [Creación y destrucción de puestos por tamaño](payrollCreation.md), incluidos ajustes por reclasificación |
| `businesses` | [Ventas, ganancias y personal de negocios independientes](NEGOCIOS.md), módulo ENAHO.04 |
| `netEarnings` | [Ingresos laborales netos de asalariados](NET_EARNINGS.md), módulo 500 de la ENAHO |
| `earningsCdf` | [Porcentaje acumulado en cada corte de S/ 100](EARNINGS_CDF.md), módulo 500 de la ENAHO |
| `benchmark`, `gender` y `variance` | Comparaciones sectoriales, brechas por sexo y componentes de varianza |
| `browser` | [Cálculos que realiza el visor](VERIFICACION.md), incluidos índices, variaciones y comparaciones sectoriales |

Los modos `surveys` y `all` incluyen los cálculos del visor al final si usas el período completo. Stata lee sus cuadros y Python lee los suyos. Los dos usan Node.js para ordenar los datos del mismo lenguaje y registrar las huellas de los archivos. En Windows de 64 bits se obtiene una copia local verificada de [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt). Para usar una instalación propia, define `YARPUY_NODE` con la ruta del ejecutable.

El tema `workerEvents`, incluido en `surveys` y `all`, requiere [R con cdid y sus dependencias](WORKER_TRANSITIONS.md#reproducción). Las rutas de Stata y Python preparan por separado los enlaces individuales y usan el mismo estimador en R.

### Recursos para las encuestas

En una prueba local en Windows, las 79 bases de ENAHO y las 8 de EPEN ocuparon 2,21 GB en Stata o 2,85 GB en Python. Reserva espacio adicional para los originales, las herramientas y los temporales. Las tablas de resultados de Yarpuy ocuparon unos 440 MB en cada ruta.

Con las bases ya preparadas, los 22 cuadros principales tardaron unos 13 minutos en Stata 17 MP y 7 minutos en Python 3.12. Los índices del visor se probaron por separado. La comparación completa tardó unos dos minutos. Estos tiempos excluyen descargas, preparación de fuentes y estimación de la planilla.

Consulta los [requisitos de los modelos de empresas](PLAME.md) para instalar `fereg` y `fevc` en Stata. Los [detalles sobre las encuestas](EPEN.md) incluyen las brechas salariales. En Windows x64 se descargan y verifican el compilador portátil [WinLibs](https://github.com/brechtsanders/winlibs_mingw/releases/tag/16.2.0posix-23.1.3-14.0.0-ucrt-r3) para los modelos que lo usan y [X-13ARIMA-SEATS](https://www.census.gov/data/software/x13as.X-13ARIMA-SEATS.html) para el ajuste trimestral. Puedes definir `CXX` en Stata para usar tu propio compilador y `X13AS` para identificar el ejecutable ASCII 1.1 Build 62. El ajuste solo se estima para la ventana completa 2012–25. La tabla de `imr` emplea las entrevistas de 2024 y los hogares trimestrales de 2025.

Los archivos se guardan en `replication/work/stata/` o `replication/work/python/`. Cada ejecución actualiza la tabla del tema seleccionado. Las ejecuciones parciales reemplazan la tabla local del mismo tema. Antes de verificar la cobertura completa repite los años completos. Los archivos generados, los ZIP y los microdatos permanecen fuera de Git.

## Verificación y publicación

Para verificar el bloque de encuestas de principio a fin, ejecuta los dos maestros con el argumento `surveys`. Luego ejecuta `python replication/checks/compare.py --surveys`, `python replication/publish/export_json.py --surveys` y `python replication/checks/dashboard.py`. La comparación de la [edición del visor, las descargas y el atlas](VERIFICACION.md) es una segunda etapa. La opción `--archive` evalúa la edición ya publicada.

1. Comprueba los archivos intermedios siguiendo las pruebas de cada repositorio. En PLAME, `python tests/comparar.py` verifica por bloques los 72 archivos mensuales y las seis selecciones de febrero. Una coincidencia de agregados no demuestra que se haya elegido la misma muestra.
2. Ejecuta `python replication/checks/compare.py poverty` o indica varios temas separados por espacios. Sin argumentos se cotejan todas las series registradas en [keys.csv](spec/keys.csv). Se exige el mismo conjunto de claves, incluidos los períodos y dominios. Los conteos de muestra, marcas y faltantes deben ser idénticos. En las demás columnas se aplica el mayor entre el [límite absoluto y el relativo](spec/tolerances.csv) multiplicado este último por la magnitud mayor. Las discrepancias identifican el tema, la clave y el campo.
3. Genera una copia de prueba con `python replication/publish/export_json.py poverty` y compárala con `python replication/checks/dashboard.py poverty.json`. El exportador solo lee las tablas de Python. Guarda los archivos en `replication/work/candidate/` y las piezas de la portada en `replication/work/fragments/`. Una diferencia con la edición anterior requiere revisar las fuentes o documentar la corrección.
4. Ejecuta `python -m unittest discover -s replication/tests`, `node test_hechos.mjs` y `node test.cjs --assets-only`. Para las pruebas del navegador en Windows instala las dependencias del sitio y ejecuta `npm test` con Chrome disponible.

El [informe de las encuestas](../releases/surveys.json) contiene 5 244 769 resultados en 23 cuadros, incluidos los 423 816 cálculos del visor que dependen solo de las encuestas. Para ese subconjunto se usan [claves propias](spec/keys_surveys.csv). El campo `maximum_fraction_of_tolerance` registra, por columna, la mayor diferencia como fracción del límite admitido en la celda correspondiente. Un valor mayor que uno impide la publicación.

El flujo de Pages ejecuta [release.py](checks/release.py) antes de subir `public/`. El [registro inicial](../releases/83316a9.json) permite conservar la edición anterior sin declarar verificadas cifras que aún están en migración. Una modificación estadística exige cobertura completa, identificación de las versiones, comparación de las dos rutas y coincidencia de las huellas de los archivos. Un informe de un solo ejercicio no habilita la publicación.

Una vez cotejados todos los temas con los archivos completos, documenta la revisión en la matriz de cobertura y prepara las fichas en PDF en la carpeta candidata. Ejecuta `python replication/publish/edition.py` para comprobar las versiones, repetir la comparación y construir una edición aislada en `replication/work/edition/`. El programa se detiene si quedan verificaciones pendientes. El directorio `public/` y el informe `releases/comparison.json` de esa edición se revisan y se integran juntos. Ningún programa de estimación cambia el sitio en línea.

### Edición con once hechos, negocios de independientes, ingresos laborales netos y pensiones

Para la serie de negocios, antes de ejecutar los maestros `all` o `surveys`, configura [los insumos de ENAHO.04](NEGOCIOS.md#reproducción). El módulo se incorpora al padrón de personas de cada lenguaje. La serie omite 2020 por falta de cobertura anual. Para el hecho de transiciones se usa el grupo temporal de `transitions.json`. Se cuentan personas según el puesto principal del mes inicial. El hecho de [nuevos contratos](PLAME.md#nuevos-contratos-y-total-de-puestos) cuenta vínculos con una empresa.

Para la distribución configura también los [archivos originales del módulo 500](NET_EARNINGS.md#reproducción). La opción de ingresos laborales netos usa el pago declarado después de descuentos para los asalariados y conserva P530A de `earnings` para independientes y empleadores.

La serie de [pensiones](PENSIONS.md) utiliza las bases anuales de personas. En la regla base, el grupo de obligados a aportar coincide con el de asalariados formales e informales. La alternativa aplica la regla de Fietz y coautores para Perú en 2022 a todo el período. Ambas usan la misma muestra y el mismo criterio de aporte reciente. Se omite 2020 en el visor porque faltan las fechas del último aporte de abril a agosto.

El [décimo hecho](https://yarpuy.pe/#hechos/pensiones/2025/total?lang=es) compara ambas reglas para el mismo año y ámbito. Reutiliza `pensions.json` y divide a quienes no declararon un aporte reciente entre obligados y no obligados. Los dos porcentajes suman 100 % dentro de ese conjunto.

El [undécimo hecho](https://yarpuy.pe/#hechos/retorno?lang=es) toma de `workerEvents.json` el porcentaje en un empleo informal y el seguimiento de la muestra inicial en los años 0, 1 y 2. Usa [16 pares de ENAHO con dos años de seguimiento posible](WORKER_TRANSITIONS.md#retorno-al-empleo-informal).

Los seis temas nuevos aportan 3 006 227 filas por lenguaje. Para comprobarlos por separado, una vez preparados los resultados de ambos maestros, ejecuta `python replication/checks/compare.py salariedSize payrollCreation businesses netEarnings earningsCdf pensions`. El exportador acepta los mismos seis nombres. Las pruebas de los hechos verifican además denominadores, cierres de diciembre y cifras en ambas traducciones.

La opción `python replication/publish/edition.py --eleven-facts` coteja las 37 tablas completas y genera los archivos candidatos. También se admiten los nombres anteriores `--ten-facts` y `--nine-facts`. Incorpora `payrollContracts.json`, `salariedSize.json`, `payrollCreation.json`, `businesses.json`, `netEarnings.json`, `earningsCdf.json`, `pensions.json`, `workerTransitions.json` y `workerEvents.json` a los datos de la edición 83316a9. También sustituye `gender.json` y `variance.json` por los resultados cotejados de la [selección anual corregida](PLAME.md#corrección-de-los-modelos-de-febrero). El constructor comprueba que ambos archivos procedan de los cuadros candidatos. Los demás JSON, el atlas y el PDF deben conservar las huellas de la edición inicial. La opción `--contracts-only` corresponde a la revisión histórica que contenía seis hechos.

El [informe de esta edición](../releases/comparison.json) registra las tres fuentes. El cotejo de PLAME se ejecutó por partes con `python tests/comparar.py AAAAMM` para cada mes y `python tests/comparar.py --febrero AAAA` para cada año. La ejecución sin argumentos abarca los mismos 78 archivos.
