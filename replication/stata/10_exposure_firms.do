* Construir un registro por empresa en la ventana previa al aumento de la RMV.
version 17
args meses anterior nueva

frame create zonas_plame
frame zonas_plame {
    import delimited "$ref/payroll_groups.csv", varnames(1) encoding("UTF-8")
    keep if dimension=="departamento"
    rename categoria departamento
    isid departamento
    assert _N==25
}
frame create sectores_plame
frame sectores_plame {
    import delimited "$ref/payroll_industries.csv", varnames(1) encoding("UTF-8")
    isid sector_economico
    generate byte rama_id = cond(rama=="commerce",1,cond(rama=="services",2,cond(rama=="manufacturing",3,4)))
    assert _N==18
}

********************************************************************************
**# 1. Contar todos los puestos elegibles y medir la brecha de los pagos positivos
********************************************************************************
local i 0
foreach fecha of local meses {
    local ++i
    display as text "Empresas | `fecha'"
    use mes uuid_empresa elegible departamento sector_economico tipo_contrato remuneracion ///
        using "$plame/puestos_`fecha'.dta" if elegible==1, clear
    assert mes==`fecha' & remuneracion>=0
    frlink m:1 departamento, frame(zonas_plame)
    frlink m:1 sector_economico, frame(sectores_plame)
    frget region, from(zonas_plame)
    frget sector rama_id, from(sectores_plame)
    assert !missing(region,sector,rama_id)
    drop departamento sector_economico zonas_plame sectores_plame mes elegible

    * El sector y el departamento modales se ponderan por puestos, incluso sin pago.
    tempfile detalle`i' aportes`i'
    frame put uuid_empresa region sector rama_id, into(modas)
    frame modas {
        contract uuid_empresa region sector rama_id, freq(n)
        save "`detalle`i''"
    }
    frame drop modas
    drop region sector rama_id

    generate double jobs = 1
    generate double temporary = inlist(tipo_contrato,"POR INICIO O INCREMENTO DE ACTIVIDADES", ///
        "POR NECESIDADES DE MERCADO","POR RECONVERSIÓN EMPRESARIAL","OCASIONAL", ///
        "DE SUPLENCIA","DE EMERGENCIA","PARA OBRA DETERMINADA O SERVICIO ESPECÍFICO", ///
        "INTERMITENTE","DE TEMPORADA")
    generate double partTime = tipo_contrato=="A TIEMPO PARCIAL"
    drop tipo_contrato
    generate double centimos = round(100*remuneracion)
    assert abs(centimos-100*remuneracion)<1e-5 if !missing(remuneracion)

    * El escenario entre dos mínimos conserva las mismas bases salariales.
    foreach s in "" NoPart {
        generate double paid`s' = !missing(centimos) & centimos>0
        if "`s'"=="NoPart" replace paid`s'=0 if partTime
        generate double belowOld`s' = paid`s' & centimos<100*`anterior'
        generate double atOld`s' = paid`s' & centimos==100*`anterior'
        generate double below`s' = paid`s' & centimos<100*`nueva'
        generate double pay`s' = cond(paid`s',centimos,0)
        generate double gap`s' = cond(below`s',100*`nueva'-centimos,0)
        generate double bandGap`s' = cond(belowOld`s',0,gap`s')
    }
    drop remuneracion centimos
    collapse (sum) jobs-bandGapNoPart, by(uuid_empresa)
    generate double active = 1
    save "`aportes`i''"
}
frame drop zonas_plame
frame drop sectores_plame
assert `i'==3

********************************************************************************
**# 2. Modo del trimestre. En empate gana el menor código de la clasificación
********************************************************************************
use "`detalle1'", clear
append using "`detalle2'" "`detalle3'"
tempfile sector_modal zona_modal
frame put uuid_empresa sector rama_id n, into(actividad)
frame actividad {
    collapse (sum) n, by(uuid_empresa sector rama_id)
    gsort uuid_empresa -n sector
    by uuid_empresa: keep if _n==1
    drop n
    save "`sector_modal'"
}
frame drop actividad
collapse (sum) n, by(uuid_empresa region)
gsort uuid_empresa -n region
by uuid_empresa: keep if _n==1
drop n
save "`zona_modal'"

use "`aportes1'", clear
append using "`aportes2'" "`aportes3'"
collapse (sum) jobs-active, by(uuid_empresa)
merge 1:1 uuid_empresa using "`zona_modal'", assert(match) nogen
merge 1:1 uuid_empresa using "`sector_modal'", assert(match) nogen
generate double size = jobs/active
drop uuid_empresa
assert inrange(active,1,3) & inrange(region,1,25) & inrange(sector,1,18)
