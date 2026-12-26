# De los cuadros a las cifras del visor

El visor calcula índices, variaciones y porcentajes al elegir un período
o grupo. Puedes reproducir esas cifras con Stata o con Python. Para
aprobar una edición se comparan los dos resultados y la web. Ejecuta
todos los comandos en la raíz de Yarpuy.

## Reproducir con un solo lenguaje

Elige una fila y ejecuta un comando de la columna que te interese. Se
necesitan los insumos de las encuestas para `surveys` y además los de
PLAME para `all`. Los años completos son necesarios para los índices.

| Lenguaje | Solo encuestas | Edición completa |
| --- | --- | --- |
| Stata | `do replication/stata/0_master.do surveys` | `do replication/stata/0_master.do all` |
| Python | `python replication/python/0_master.py surveys` | `python replication/python/0_master.py all` |

El último paso organiza las estimaciones del mismo lenguaje y ejecuta
`18_browser`. El resultado queda en `replication/work/stata/browser.csv`
o `replication/work/python/browser.csv`. Para esta edición se esperan
423 816 resultados en encuestas y 455 204 con Planilla. La primera
opción omite las remuneraciones mensuales de planilla, los contratos,
la exposición empresarial y la comparación por rama con las encuestas.

Node.js 22.7 o posterior ordena los niveles y registra sus huellas.
En Windows los programas maestros pueden obtener y verificar el
ejecutable automáticamente. Para usar otro ejecutable, indica su ruta
en `YARPUY_NODE`. Los comandos manuales siguientes usan `node` en la
ruta de la terminal. Las fórmulas se ejecutan en Stata o Python sin
leer `public/`, los JSON candidatos ni los cuadros del otro lenguaje.

### Repetir únicamente el último paso

Si ya construiste los cuadros completos de un lenguaje, basta con su
columna. Ejecuta las órdenes `node` en la terminal y `do` dentro de Stata.

| Paso | Stata | Python |
| --- | --- | --- |
| Preparar niveles | `node replication/checks/browser_tables.mjs stata` | `node replication/checks/browser_tables.mjs python` |
| Calcular | `do replication/stata/0_master.do browser 2025 2025` | `python replication/python/0_master.py browser 2025 2025` |
| Registrar huellas | `node replication/checks/browser_tables.mjs stata --seal` | `node replication/checks/browser_tables.mjs python --seal` |

Para un ejercicio de encuestas añade `--surveys` solo al primer comando.
En la carpeta de cada lenguaje se leen `mobility`, `poverty`, `profiles`,
`underemployment`, `trends`, `history`, `prices`, `earnings`, `deciles` e
`imr` en formato CSV. La edición completa agrega `payroll`, `exposure` y
`benchmark`. Un período incompleto interrumpe la preparación.

`browser_source.txt` indica qué preparación está activa. El archivo
`browser_inputs.csv` reúne los niveles, las marcas de reserva y las
bases necesarias. Cada preparación recibe un identificador nuevo.
`browser_run.json` registra el cálculo terminado y `browser_proof.json`
vincula por SHA-256 el resultado con sus cuadros de origen, niveles y
programas. Si cambias un cuadro vuelve a ejecutar los tres pasos.

## Revisar la edición publicada

1. Prepara los niveles agregados con `node replication/checks/browser_inputs.mjs --archive`.
2. En Stata ejecuta `do replication/stata/0_master.do browser 2025 2025`.
3. En la terminal ejecuta `python replication/python/0_master.py browser 2025 2025`.
4. Compara ambas tablas con `python replication/checks/compare.py --partial browser`.
5. Ejecuta `node replication/tests/browser.mjs --archive`.

El año 2025 identifica esta edición. El cálculo incluye los períodos
previos necesarios para los índices y variaciones. El modo de archivo
reproduce los hechos disponibles en `public/`. El cotejo parcial permite
revisar una edición histórica con menos artículos. Ese diagnóstico no
acredita una nueva edición.

## Revisar una edición candidata

1. Ejecuta `all` en ambos lenguajes. Si acabas de cotejar el archivo público, repite el último paso independiente de cada lenguaje con sus cuadros completos.
2. Compara las dos rutas completas con `python replication/checks/compare.py`.
3. Exporta los agregados de Python con `python replication/publish/export_json.py`.
4. Ejecuta `node replication/checks/browser_inputs.mjs` para preparar la referencia de la web y registrar las huellas de los archivos candidatos y los artículos.
5. Ejecuta `node replication/tests/browser.mjs` para contrastar ambas tablas independientes con la web.

La prueba exige dos cálculos completos en modo `tables`. Verifica las
huellas de los CSV locales y de cada resultado antes de cotejar sus
niveles y fórmulas con los del visor. Rechaza una ejecución parcial, la
referencia histórica, una tabla modificada o un cálculo anterior a la
preparación actual. El cotejo de la web por sí solo no valida los
microdatos de origen.

## Qué se comprueba

- Los porcentajes y denominadores de las figuras y las cifras redondeadas
  que aparecen en los hechos en español e inglés. Las tasas por edad usan
  todos los ocupados del grupo e incluyen las categorías distintas de las
  dos trazadas en la figura.
- Las variaciones en puntos porcentuales y en porcentaje y los índices
  con base anual, trimestral y mensual en 2022, 2022T1 y enero de 2022.
  El cambio interanual conserva el mes o trimestre de referencia. Una
  estimación marcada impide comparar los dos extremos.
- Los ingresos expresados en múltiplos de la RMV. En las descargas se
  distinguen la densidad, el porcentaje con ingreso inferior a una RMV y
  el acumulado hasta cada umbral incluidos los empates. Se prueban montos
  justo por debajo, en y por encima de cada decil. Las pruebas de IMR
  incluyen el criterio prioritario de horas y la excepción de Lima.
- Las comparaciones de la planilla con ENAHO y EPEN por rama y período,
  con las referencias y agrupaciones del visor. Las distancias absolutas
  se ponderan por tamaño inicial de rama. Para Lima y Callao en 2023–2024,
  con puestos y siete ramas, los resultados redondeados son 5,92 y 8,61
  puntos porcentuales, respectivamente.
- Los pesos de empresas, puestos y masa salarial y las contribuciones al
  costo agregado. Las pruebas de descarga llaman a las funciones de
  JavaScript del sitio y examinan las celdas antes de guardar el archivo.
  Se ejecutan en memoria, sin abrir una ventana ni escribir en `public/`.

## Atlas y fichas en PDF

Prepara `trends` de 2022 a 2025 en Python y Stata. Instala la dependencia
de lectura con `python -m pip install pypdf==6.10.0`. Ejecuta
`python replication/checks/atlas.py --archive` para la edición publicada
o `python replication/checks/atlas.py` para una carpeta candidata que ya
contenga `territories.js` y `perfiles-departamentales.pdf`.

El programa compara las 400 estimaciones del atlas con cada tabla de
tendencias. Verifica los intervalos, las bases, las marcas de precisión
y los recuentos redondeados. Después lee la portada y las 24 fichas
departamentales del documento. Comprueba los valores, las diferencias
frente al país y frente al año anterior, las comparaciones omitidas por
baja precisión y el número de enlaces. Esta prueba revisa el documento
existente. No sustituye el PDF ni modifica su diseño.
