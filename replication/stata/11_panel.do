* Preparación de los febreros para los estudios AKM y de brechas por sexo.
version 17
args first last
capture which fereg
if _rc {
    display as error "Este modelo requiere fereg. Consulte las dependencias en replication."
    exit 199
}
foreach table in age education industries {
    frame create pl_`table'
    frame pl_`table': import delimited "$ref/payroll_`table'.csv", varnames(1) encoding("UTF-8")
}
use year month factor_jun26 using "$out/calendar.dta", clear
forvalues y=`first'/`last' {
    quietly summarize factor_jun26 if year==`y' & month==2, meanonly
    local ipc`y' = r(mean)
}

* Un vínculo por persona y febrero. El empleo principal se elige con todo el año.
forvalues y=`first'/`last' {
    tempfile anio`y' ganador
    use uuid_trabajador uuid_empresa anio febrero primero_anual if primero_anual==1 ///
        using "$plame/febrero_`y'.dta", clear
    isid uuid_trabajador
    assert anio==`y' & febrero>0 & febrero<.
    save "`ganador'"
    use uuid_trabajador uuid_empresa mes sexo rango_edad nivel_educativo ///
        sector_economico remuneracion elegible using "$plame/puestos_`y'02.dta", clear
    assert mes==`y'*100+2
    quietly summarize remuneracion, meanonly
    generate byte tope = remuneracion==r(max)
    * El padrón puede tener pares repetidos. Solo los elegibles son una clave.
    keep if elegible==1
    merge 1:1 uuid_trabajador uuid_empresa using "`ganador'", assert(master match) keep(match) nogen
    assert febrero==remuneracion
    generate double ingreso = febrero*`ipc`y''
    generate double log_real = ln(ingreso)
    generate byte hombre = cond(sexo=="HOMBRE",1,cond(sexo=="MUJER",0,.))
    assert sexo=="NO DETERMINADO" if missing(hombre)
    frlink m:1 rango_edad, frame(pl_age)
    frlink m:1 nivel_educativo, frame(pl_education)
    frlink m:1 sector_economico, frame(pl_industries)
    frget age, from(pl_age)
    frget school, from(pl_education)
    frget sector, from(pl_industries)
    assert !missing(age,school,sector)
    replace sector = . if sector==12
    keep anio uuid_trabajador uuid_empresa ingreso log_real tope hombre age school sector
    save "`anio`y''"
}
foreach table in age education industries {
    frame drop pl_`table'
}
clear
forvalues y=`first'/`last' {
    append using "`anio`y''"
}
egen long trabajador = group(uuid_trabajador)
egen long empresa = group(uuid_empresa)
drop uuid_trabajador uuid_empresa
isid trabajador anio, sort

********************************************************************************
**# Herramientas para contar movilidad y seleccionar el mayor componente
********************************************************************************
capture program drop pl_moviles
program define pl_moviles, rclass
    tempvar persona movil firma
    bysort trabajador (empresa): generate byte `persona' = _n==1
    by trabajador: generate byte `movil' = `persona' & empresa[1]!=empresa[_N]
    bysort empresa: generate byte `firma' = _n==1
    quietly count if `persona'
    local nw = r(N)
    quietly count if `movil'
    local nm = r(N)
    quietly count if `firma'
    return scalar firmas = r(N)
    return scalar personas = `nw'
    return scalar moviles = `nm'
end

capture mata: mata drop pl_red()
mata:
// Unir las empresas de cada trabajador. Nunca se crea una matriz densa de empresas.
void pl_red(real scalar por_firmas)
{
    real colvector w, f, raiz, puestos, empresas, presentes, opciones
    real scalar i, a, b, nf, ganador
    w = st_data(.,"trabajador")
    f = st_data(.,"empresa")
    nf = max(f)
    raiz = (1::nf)
    for (i=2; i<=rows(w); i++) {
        if (w[i]!=w[i-1] | f[i]==f[i-1]) continue
        a = f[i]
        b = f[i-1]
        while (raiz[a]!=a) {
            raiz[a] = raiz[raiz[a]]
            a = raiz[a]
        }
        while (raiz[b]!=b) {
            raiz[b] = raiz[raiz[b]]
            b = raiz[b]
        }
        if (a<b) raiz[b] = a
        else raiz[a] = b
    }
    while (any(raiz:!=raiz[raiz])) raiz = raiz[raiz]
    puestos = empresas = presentes = J(nf,1,0)
    for (i=1; i<=rows(f); i++) {
        presentes[f[i]] = 1
        puestos[raiz[f[i]]] = puestos[raiz[f[i]]] + 1
    }
    for (i=1; i<=nf; i++) empresas[raiz[i]] = empresas[raiz[i]]+presentes[i]
    opciones = selectindex(empresas:==max(empresas))
    if (!por_firmas) opciones = selectindex(puestos:==max(puestos))
    opciones = select(opciones,puestos[opciones]:==max(puestos[opciones]))
    assert(rows(opciones)==1)
    ganador = opciones[1]
    st_store(.,"en_red",raiz[f]:==ganador)
}
end
