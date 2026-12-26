* Piura. La población de origen son asalariados informales residentes.
* Se usa el peso inicial en ambas encuestas. Ver notas en replication/EPEN.md.
version 17
args first last
if `last'!=2025 exit 198

capture program drop piura_panel
program define piura_panel, rclass
    args dir
    local n 0
    local archivos : dir "`dir'" files "*.dta"
    foreach archivo of local archivos {
        if lower("`archivo'")=="enaho01-2020-2024-200-panel.dta" {
            local ++n
            local ruta "`dir'/`archivo'"
        }
    }
    local subdir : dir "`dir'" dirs "*"
    foreach sub of local subdir {
        piura_panel "`dir'/`sub'"
        if r(n)>0 local ruta "`r(path)'"
        local n = `n'+r(n)
    }
    return scalar n = `n'
    return local path "`ruta'"
end

mata:
void piura_tasas(real scalar f, string scalar grupo, real rowvector codigos)
{
    real scalar j, n, num, den
    real colvector w, d, sel
    w = st_data(.,"peso")
    d = st_data(.,"destino")
    den = sum(w)
    assert(rows(w)>=100 & rows(uniqrows(st_data(.,"unidad")))>=30 & den^2>=50*sum(w:^2))
    for (j=1; j<=cols(codigos); j++) {
        sel = d:==codigos[j]
        n = sum(sel)
        num = sum(w:*sel)
        guardar(f,"2025,20,total,"+grupo+",d"+strofreal(codigos[j]),(n,num,den,100*num/den,.,.,.,n<20))
    }
}
end

capture erase "$out/piura.tmp"
mata: salida = fopen("$out/piura.tmp","w")
mata: fput(salida,"$header")
tempfile origen destino anterior
* La EPEN admite varias visitas del mismo individuo y destinos sin peso propio.
use llave_panel mes c301_anio c301_mes c301_dia sexo edad peso departamento ///
    conglomerado ocup300 c310 informal_p using "$epen/entrevistas_2024.dta", clear
keep if departamento==20 & ocup300==1 & inlist(c310,3,6,7) & informal_p==1
gen double fecha_o = mdy(c301_mes,c301_dia,c301_anio)
keep llave_panel mes sexo edad peso conglomerado fecha_o
save "`origen'"

local dir "$epen/../../data/raw/2025"
local lista : dir "`dir'" files "*.dta"
assert `: word count `lista''==1
local archivo : word 1 of `lista'
use "`dir'/`archivo'", clear
rename *, lower
keep llave_panel mes c301_anio c301_mes c301_dia c207 c208 resident ocup300 c310 informal_p
destring mes, replace
bysort llave_panel mes: keep if _N==1
keep if resident==1
gen double fecha = mdy(c301_mes,c301_dia,c301_anio)
merge 1:1 llave_panel mes using "`origen'", keep(match) nogen
keep if (fecha==fecha_o | missing(fecha,fecha_o)) & sexo==c207 & inrange(c208-edad,0,1)
assert _N==799
egen byte persona = tag(llave_panel)
count if persona
assert r(N)==660
egen long unidad = group(conglomerado)
gen byte salario = ocup300==1 & inlist(c310,3,6,7)
gen byte propio = ocup300==1 & inlist(c310,1,2)
gen byte destino = 0
replace destino = 1 if (salario | propio) & informal_p==2
replace destino = 2 if salario & informal_p==1
replace destino = 3 if propio & informal_p==1
replace destino = 5 if ocup300==1 & inlist(c310,4,5,9,10)
replace destino = 6 if inlist(ocup300,2,3)
replace destino = 7 if ocup300==4
mata: piura_tasas(salida,"epen",(1,2,3,5,6,7,0))

* ENAHO. La ficha publicada fijó las llaves en la edición 2020–2024.
local dir : environment ENAHO_PANEL
if "`dir'"=="" local dir "$enaho/../../data/raw/panel"
piura_panel "`dir'"
assert r(n)==1
local archivo "`r(path)'"
local llave conglome vivienda hogar codperso
forvalues t=22/23 {
    local u = `t'+1
    use `llave' departamento dominio sexo edad peso ocu500 p507 ocupinf ///
        using "$enaho/personas_20`t'.dta", clear
    keep if departamento==20 & ocu500==1 & inlist(p507,3,4,6) & ocupinf==1
    destring `llave', replace
    rename (`llave') (=_`t')
    rename (edad sexo) (edad_o sexo_o)
    keep *_`t' dominio edad_o sexo_o peso
    save "`origen'", replace
    use `llave' sexo edad ocu500 ocupinf p507 using "$enaho/personas_20`u'.dta", clear
    destring `llave', replace
    rename (`llave') (=_`u')
    save "`destino'", replace
    use conglome_`t' vivienda_`t' hogar_`t' codperso_`t' conglome_`u' vivienda_`u' ///
        hogar_`u' codperso_`u' perpanel`t'`u' using "`archivo'", clear
    keep if perpanel`t'`u'==1
    drop perpanel`t'`u'
    destring *, replace
    foreach v of varlist _all {
        keep if `v'>0 & !missing(`v')
    }
    merge 1:1 conglome_`t' vivienda_`t' hogar_`t' codperso_`t' using "`origen'", keep(match) nogen
    merge 1:1 conglome_`u' vivienda_`u' hogar_`u' codperso_`u' using "`destino'", keep(match) nogen
    keep if sexo==sexo_o & inrange(edad-edad_o,0,2)
    gen byte salario = ocu500==1 & inlist(p507,3,4,6)
    gen byte propio = ocu500==1 & inlist(p507,1,2)
    gen byte destino = 6
    replace destino = 1 if salario & ocupinf==2
    replace destino = 2 if salario & ocupinf==1
    replace destino = 3 if propio & ocupinf==2
    replace destino = 4 if propio & ocupinf==1
    replace destino = 5 if ocu500==1 & p507==5
    replace destino = 7 if ocu500==2
    replace destino = 8 if inlist(ocu500,3,4)
    rename conglome_`t' conglome
    keep peso destino dominio conglome
    if `t'==22 save "`anterior'"
}
egen long unidad = group(dominio conglome)
mata: piura_tasas(salida,"enaho",1..8)
drop unidad
append using "`anterior'"
egen long unidad = group(dominio conglome)
mata: piura_tasas(salida,"pooled",1..8)
mata: fclose(salida)
copy "$out/piura.tmp" "$out/piura.csv", replace
erase "$out/piura.tmp"
