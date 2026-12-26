* Varianza del logaritmo del pago real de febrero. Modelos de trabajador, empresa y año.
version 17
args first last scope
local first = max(`first',2020)
assert `first'<`last'
assert "`scope'"=="" | ("`scope'"=="pooled" & `first'==2020 & `last'==2025)
which fevc
do replication/stata/11_panel.do `first' `last'
tempfile panel
save "`panel'"

mata:
void var_escribir(real scalar archivo, string scalar periodo, string scalar grupo,
                  string scalar indicadores, real rowvector valores)
{
    string rowvector campos
    real scalar i
    campos = tokens(indicadores)
    assert(cols(campos)==cols(valores) & !hasmissing(valores))
    for (i=1; i<=cols(campos); i++) {
        guardar(archivo,periodo+",00,total,"+grupo+","+campos[i],(.,.,.,valores[i],.,.,.,0))
    }
}

void var_efectos(real scalar archivo, string scalar periodo, string scalar nombre,
                 real scalar persona, real scalar firma, real scalar covar, real scalar ajustada)
{
    real scalar total
    total = persona+firma+2*covar
    assert(persona>0 & firma>0 & ajustada>0)
    var_escribir(archivo,periodo,"fits."+nombre,"worker firm covariance sorting total adjusted correlation r2",
        (persona,firma,covar,2*covar,total,ajustada,covar/sqrt(persona*firma),total/ajustada))
}
end

capture program drop var_muestra
program define var_muestra
    args periodo muestra
    quietly pl_moviles
    local personas = r(personas)
    local firmas = r(firmas)
    local moviles = r(moviles)
    quietly count if tope
    local limite = r(N)
    quietly summarize log_real
    local media = r(mean)
    local varianza = r(Var)*(_N-1)/_N
    mata: var_escribir(var_f,"`periodo'","samples.`muestra'","n workers firms movers mean variance atCap", ///
        (st_nobs(),`personas',`firmas',`moviles',`media',`varianza',`limite'))
end

capture erase "$out/variance.tmp"
mata: var_f = fopen("$out/variance.tmp","w")
mata: fput(var_f,"$header")
forvalues inicio=`first'/`last' {
    * Permite repetir solo el panel largo tras ejecutar los cinco pares.
    if "`scope'"=="pooled" & `inicio'!=`last' continue
    local fin = `inicio'+1
    if `inicio'==`last' {
        if `first'!=2020 | `last'!=2025 continue
        local inicio 2020
        local fin 2025
    }
    local periodo "`inicio'-`fin'"
    display as text "AKM | `periodo'"

    * Padrones sin seleccionar. Los pagos ausentes también cuentan como puestos.
    clear
    forvalues y=`inicio'/`fin' {
        append using "$plame/puestos_`y'02.dta", keep(uuid_trabajador uuid_empresa)
    }
    assert !missing(uuid_trabajador,uuid_empresa)
    bysort uuid_trabajador: generate byte persona = _n==1
    bysort uuid_empresa: generate byte firma = _n==1
    quietly count if persona
    local trabajadores = r(N)
    quietly count if firma
    mata: var_escribir(var_f,"`periodo'","payroll","n workers firms",(st_nobs(),`trabajadores',`=r(N)'))

    * Conservar al menos dos febreros. La red se vuelve a construir por ventana.
    use "`panel'" if inrange(anio,`inicio',`fin'), clear
    var_muestra "`periodo'" all
    bysort trabajador: keep if _N>=2
    var_muestra "`periodo'" eligible
    sort trabajador anio
    generate byte en_red = .
    mata: pl_red(0)
    quietly tabulate anio, generate(anual)
    drop anual1
    local memoria = cond(`fin'-`inicio'==1,9,32)
    fevc log_real anual*, worker(trabajador) firm(empresa) deletion(match) ///
        stayers(both) nuisance(fixedoffset) algorithm(jla) probes(200) seed(24102026) ///
        backend(rust) rng(counter_v1) nativethreads(12) memory_gib(`memoria') ///
        inference(none) mcse(all)
    matrix K_akm = e(kss)
    matrix S_akm = e(mcse)
    generate byte retenida = e(sample)
    assert retenida<=en_red

    * Reestimar el modelo directo en cada red. Descontar solo el año ajustado.
    foreach red in largest leaveout {
        preserve
        if "`red'"=="largest" keep if en_red
        if "`red'"=="leaveout" keep if retenida
        var_muestra "`periodo'" `red'
        sort trabajador anio
        fereg log_real ib`inicio'.anio, absorb(alpha=trabajador psi=empresa) ///
            residuals(eps) keepsingletons dof(none) tolerance(1e-12)
        assert e(sample)
        generate double ajustado = log_real
        local siguiente = `inicio'+1
        forvalues t=`siguiente'/`fin' {
            quietly replace ajustado = log_real-_b[`t'.anio] if anio==`t'
        }
        quietly correlate alpha psi ajustado, covariance
        matrix V_akm = r(C)*((_N-1)/_N)
        local ajuste = V_akm[3,3]
        local modelo = cond("`red'"=="largest","largest","plugin")
        mata: V = st_matrix("V_akm")
        mata: var_efectos(var_f,"`periodo'","`modelo'",V[1,1],V[2,2],V[1,2],V[3,3])
        if "`red'"=="leaveout" {
            local sondeos = cond(`fin'-`inicio'==1,1024,256)
            do replication/stata/11_projection.do "`periodo'" `sondeos' `ajuste'
        }
        restore
    }

    * Contrastar también la corrección KSS y sus errores numéricos.
    mata: K = st_matrix("K_akm")
    mata: S = st_matrix("S_akm")
    mata: var_efectos(var_f,"`periodo'","kss",K[1,1],K[1,2],K[1,3],`ajuste')
    mata: var_escribir(var_f,"`periodo'","mcse","worker firm covariance sorting total", ///
        (S[1,1],S[1,2],S[1,3],2*S[1,3],S[1,4]))
}
mata: fclose(var_f)
copy "$out/variance.tmp" "$out/variance.csv", replace
erase "$out/variance.tmp"
