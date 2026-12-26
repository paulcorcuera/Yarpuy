* Ingreso monetario de todos los empleos. Selección, percentiles y precios anuales.
version 17
args first last
capture erase "$out/growth.tmp"
mata: salida = fopen("$out/growth.tmp","w")
mata: fput(salida,"$header")
quietly forvalues y=`first'/`last' {
    use "$out/calendar.dta", clear
    local nominal 1
    foreach indice in lima national {
        summarize `indice' if year==`y', meanonly
        local `indice' = `indice'[229]/r(mean)
    }
    local serie = cond(`y'<2025,"lima_archivo","lima")
    summarize `serie' if year==`y', meanonly
    local raw = 100/cond(`y'<2025,float(r(mean)),r(mean))
    local corto ""
    if inlist(`y',2020,2021) local corto tipocuestionario p538a_1 p538a_3
    use edad ocupado peso p507 p514 p517 p523 p524a1 p530a p538a1 p541a `corto' ///
        using "$enaho/personas_`y'.dta" if inrange(edad,25,65) & ocupado==1, clear
    assert peso>0 & peso<. & inlist(p514,1,2)
    foreach v in p524a1 p530a p538a1 p541a {
        replace `v' = . if inlist(`v',99999,999999,9999999)
    }
    recode p523 (1=260) (2=52) (3=24) (4=12) (else=.), gen(pagos)
    gen double principal = p524a1*pagos/12 if inlist(p507,3,4,6)
    replace principal = p530a if inlist(p507,1,2)
    replace principal = 0 if p507==5
    gen double segundo = p538a1 if inlist(p517,3,4,6)
    replace segundo = p541a if inlist(p517,1,2)
    replace segundo = 0 if p514==2 | p517==5
    if inlist(`y',2020,2021) {
        * La versión corta pregunta por el pago en efectivo en P538A_1.
        replace segundo = p538a_1 if tipocuestionario==1 & p514==1 & inlist(p517,1,2,3,4,6) ///
            & p538a_3==0 & p538a_1<. & !inlist(p538a_1,99999,999999,9999999)
    }
    gen double ingreso = principal + segundo
    foreach motivo in zero negative missing {
        if "`motivo'"=="zero" count if ingreso==0
        if "`motivo'"=="negative" count if ingreso<0
        if "`motivo'"=="missing" count if missing(ingreso)
        local n = r(N)
        mata: guardar(salida,"`y',00,total,excluded,`motivo'",(`n',.,.,`n',.,.,.,0))
    }
    keep if ingreso>0 & ingreso<.
    sort ingreso, stable
    gen double acumulado = sum(peso)
    local total = acumulado[_N]
    foreach p in 10 50 90 {
        local objetivo = `total'*`p'/100
        count if acumulado<`objetivo'
        local i = r(N)+1
        local q = ingreso[`i']
        if abs(acumulado[`i']-`objetivo')<1e-12*`total' & `i'<_N {
            local q = (`q'+ingreso[`i'+1])/2
        }
        foreach indice in nominal lima raw national {
            if "`indice'"=="national" & `y'<2012 continue
            local valor = `q'*``indice''
            mata: guardar(salida,"`y',00,total,`indice',p`p'",(st_nobs(),.,`total',`valor',.,.,.,0))
        }
    }
}
mata: fclose(salida)
copy "$out/growth.tmp" "$out/growth.csv", replace
erase "$out/growth.tmp"
