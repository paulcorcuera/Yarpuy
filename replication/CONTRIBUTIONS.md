# Aportes de salud y pensiones

El visor compara dos simulaciones de salud sobre los mismos pagos positivos. El cambio en puntos porcentuales es la diferencia entre tasas con y sin base mínima, con el signo correspondiente al escenario seleccionado. Las tasas se restan antes de redondear. No se observa si el empleador depositó los aportes.

## Qué entra en las tasas

Cada tasa es `100 × suma de aportes / suma de remuneraciones` en el tramo. Los cortes en múltiplos de la remuneración mínima vital (RMV) son 0.5, 1, 1.5, 2, 3 y 5. Cada corte entra en el tramo que comienza en él. Los agregados no aíslan a quienes ganan exactamente una RMV.

- **Planilla privada del MTPE, 2024–2025.** Cada fila de origen es un puesto en un mes. La suma anual conserva los puestos-mes. Se usa la remuneración permanente publicada, limitada al percentil 99 mensual. Puede cubrir solo una fracción del mes y diferir de la base afecta. Los pagos sin régimen identificable siguen en el denominador aunque no se les impute el aporte correspondiente. Véanse [Python](python/09_contributions.py) y [Stata](stata/09_contributions.do).
- **ENAHO, 2023–2025.** Asalariados privados de 14 años o más en el empleo principal, con opción de restringir al empleo formal. Se mensualizan el pago bruto monetario y el descuento previsional declarado, incluidos los descuentos de cero. Se usa el factor de expansión anual. Se simula EsSalud regular solo si se declara al centro de trabajo como aportante. A los demás se les asigna cero en el numerador de salud. La encuesta no vincula la cobertura con un empleo específico ni permite reproducir todos los regímenes. Véanse [Python](python/09_survey_contributions.py) y [Stata](stata/09_survey_contributions.do).

La [serie de RMV](reference/rmv.csv) pasa de [S/ 1,025 desde mayo de 2022](https://www.gob.pe/institucion/mtpe/noticias/597306-gobierno-aumento-el-sueldo-minimo-a-s-1-025) a [S/ 1,130 desde enero de 2025](https://www.gob.pe/institucion/mtpe/normas-legales/6335262-006-2024-tr). Planilla usa el mes registrado y ENAHO el mes anterior a la entrevista. Por ello, en las entrevistas de enero de 2025 aún se usa S/ 1,025.

## Salud a cargo del empleador

Sea `w` el pago mensual positivo y `m` la RMV. El escenario sin base mínima es hipotético. En Planilla elimina simultáneamente los dos pisos de salud modelados.

| Cobertura | Con base mínima | Sin base mínima |
| --- | --- | --- |
| EsSalud regular, sin ajuste agrario | `0.09 × max(w, m)` | `0.09 × w` |
| EsSalud pesquero | `0.09 × max(w, 4.4 × m)` | `0.09 × w` |
| EsSalud regular y régimen agrario de la Ley 31110 | `0.06 × w` | `0.06 × w` |
| SIS Microempresas | S/ 15 | S/ 15 |

- **EsSalud regular.** El artículo 6 de la Ley 26790 y su reglamento mantienen el mínimo incluso con un [inicio a mitad de mes](https://www.sunat.gob.pe/pdt/pdtModulos/independientes/p601/faq/detalleDecl.html) o [jornada parcial](https://www.sunat.gob.pe/pdt/pdtModulos/independientes/p601/faq/regTrabajador.html). Con subsidios por maternidad o incapacidad temporal se prorratea el mínimo por los días sin subsidio, según el [Informe 003-2007 de SUNAT](https://www.sunat.gob.pe/legislacion/oficios/2007/oficios/i0032007.htm). En los datos abiertos faltan los días subsidiados. La simulación ignora ese ajuste y calcula antes de créditos por EPS y de primas adicionales.
- **Pesca.** El artículo 27 de la [Ley 30003](https://www3.congreso.gob.pe/Docs/DGP/DIDP/files/ley_30003.pdf) establece el aporte del armador para los trabajadores pesqueros comprendidos. El piso de 4.4 RMV explica que los escenarios puedan diferir incluso para pagos superiores a una RMV.
- **Régimen agrario.** En 2023 regían tasas de 6 % u 8 % según los criterios de empleo y ventas del artículo 9 de la [Ley 31110](https://busquedas.elperuano.pe/dispositivo/NL/1916568-7). El [Informe 008-2022 de SUNAT](https://www.sunat.gob.pe/legislacion/oficios/2022/informe-oficios/i008-2022-7T0000.pdf) trató la base mínima de afiliados regulares contratados por menos de un mes bajo ese marco. Para los dos años de Planilla rige el artículo 9 de la [Ley 31969](https://busquedas.elperuano.pe/dispositivo/NL/2249422-1), que fija el 6 % sobre los conceptos remunerativos efectivamente abonados desde enero de 2024. Véase la [actualización de PLAME](https://www.sunat.gob.pe/legislacion/superin/2024/000017-2024.pdf). La simulación aproxima la cobertura con el régimen registrado y usa el pago publicado sin piso agrario. ENAHO no modela este trato diferenciado en ningún año.
- **SIS Microempresas.** Se modela únicamente el aporte mensual del empleador por trabajador afiliado, según la [guía del SIS](https://cdn.www.gob.pe/uploads/document/file/2913882/2819848-guia-para-periodistas-2024.pdf).

## Pensiones

El selector de salud deja intactas las pensiones. En Planilla se aproxima el descuento ordinario del trabajador a partir del régimen registrado, sin ajustar por bases mínimas. ENAHO usa el descuento declarado, que puede incluir primas y cargos. No deben sumarse estos descuentos al costo del empleador.

- **Sistema Nacional de Pensiones (ONP).** Se aplica el [13 %](https://orientacion.sunat.gob.pe/08-tasa-y-calculo-del-aporte-al-snp-onp) a `w`. La base legal es la remuneración asegurable. El mínimo se vincula a lo que corresponde por la labor y puede ser proporcional si no se cubren la jornada o los días completos, según [SUNAT](https://orientacion.sunat.gob.pe/3290-07-principales-conceptos-gravados-con-el-aporte-a-la-onp).
- **Sistema Privado de Pensiones.** Se aproxima solo el 10 % destinado a la cuenta individual del dependiente ordinario. El [artículo 30 del TUO](https://www.sbs.gob.pe/Portals/0/jer/LEYES_SPP/2023/TUO_Ley_SPP_13-01-2023.pdf) y la [SBS](https://www.sbs.gob.pe/sistema-privado-de-pensiones/deberes-y-derechos-del-afiliado) distinguen el aporte al fondo, la prima de seguro con tope de remuneración y la retribución de la AFP según su esquema. El mínimo de los independientes no se aplica automáticamente a los dependientes.
- **Reforma previsional.** El artículo 11.3 de la [Ley 32123](https://busquedas.elperuano.pe/dispositivo/NL/2328060-1), vigente desde septiembre de 2025, permite el cálculo proporcional en jornadas o períodos incompletos. La unidad de aporte para acreditar tiempo previsional puede ser fraccionaria, según el artículo 42 del [D. S. 189-2025-EF](https://busquedas.elperuano.pe/dispositivo/NL/2435408-1). El artículo 8 de la ley tiene vigencia diferida y no fundamenta las tasas históricas de esta serie.
- **Pesca y otros casos especiales.** Para los trabajadores pesqueros comprendidos, la [Ley 30003, artículos 9 y 14](https://www3.congreso.gob.pe/Docs/DGP/DIDP/files/ley_30003.pdf) contemplaba un mínimo previsional de una RMV, 8 % del trabajador y 5 % del armador. La [Ley 32123](https://busquedas.elperuano.pe/dispositivo/NL/2328060-1) prevé un aumento gradual al 10 % y crea el fondo complementario al que se dirige el 5 % del armador, con [declaración en PLAME desde septiembre de 2025](https://www.sunat.gob.pe/legislacion/superin/2025/000295-2025.pdf). La simulación no reconstruye esos casos ni otros aportes especiales. No imputa montos a «otros», «pendiente de elección» o «no determinado». Los registros sin régimen aplicable entran con aporte cero.

## Control con agregados

En [Planilla 2025](../public/contributions.json), para el año completo y pagos inferiores a media RMV, la fila `2025.all.rows[1]` arroja `100 × health / pay = 15.96 %` y `100 × healthNoFloor / pay = 7.86 %`. La diferencia sin redondear es 8.10078 puntos porcentuales. La mezcla de regímenes impide atribuirla por completo a EsSalud regular. En [ENAHO](../public/surveyContributions.json) el primer tramo tiene precisión limitada, por lo que el destacado usa el siguiente tramo sin alerta por debajo de una RMV.

El ejemplo legal del visor aísla EsSalud regular. En 2025, con S/ 565 por medio mes y sin subsidios ni créditos, el empleador aporta `0.09 × 1,130 = S/ 101.70`, equivalente al 18 % del pago. Con S/ 1,130 o S/ 2,260 paga S/ 101.70 o S/ 203.40, respectivamente, el 9 % en ambos casos. Es un ejemplo de la regla, independiente de la mezcla observada.
