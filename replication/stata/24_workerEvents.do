* Enlaces anuales para los estudios de eventos. first y last son años de destino.
* Los archivos intermedios identifican personas y solo se guardan en el área local.
version 17
args first last
local desde = max(2008,`first'-2)
local hasta = min(2025,`last'+2)
capture mkdir "$out/workerEvents"

program define exportar_enlaces
    args encuesta year
    isid id_o, sort
    isid id_d
    confirm string variable psu
    assert anio_o==`year' & anio_d==`year'+1 & peso>0 & !missing(peso,he_upm,psu)
    foreach ola in o d {
        assert mes_ref_`ola'==ym(anio_`ola',mes_`ola')-1 & !missing(mes_ref_`ola')
    }
    * Evitar etiquetas, fechas de texto y redondeo de los factores de expansión.
    local campos peso he_upm estado_o estado_d formal_o formal_d mes_ref_o mes_ref_d ///
        ingreso_o ingreso_d
    format `campos' %24.17g
    export delimited id_o id_d psu `campos' using "$out/workerEvents/`encuesta'_`year'.csv", ///
        replace nolabel datafmt
end

tempfile visita
quietly forvalues fin=`desde'/`hasta' {
    local y = `fin'-1
    local comunes anio_o anio_d mes_o mes_d estado_o estado_d

    * En ENAHO la llave individual puede cambiar de un año al siguiente.
    use `comunes' conglome_* vivienda_* hogar_* codperso_* peso he_upm formal_o formal_d ///
        mes_ref_o mes_ref_d ingreso_o ingreso_d ///
        using "$enaho/panel_`y'_`fin'.dta", clear
    foreach ola in o d {
        assert !missing(conglome_`ola',vivienda_`ola',hogar_`ola',codperso_`ola')
        gen id_`ola' = string(conglome_`ola')+"-"+string(vivienda_`ola')+"-"+ ///
            string(hogar_`ola')+"-"+string(codperso_`ola')
    }
    gen psu = string(conglome_o)
    exportar_enlaces enaho `y'

    if `y'<2022 continue
    * El panel EPEN selecciona la primera visita y vuelve a observar el mismo mes.
    local id llave_panel trimestre
    use `id' `comunes' peso_o using "$epen/panel_`y'_`fin'.dta", clear
    assert mes_o==mes_d & !missing(llave_panel,trimestre)
    rename peso_o peso
    gen id_o = llave_panel+"-"+string(trimestre)
    clonevar id_d = id_o
    foreach ola in o d {
        local anio = cond("`ola'"=="o",`y',`fin')
        local upm = cond("`ola'"=="o","he_upm conglomerado","")
        preserve
            use `id' mes estado `upm' formal mes_ref ingreso ///
                using "$epen/entrevistas_`anio'.dta", clear
            if "`ola'"=="o" {
                bysort llave_panel (mes): keep if _n==1
                * Conservar ceros iniciales del código original junto al índice anual.
                rename conglomerado psu
            }
            rename (formal mes_ref ingreso) (=_`ola')
            save "`visita'", replace
        restore
        merge 1:1 `id' using "`visita'", keep(master match)
        assert _merge==3 & mes==mes_`ola' & estado==estado_`ola'
        drop _merge mes estado
    }
    exportar_enlaces epen `y'
}

* Estimar con cdid sobre los enlaces de esta ruta y guardar solo los agregados.
local rscript : environment YARPUY_RSCRIPT
if "`rscript'"=="" local rscript Rscript
local raiz "`c(pwd)'"
local directorio "$out"
local log "$out/workerEvents/worker_events.log"
local resultado "$out/workerEvents/results.csv"
if fileexists("`resultado'") erase "`resultado'"
java:
import java.io.File;
var eventsRoot = new File(Macro.getLocal("raiz"));
var eventsRun = new ProcessBuilder(Macro.getLocal("rscript"), "--vanilla",
    "replication/r/worker_events.R", Macro.getLocal("directorio"),
    Macro.getLocal("first"), Macro.getLocal("last"));
eventsRun.directory(eventsRoot).redirectErrorStream(true);
eventsRun.redirectOutput(new File(eventsRoot, Macro.getLocal("log")));
Macro.setLocal("rc", Integer.toString(eventsRun.start().waitFor()));
end
type "`log'"
if `rc' exit 459
confirm file "`resultado'"
copy "`resultado'" "$out/workerEvents.csv", replace
