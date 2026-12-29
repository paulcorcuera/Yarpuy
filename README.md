# Yarpuy

[Español](#español) · [English](#english) · [yarpuy.pe](https://yarpuy.pe/) · [MIT](LICENSE)

## Español

**Yarpuy es el Observatorio del Mercado Laboral Peruano.** Permite comparar el empleo, la informalidad y los ingresos entre departamentos, seguir a las mismas personas de un año a otro y estudiar los puestos de la planilla privada. Es una iniciativa académica independiente. Las estimaciones son propias.

[Explorar el visor](https://yarpuy.pe/#inicio?lang=es) · [Leer los once hechos](https://yarpuy.pe/#hechos?lang=es) · [Consultar fuentes y métodos](https://yarpuy.pe/#methods?lang=es)

Para **consultar o descargar cifras**, abre el visor. Selecciona una serie y sus filtros. Usa **Tabla** para ver los valores, **Descargar CSV** para analizarlos o **Descargar PNG** para guardar un gráfico cuando esté disponible. **Copiar enlace** conserva la vista y el idioma. El icono de GitHub en la cabecera abre este repositorio.

Para **reproducir una cifra desde los microdatos**, elige una fuente y sigue el [ejemplo con la ENAHO](#ejemplo-con-la-enaho-de-2025). Para **trabajar en el sitio**, basta [una copia de Yarpuy](#ver-el-sitio-en-tu-equipo). Incluye los datos agregados que alimentan los gráficos.

### Repositorios de datos

Cada guía explica cómo clonar el repositorio, obtener los originales, preparar las bases con Python o Stata y verificar los resultados. Los períodos corresponden a la edición de referencia. Cada indicador puede cubrir un intervalo más corto.

| Repositorio y guía | Fuente y cobertura | Qué produce |
|---|---|---|
| [ENAHO-Peru](https://github.com/paulcorcuera/ENAHO-Peru#español) · [9ff3116](https://github.com/paulcorcuera/ENAHO-Peru/tree/9ff31169ebe6712b683c8088af6594bcc487e999) | Encuesta Nacional de Hogares del INEI, 2007–2025 | Hogares, miembros, personas en edad de trabajar, 18 paneles anuales y vivienda trimestral de 2025 |
| [EPEN-Peru](https://github.com/paulcorcuera/EPEN-Peru#español) · [2b44540](https://github.com/paulcorcuera/EPEN-Peru/tree/2b445405991d8631cca86a7083b9288f5a9da40d) | Encuesta Permanente de Empleo Nacional del INEI, 2022–2025 y solo el segundo trimestre de 2026 | Entrevistas y tres paneles anuales. El subempleo de 2022–2024 requiere [anexos del INEI](https://github.com/paulcorcuera/EPEN-Peru#incorporar-subempleo-e-ingreso-mínimo-referencial) |
| [PLAME-Peru-public](https://github.com/paulcorcuera/PLAME-Peru-public#español) · [904334e](https://github.com/paulcorcuera/PLAME-Peru-public/tree/904334e55c1dc2a9fe4035cd462357a259291d2e) | Planilla Electrónica del MTPE, enero de 2020 a diciembre de 2025 | Puestos asalariados formales privados por mes y selecciones de empleadores de febrero. Una persona puede tener varios puestos |

Los tres repositorios guardan los originales y las bases individuales en tu equipo. Conservan los ingresos en soles corrientes. Yarpuy aplica el [índice de precios al consumidor y la remuneración mínima vital](replication/reference/README.md) cuando corresponde, calcula los indicadores y prepara los gráficos.

**Organización de las carpetas.** Ejecuta desde una carpeta común las líneas que necesites. Clonar el código no descarga los microdatos. Para el ejemplo basta con las dos primeras líneas.

~~~sh
git clone https://github.com/paulcorcuera/Yarpuy.git
git clone https://github.com/paulcorcuera/ENAHO-Peru.git
git clone https://github.com/paulcorcuera/EPEN-Peru.git
git clone https://github.com/paulcorcuera/PLAME-Peru-public.git
~~~

Si guardas los tres proyectos de datos en otra ubicación, define `YARPUY_SOURCES` con la ruta de la carpeta que los contiene. Para reconstruir la edición publicada usa las [revisiones de referencia](replication/spec/sources.csv) en copias limpias. Por ejemplo, desde la carpeta común ejecuta `git -C ENAHO-Peru switch --detach 9ff3116`. Vuelve a la rama actual con `git -C ENAHO-Peru switch main`.

### Ejemplo con la ENAHO de 2025

[¿Qué proporción de los ocupados informales vive en un hogar pobre?](https://yarpuy.pe/#hechos/pobreza?lang=es) Prueba con un solo año. Elige un lenguaje y úsalo en los dos repositorios. Empieza en la carpeta común. La primera ejecución descarga los módulos del INEI. Una ejecución parcial reemplaza la tabla local del mismo tema.

**Python 3.12.** Crea un entorno virtual con `python -m venv .venv`. Actívalo con `.\.venv\Scripts\Activate.ps1` en PowerShell o `source .venv/bin/activate` en Bash o Zsh. Si corresponde, usa `python3.12` para crear el entorno.

~~~sh
cd ENAHO-Peru
python -m pip install -r requirements.txt
python master.py 2025 2025
cd ../Yarpuy
python -m pip install -r replication/requirements.txt
python replication/python/0_master.py poverty 2025 2025
~~~

**Stata 17 o posterior.** Abre una sesión nueva. El descargador usa Java y un auxiliar de Python. En Windows de 64 bits prepara una copia portátil verificada. En otros sistemas busca `python3` o el ejecutable que definas en `YARPUY_PYTHON`. Stata prepara las bases y calcula los indicadores.

~~~stata
cd "ENAHO-Peru"
do master.do 2025 2025
cd "../Yarpuy"
do replication/stata/0_master.do poverty 2025 2025
~~~

**Cómo comprobar el resultado.** Abre `replication/work/python/poverty.csv` o `replication/work/stata/poverty.csv` en Yarpuy. Lee `region` como texto. Selecciona `period=2025`, `region=00`, `area=total` y `group=informal`. Busca estas dos filas en las 3 640 del ejercicio.

| `metric` | ¿A quiénes incluye el denominador? | `estimate` |
|---|---|---:|
| `poorRate` | A todos los ocupados informales | 25,933988 % |
| `poorMix` | A todos los ocupados que viven en hogares pobres | 88,378394 % |

Ambas filas cuentan en el numerador a los ocupados informales de hogares pobres. La pobreza se mide en el hogar y la informalidad se refiere al empleo principal. Si ejecutaste ambas rutas, compara las tablas desde Yarpuy con `python replication/checks/compare.py --partial poverty`. La [guía de replicación](replication/README.md) explica los pesos, errores estándar, intervalos y marcas de precisión.

### Otras series y alcance de la verificación

- En la **EPEN** puedes empezar sin los anexos con `python code/python/master.py 2022 2026 --no-imr` o `do code/stata/master.do 2022 2026 descargar base` desde EPEN-Peru. Los campos de subempleo quedan vacíos. Consulta los [métodos de la encuesta](replication/EPEN.md).
- En la **planilla** empieza con [un mes](https://github.com/paulcorcuera/PLAME-Peru-public#español). Los 72 originales ocupan 116,29 GB, más espacio para las bases y los temporales. El [sexto hecho](https://yarpuy.pe/#hechos/contratos?lang=es) cuenta un nuevo contrato si el vínculo trabajador–empresa no figuraba el mes anterior. Enero de 2020 sirve como base. Una renovación sin interrupción conserva el vínculo. Consulta el [cálculo de los contratos temporales](replication/PLAME.md#nuevos-contratos-y-total-de-puestos).
- La [matriz de cobertura](replication/spec/coverage.csv) identifica fuente, período, población y ponderación. El [informe de la edición](releases/comparison.json) registra el cotejo entre lenguajes. La edición incluye [asalariados por tamaño](replication/SALARIED_SIZE.md), [creación de puestos](replication/payrollCreation.md) y [negocios de independientes](replication/NEGOCIOS.md). La [corrección de los modelos de febrero](replication/PLAME.md#corrección-de-los-modelos-de-febrero) resuelve seis empates en el pago anual para la brecha salarial por sexo y la descomposición de la varianza.

### Ver el sitio en tu equipo

Desde la raíz de Yarpuy abre [start.cmd](start.cmd) en Windows. En cualquier sistema con Python 3.12 puedes ejecutar el siguiente comando.

~~~sh
python -m http.server 8765 --bind 127.0.0.1 --directory public
~~~

Entra en [Inicio](http://127.0.0.1:8765/) y detén el servidor con **Ctrl+C**. Abre el visor por HTTP para que el navegador pueda leer los datos y los textos. Los enlaces a `127.0.0.1` funcionan en el equipo donde se ejecuta el servidor.

<details>
<summary>Editar la portada, trabajar desde otro PC y preparar notas bilingües en Windows</summary>

#### Vista previa en Windows

Los lanzadores de Windows actualizan la vista al guardar los cambios.

| Para ver el sitio | Abre con doble clic | Para detenerlo |
|---|---|---|
| Solo en este PC | [start.cmd](start.cmd) y entra en [Inicio](http://127.0.0.1:8765/) | **Ctrl+C** en la ventana |
| En este PC y otros dispositivos de tu red | [ver-en-red.cmd](ver-en-red.cmd) y abre en cada dispositivo la dirección que muestra la ventana, incluido el puerto `8767` | [cerrar-red.cmd](cerrar-red.cmd) o **Ctrl+C** |

Guarda los cambios en el PC que ejecuta el visor. Las pestañas visibles se actualizan en unos dos segundos. En red se recarga la página completa. Para mantener los filtros y la selección mientras escribes, abre la vista local.

Usa la vista en red solo en una red de confianza. Cualquier equipo de la misma subred puede leer los archivos del sitio, incluidos los cambios sin publicar. La vista no permite escribir en el repositorio. Mantén el PC encendido y la ventana abierta. Si hay varias redes, ejecuta `.\ver-en-red.cmd -LanAddress 192.168.1.20` con la IPv4 de tu adaptador. Si el teléfono no conecta, comprueba que esté en la misma subred, que no use datos móviles o una red de invitados y que el firewall permita la conexión al puerto indicado.

#### Editar los textos de las páginas

1. Abre [start.cmd](start.cmd) y entra en la página que quieras revisar. Abre [public/textos/es.md](public/textos/es.md) en tu editor y busca el título de la página, por ejemplo `# Empleo y desempleo`.
2. Escribe debajo del marcador correspondiente. Conserva las líneas `<!-- … -->` aunque dejes un espacio en blanco. El texto de `.intro` aparece bajo el título y el de `.reading` al final del análisis. Los demás marcadores identifican textos que ya aparecen en esa página, a veces solo con determinados filtros.
3. Guarda en UTF-8 con **Ctrl+S**. Si se pierde o se repite un marcador, el visor muestra el error y conserva la última versión válida mientras la pestaña siga abierta. Corrige el archivo y vuelve a guardar.
4. Edita la traducción en [public/textos/en.md](public/textos/en.md) y usa **ES** y **EN** para comparar. Los marcadores son iguales en ambos archivos. Guarda los cambios en un commit y súbelos a `main` para publicar.

Por ejemplo, puedes añadir dos párrafos a la introducción de [Empleo y desempleo](http://127.0.0.1:8765/#employment) sin cambiar las series.

```md
<!-- employment.intro -->
¿Quiénes forman parte de la **fuerza laboral**?

Compara la participación con la tasa de desempleo. Consulta también las [fuentes](#methods).
```

Separa los párrafos con una línea en blanco. Puedes usar `**negrita**`, `*cursiva*` y enlaces internos. En los bloques de texto puedes añadir subtítulos con `## ` y listas con `- `, separados por líneas en blanco. Los títulos con un solo `#` organizan el archivo. Mantén `{{planilla}}`, `{{indice}}` y `{{rmv}}` en sus secciones para insertar el enlace oficial y las definiciones compartidas.

La cobertura de mapa y perfil se edita en `mapa.coverage`. Las notas compartidas de territorio e industria están en `tendencias.geography` e `industry.classification`. Los hallazgos que cambian con los filtros se calculan en el visor. Las etiquetas de navegación siguen en [labels.js](public/labels.js) y los [hechos estilizados](public/hechos/es.md) conservan sus propios archivos. Cambiar cifras en Markdown activa la verificación de la edición antes de publicar.

#### Editar desde otro PC

1. Clona el [repositorio](https://github.com/paulcorcuera/Yarpuy) con GitHub Desktop o con `git clone https://github.com/paulcorcuera/Yarpuy.git`. Si ya tienes una copia, selecciona tu rama y actualízala con **Pull origin** o `git pull --ff-only`.
2. Para trabajar en un borrador, crea una rama, por ejemplo con `git switch -c borrador`. Abre la carpeta en tu editor e inicia la vista previa que prefieras. Para editar desde el navegador también puedes usar [github.dev](https://github.dev/paulcorcuera/Yarpuy) con esa rama.
3. Para continuar en otro PC, guarda los cambios en un commit y sube la rama a GitHub. En el otro equipo, selecciona y actualiza esa rama antes de editar. Cada visor lee su propia copia. Los cambios hechos en GitHub aparecen al actualizarla.

#### Editar una nota y ver el resultado

1. En Windows, abre [ver-hechos.cmd](ver-hechos.cmd) con doble clic y deja la ventana abierta. Si el visor ya está activo, entra en [Hechos estilizados](http://127.0.0.1:8766/#hechos).
2. Abre [public/hechos/es.md](public/hechos/es.md) en un editor de texto, por ejemplo VS Code. Coloca el navegador al lado y selecciona la nota que vas a editar.
3. Cambia el titular o un párrafo. Guarda en UTF-8 con **Ctrl+S**. En la pestaña visible, Yarpuy detecta el cambio en unos dos segundos y conserva el filtro y el punto seleccionado. Si aparece un aviso de formato, corrige el archivo y vuelve a guardar. La última versión válida se mantiene mientras la pestaña siga abierta.
4. La traducción se edita por separado en [public/hechos/en.md](public/hechos/en.md). El botón **EN** permite revisarla. Abre [cerrar-hechos.cmd](cerrar-hechos.cmd) para detener la vista previa, incluso si está en segundo plano.

No se necesita Node, un compilador ni editar HTML para escribir las notas. Abre siempre la dirección local porque la página lee archivos por HTTP. Para ver la portada usa [Inicio](http://127.0.0.1:8766/#inicio). Si prefieres iniciar desde PowerShell, ejecuta `.\ver-hechos.cmd`. Para elegir otro puerto usa `.\start.cmd -Hechos -Port 8770`.

#### Estructura del Markdown

El primer `#` da título a la página y el párrafo siguiente la introduce. Cada nota empieza con su clave y un título `##` en texto plano que resume el resultado nacional. El titular se mantiene fijo al cambiar el gráfico. El primer párrafo identifica la fuente y el periodo. El visor agrupa los demás párrafos, las tablas y los enlaces en **Cómo leerlo**. Deja líneas en blanco entre bloques. La última línea contiene los enlaces a las vistas de detalle.

```markdown
<!-- movilidad -->
## 16,4 % de los asalariados informales pasó al trabajo independiente

INEI, ENAHO 2024–2025

Describe la población, la construcción del indicador y los límites de la comparación.

[Matriz ENAHO](#mobility/enaho/2024/total/1/0/quarter/matrix) · [Matriz EPEN](#mobility/epen/2024/total/1/0/quarter/matrix)
```

Puedes reordenar bloques completos. Conserva las once claves, una vez cada una, y las rutas de los enlaces. Puedes cambiar las etiquetas entre corchetes. Para editar los nombres de la lista de hechos, cambia los textos en español e inglés de `topics` en [facts.js](public/facts.js). Se admite negrita, cursiva y tablas como la de edad. El lector trata el HTML como texto y solo admite enlaces internos al módulo correspondiente.

| Clave y vista local | Comparación | Control |
|---|---|---|
| [movilidad](http://127.0.0.1:8766/#hechos/movilidad) | Destinos al año siguiente de los asalariados informales | ENAHO o EPEN |
| [pobreza](http://127.0.0.1:8766/#hechos/pobreza) | Informalidad entre pobres y pobreza entre informales | Año en la curva |
| [edad](http://127.0.0.1:8766/#hechos/edad) | Asalariados informales e independientes entre los ocupados de cada edad | Año de la ENAHO |
| [subempleo](http://127.0.0.1:8766/#hechos/subempleo) | Subempleo por ingresos y por horas | Informales o formales |
| [ingresos](http://127.0.0.1:8766/#hechos/ingresos) | Diferencia de ingresos previa al cambio laboral | Encuesta y brechas con y sin ajuste |
| [contratos](http://127.0.0.1:8766/#hechos/contratos) | Proporción de temporales entre los nuevos contratos y en el total de puestos de la planilla privada | Serie completa o año |
| [temporales](http://127.0.0.1:8766/#hechos/temporales) | Destinos de los trabajadores temporales a doce meses | Mes de origen y desglose por empresa o tipo de contrato |
| [tamano](http://127.0.0.1:8766/#hechos/tamano) | Tasa y número de asalariados informales por tamaño | EPEN, ENAHO o EPEN privada de 2025, año, ámbito y medida |
| [creacion](http://127.0.0.1:8766/#hechos/creacion) | Creación y destrucción de puestos privados por tamaño | Año y medida |
| [pensiones](http://127.0.0.1:8766/#hechos/pensiones/2025/total) | Entre quienes no declararon un aporte reciente, qué proporción estaría obligada a aportar según cada criterio | Año y ámbito |
| [retorno](http://127.0.0.1:8766/#hechos/retorno) | Empleo informal tras el paso al empleo formal y seguimiento de la muestra inicial | Año desde el cambio |

En **Ingresos y desigualdad**, la [distribución del ingreso](https://yarpuy.pe/#distribution/00/total/2025/nominal/density/level/all/net?lang=es) permite comparar ingresos laborales brutos y [netos](replication/NET_EARNINGS.md) de asalariados formales e informales. Para independientes y empleadores ambas vistas usan la ganancia monetaria neta de la ocupación principal (P530A). La curva muestra la densidad. Toca el gráfico o usa las flechas para consultar el [porcentaje que gana hasta cada monto](replication/EARNINGS_CDF.md) en pasos de S/ 100.

En **Perfil del trabajador**, [Transiciones](https://yarpuy.pe/#workers/transitions/enaho/2024/informal:formal/both/age?lang=es) compara las características iniciales de quienes cambian de categoría con las de quienes permanecen en la de origen. En [Estudios de eventos](https://yarpuy.pe/#workers/events/enaho/pooled/informal:formal?lang=es) puedes comparar cómo varió su ingreso laboral mensual real o la [probabilidad de estar en la categoría inicial](https://yarpuy.pe/#workers/events/enaho/pooled/informal:formal/gap?lang=es). Elige todos los pares de años de una encuesta o un par en particular. Consulta la [guía de los paneles y la estimación con cdid](replication/WORKER_TRANSITIONS.md).

En **Empleo e informalidad**, [Negocios de independientes](https://yarpuy.pe/#businesses/total/all/percentiles/2025?lang=es) compara ventas, ganancia neta del negocio e ingreso laboral neto monetario (P530A) de los mismos titulares. El trabajo familiar y el personal remunerado se miden con la muestra completa de negocios no agropecuarios. Se puede filtrar por ámbito y registro tributario. Consulta la [guía para enlazar ENAHO.04 y el módulo de empleo](replication/NEGOCIOS.md).

[Aportes de salud y pensiones](replication/CONTRIBUTIONS.md) documenta las tasas efectivas por tramo de remuneración, los escenarios de EsSalud con y sin base mínima y las diferencias entre la Planilla y la ENAHO.

[Obligación y aportes a pensiones](https://yarpuy.pe/#pensions/total/mix/all/2025?lang=es) parte del supuesto de que la obligación de aportar abarca a todos los asalariados, tanto formales como informales, y excluye al resto de los ocupados. Puedes elegir la [regla de Fietz y coautores](https://yarpuy.pe/#pensions/total/mix/all/2025/fietz?lang=es) para la misma muestra y [comparar el cumplimiento entre grupos](https://yarpuy.pe/#pensions/total/compliance/all/2025?lang=es) desde 2013, con una interrupción en 2020. Consulta la [metodología y el cotejo de 2022](replication/PENSIONS.md). Puedes editar los bloques `pensions.intro`, `pensions.baseline`, `pensions.fietz`, `pensions.reading` y `pensions.method` en [el texto en español](public/textos/es.md).

Mueve el puntero, toca el gráfico o usa las flechas con el gráfico enfocado. **Tabla** muestra todos los valores. **Descargar CSV** guarda los datos y **Descargar PNG** guarda el gráfico. **Copiar enlace** conserva la nota, el filtro, el idioma y la vista elegida. Una dirección en `127.0.0.1` solo funciona donde se ejecuta el visor.

</details>

### Pruebas y publicación

Con Python 3.12 y Node.js 24, ejecuta desde Yarpuy las mismas comprobaciones que realiza [GitHub Pages](.github/workflows/pages.yml).

~~~sh
python -m unittest discover -s replication/tests -p test_checks.py
python replication/checks/release.py
node test_hechos.mjs
node test.cjs --assets-only
~~~

En Windows, `node test_preview.cjs` comprueba el servidor local y la recarga en una copia temporal. Añade `--lan 192.168.1.20` con tu propia IPv4 privada para probar la red de confianza en el puerto 18767. Con Chrome instalado, ejecuta `npm install` y después `npm test` para probar el visor en el puerto 18765. La alternativa `node test.cjs --offline` simula las respuestas HTTP. Si añades un recurso al sitio, regístralo en [serve.ps1](serve.ps1) y [test.cjs](test.cjs).

Los programas de estimación escriben en `replication/work/`. Solo Python genera los JSON candidatos. Antes de publicar cifras nuevas, compara las bases intermedias y las tablas completas de ambos lenguajes según las [tolerancias](replication/spec/tolerances.csv) y sigue los [pasos de verificación](replication/README.md#verificación-y-publicación). Revisa también las cifras fijas en ambas versiones de los artículos.

Al integrar cambios de `public/` en `main`, [Actions](https://github.com/paulcorcuera/Yarpuy/actions/workflows/pages.yml) ejecuta las pruebas y, si pasan, publica todo el contenido de esa carpeta en [yarpuy.pe](https://yarpuy.pe/). Mantén fuera de ella los microdatos, las credenciales y los borradores.

### Licencias y atribución

- **Código.** La [licencia MIT](LICENSE) cubre el código original de Yarpuy, incluido el que genera los gráficos. Al distribuir el código o una parte sustancial, conserva el aviso de autoría y la licencia.
- **Artículos y diseño de los gráficos.** Los artículos originales de Yarpuy en español e inglés y el diseño original de los gráficos se ofrecen bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Puedes compartirlos y adaptarlos, incluso con fines comerciales. Atribuye la obra a Paul J. Corcuera y a Yarpuy, enlaza el original y la licencia, e indica los cambios que hagas.
- **Otros materiales.** Ambas licencias excluyen los datos (incluidos los agregados, los mapas de límites y las descargas CSV), el PDF de perfiles departamentales, la marca, los logotipos, los iconos, las tipografías y los materiales de terceros. El [icono de GitHub](public/github.svg) procede de [Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg) y conserva su propio aviso MIT. Consulta las condiciones de cada fuente. Montserrat conserva su [SIL Open Font License 1.1](public/fonts/OFL.txt).

El alcance depende del tipo de material, incluso si un archivo JavaScript o HTML contiene tanto código como datos o texto. Para citar un gráfico, usa el enlace de la vista correspondiente. Por ejemplo, «Paul J. Corcuera, Yarpuy, [Movilidad laboral](https://yarpuy.pe/#hechos/movilidad/enaho), diseño del gráfico bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)». Si lo adaptas, describe brevemente los cambios.

---

## English

**Yarpuy is the Peruvian Labor Market Observatory.** Compare employment, informality and earnings across Peru’s departments, follow workers from one year to the next and explore jobs on private payrolls. Yarpuy is an independent academic initiative. The estimates are the authors’ own.

[Explore the dashboard](https://yarpuy.pe/#inicio?lang=en) · [Read the eleven facts](https://yarpuy.pe/#hechos?lang=en) · [Sources and methods](https://yarpuy.pe/#methods?lang=en) · [Volver al español](#español)

To **look up or download a figure**, open the dashboard and select a series and its filters. Use **Table** to inspect values, **Download CSV** for analysis or **Download PNG** to save a chart where available. **Copy link** preserves your view and language. The GitHub icon in the header opens this repository.

To **reproduce an estimate from microdata**, choose a source and try the [ENAHO example](#worked-example-with-enaho-2025). To **work on the website**, you only need [a copy of Yarpuy](#run-the-site-locally). It includes the aggregates that power the charts.

### Data repositories

Each guide explains how to clone the repository, obtain the originals, prepare the data with Python or Stata and verify the outputs. The dates below describe the reference release. Individual indicators may cover shorter periods.

| Repository and guide | Source and coverage | Outputs |
|---|---|---|
| [ENAHO-Peru](https://github.com/paulcorcuera/ENAHO-Peru#english) · [9ff3116](https://github.com/paulcorcuera/ENAHO-Peru/tree/9ff31169ebe6712b683c8088af6594bcc487e999) | INEI’s National Household Survey, 2007–2025 | Households, household members, working-age residents, 18 annual panels and quarterly housing files for 2025 |
| [EPEN-Peru](https://github.com/paulcorcuera/EPEN-Peru#english) · [2b44540](https://github.com/paulcorcuera/EPEN-Peru/tree/2b445405991d8631cca86a7083b9288f5a9da40d) | INEI’s national employment survey, 2022–2025 and Q2 of 2026 only | Interviews and three annual panels. Underemployment for 2022–2024 requires [separate INEI supplements](https://github.com/paulcorcuera/EPEN-Peru#adding-underemployment-and-reference-income) |
| [PLAME-Peru-public](https://github.com/paulcorcuera/PLAME-Peru-public#english) · [904334e](https://github.com/paulcorcuera/PLAME-Peru-public/tree/904334e55c1dc2a9fe4035cd462357a259291d2e) | MTPE’s electronic payroll, January 2020 through December 2025 | Monthly formal private-sector jobs and February employer selections. One person can hold multiple jobs |

The three projects store the original files and individual records on your computer. Earnings remain in current Peruvian soles. Yarpuy applies the [consumer price index and statutory minimum wage](replication/reference/README.md) where relevant, calculates the indicators and prepares the charts.

**Folder setup.** Run the lines you need from one parent directory. Cloning downloads the code. The processing scripts fetch the data separately. The first two lines are enough for the example.

~~~sh
git clone https://github.com/paulcorcuera/Yarpuy.git
git clone https://github.com/paulcorcuera/ENAHO-Peru.git
git clone https://github.com/paulcorcuera/EPEN-Peru.git
git clone https://github.com/paulcorcuera/PLAME-Peru-public.git
~~~

If the data projects live elsewhere, set `YARPUY_SOURCES` to the directory containing them. To rebuild the published edition, check out the [reference revisions](replication/spec/sources.csv) in clean clones. For example, from the parent directory run `git -C ENAHO-Peru switch --detach 9ff3116`. Return to the current branch with `git -C ENAHO-Peru switch main`.

### Worked example with ENAHO 2025

[What share of informal workers live in poor households?](https://yarpuy.pe/#hechos/pobreza?lang=en) Try a single year. Start in the parent directory and use one language throughout both projects. The first run downloads the INEI modules. A partial run replaces the local table for the selected topic.

**Python 3.12.** Create a virtual environment with `python -m venv .venv`. Activate it with `.\.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` in Bash or Zsh. Use `python3.12` to create the environment if needed.

~~~sh
cd ENAHO-Peru
python -m pip install -r requirements.txt
python master.py 2025 2025
cd ../Yarpuy
python -m pip install -r replication/requirements.txt
python replication/python/0_master.py poverty 2025 2025
~~~

**Stata 17 or later.** Start a fresh session. The downloader uses Java and a Python helper. On 64-bit Windows it sets up a verified portable interpreter. On other systems it looks for `python3` or the executable specified in `YARPUY_PYTHON`. Stata prepares the data and estimates the indicators.

~~~stata
cd "ENAHO-Peru"
do master.do 2025 2025
cd "../Yarpuy"
do replication/stata/0_master.do poverty 2025 2025
~~~

**Check your result.** Open `replication/work/python/poverty.csv` or `replication/work/stata/poverty.csv` in Yarpuy. Read `region` as text. Filter to `period=2025`, `region=00`, `area=total` and `group=informal`. Look for these two rows among the 3,640 results.

| `metric` | Who is in the denominator? | `estimate` |
|---|---|---:|
| `poorRate` | All informal workers | 25.933988% |
| `poorMix` | All employed people in poor households | 88.378394% |

Both numerators count informal workers in poor households. Poverty refers to the household and informality to the person’s main job. If you ran both versions, compare the tables from Yarpuy with `python replication/checks/compare.py --partial poverty`. The [replication guide](replication/README.md) covers weights, standard errors, intervals and precision flags. The detailed technical notes in `replication/` are in Spanish.

### Other indicators and verification status

- For **EPEN**, start without the supplements by running `python code/python/master.py 2022 2026 --no-imr` or `do code/stata/master.do 2022 2026 descargar base` from EPEN-Peru. The underemployment fields will be empty. See the [survey methods](replication/EPEN.md).
- For **payroll**, start with [one month](https://github.com/paulcorcuera/PLAME-Peru-public#english). The 72 originals use 116.29 GB before outputs and temporary files. The [sixth fact](https://yarpuy.pe/#hechos/contratos?lang=en) counts a new contract when the worker–employer pair was absent the previous month. January 2020 is the baseline. An uninterrupted renewal continues the existing relationship. See the [temporary contract calculation](replication/PLAME.md#nuevos-contratos-y-total-de-puestos).
- The [coverage table](replication/spec/coverage.csv) identifies source, period, population and weights. The [release report](releases/comparison.json) records the comparison between languages. This edition includes [employees by workplace size](replication/SALARIED_SIZE.md), [job creation](replication/payrollCreation.md) and [self-employed businesses](replication/NEGOCIOS.md). The [February model correction](replication/PLAME.md#corrección-de-los-modelos-de-febrero) resolves six annual-pay ties affecting the gender pay gap and wage variance decomposition.

### Run the site locally

From the Yarpuy root, launch [start.cmd](start.cmd) on Windows. On any platform with Python 3.12 you can run the following command.

~~~sh
python -m http.server 8765 --bind 127.0.0.1 --directory public
~~~

Open [Home](http://127.0.0.1:8765/#inicio?lang=en). Stop the server with **Ctrl+C**. Use HTTP so the browser can load the data and articles. Links to `127.0.0.1` work on the computer running the server.

<details>
<summary>Edit the home page, work from another computer and preview bilingual articles on Windows</summary>

#### Windows preview

| Use | Launch | Stop |
|---|---|---|
| This computer | [start.cmd](start.cmd) and [Home](http://127.0.0.1:8765/#inicio?lang=en) | **Ctrl+C** |
| Devices on a trusted local network | [ver-en-red.cmd](ver-en-red.cmd) and the address shown, including port `8767` | [cerrar-red.cmd](cerrar-red.cmd) or **Ctrl+C** |
| Article editing with selections preserved | [ver-hechos.cmd](ver-hechos.cmd) and [Stylized facts](http://127.0.0.1:8766/#hechos?lang=en) | [cerrar-hechos.cmd](cerrar-hechos.cmd) or **Ctrl+C** |

Visible tabs refresh in about two seconds. On a trusted local network, other devices on the same subnet can read site files, including unpublished edits. The network preview reloads the whole page and is read-only. Keep the host computer running and the terminal open. To select an adapter, substitute your IPv4 address in `.\ver-en-red.cmd -LanAddress 192.168.1.20`. Check the subnet, guest network isolation and firewall if a phone cannot connect.

#### Edit the text on a page

1. Launch [start.cmd](start.cmd) and open the page in the local preview. Open [public/textos/en.md](public/textos/en.md) in your editor and search for the page title, such as `# Employment and unemployment`.
2. Write below the relevant marker. Keep each `<!-- … -->` line even when leaving a section blank. The `.intro` section appears below the title and `.reading` appears at the end of the analysis. Other markers identify existing text, some of which appears only with specific filters.
3. Save as UTF-8 with **Ctrl+S**. The local preview updates in place and keeps your selection. If a marker is missing or duplicated, the preview shows an error and keeps the last valid version while the tab stays open. Correct the file and save again.
4. Edit the Spanish version separately in [public/textos/es.md](public/textos/es.md). Both files use the same markers. Switch between **ES** and **EN** to check the result. Commit and push to `main` to publish.

For example, you can add two paragraphs to [Employment and unemployment](http://127.0.0.1:8765/#employment?lang=en) without changing the series.

```md
<!-- employment.intro -->
Who is in the **labor force**?

Compare participation with unemployment. See the [sources](#methods) for definitions.
```

Separate paragraphs with a blank line. Use `**bold**`, `*italics*` and internal links. In block sections you can add `## ` subheadings and `- ` lists with blank lines around them. Single `#` headings organize the file. Keep `{{planilla}}`, `{{indice}}` and `{{rmv}}` in their original sections to insert the official link and shared definitions.

The regional map and profiles share `mapa.coverage`. Shared notes on geography and industry are in `tendencias.geography` and `industry.classification`. The dashboard calculates findings that depend on filters. Navigation labels remain in [labels.js](public/labels.js) and [Stylized facts](public/hechos/en.md) have separate files. Changing numbers in Markdown triggers release verification before publication.

#### Work from another computer

Clone the repository with GitHub Desktop or Git. Update an existing copy with **Pull origin** or `git pull --ff-only`. Create a working branch with `git switch -c draft`. You can also edit that branch on [github.dev](https://github.dev/paulcorcuera/Yarpuy). Commit and push the branch before switching computers. Select and pull it on the second computer to update its local preview.

#### Edit a fact

1. Launch the article preview. Open [public/hechos/en.md](public/hechos/en.md) and [public/hechos/es.md](public/hechos/es.md) side by side. Use **ES** and **EN** to check each version.
2. Edit a headline or paragraph and save as UTF-8. The article preview keeps the filter and selected point. If formatting fails, the last valid version stays visible until you correct the file and save again. The network preview reloads the full page.
3. Use the pointer, touch or arrow keys on a focused chart to check the text against the data. The figures in the narrative stay fixed when you change a filter. To use a different port, run `.\start.cmd -Hechos -Port 8770`.

#### Markdown format

The first `#` heading and paragraph form the page title and introduction. Start each fact with its key and a plain-text `##` headline reporting a national benchmark. The headline stays fixed when the chart changes. Give the source and period in the first paragraph. The reader groups all later paragraphs, tables and links under **How to read it**. Separate blocks with blank lines and finish with links to the corresponding module.

~~~markdown
<!-- movilidad -->
## 16.4% of informal employees moved into self-employment

INEI, ENAHO 2024–2025

Explain the population, calculation and limits of the comparison.

[ENAHO matrix](#mobility/enaho/2024/total/1/0/quarter/matrix) · [EPEN matrix](#mobility/epen/2024/total/1/0/quarter/matrix)
~~~

You can reorder whole blocks and edit link labels. Keep all eleven keys exactly once and preserve the link destinations. To rename an item in the list of facts, edit its Spanish and English labels under `topics` in [facts.js](public/facts.js). The reader supports bold, italics and tables, treats HTML as text and accepts only internal links to the relevant module.

| Key and local preview | Comparison | Control |
|---|---|---|
| [movilidad](http://127.0.0.1:8766/#hechos/movilidad?lang=en) | Destinations of informal employees one year later | ENAHO or EPEN |
| [pobreza](http://127.0.0.1:8766/#hechos/pobreza?lang=en) | Informality among the poor and poverty among informal workers | Year |
| [edad](http://127.0.0.1:8766/#hechos/edad?lang=en) | Informal employees and self-employed workers by age | ENAHO year |
| [subempleo](http://127.0.0.1:8766/#hechos/subempleo?lang=en) | Underemployment due to earnings or hours | Informal or formal employment |
| [ingresos](http://127.0.0.1:8766/#hechos/ingresos?lang=en) | Earnings gaps before a job transition | Survey and adjustment |
| [contratos](http://127.0.0.1:8766/#hechos/contratos?lang=en) | Temporary contracts among new hires and all private payroll jobs | Full series or year |
| [temporales](http://127.0.0.1:8766/#hechos/temporales?lang=en) | Outcomes for temporary employees after twelve months | Starting month and employer or contract breakdown |
| [tamano](http://127.0.0.1:8766/#hechos/tamano?lang=en) | Informality rates and headcounts among employees by workplace size | EPEN, ENAHO or private EPEN 2025, year, area and measure |
| [creacion](http://127.0.0.1:8766/#hechos/creacion?lang=en) | Private payroll job creation and destruction by firm size | Year and measure |
| [pensiones](http://127.0.0.1:8766/#hechos/pensiones/2025/total?lang=en) | Among workers with no recent pension contribution, the share required to contribute under each definition | Year and area |
| [retorno](http://127.0.0.1:8766/#hechos/retorno?lang=en) | Informal employment after moving to formal work and share of the initial sample interviewed again | Year since the move |

Under **Earnings and inequality**, [Earnings distribution](https://yarpuy.pe/#distribution/00/total/2025/nominal/density/level/all/net?lang=en) lets you switch between gross and [take-home pay](replication/NET_EARNINGS.md) for formal and informal employees. Both views use net cash profit from the main job (P530A) for own-account workers and employers. Tap the density curve or use the arrow keys to see the [share earning up to each amount](replication/EARNINGS_CDF.md) in S/ 100 steps.

Under **Worker profiles**, [Transitions](https://yarpuy.pe/#workers/transitions/enaho/2024/informal:formal/both/age?lang=en) compares movers and stayers from the same starting category at their first interview. In [Event studies](https://yarpuy.pe/#workers/events/enaho/pooled/informal:formal?lang=en), compare changes in real monthly labor earnings or the [probability of being in the starting category](https://yarpuy.pe/#workers/events/enaho/pooled/informal:formal/gap?lang=en) using all year pairs within a survey or a single pair. See the [annual panel and cdid guide](replication/WORKER_TRANSITIONS.md) for details.

Under **Employment and informality**, [Self-employed businesses](https://yarpuy.pe/#businesses/total/all/percentiles/2025?lang=en) compares sales, business profit and net cash earnings (P530A) for the same operators. Unpaid family labor and paid staff use the full nonfarm business sample. All views can be filtered by area and tax registration. See [how to link the business and employment modules](replication/NEGOCIOS.md).

[Health and pension contributions](replication/CONTRIBUTIONS.md) documents effective rates by pay band, the two EsSalud minimum-base scenarios and differences between the payroll and survey measures (in Spanish).

[Pension mandates and contributions](https://yarpuy.pe/#pensions/total/mix/all/2025?lang=en) assumes that the mandate covers all formal and informal employees and no other workers. Switch to the [rule used by Fietz and coauthors](https://yarpuy.pe/#pensions/total/mix/all/2025/fietz?lang=en) on the same sample and [compare compliance across worker groups](https://yarpuy.pe/#pensions/total/compliance/all/2025?lang=en) from 2013 onward, with a gap in 2020. See the [method and 2022 benchmark](replication/PENSIONS.md). Edit the `pensions.intro`, `pensions.baseline`, `pensions.fietz`, `pensions.reading` and `pensions.method` sections in the [English text](public/textos/en.md).

</details>

### Testing and publication

From Yarpuy, use Python 3.12 and Node.js 24 to run the checks in the [GitHub Pages workflow](.github/workflows/pages.yml).

~~~sh
python -m unittest discover -s replication/tests -p test_checks.py
python replication/checks/release.py
node test_hechos.mjs
node test.cjs --assets-only
~~~

On Windows, `node test_preview.cjs` checks the local server and live reload using a temporary copy. Add `--lan 192.168.1.20` with your private IPv4 address to test a trusted network on port 18767. With Chrome installed, run `npm install` followed by `npm test` to exercise the dashboard on port 18765. Alternatively, `node test.cjs --offline` simulates HTTP responses. Register any new site asset in [serve.ps1](serve.ps1) and [test.cjs](test.cjs).

Estimation scripts write to `replication/work/`. Only Python generates candidate JSON files. Before publishing new figures, compare intermediate files and complete tables across languages using the [documented tolerances](replication/spec/tolerances.csv) and follow the [verification steps](replication/README.md#verificación-y-publicación). Review the fixed figures in both versions of each article.

When changes to `public/` reach `main`, [Actions](https://github.com/paulcorcuera/Yarpuy/actions/workflows/pages.yml) runs the checks. Once they pass, GitHub Pages publishes the entire folder to [yarpuy.pe](https://yarpuy.pe/). Keep microdata, credentials and drafts outside it.

### Licenses and attribution

- **Code.** The [MIT License](LICENSE) covers Yarpuy’s original code, including the code that draws the charts. Retain the copyright and license notice when redistributing the code or substantial portions of it.
- **Articles and chart designs.** Yarpuy’s original articles in both languages and its original chart designs are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). You may share and adapt them, including commercially. Credit Paul J. Corcuera and Yarpuy, link to the original view and the license, and describe your changes.
- **Other materials.** Neither license covers data (including aggregates, map boundaries and CSV downloads), the regional profiles PDF, branding, logos, icons, fonts or third-party materials. Check the terms of each source. The [GitHub icon](public/github.svg) comes from [Octicons](https://github.com/primer/octicons/blob/main/icons/mark-github-16.svg) and includes its own MIT notice. Montserrat retains its [SIL Open Font License 1.1](public/fonts/OFL.txt).

These distinctions also apply when one file contains code, data and text. A sample chart credit is “Paul J. Corcuera, Yarpuy, [Labor-market transitions](https://yarpuy.pe/#hechos/movilidad/enaho?lang=en), chart design under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).” Describe any adaptations.
