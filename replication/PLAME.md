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
| `payroll` | Puestos de 2020 a 2025 | Puestos, medias, medianas, modalidades de contrato, altas y transiciones | [Stata](stata/08_payroll.do) · [Python](python/08_payroll.py) |
| `contributions` | Puestos de 2024 y 2025 | Aportes simulados por tramo de RMV y cobertura de los regímenes | [Stata](stata/09_contributions.do) · [Python](python/09_contributions.py) |
| `exposure` | Enero a abril de 2022 y octubre a diciembre de 2024 | Brecha frente a la nueva RMV por empresa, tamaño, ubicación y sector | [Stata](stata/10_exposure.do) · [Python](python/10_exposure.py) |
| `gender` | Seis selecciones de febrero y 72 padrones | Brecha salarial, distribución entre empresas y continuidad de identificadores | [Stata](stata/11_gender.do) · [Python](python/11_gender.py) |
| `variance` | Seis selecciones y padrones de febrero | Descomposición de la varianza del logaritmo del pago real | [Stata](stata/11_variance.do) · [Python](python/11_variance.py) |

**Puestos y contratos.** Los niveles cuentan puestos. Las remuneraciones excluyen pagos faltantes y se presentan en soles nominales y de diciembre de 2025. Una alta indica que el par trabajador y empresa no figuró entre los vínculos elegibles del mes anterior. Incluye reingresos. Las transiciones enlazan el puesto principal de una persona a doce meses y separan las salidas de la planilla de los destinos inciertos. Se aplican reservas a celdas pequeñas y a otras celdas que permitirían reconstruirlas por diferencia.

**Aportes y exposición.** Los aportes son simulaciones sobre remuneraciones positivas y regímenes declarados. Los cálculos usan céntimos para pagos y centésimas de céntimo para aportes. La exposición se mide antes de cada cambio de la RMV. En 2022 se comparan también los tres meses inmediatamente anteriores con el trimestre calendario anterior. El análisis de empresas admite una variante que excluye pagos de contratos a tiempo parcial.

## Modelos de trabajador y empresa

La [preparación en Stata](stata/11_panel.do) y la [preparación en Python](python/february_panel.py) eligen el empleador de mayor remuneración anual si pagó en febrero. Se usa el pago de febrero en soles de junio de 2026. El código de trabajador publicado por el MTPE se interpreta como estable entre meses y empresas. La continuidad de los atributos conocidos es una comprobación de esa hipótesis.

**Instalación en Stata.** Usa Stata 17 o posterior con el JDK incluido. La estimación de efectos fijos usa `fereg` y la corrección de varianzas requiere también `fevc`. Las versiones probadas fueron 0.5.0 y 0.6.0, respectivamente.

~~~stata
ssc install fereg
net install fevc, from("https://raw.githubusercontent.com/johannes-schmieder/fevc/v0.6.0")
which fereg
which fevc
~~~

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

Se probó la preparación de las fuentes con 5 000 filas de cada mes y las líneas irregulares del MTPE. Se cotejaron también los archivos mensuales completos de enero y febrero de 2020 y enero de 2021.

En otra prueba se usaron las columnas necesarias de los 72 archivos mensuales de una preparación anterior. Los 279 637 571 puestos permitieron [cotejar 44 833 resultados de planilla y 1 144 de aportes](../releases/plame-archive.json). La mayor diferencia fue de 0,00000000382. Los archivos reconstruidos de tendencias, transiciones, aportes y portada coincidieron con el visor dentro de las tolerancias.

Esa segunda prueba reutilizó las marcas de trabajo principal. Falta reconstruir los 72 meses desde los CSV del MTPE con los dos programas públicos, comparar los 78 pares de bases con `python tests/comparar.py` en PLAME y ejecutar los modelos sobre esas bases. La evidencia histórica no permite aprobar una nueva edición.

**Empates históricos.** Un cotejo anterior identificó cuatro elecciones de empleador sensibles al orden de suma entre 18 038 251 observaciones, una en 2021 y tres en 2022. El pago de febrero fue el mismo. PLAME ahora suma en millonésimas de sol y desempata por el código textual de empresa. Las dos rutas aplican esa regla sin incorporar excepciones de archivos históricos. Antes de actualizar el tablero, hay que cotejar el panel completo y revisar cualquier cambio frente a la edición anterior.
