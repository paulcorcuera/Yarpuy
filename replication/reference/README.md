# Referencias de precios y salarios

El IPC y los cambios de la remuneración mínima vital (RMV) son insumos de Yarpuy. Los repositorios de encuestas y planilla conservan los montos nominales. Para reproducir el corte publicado se incluyen las observaciones mensuales del índice y las fechas de vigencia. Cada lenguaje calcula sus propios factores.

| Archivo y campo | Fuente y uso |
|---|---|
| `ipc.csv`, `lima` | IPC de Lima Metropolitana desde diciembre de 2006. Desde enero de 2022 se usa [BCRP, PN38705PM](https://estadisticas.bcrp.gob.pe/estadisticas/series/mensuales/resultados/PN38705PM/html). La serie termina en junio de 2026. |
| `ipc.csv`, `lima_archivo` | Serie mensual de Lima de la edición histórica hasta diciembre de 2024. Para la escala `raw` de percentiles se conserva el promedio anual en precisión simple. Esta diferencia de edición es visible en 2024. |
| `ipc.csv`, `national` | [IPC nacional del INEI](https://www.inei.gob.pe/estadisticas/indice-tematico/price-indexes/), enero de 2012 a diciembre de 2025. [Cuadro 4 del informe de enero de 2026](https://www.inei.gob.pe/media/MenuRecursivo/boletines/informe-de-precios-enero-2026.pdf#page=21). Los meses sin índice quedan vacíos. |
| `rmv.csv` | Vigencia y decreto del régimen general. Contrastar con la [serie mensual del BCRP](https://estadisticas.bcrp.gob.pe/estadisticas/series/mensuales/resultados/PN02124PM/html). En agosto de 2011 el valor mensual es S/ 640 y el piso al cierre es S/ 675. |
| `epen_shapes.json` | Trazados y centros de las regiones del visor. Lima y Callao forman una sola región en la EPEN. |
| `payroll_groups.csv` y `payroll_industries.csv` | Correspondencias de categorías de la Planilla Electrónica con los grupos del visor. |

Para un monto del mes `m`, el monto real es el nominal multiplicado por `IPC(base) / IPC(m)`. El ingreso principal se refiere al mes anterior a la entrevista. La planilla usa el mes de registro. La comparación de percentiles de todos los empleos usa el promedio anual del índice. La base general es diciembre de 2025. Para los estudios de empresas se calcula por separado el factor de Lima de junio de 2026.

Al actualizar las series, coteja los meses comunes con la edición previa y documenta las revisiones. La interrupción de la serie nacional antes de enero de 2012 impide calcular un año completo de ingresos principales con esa referencia hasta 2013.

## Umbrales de ingreso

La consulta de 2024 enlaza el anexo oficial de EPEN con la PEA. Los nueve meses disponibles de la comparación de Lima se registran con sus enlaces al BCRP en [imr_lima.csv](imr_lima.csv). La estimación de 2025 usa los ocho grupos de precios de las [rutinas de pobreza del INEI](https://proyectos.inei.gob.pe/iinei/srienaho/descarga/DocumentosZIP/2025-55/1_Rutinas-medicion-pobreza.zip). El archivo `Pobreza-2025_new/Bases/ipc-BASE-2009nh.dta` se descarga al preparar la vivienda trimestral. Se actualizan por separado los componentes alimentario y no alimentario de las líneas de 2024. Los dos programas ponderan los hogares y aplican el coeficiente de miembros por perceptor de 2019 en cada dominio.
