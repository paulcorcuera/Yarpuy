# Yarpuy

Observatorio del Mercado Laboral Peruano. Esta edición reúne el visor, seis hechos estilizados en español e inglés y los datos agregados necesarios para explorar los gráficos. Funciona sin servicios externos.

## Reproducir las estadísticas

Empieza por la [guía de replicación](replication/README.md). Incluye un ejemplo de pobreza laboral con la ENAHO 2025, los pasos en Stata y Python y el [estado de cada serie](replication/spec/coverage.csv). La [reconstrucción de PLAME 2020–2025](replication/PLAME.md#qué-se-verificó-con-datos-reales) reproduce los resultados en ambos lenguajes. El visor conserva la edición anterior mientras se revisan las diferencias en las brechas salariales y la descomposición de varianza.

| Fuente | Repositorio de datos | Versión de referencia |
|---|---|---|
| Encuesta Nacional de Hogares del INEI | [ENAHO-Peru](https://github.com/paulcorcuera/ENAHO-Peru) | [9ff3116](https://github.com/paulcorcuera/ENAHO-Peru/tree/9ff31169ebe6712b683c8088af6594bcc487e999) |
| Encuesta Permanente de Empleo Nacional del INEI | [EPEN-Peru](https://github.com/paulcorcuera/EPEN-Peru) | [2b44540](https://github.com/paulcorcuera/EPEN-Peru/tree/2b445405991d8631cca86a7083b9288f5a9da40d) |
| Planilla Electrónica del MTPE | [PLAME-Peru-public](https://github.com/paulcorcuera/PLAME-Peru-public) | [904334e](https://github.com/paulcorcuera/PLAME-Peru-public/tree/904334e55c1dc2a9fe4035cd462357a259291d2e) |

Cada repositorio descarga y prepara bases nominales locales. Yarpuy calcula los indicadores, aplica el IPC y compara los ingresos con la RMV. Ambas rutas generan cuadros para consulta. Solo Python prepara los archivos JSON del visor. Para publicar cifras nuevas se exige que ambas rutas coincidan dentro de las [tolerancias documentadas](replication/spec/tolerances.csv).

## Vista previa en Windows

Con una copia del repositorio, elige cómo ver tus cambios. No necesitas instalar dependencias ni esperar a que funcione el dominio.

| Para ver el sitio | Abre con doble clic | Para detenerlo |
|---|---|---|
| Solo en este PC | [start.cmd](start.cmd) y entra en [Inicio](http://127.0.0.1:8765/) | **Ctrl+C** en la ventana |
| En este PC y otros dispositivos de tu red | [ver-en-red.cmd](ver-en-red.cmd) y abre en cada dispositivo la dirección que muestra la ventana, incluido el puerto `8767` | [cerrar-red.cmd](cerrar-red.cmd) o **Ctrl+C** |

Guarda los cambios en el PC que ejecuta el visor. Las pestañas visibles se actualizan en unos dos segundos. Para cambiar la portada edita [home.js](public/home.js). Las etiquetas están en [labels.js](public/labels.js) y las notas en [es.md](public/hechos/es.md) y [en.md](public/hechos/en.md). En red se recarga la página completa. Para conservar el punto seleccionado al corregir una nota, usa la vista local de la sección siguiente.

Usa la vista en red solo en una red de confianza. Cualquier equipo de la misma subred puede leer los archivos del sitio, incluidos los cambios sin publicar. La vista no permite escribir en el repositorio. Mantén el PC encendido y la ventana abierta. Si hay varias redes, ejecuta `.\ver-en-red.cmd -LanAddress 192.168.1.20` con la IPv4 de tu adaptador. Si el teléfono no conecta, comprueba que esté en la misma subred, que no use datos móviles o una red de invitados y que el firewall permita la conexión al puerto indicado.

## Editar desde otro PC

1. Clona el [repositorio](https://github.com/paulcorcuera/Yarpuy) con GitHub Desktop o con `git clone https://github.com/paulcorcuera/Yarpuy.git`. Si ya tienes una copia, selecciona tu rama y actualízala con **Pull origin** o `git pull --ff-only`.
2. Para trabajar en un borrador, crea una rama, por ejemplo con `git switch -c borrador`. Abre la carpeta en tu editor e inicia la vista previa que prefieras. Para editar desde el navegador también puedes usar [github.dev](https://github.dev/paulcorcuera/Yarpuy) con esa rama.
3. Para continuar en otro PC, guarda los cambios en un commit y sube la rama a GitHub. En el otro equipo, selecciona y actualiza esa rama antes de editar. Cada visor lee su propia copia. Los cambios hechos en GitHub aparecen al actualizarla.

**Publicación.** Al integrar cambios de `public/` en `main` se activa la publicación de GitHub Pages. Las herramientas de vista previa se guardan en la raíz del repositorio y quedan fuera del sitio publicado.

## Editar una nota y ver el resultado

1. En Windows, abre [ver-hechos.cmd](ver-hechos.cmd) con doble clic y deja la ventana abierta. Si el visor ya está activo, entra en [Hechos estilizados](http://127.0.0.1:8766/#hechos).
2. Abre [public/hechos/es.md](public/hechos/es.md) en un editor de texto, por ejemplo VS Code. Coloca el navegador al lado y selecciona la nota que vas a editar.
3. Cambia el titular o un párrafo. Guarda en UTF-8 con **Ctrl+S**. En la pestaña visible, Yarpuy detecta el cambio en unos dos segundos y conserva el filtro y el punto seleccionado. Si aparece un aviso de formato, corrige el archivo y vuelve a guardar. La última versión válida se mantiene mientras la pestaña siga abierta.
4. La traducción se edita por separado en [public/hechos/en.md](public/hechos/en.md). El botón **EN** permite revisarla. Abre [cerrar-hechos.cmd](cerrar-hechos.cmd) para detener la vista previa, incluso si está en segundo plano.

No se necesita Node, un compilador ni editar HTML para escribir las notas. Abre siempre la dirección local porque la página lee archivos por HTTP. Para ver la portada usa [Inicio](http://127.0.0.1:8766/#inicio). Si prefieres iniciar desde PowerShell, ejecuta `.\ver-hechos.cmd`. Para elegir otro puerto usa `.\start.cmd -Hechos -Port 8770`.

## Estructura del Markdown

El primer `#` da título a la página y el párrafo siguiente la introduce. Cada nota empieza con su clave y un título `##` en texto plano. El primer párrafo acompaña al gráfico. Los siguientes desarrollan la evidencia y sus límites. Deja líneas en blanco entre bloques. La última línea contiene los enlaces a las vistas de detalle.

```markdown
<!-- movilidad -->
## Título del hallazgo

Un primer párrafo con **la comparación principal**.

*Cómo leerlo.* Describe la población, el período y el límite de la comparación.

[Matriz ENAHO](#mobility/enaho/2024/total/1/0/quarter/matrix) · [Matriz EPEN](#mobility/epen/2024/total/1/0/quarter/matrix)
```

Puedes reordenar bloques completos. Conserva las seis claves, una vez cada una, y las rutas de los enlaces. Puedes cambiar las etiquetas entre corchetes. Se admite negrita, cursiva y tablas como la de edad. El lector trata el HTML como texto y solo admite enlaces internos al módulo correspondiente.

| Clave y vista local | Comparación | Control |
|---|---|---|
| [movilidad](http://127.0.0.1:8766/#hechos/movilidad) | Destinos al año siguiente de los asalariados informales | ENAHO o EPEN |
| [pobreza](http://127.0.0.1:8766/#hechos/pobreza) | Informalidad entre pobres y pobreza entre informales | Año en la curva |
| [edad](http://127.0.0.1:8766/#hechos/edad) | Asalariados informales e independientes entre los ocupados de cada edad | Año de la ENAHO |
| [subempleo](http://127.0.0.1:8766/#hechos/subempleo) | Subempleo por ingresos y por horas | Informales o formales |
| [ingresos](http://127.0.0.1:8766/#hechos/ingresos) | Diferencia de ingresos previa al cambio laboral | Encuesta y brechas con y sin ajuste |
| [contratos](http://127.0.0.1:8766/#hechos/contratos) | Proporción de temporales entre los nuevos contratos y en el total de puestos de la planilla privada | Serie completa o año |

Mueve el puntero, toca el gráfico o usa las flechas con el gráfico enfocado. **Tabla** muestra todos los valores. **Descargar CSV** guarda los datos y **Descargar PNG** guarda el gráfico. **Copiar enlace** conserva la nota, el filtro, el idioma y la vista elegida. Una dirección en `127.0.0.1` solo funciona donde se ejecuta el visor.

## Datos y control de calidad

El [sexto hecho](public/hechos/es.md#en-2025-cuatro-de-cada-cinco-nuevos-contratos-en-la-planilla-privada-fueron-temporales) compara la proporción de temporales entre los nuevos contratos y en el total de puestos. Los programas de [Stata](replication/stata/08_payroll.do) y [Python](replication/python/08_payroll.py) calculan los conteos nacionales desde los padrones mensuales de [PLAME-Peru-public](https://github.com/paulcorcuera/PLAME-Peru-public). Solo [Python](replication/publish/payroll.py) genera [payrollContracts.json](public/payrollContracts.json). Consulta los [pasos para reproducir el gráfico](replication/PLAME.md#nuevos-contratos-y-total-de-puestos).

Enero de 2020 sirve de base para la primera comparación, en febrero de 2020. Se cuenta un nuevo contrato cuando el vínculo trabajador–empresa no figuraba el mes anterior. Una renovación o un cambio de modalidad sin interrupción no genera un nuevo contrato en esta serie. Las separaciones se deducen restando a los nuevos contratos la variación mensual del total de puestos.

El numerador incluye las nueve modalidades temporales del D. Leg. 728 y el denominador conserva todos los tipos de contrato. El porcentaje anual divide el número de nuevos contratos temporales del año entre el total de nuevos contratos del año. El enlace a transiciones sigue a personas según su puesto principal y usa otra población.

Las cifras que escribes en el relato son fijas. Cambiar una selección permite contrastarlas con otras poblaciones o períodos. Los gráficos consultan los agregados de `public/` a través de [factsData.js](public/factsData.js). Para renovar la edición, genera y valida los agregados en el proyecto de investigación, traslada los JSON aprobados y verifica ambos textos. Al guardar JSON, CSS, HTML o JavaScript del visor, los lanzadores de Windows recargan la página. Si añades un archivo, registra su ruta en `serve.ps1` y en la lista de archivos de `test.cjs`.

En Windows, `node test_preview.cjs` comprueba el acceso local de solo lectura y la detección de cambios en una copia temporal. Para probar también la vista en red, añade `--lan 192.168.1.20` con tu IPv4 privada. La prueba comparte la copia en el puerto `18767` durante unos segundos.

Con Node 22.7 o posterior, `node test_hechos.mjs` contrasta cifras, rangos y filtros en ambos idiomas, y valida el formato. La prueba espera encontrar los porcentajes citados en esta edición. Si cambias el argumento, revisa también esa expectativa. Con Chrome instalado, `npm install` y `npm test` permiten ejecutar además la prueba del visor en Windows en el puerto 18765. Como alternativa, `node test.cjs --offline` simula las respuestas HTTP con los mismos archivos.

## Publicación en GitHub Pages

El código y el sitio en GitHub Pages son públicos. El flujo de publicación sube únicamente la carpeta `public/`, incluida la totalidad de los datos agregados, los archivos Markdown y el PDF. Mantén fuera de esa carpeta los borradores, los microdatos y las credenciales.

Los cambios de `public/` en la rama `main` pasan por `node test_hechos.mjs` y `node test.cjs --assets-only`. Si las pruebas pasan, GitHub publica el sitio. Puedes consultar la dirección activa y el último despliegue en [Actions](https://github.com/paulcorcuera/Yarpuy/actions/workflows/pages.yml). También se puede publicar manualmente desde ese flujo.

El dominio previsto es `yarpuy.pe`. La dirección de producción se configura en Settings → Pages. Se usan rutas relativas para conservar las vistas y los enlaces con filtros tanto en un subdirectorio como en la raíz del dominio.

## Licencias y atribución

- **Código.** La [licencia MIT](LICENSE) cubre el código original de Yarpuy, incluido el que genera los gráficos. Al distribuir el código o una parte sustancial, conserva el aviso de autoría y la licencia.
- **Artículos y diseño de los gráficos.** Los artículos originales de Yarpuy en español e inglés y el diseño original de los gráficos se ofrecen bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Puedes compartirlos y adaptarlos, incluso con fines comerciales. Atribuye la obra a Paul J. Corcuera y a Yarpuy, enlaza el original y la licencia, e indica los cambios que hagas.
- **Otros materiales.** Ambas licencias excluyen los datos (incluidos los agregados, los mapas de límites y las descargas CSV), el PDF de perfiles departamentales, la marca, los logotipos, los iconos, las tipografías y los materiales de terceros. Consulta las condiciones de cada fuente. Montserrat conserva su [SIL Open Font License 1.1](public/fonts/OFL.txt).

El alcance depende del tipo de material, incluso si un archivo JavaScript o HTML contiene tanto código como datos o texto. Para citar un gráfico, usa el enlace de la vista correspondiente. Por ejemplo, «Paul J. Corcuera, Yarpuy, [Movilidad laboral](https://yarpuy.pe/#hechos/movilidad/enaho), diseño del gráfico bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)». Si lo adaptas, describe brevemente los cambios.
