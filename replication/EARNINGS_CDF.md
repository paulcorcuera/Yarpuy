# Porcentaje de trabajadores que gana hasta cada umbral en soles

Para cada múltiplo de S/ 100 entre cero y S/ 6 000, la ENAHO permite estimar qué porcentaje de cada grupo recibe hasta ese monto al mes en la ocupación principal. Se ordenan los ingresos observados dentro de cada grupo y se suma el peso de las personas cuyo ingreso es menor o igual al umbral. El resultado se divide por la suma de los pesos de todas las personas con ingreso positivo de ese grupo y se multiplica por cien. Quienes superan S/ 6 000 siguen en el denominador.

La curva suavizada describe dónde se concentran los ingresos. Los porcentajes acumulados proceden directamente de las observaciones. Por ejemplo, en 2025 el 38,75 % de los asalariados informales del país recibió hasta S/ 1 000 brutos en soles corrientes. Si se excluyera a quienes recibieron exactamente S/ 1 000, la proporción bajaría al 36,32 %. El indicador de ingresos inferiores a una RMV sí aplica un corte estricto y emplea la RMV vigente en el mes de referencia.

## Fuentes y cobertura

Se usan las mismas muestras que para las densidades de `earnings` y [`netEarnings`](NET_EARNINGS.md). La ponderación anual es `fac500a`. Los cortes cubren 2013–2025, total y urbano, nacional y departamentos, con los mismos grupos de edad y criterios de publicación. Se calcula por separado en soles corrientes y en soles de diciembre de 2025 con el IPC nacional y el de Lima. Los montos se comparan con cada umbral antes de redondearlos.

La serie `gross` utiliza P524A1 para asalariados y P530A para trabajadores independientes y empleadores. La serie `net` utiliza P524E1 para los dos grupos de asalariados. Las dos vistas comparten la acumulada de P530A. Solo se publican las combinaciones que tienen densidad. Las acumuladas en múltiplos de la RMV se mantienen en las tablas originales.

## Reproducción

Se requieren los mismos archivos que para los [ingresos laborales netos](NET_EARNINGS.md#reproducción). Desde la raíz del repositorio, ejecutar el segundo comando en Stata y los demás en la terminal.

```text
python replication/python/0_master.py earningsCdf 2013 2025
do replication/stata/0_master.do earningsCdf 2013 2025
python replication/checks/compare.py earningsCdf
python replication/publish/export_json.py earningsCdf
```

Python ordena las observaciones y ubica el último empate de cada umbral. Stata suma los pesos que cumplen cada desigualdad. Se cotejan 1 767 048 resultados en 9 656 muestras, tres escalas y 61 umbrales. El archivo `earningsCdf.json` conserva seis decimales en los porcentajes. Las pruebas verifican la cobertura, el orden de los porcentajes, la ubicación de la mediana y que la última acumulada y la cola sumen cien.
