* Deciles de ocupados con ingreso positivo. Registrar ambos extremos del empate.
version 17
args first last
capture erase "$out/deciles.tmp"
mata: salida = fopen("$out/deciles.tmp","w")
mata: fput(salida,"$header")
quietly forvalues y=`first'/`last' {
    use estado status peso ingreso he_upm using "$enaho/personas_`y'.dta" ///
        if status==1 & ingreso>0 & ingreso<., clear
    assert inlist(estado,1,2,3)
    gen double centimos = round(ingreso*100)
    * En el punto medio exacto se redondea al entero par.
    replace centimos = centimos-1 if centimos-ingreso*100==.5 & mod(centimos,2)==1
    sort centimos, stable
    local i 0
    foreach grupo in formal informal independent all {
        local ++i
        preserve
        if `i'<4 keep if estado==`i'
        gen double acum = sum(peso)
        local total = acum[_N]
        gen double cuadrado = peso^2
        summarize cuadrado, meanonly
        assert _N>=30 & `total'^2>=20*r(sum)
        egen tag = tag(he_upm)
        count if tag
        assert r(N)>=10
        sort centimos acum
        forvalues p=10(10)90 {
            count if acum<`total'*`p'/100
            local cents = centimos[r(N)+1]
            summarize peso if centimos<`cents', meanonly
            local below = 100*r(sum)/`total'
            summarize peso if centimos<=`cents', meanonly
            local through = 100*r(sum)/`total'
            assert `below'<`p' & `through'>=`p'
            foreach k in cents below through {
                mata: guardar(salida,"`y',00,total,`grupo',p`p'_`k'",(st_nobs(),.,`total',``k'',.,.,.,0))
            }
        }
        restore
    }
}
mata: fclose(salida)
copy "$out/deciles.tmp" "$out/deciles.csv", replace
erase "$out/deciles.tmp"
