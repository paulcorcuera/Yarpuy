* Distribución acumulada del ingreso mensual en soles, con empates en el umbral.
version 17
args first last
do replication/stata/20_netEarnings.do `first' `last' definiciones

capture erase "$out/earningsCdf.tmp"
mata: f_cdf = fopen("$out/earningsCdf.tmp","w")
mata: fput(f_cdf,"$header")
forvalues y=`first'/`last' {
    leer_perfiles `y' precios
    mata: ingresos_perfil(f_cdf,"`y'",0,1)
    leer_perfiles `y' precios ingreso_liquido
    mata: ingresos_perfil(f_cdf,"`y'",1,1)
}
mata: fclose(f_cdf)
copy "$out/earningsCdf.tmp" "$out/earningsCdf.csv", replace
erase "$out/earningsCdf.tmp"
