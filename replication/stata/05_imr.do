* IMR trimestral. Umbral oficial por zona en 2024 y estimación para 2025.
version 17
tempfile base precios trimestral
capture erase "$out/imr.tmp"
mata: f_imr = fopen("$out/imr.tmp","w")
mata: fput(f_imr,"$header")

* 1. Recuperar los códigos del anexo con departamentos de referencia.
use activo departamento area trimestre division_lima imr using "$epen/entrevistas_2024.dta", clear
keep if activo==1
assert !missing(imr) & imr>0
gen str1 zona = ""
local zonas a b c d e f g
local departamentos 24 3 3 24 25 25 15
local areas 2 1 2 1 1 2 1
quietly forvalues i=1/7 {
    local z : word `i' of `zonas'
    local d : word `i' of `departamentos'
    local a : word `i' of `areas'
    forvalues q=1/4 {
        summarize imr if departamento==`d' & area==`a' & trimestre==`q' & ("`z'"!="g" | division_lima==1), meanonly
        assert r(N)>0 & r(min)==r(max)
        scalar nivel = r(min)
        mata: guardar(f_imr,"2024Q`q',00,total,`z',official",(st_numscalar("r(N)"),.,.,st_numscalar("nivel"),.,.,.,0))
        replace zona = "`z'" if imr==nivel & trimestre==`q'
    }
}
assert !missing(zona)
assert (zona=="g")==(division_lima==1)
contract departamento area trimestre zona
quietly forvalues d=0/25 {
    if `d'==7 continue
    local codigo : display %02.0f `d'
    local a = 0
    foreach area in total urban rural {
        forvalues q=1/4 {
            foreach z of local zonas {
                summarize _freq if (departamento==`d' | !`d') & (area==`a' | !`a') & trimestre==`q' & zona=="`z'", meanonly
                local n = r(sum)
                mata: guardar(f_imr,"2024Q`q',`codigo',`area',`z',present",(`n',.,.,`n'>0,.,.,.,0))
            }
        }
        local ++a
    }
}

import delimited "$ref/imr_lima.csv", clear asdouble varnames(1)
forvalues i=1/9 {
    local mes : display %02.0f mes[`i']
    mata: guardar(f_imr,"2024-`mes',15,urban,g,monthly",(1,.,.,st_data(`i',"monto"),.,.,.,0))
}

* 2. Comparar el IPC de cada grupo en el trimestre con su media de 2024.
use "$enaho/../../data/raw/trimestral/2025/rutinas/Pobreza-2025_new/Bases/ipc-BASE-2009nh.dta", clear
unab listas : _all
local year : word 1 of `listas'
gen int anio = real(`year')
keep if inrange(anio,2024,2025)
gen byte dpto = real(substr(ubigeo,1,2))
gen byte trimestre = ceil(real(mes)/3)
replace trimestre = 0 if anio==2024
forvalues i=1/8 {
    gen double precio`i' = i0`i'*ponderad
}
collapse (sum) precio*, by(dpto trimestre mes)
collapse (mean) precio*, by(dpto trimestre)
isid dpto trimestre, sort
assert _N==120
gen double otros = 0
local pesos .051653352 .128665697 .033424569 .071395743 .081773288 .055037355 .047420921
forvalues i=1/8 {
    by dpto: replace precio`i' = precio`i'/precio`i'[1] if trimestre>0
    if `i'>1 {
        local j = `i'-1
        local w : word `j' of `pesos'
        replace otros = otros + `w'*precio`i'/.469370927
    }
}
keep if trimestre>0
keep dpto trimestre precio1 otros
save "`precios'"

* 3. Precios de alimentos y demás gastos sobre las dos líneas de Sumaria.
capture program drop zona_imr
program define zona_imr
    gen byte dpto = real(substr(ubigeo,1,2))
    replace dpto = 15 if dpto==7
    assert inrange(dominio,1,8) & inrange(estrato,1,8)
    gen str1 zona = "g"
    replace zona = cond(estrato<=5,"d","a") if dominio<=3
    replace zona = cond(estrato<=5,"b","c") if inrange(dominio,4,6)
    replace zona = cond(estrato<=5,"e","f") if dominio==7
end
use dominio estrato ubigeo linea linpe using "$enaho/hogares_2024.dta", clear
zona_imr
keep dpto zona linea linpe
duplicates drop
isid dpto zona
assert _N==82 & linea>linpe & linpe>0
save "`base'"

forvalues q=1/4 {
    use "$enaho/hogares_2025_T`q'.dta", clear
    keep if inlist(result,1,2)
    assert factor>0 & factor<.
    recast double factor
    zona_imr
    collapse (sum) factor, by(dpto trimestre zona)
    if `q'>1 append using "`trimestral'"
    save "`trimestral'", replace
}
merge m:1 zona dpto using "`base'", keep(match master) assert(using match) nogen
merge m:1 dpto trimestre using "`precios'", assert(match) nogen
bysort zona trimestre: egen double hogares = total(factor)
gen double linea_actual = linpe*precio1 + (linea-linpe)*otros
gen double valor = linea_actual*factor/hogares
collapse (sum) valor, by(zona trimestre)
assert _N==28
* Miembros por perceptor en 2019 para cada dominio.
local coef 2.20086288801968 2.22986474883282 2.67432948007269 2.17909247145581 2.44310335644009 3.15058704442043 2.14071026333959
forvalues i=1/7 {
    local z : word `i' of `zonas'
    local c : word `i' of `coef'
    forvalues q=1/4 {
        quietly summarize valor if trimestre==`q' & zona=="`z'", meanonly
        mata: guardar(f_imr,"2025Q`q',00,total,`z',estimate",(.,.,.,st_numscalar("r(mean)")*`c',.,.,.,0))
    }
}
mata: fclose(f_imr)
copy "$out/imr.tmp" "$out/imr.csv", replace
erase "$out/imr.tmp"
