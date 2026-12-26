* RMV vigente al cierre del mes y RMV mensual para comparar con los ingresos.
version 17
tempfile cambios
import delimited "$ref/rmv.csv", varnames(1) clear
gen int mes_ref = mofd(date(vigencia,"YMD"))
isid mes_ref
save "`cambios'"

import delimited "$ref/ipc.csv", varnames(1) asdouble clear
gen int mes_ref = ym(year,month)
merge 1:1 mes_ref using "`cambios'", nogen
sort mes_ref
foreach v in nominal decreto vigencia {
    replace `v' = `v'[_n-1] if missing(`v')
}
keep if !missing(year)
assert mes_ref==ym(2006,12)+_n-1 & _N==235
assert lima>0 & !missing(lima,nominal)
assert missing(national)==!inrange(year,2012,2025)
gen int rmv = cond(mes_ref==ym(2011,8),640,nominal)
foreach index in lima national {
    quietly summarize `index' if mes_ref==ym(2025,12), meanonly
    gen double factor_`index' = r(mean)/`index'
    gen double real_`index' = rmv*factor_`index'
}
gen double factor_jun26 = lima[_N]/lima
format mes_ref %tm
save "$out/calendar.dta", replace

capture erase "$out/prices.tmp"
mata: f = fopen("$out/prices.tmp","w")
mata: fput(f,"$header")
gen str7 periodo = string(year)+"-"+string(month,"%02.0f")
foreach campo in lima national factor_lima factor_national factor_jun26 real_lima real_national rmv nominal {
    mata: for (i=1; i<=st_nobs(); i++) guardar(f,st_sdata(i,"periodo")+",00,total,month,`campo'",(1,.,.,st_data(i,"`campo'"),.,.,.,0))
}

* El ingreso principal corresponde al mes anterior a la entrevista.
gen int entrevista = year(dofm(mes_ref+1))
gen byte trimestre = quarter(dofm(mes_ref+1))
quietly forvalues y=2007/2025 {
    summarize nominal if year==`y', meanonly
    local media = r(mean)
    foreach indice in lima national {
        if "`indice'"=="national" & `y'<2012 continue
        summarize `indice' if year==`y', meanonly
        local ipc = r(mean)
        local monto = `media'*`indice'[229]/`ipc'
        mata: guardar(f,"`y',00,total,percentiles,`indice'",(12,.,.,`monto',.,.,.,0))
        if "`indice'"=="lima" {
            summarize lima_archivo if year==`y', meanonly
            local real = `media'*100/cond(`y'<2025,float(r(mean)),`ipc')
            mata: guardar(f,"`y',00,total,percentiles,raw",(12,.,.,`real',.,.,.,0))
        }
        if "`indice'"=="national" & `y'==2012 continue
        summarize real_`indice' if entrevista==`y', meanonly
        assert r(N)==12
        mata: guardar(f,"`y',00,total,survey,`indice'",(12,.,.,st_numscalar("r(mean)"),.,.,.,0))
        if `y'>=2022 {
            forvalues q=1/4 {
                summarize real_`indice' if entrevista==`y' & trimestre==`q', meanonly
                mata: guardar(f,"`y'Q`q',00,total,survey,`indice'",(3,.,.,st_numscalar("r(mean)"),.,.,.,0))
            }
        }
    }
}
mata: fclose(f)
copy "$out/prices.tmp" "$out/prices.csv", replace
erase "$out/prices.tmp"
