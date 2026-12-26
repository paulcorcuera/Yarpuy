# De los cuadros a las cifras del visor

El visor toma estimaciones de varios archivos y vuelve a calcular índices,
variaciones y porcentajes al elegir un período o grupo. Para contrastar
esta etapa se requieren Node 22.7 o posterior y los mismos entornos de
Python y Stata de las encuestas. Las pruebas se ejecutan en la raíz de
Yarpuy y conservan los resultados en `replication/work/`.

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

Primero completa y coteja en ambos lenguajes los cuadros que sirven de
base. Luego genera los agregados candidatos en `replication/work/candidate/`.
Ejecuta los mismos pasos sin `--archive` y sin `--partial`. Al terminar,
ejecuta la comparación integral que incluye todos los temas. La carpeta
candidata debe contener todos los agregados de la nueva edición y los
textos en `public/hechos/` deben corresponder a ella.

El programa de preparación transpone los niveles del visor a una tabla
común de entrada. Guarda huellas de los agregados y de los textos para
detectar cambios entre la preparación y la comprobación. Los programas
`18_browser` de Stata y Python calculan las transformaciones de forma
independiente. Una discrepancia, una referencia ausente o una edición
incompleta interrumpe la revisión. La comprobación de esta etapa por sí
sola no valida los microdatos de origen.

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
