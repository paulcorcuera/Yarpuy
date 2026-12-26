# Asalariados informales por tamaño de unidad

El cuadro combina la tasa de informalidad dentro de cada tramo y el número estimado de personas con empleo asalariado informal. El tamaño declarado cuenta a todas las personas que laboran en la empresa, negocio o lugar de trabajo, incluida la persona entrevistada. El registro de una empresa y su dotación en la planilla privada son conceptos distintos.

## Población y grupos

Las dos encuestas consideran la ocupación principal de residentes ocupados desde los 14 años con factor laboral válido. Se calcula el total nacional y el de residentes urbanos. La medición anual representa personas con un tipo de empleo y no suma episodios de contratación.

| Encuesta | Empleo asalariado | Informalidad | Tamaño | Peso |
|---|---|---|---|---|
| ENAHO 2013–25 | Clasificación `asalariado` de ENAHO-Peru empleada en `history` | `formal == 0` entre ocupados | `tamano` y `p512b` | `fac500a` |
| EPEN 2022–25 | `ocup300 == 1` y `c310` en 3, 6, 7 | `informal_p == 1` | `c317` y `c317a` | `fac300_anual` |

- El número exacto declarado permite separar las unidades de hasta 20 personas en cuatro tramos de 1, 2–5, 6–10 y 11–20. Las categorías de tamaño de la encuesta bastan para identificar 21–50 y 51 o más.
- El universo amplio de EPEN incluye empleados y obreros de los sectores público y privado, personal del hogar y aprendices o practicantes remunerados. Quienes declararon una sola persona en la unidad en EPEN 2025 eran trabajadores del hogar.
- La comparación privada de la EPEN nacional de 2025 restringe el universo a empleados u obreros de empresas especiales de servicios o de empresa o patrono privado (`c310 == 3` y `c311` en 4, 5). No hay observaciones privadas en el tramo de una persona. La celda es nula. El recorte cambia tanto el numerador como el denominador.
- Se excluyen de las barras las personas sin categoría de tamaño y las que declaran hasta 20 sin detallar cuántas. La cobertura en EPEN es completa en 2024 y 2025. En 2022 y 2023, las omisiones de tamaño en esta encuesta corresponden a las Fuerzas Armadas y la Policía. En ENAHO también hay omisiones. La tabla conserva los totales sin tramo para conciliar el universo.

## Estimaciones y controles

Para cada grupo, `people` suma los pesos de los asalariados informales y `salaried` los de todos los asalariados. La tasa `rate` es 100 veces el cociente. El campo `n` cuenta entrevistas del denominador. Los intervalos de confianza de 95 % usan la linealización de Taylor y conservan todas las unidades primarias de muestreo (UPM) y los estratos de cada encuesta, incluidas las UPM sin asalariados del grupo.

Cada estimación aplica las mismas reglas de precisión que `history` o `trends`. Para el conteo se evalúa el número de entrevistados informales del tramo y para la tasa, el de todos los asalariados del tramo. Las bases inferiores a 30 se reservan. Se marca como referencial un resultado cuando su base tiene menos de 100 observaciones, menos de 30 UPM o un error estándar superior a 15 % del valor. En ENAHO también se marca el error estándar nulo. La bandera del tramo combina ambas estimaciones. El apartado `omitted` distingue un universo sin omisiones de un recuento reservado.

Los programas [Python](python/17_salariedSize.py) y [Stata](stata/17_salariedSize.do) generan 486 registros por ruta. El [exportador](publish/salaried_size.py) compone los seis tramos, el grupo sin clasificación y el corte privado. La prueba `python replication/tests/test_salaried_size.py` compara los resultados con las series públicas, incluidas las tasas de los tramos 2–5 y 51 o más, sus intervalos y sus denominadores.
