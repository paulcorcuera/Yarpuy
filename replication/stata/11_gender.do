* Brecha de remuneración y distribución entre empresas en los seis febreros.
version 17
args first last
assert `first'==2020 & `last'==2025
do replication/stata/11_panel.do `first' `last'
capture erase "$out/gender.tmp"
mata: gen_f = fopen("$out/gender.tmp","w")
mata: fput(gen_f,"$header")
mata:
void genero(real scalar archivo, string scalar grupo, string scalar variables, real rowvector cifras)
{
    string rowvector campos
    real scalar k
    campos = tokens(variables)
    assert(cols(campos)==cols(cifras) & !hasmissing(cifras))
    for (k=1; k<=cols(cifras); k++) {
        guardar(archivo,"2020-2025,00,total,"+grupo+","+campos[k],(.,.,.,cifras[k],.,.,.,0))
    }
}
end

capture program drop genero_cobertura
program define genero_cobertura
    args grupo
    quietly pl_moviles
    mata: genero(gen_f,"`grupo'","payments workers firms movers",(`=_N',`=r(personas)',`=r(firmas)',`=r(moviles)'))
end

********************************************************************************
**# 1. Sector modal de la empresa y coherencia de los datos de cada persona
********************************************************************************
bysort empresa: egen byte rama = mode(sector), minmode
quietly count if missing(hombre)
local sin_sexo = r(N)
drop if missing(hombre)
bysort trabajador (hombre): assert hombre[1]==hombre[_N]
generate int inferior = anio-121
generate int superior = anio
local bajos "0 20 25 30 35 40 45 50 60 65"
local altos "19 24 29 34 39 44 49 59 64 120"
forvalues i=1/10 {
    local lo : word `i' of `bajos'
    local hi : word `i' of `altos'
    quietly replace inferior = anio-`hi'-1 if age==`i'
    quietly replace superior = anio-`lo' if age==`i'
}
by trabajador: egen int desde = max(inferior)
by trabajador: egen int hasta = min(superior)
by trabajador: generate byte imposible = desde>hasta & _n==1
quietly count if imposible
mata: genero(gen_f,"meta","unknown inconsistentAge",(`sin_sexo',`=r(N)'))
keep trabajador empresa anio ingreso log_real hombre age school rama

* Dos mitades de trabajadores para la prueba fuera de muestra. El orden se fija
* por el primer febrero conocido y por el identificador textual del trabajador.
tempfile panel
bysort trabajador (anio): generate int primero = anio[1]
frame put trabajador primero, into(grupos)
frame grupos {
    bysort trabajador: keep if _n==1
    sort primero trabajador
    generate byte mitad = .
    * PCG64 con semilla 24122026. Estos parámetros son el estado e incremento
    * iniciales de esa secuencia. Se usa el bit alto de cada extracción.
    java:
    import java.math.BigInteger;
    BigInteger estado = new BigInteger("182623601980103574936813819348594059058");
    BigInteger incremento = new BigInteger("85814776664480012286852776447507617299");
    BigInteger mult = new BigInteger("47026247687942121848144207491837523525");
    BigInteger mascara = BigInteger.ONE.shiftLeft(128).subtract(BigInteger.ONE);
    int columna = Data.getVarIndex("mitad");
    long total = Data.getObsTotal();
    for (long i=1; i<=total; i++) {
        estado = estado.multiply(mult).add(incremento).and(mascara);
        long mezcla = estado.shiftRight(64).longValue() ^ estado.longValue();
        long valor = Long.rotateRight(mezcla,estado.shiftRight(122).intValue());
        Data.storeNum(columna,i,valor>=0 ? 1 : 2);
    }
    end
    assert inlist(mitad,1,2)
}
frlink m:1 trabajador, frame(grupos)
frget mitad, from(grupos)
drop grupos primero
frame drop grupos
save "`panel'"

********************************************************************************
**# 2. Efectos de empresa por sexo en cada red
********************************************************************************
foreach modelo in main person recent floor fold1 fold2 {
    local primero = cond("`modelo'"=="recent",2022,2020)
    local umbral = cond("`modelo'"=="floor",600,0)
    foreach sexo in men women {
        display as text "CCK | `modelo' | `sexo'"
        use "`panel'" if hombre==("`sexo'"=="men"), clear
        if "`modelo'"=="main" genero_cobertura "coverage.`sexo'.raw"
        keep if inrange(age,2,9) & ingreso>=`umbral' & anio>=`primero'
        if "`modelo'"=="fold1" keep if mitad==1
        if "`modelo'"=="fold2" keep if mitad==2
        if "`modelo'"=="main" genero_cobertura "coverage.`sexo'.eligible"

        sort trabajador anio
        generate byte en_red = .
        mata: pl_red(1)
        keep if en_red
        if "`modelo'"=="main" genero_cobertura "coverage.`sexo'.network"
        bysort trabajador (anio): replace school = school[1]
        by trabajador: generate double peso = cond("`modelo'"=="person",1/_N,1)

        * Año y edad se interactúan con la escolaridad de la primera observación.
        local anio_base = `primero'+1
        forvalues nivel=0/2 {
            forvalues t=`anio_base'/2025 {
                quietly generate byte x_anio`t'_`nivel' = anio==`t' & school==`nivel'
            }
            forvalues a=3/9 {
                quietly generate byte x_edad`a'_`nivel' = age==`a' & school==`nivel'
            }
        }
        fereg log_real x_* [aw=peso], absorb(alpha=trabajador psi=empresa) ///
            keepsingletons dof(none) tolerance(1e-12)
        assert e(sample) & !missing(psi)
        keep trabajador empresa log_real psi rama
        bysort trabajador (empresa): generate byte movil = empresa[1]!=empresa[_N]
        bysort trabajador empresa: replace movil = 0 if _n>1
        tempfile base`sexo'
        save "`base`sexo''"
        generate double pagos = 1
        collapse (sum) moviles`sexo'=movil pagos`sexo'=pagos (mean) psi`sexo'=psi rama, by(empresa)
        tempfile resumen`sexo'
        save "`resumen`sexo''"
    }
    use "`resumenmen'", clear
    merge 1:1 empresa using "`resumenwomen'", keep(match) nogen
    generate long soporte = min(movilesmen,movileswomen)
    tempfile firmas`modelo'
    save "`firmas`modelo''"
    if inlist("`modelo'","fold1","fold2") continue

    ****************************************************************************
    **# 3. Comparar las distribuciones de empleo en las empresas comunes
    ****************************************************************************
    local casos "`modelo'"
    if "`modelo'"=="main" local casos "main min1 min10"
    foreach caso of local casos {
        local minimo = cond("`caso'"=="min1",1,cond("`caso'"=="min10",10,5))
        local grupo "results.`caso'"
        foreach sexo in men women {
            use "`base`sexo''", clear
            merge m:1 empresa using "`firmas`modelo''", keepusing(soporte) keep(match) nogen
            keep if soporte>=`minimo'
            genero_cobertura "`grupo'.`sexo'"
            bysort trabajador: generate double w`sexo'=cond("`modelo'"=="person",1/_N,1)
            quietly summarize log_real [aw=w`sexo'], meanonly
            local media`sexo' = r(mean)
            mata: genero(gen_f,"`grupo'.`sexo'","meanLog",`media`sexo'')
            collapse (sum) w`sexo', by(empresa)
            quietly summarize w`sexo', meanonly
            replace w`sexo' = w`sexo'/r(sum)
            tempfile pesos`sexo'
            save "`pesos`sexo''"
        }
        use "`firmas`modelo''" if soporte>=`minimo', clear
        merge 1:1 empresa using "`pesosmen'", assert(match) nogen
        merge 1:1 empresa using "`pesoswomen'", assert(match) nogen
        mata: dif = st_data(.,"wmen")-st_data(.,"wwomen")
        mata: brecha = `mediamen'-`mediawomen'
        mata: aportes = dif'*st_data(.,"psimen psiwomen")
        mata: orden = mean(aportes')
        mata: genero(gen_f,"`grupo'","minimum firms gap maleSchedule femaleSchedule sorting remainder", ///
            (`minimo',st_nobs(),brecha,aportes,orden,brecha-orden))
        if "`caso'"!="main" continue

        * Sensibilidad a la referencia común y medias por deciles de empresas.
        generate double peso = pagosmen+pagoswomen
        foreach ref in all hotels {
            local si ""
            if "`ref'"=="hotels" local si "if rama==9"
            foreach sexo in men women {
                quietly summarize psi`sexo' [aw=peso] `si', meanonly
                assert r(N)>=30
                local centro`sexo' = r(mean)
            }
            mata: nivel = (st_data(.,"psimen") :- (`centromen')) - (st_data(.,"psiwomen") :- (`centrowomen'))
            mata: dentro_`ref' = .5*(st_data(.,"wmen")+st_data(.,"wwomen"))'*nivel
        }
        mata: genero(gen_f,"meta","anchorReversal", ///
            dentro_all*dentro_hotels<0 & min(abs((dentro_all,dentro_hotels)))>1e-12)
        foreach sexo in men women {
            quietly summarize psi`sexo', meanonly
            replace psi`sexo' = psi`sexo'-r(mean)
        }
        sort psimen empresa
        local inicio 1
        forvalues i=0/9 {
            local fin = `inicio'+floor(_N/10)+(`i'<mod(_N,10))-1
            assert `fin'-`inicio'+1>=30
            mata: genero(gen_f,"bins.`i'","firms men women", ///
                (`fin'-`inicio'+1,mean(st_data((`inicio'::`fin'),"psimen psiwomen"))))
            local inicio = `fin'+1
        }
    }
}

********************************************************************************
**# 4. Estimar en una mitad, evaluar con las participaciones de la otra
********************************************************************************
use "`firmasmain'" if soporte>=5, clear
foreach i in 1 2 {
    foreach sexo in men women {
        rename psi`sexo' psi`sexo'_`=`i'-1'
        rename pagos`sexo' pagos`sexo'_`=`i'-1'
    }
    merge 1:1 empresa using "`firmasfold`i''", keep(match) nogen
}
mata: medidas = J(2,2,.)
foreach i in 1 2 {
    local otro = 3-`i'
    foreach sexo in men women {
        local pagos = cond(`i'==1,"pagos`sexo'_1","pagos`sexo'")
        quietly summarize `pagos', meanonly
        generate double fraccion`sexo'`i' = `pagos'/r(sum)
    }
    local efectos = cond(`otro'==1,"psimen_1 psiwomen_1","psimen psiwomen")
    mata: dif = st_data(.,"fraccionmen`i'")-st_data(.,"fraccionwomen`i'")
    mata: medidas[`i',.] = (mean(st_data(.,"psimen_0 psiwomen_0")'*dif),mean(st_data(.,"`efectos'")'*dif))
}
mata: genero(gen_f,"split","firms pooled crossfit",(st_nobs(),mean(medidas)))

do replication/stata/11_continuity.do
mata: fclose(gen_f)
copy "$out/gender.tmp" "$out/gender.csv", replace
erase "$out/gender.tmp"
