# Yarpuy

Observatorio del Mercado Laboral Peruano. Esta edición reúne el visor, cinco hechos estilizados en español e inglés y los datos agregados necesarios para explorar los gráficos. Funciona sin servicios externos.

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

Puedes reordenar bloques completos. Conserva las cinco claves, una vez cada una, y las rutas de los enlaces. Puedes cambiar las etiquetas entre corchetes. Se admite negrita, cursiva y tablas como la de edad. El lector trata el HTML como texto y solo admite enlaces internos al módulo correspondiente.

| Clave y vista local | Comparación | Control |
|---|---|---|
| [movilidad](http://127.0.0.1:8766/#hechos/movilidad) | Destinos al año siguiente de los asalariados informales | ENAHO o EPEN |
| [pobreza](http://127.0.0.1:8766/#hechos/pobreza) | Informalidad entre pobres y pobreza entre informales | Año en la curva |
| [edad](http://127.0.0.1:8766/#hechos/edad) | Asalariados informales e independientes entre los ocupados de cada edad | Año de la ENAHO |
| [subempleo](http://127.0.0.1:8766/#hechos/subempleo) | Subempleo por ingresos y por horas | Informales o formales |
| [ingresos](http://127.0.0.1:8766/#hechos/ingresos) | Diferencia de ingresos previa al cambio laboral | Encuesta y brechas con y sin ajuste |

Mueve el puntero, toca el gráfico o usa las flechas con el gráfico enfocado. **Tabla** muestra todos los valores. **Descargar CSV** guarda los datos y **Descargar PNG** guarda el gráfico. **Copiar enlace** conserva la nota, el filtro, el idioma y la vista elegida. Una dirección en `127.0.0.1` solo funciona donde se ejecuta el visor.

## Datos y control de calidad

Las cifras que escribes en el relato son fijas. Cambiar una selección permite contrastarlas con otras poblaciones o períodos. Los gráficos consultan los agregados de `public/` a través de [factsData.js](public/factsData.js). Para renovar la edición, genera y valida los agregados en el proyecto de investigación, traslada los JSON aprobados y verifica ambos textos. Reinicia el servidor si cambias JSON, CSS o JavaScript. La recarga automática se aplica al Markdown en local.

Con Node 22.7 o posterior, `node test_hechos.mjs` contrasta cifras, rangos y filtros en ambos idiomas, y valida el formato. La prueba espera encontrar los porcentajes citados en esta edición. Si cambias el argumento, revisa también esa expectativa. Con Chrome instalado, `npm install` y `npm test` permiten ejecutar además la prueba del visor en Windows en el puerto 18765. Como alternativa, `node test.cjs --offline` simula las respuestas HTTP con los mismos archivos.

## Publicación en GitHub Pages

El repositorio de trabajo se mantiene privado. El sitio en GitHub Pages es público. El flujo de publicación sube únicamente la carpeta `public/`, incluida la totalidad de los datos agregados, los archivos Markdown y el PDF. Mantén fuera de esa carpeta los borradores, los microdatos y las credenciales.

Los cambios de `public/` en la rama `main` pasan por `node test_hechos.mjs` y `node test.cjs --assets-only`. Si las pruebas pasan, GitHub publica el sitio. Puedes consultar la dirección activa y el último despliegue en [Actions](https://github.com/paulcorcuera/Yarpuy/actions/workflows/pages.yml). También se puede publicar manualmente desde ese flujo.

El dominio previsto es `yarpuy.pe`. La dirección de producción se configura en Settings → Pages. Se usan rutas relativas para conservar las vistas y los enlaces con filtros tanto en un subdirectorio como en la raíz del dominio.

## Licencias y atribución

- **Código.** La [licencia MIT](LICENSE) cubre el código original de Yarpuy, incluido el que genera los gráficos. Al distribuir el código o una parte sustancial, conserva el aviso de autoría y la licencia.
- **Artículos y diseño de los gráficos.** Los artículos originales de Yarpuy en español e inglés y el diseño original de los gráficos se ofrecen bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Puedes compartirlos y adaptarlos, incluso con fines comerciales. Atribuye la obra a Paul J. Corcuera y a Yarpuy, enlaza el original y la licencia, e indica los cambios que hagas.
- **Otros materiales.** Ambas licencias excluyen los datos (incluidos los agregados, los mapas de límites y las descargas CSV), el PDF de perfiles departamentales, la marca, los logotipos, los iconos, las tipografías y los materiales de terceros. Consulta las condiciones de cada fuente. Montserrat conserva su [SIL Open Font License 1.1](public/fonts/OFL.txt).

El alcance depende del tipo de material, incluso si un archivo JavaScript o HTML contiene tanto código como datos o texto. Para citar un gráfico, usa el enlace de la vista correspondiente. Por ejemplo, «Paul J. Corcuera, Yarpuy, [Movilidad laboral](https://yarpuy.pe/#hechos/movilidad/enaho), diseño del gráfico bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)». Si lo adaptas, describe brevemente los cambios.
