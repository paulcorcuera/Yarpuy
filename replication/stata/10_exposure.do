* Exposición a los incrementos de mayo de 2022 y enero de 2025.
version 17
args first last
do replication/stata/10_exposure_summary.do
capture erase "$out/exposure.tmp"
mata: exp_f = fopen("$out/exposure.tmp","w")
mata: fput(exp_f,"$header")

* El primer ejercicio usa el trimestre calendario anterior. En mayo de 2022
* los tres meses inmediatamente anteriores forman una segunda ventana.
foreach evento in 1 2 3 {
    local anio = cond(`evento'==2,2025,2022)
    if !inrange(`anio',`first',`last') continue
    local periodo = cond(`evento'==2,"2025-01","2022-05")
    local variante = cond(`evento'==3,"prior3","calendar")
    if `evento'==1 local meses "202201 202202 202203"
    if `evento'==2 local meses "202410 202411 202412"
    if `evento'==3 local meses "202202 202203 202204"

    use year month rmv using "$out/calendar.dta", clear
    generate long fecha = year*100 + month
    local vigencia = real(subinstr("`periodo'","-","",.))
    quietly summarize rmv if fecha==`vigencia', meanonly
    local nueva = r(mean)
    local base : word 1 of `meses'
    quietly summarize rmv if fecha==`base', meanonly
    local anterior = r(mean)
    assert `anterior'<`nueva' & `nueva'<.
    foreach mes of local meses {
        assert rmv==`anterior' if fecha==`mes'
    }
    do replication/stata/10_exposure_firms.do "`meses'" `anterior' `nueva'
    mata: exp_evento(exp_f,"`periodo'","`variante'",`anterior',`nueva',"`meses'")
}
mata: fclose(exp_f)
copy "$out/exposure.tmp" "$out/exposure.csv", replace
erase "$out/exposure.tmp"
