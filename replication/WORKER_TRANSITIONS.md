# Perfil inicial y estudios de eventos del ingreso y la situación laboral

En **Perfil del trabajador**, elige **Transiciones** para comparar las características iniciales de dos grupos que partían de la misma situación. La casilla de comparación añade o retira a quienes permanecieron. Abre **Estudios de eventos** para comparar la variación del **Ingreso laboral** o de la **Probabilidad de estar en la categoría inicial** entre quienes cambiaron y quienes permanecieron. Al entrar desde **Transiciones** se conservan la encuesta, el par y la transición. Al entrar directamente se muestran **Todos los pares** de la encuesta. Si vuelves desde esa vista a los perfiles, verás el par más reciente.

## A quién se compara

Cada par sigue a las mismas personas de 14 años o más entre dos entrevistas consecutivas. La primera define el origen. La segunda define el destino. La comparación es nacional. Se usan 18 pares de ENAHO desde 2007–2008 hasta 2024–2025 y tres pares de EPEN desde 2022–2023 hasta 2024–2025.

| Origen y destino, en ambos sentidos | Criterio en cada entrevista | Quién permanece |
|---|---|---|
| Empleo informal ↔ formal | `formal` igual a 0 o 1 en la ocupación principal | Conserva la formalidad inicial, aunque cambie de categoría ocupacional |
| Asalariado ↔ independiente | `estado` en 1 y 2 frente a 3 | Conserva el tipo de trabajo inicial, aunque cambie de formalidad |
| Asalariado informal ↔ asalariado formal | `estado` igual a 2 frente a 1 | Continúa como asalariado con la misma formalidad |
| Asalariado informal ↔ independiente | `estado` igual a 2 frente a 3 | Continúa como asalariado informal o como independiente, según el origen |

Los independientes incluyen a los empleadores. La formalidad general se mide entre ocupados con formalidad observada, incluso cuando falta la categoría ocupacional. En cambio, los perfiles de la matriz de movilidad requieren también una categoría conocida en ambos años. Las comparaciones se superponen y no se suman. Permanecer en una categoría no exige mantener el mismo empleador.

En ENAHO se utiliza el enlace oficial entre personas, con coincidencia de sexo y diferencia de edad de cero a dos años. El mes puede variar entre entrevistas. El peso es el factor longitudinal del par. En EPEN se toma la primera entrevista del año y se sigue a la persona en el mismo mes del año siguiente con el peso inicial. Se excluyen enlaces ambiguos de acuerdo con los criterios de cada [repositorio de origen](spec/sources.csv).

## Cómo leer el perfil

Los indicadores describen el primer año. Las medias y los porcentajes usan los pesos del par y las respuestas válidas para cada característica. Los tamaños de muestra son conteos sin ponderar. El CSV incluye los pares de la encuesta para los grupos que se muestran.

* La edad se expresa en años cumplidos. Se muestran las proporciones de mujeres y residentes rurales.
* Casados corresponde a `P209 = 2` entre respuestas de 1 a 6. Excluye a los convivientes. La EPEN disponible carece de esta variable.
* Secundaria completa o más corresponde a `nivel` de 6 a 11. Superior completa incluye los niveles 8, 10 y 11 de la clasificación armonizada. Se excluyen los niveles fuera de 1 a 11 del denominador.
* Las horas semanales de todos los empleos incluyen de 0 a 168 horas.

Se exigen 100 personas, 30 unidades primarias de muestreo (UPM) y un tamaño efectivo de Kish de 50 por grupo e indicador. Una proporción requiere al menos cinco observaciones en cada categoría. Las seis referencias de permanencia se calculan una sola vez por par. Por ejemplo, los independientes que permanecen son los mismos en las dos comparaciones que parten del trabajo independiente.

## Ingreso laboral mensual real

Se estima un estudio por encuesta, par y sentido de la transición. El resultado es el ingreso mensual de la ocupación principal (`ingreso` en las bases preparadas). Se usa la remuneración monetaria mensualizada o la ganancia del independiente en ENAHO y `INGTOTP` en EPEN. Se conservan ceros y pérdidas observadas. Los faltantes no se sustituyen por cero. Se convierte el monto a soles de diciembre de 2025 mediante el [IPC de Lima](reference/ipc.csv) del mes de referencia. Esta serie de precios cubre toda la ventana desde diciembre de 2006. Las definiciones del ingreso pueden diferir entre encuestas.

El año 0 es la segunda entrevista del par. La fecha de referencia −1 es la primera. Se requieren ingresos observados en ambas fechas. Cada persona conserva el grupo que le asigna el par aunque cambie de categoría en otras entrevistas. El evento describe el cambio observado en ese intervalo y puede haber movimientos previos o posteriores. El año exacto de la primera transición de la vida laboral se desconoce.

En ENAHO se enlaza la llave de destino de un par con la de origen del siguiente. Se admiten hasta dos visitas anuales adicionales a cada lado del par, desde −3 hasta +2. Se mantiene el peso del par central. La muestra en cada fecha debe satisfacer los mínimos de personas, UPM y tamaño efectivo en ambos grupos. En EPEN los paneles no tienen una tercera entrevista a la misma distancia anual para la misma persona. Solo se muestran −1 y 0. El cambio de la composición de la muestra, la pérdida de seguimiento y las condiciones de entrevista durante la pandemia pueden afectar los resultados.

El [programa en R](r/worker_events.R) usa [cdid](https://cran.r-project.org/package=cdid) 1.4.0.0. Para cada par se define una cohorte de quienes cambian y un grupo de comparación de quienes permanecen. Se usa `att_gt` en modo encadenado con `est_method = "ipw"`, constante sin otras covariables, `base_period = "universal"` y ponderaciones fijas por persona. `aggte(type = "dynamic")` expresa el resultado en tiempo de evento. Con dos fechas se verifica que coincida con el cambio medio ponderado de quienes cambian menos el de quienes permanecen. Con más fechas se combinan las comparaciones disponibles en el panel incompleto. Se reportan intervalos normales puntuales del 95 % con errores agrupados por UPM inicial. El cero en −1 es una normalización.

Los perfiles y los estudios son descriptivos. La selección en la transición puede depender de cambios previos del ingreso. Estos datos por sí solos no acreditan tendencias paralelas ni permiten atribuir la diferencia al cambio laboral.

## Cómo se combinan los pares de años

Cada encuesta aporta ocho estudios conjuntos por resultado, uno por sentido de cada transición. Para cada estudio se alinean los registros de todos los pares según el tiempo transcurrido desde el cambio. Cada combinación de persona y par recibe un identificador propio. La misma persona puede permanecer en un par y cambiar en otro. Se estima un modelo con cdid por resultado sobre esos registros y se agrupan los errores por el código original de la UPM de origen a través de los años. Se usa `conglome_o` en ENAHO y `conglomerado` como texto en EPEN, ya que el índice `he_upm` se vuelve a numerar cada año.

Dentro de cada par y grupo se divide el peso de la persona por la suma de pesos de quienes tienen ingreso observado en ambas fechas centrales. Se aplica una escala común para que el peso medio sea uno. Así, cada par recibe la misma ponderación en −1 y 0 tanto entre quienes cambian como entre quienes permanecen. En 0, la estimación equivale al promedio simple de las diferencias en diferencias de los pares. La incertidumbre se calcula sobre la muestra conjunta. En las entrevistas adicionales se mantienen los pesos iniciales, por lo que la composición puede variar con el seguimiento.

En ENAHO contribuyen 18 pares en −1 y 0, 17 en −2 y +1, y 16 en −3 y +2. En EPEN contribuyen tres pares en −1 y 0. Se comprueba que todos los pares con cobertura de calendario tengan observaciones de ambos grupos en esa fecha. Los conteos de la vista conjunta indican cuántas observaciones de personas y pares tienen datos del resultado elegido en cada fecha. En la vista individual cuentan personas.

Los mínimos de publicación se aplican a cada estudio. En ENAHO 2009–2010 solo 86 asalariados formales que pasaron a asalariados informales tenían ingreso observado en ambas fechas. Ese par aporta información al estudio conjunto, aunque no se publica por separado. Para el ingreso hay 167 estudios individuales con 696 puntos y 16 conjuntos con 64 puntos, incluidas las referencias.

El navegador dibuja la serie de ingresos a partir de los agregados. La línea azul une las estimaciones, incluido el cero de referencia en −1. Las barras verticales naranjas muestran el intervalo puntual del 95 % de cada coeficiente estimado. El cero de referencia está fijado por definición y no lleva intervalo.

## Porcentaje en la categoría inicial

Debajo del estudio de eventos se muestra un segundo gráfico para los mismos grupos. El indicador vale uno cuando la persona se encuentra en la categoría de origen en esa entrevista y cero cuando se encuentra en otra situación conocida. Cada línea muestra la media ponderada de ese indicador, expresada como porcentaje del grupo. La línea azul sigue a quienes cambiaron entre −1 y 0 y la verde discontinua sigue a quienes permanecieron. Ninguna clasificación depende de lo que la persona haga después.

Por ejemplo, en el paso de empleo informal a formal se pregunta si la persona tiene un empleo informal en cada entrevista. En −1 ambos grupos tienen un 100 %. En 0 quienes cambiaron tienen un 0 % y quienes permanecieron tienen un 100 %. Estos valores se conocen por definición. A partir de +1, la línea azul indica qué porcentaje está de nuevo en un empleo informal en esa fecha. Si una persona vuelve al empleo informal en +1 y al formal en +2, aporta uno en +1 y cero en +2. Los porcentajes de distintos años no se suman.

Se aplican las definiciones de origen del cuadro inicial. Una persona desocupada o inactiva está fuera de cualquiera de las seis categorías de origen. En las demás situaciones se exige conocer la formalidad para los orígenes de empleo formal o informal, y la categoría ocupacional armonizada para los otros cuatro orígenes. Se excluyen las entrevistas ausentes y las situaciones que no se pueden clasificar. La condición de ingreso observado se aplica en −1 y 0. Fuera de ese par, una entrevista con situación conocida sirve tanto para los porcentajes como para el estudio de probabilidad aunque falte el ingreso. Por eso la muestra y las fechas pueden diferir de las del estudio de ingresos.

Se mantienen los pesos del estudio inicial y se calcula el porcentaje en cada fecha entre los casos con situación conocida. Los intervalos puntuales del 95 % usan la varianza linealizada de la media ponderada, agrupando por UPM de origen a través de los años y acotando los extremos entre 0 y 100. Los años −1 y 0 no llevan barras. Se aplican los mismos mínimos de observaciones, UPM y tamaño efectivo que al ingreso. Fuera de las dos fechas centrales se exigen además cinco casos dentro y cinco fuera de la categoría en cada grupo.

Cada gráfico tiene su propia tabla y descarga. El complemento abarca 792 fechas de los 183 estudios, con dos porcentajes por fecha. En 127 estudios de ENAHO se puede observar al menos un año posterior. En EPEN los datos anuales solo permiten mostrar las dos fechas centrales.

## Estudio de eventos de la probabilidad de estar en la categoría inicial

Al elegir [este resultado](https://yarpuy.pe/#workers/events/enaho/pooled/informal:formal/gap?lang=es), se ajusta el mismo modelo encadenado de cdid con el indicador binario del gráfico de porcentajes. Se conservan sus fechas y sus observaciones. Se calcula la variación desde −1 de la probabilidad de estar en la categoría de origen para quienes cambiaron y se resta la variación para quienes permanecieron. Se multiplica por 100 la estimación, su error estándar y los límites del intervalo para expresarlos en puntos porcentuales. Los intervalos puntuales del 95 % provienen del ajuste conjunto de ambos grupos, con errores agrupados por UPM de origen. La estimación encadenada aprovecha las comparaciones disponibles entre entrevistas y puede diferir de la resta directa de los dos porcentajes, en especial si varía la composición de la muestra.

En −1 ambos grupos tienen el indicador igual a 1. En 0 todos los que cambian lo tienen igual a 0 y todos los que permanecen lo tienen igual a 1. Se verifica que las estimaciones sean 0 y −100 puntos porcentuales, respectivamente. Su error estándar es cero y se omiten las barras. Si solo se observan esas dos fechas se usa `att_gt` con `compute_inffunc = FALSE`, pues no queda ningún coeficiente con variación muestral. En los demás casos se usa la agregación dinámica con inferencia, igual que para los ingresos.

Para describir cuántas personas volvieron a la categoría inicial en una fecha concreta, usa el porcentaje de quienes cambiaron en el segundo gráfico. La brecha indica cuánto difiere su probabilidad respecto del grupo de comparación. Los cambios posteriores en la situación laboral no identifican por sí solos la causa de una variación de la brecha de ingresos.

## Retorno al empleo informal

El [hecho sobre el retorno al empleo informal](https://yarpuy.pe/#hechos/retorno?lang=es) toma a quienes pasaron del empleo informal al formal en los 16 pares de la ENAHO de 2007–2008 a 2022–2023. El último año de encuesta es 2025. Se conservan las mismas cohortes en las tres fechas para que todos los pares tengan dos años de seguimiento posible. La muestra inicial incluye a quienes más adelante salieron del panel. Cada transición cuenta una vez, por lo que una persona puede aparecer en más de un par.

En 0 todos tienen empleo formal por definición. En 1 y 2 se aplica la misma definición de empleo informal, los mismos pesos de origen y los mismos intervalos por UPM que en el gráfico de porcentajes por grupo. En 1 el hecho muestra 36,8 % y el estudio de todos los pares muestra 37,2 % porque este último incluye además el par 2023–2024. En 2 ambos usan los mismos 16 pares y dan 40,1 %. Son porcentajes en cada entrevista y una misma persona puede contar como informal en ambas.

El seguimiento es el número de entrevistas que se pudieron enlazar hasta esa fecha dividido por las 8 742 transiciones iniciales, sin ponderar. En el primer año se enlazaron 4 839 entrevistas, de las cuales 4 834 tenían situación conocida. En el segundo se enlazaron 2 512 y se clasificaron 2 508. El visor calcula el porcentaje de seguimiento con las entrevistas enlazadas y el porcentaje de informalidad con las clasificadas. El [diseño de la muestra de la ENAHO, sección 10.2.2 del informe del INEI](https://proyectos.inei.gob.pe/iinei/srienaho/Descarga/DocumentosMetodologicos/2023-55/7_Informe_tecnico_de_pobreza.pdf#page=365) contempla la rotación anual de parte de las viviendas. Los enlaces disponibles no permiten separar la rotación prevista de otras pérdidas de seguimiento ni comprobar que las personas no observadas tengan la misma trayectoria laboral.

## Reproducción

Prepara los paneles y las bases anuales de [ENAHO y EPEN](README.md#preparar-las-fuentes-para-la-edición-completa). Para `workerEvents` instala R y [cdid](https://cran.r-project.org/package=cdid) 1.4.0.0 con sus dependencias en la biblioteca de R. Se verificó con R 4.6.1. Si `Rscript` no está en la ruta de búsqueda, define `YARPUY_RSCRIPT` con la ruta al ejecutable. El visor y `workerTransitions` funcionan sin R.

Desde la raíz de Yarpuy, en Stata y en la terminal, respectivamente, ejecuta

~~~stata
do replication/stata/0_master.do workerTransitions 2008 2025
do replication/stata/0_master.do workerEvents 2008 2025
~~~

~~~sh
python replication/python/0_master.py workerTransitions 2008 2025
python replication/python/0_master.py workerEvents 2008 2025
python replication/checks/compare.py workerTransitions workerEvents
python replication/publish/export_json.py workerTransitions workerEvents
python replication/checks/dashboard.py workerTransitions.json workerEvents.json
~~~

Los argumentos de los maestros son años de destino. El campo `period` del CSV y el año de la URL indican el origen o `pooled` para el conjunto. Una ejecución parcial de `workerEvents` también lee los pares adyacentes necesarios para las fechas anteriores y posteriores. Solo se genera el estudio conjunto cuando el intervalo solicitado cubre todos los pares de la encuesta. El ajuste conjunto de ENAHO supera el límite predeterminado de memoria numérica de cdid, por lo que se configura `numeric_workspace_bytes` en 4 GiB para los estudios conjuntos.

Las dos rutas construyen por separado los enlaces individuales y los perfiles. Ambas ejecutan el mismo estimador en R sobre sus propias bases. El cotejo detecta discrepancias en la preparación y en los resultados, pero no es una segunda implementación de cdid.

Los CSV de enlaces en `replication/work/{python,stata}/workerEvents/` son privados. Los únicos datos del visor son `workerTransitions.json` y `workerEvents.json`. El primer tema genera 2 310 filas por lenguaje. El segundo genera 3 139. En las 760 filas `earnings_t` y las 792 filas `gap_t`, `n` cuenta a quienes cambian y `num` cuenta a quienes permanecen. En las 1 584 filas `movers_t` y `stayers_t`, `n` cuenta a quienes tienen situación conocida dentro de cada grupo y `num` cuenta a quienes están en la categoría inicial sin ponderar. Las tres filas `followup_t` usan `n` para los casos con situación conocida y `num` para las entrevistas enlazadas, que pueden ser más. En todos los casos `den` registra las UPM con datos en esa fecha. En el JSON, las series de ingresos conservan su estructura, `gap` contiene las brechas de probabilidad, `origin` contiene los porcentajes por encuesta, período y transición y `followup` contiene los tres puntos del hecho.
