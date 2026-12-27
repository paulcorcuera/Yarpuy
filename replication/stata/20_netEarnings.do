* Ingresos laborales netos de los asalariados de ENAHO. Ver NET_EARNINGS.md.
version 17
args first last definiciones
do replication/stata/04_earnings.do `first' `last' definiciones

program define ingreso_liquido
    args year
    local raw : environment YARPUY_ENAHO500
    if "`raw'"=="" local raw : environment ENAHO_RAW
    if "`raw'"=="" {
        local databases : environment PERU_DATABASES
        if "`databases'"=="" local raw "$enaho/../../data/raw"
        else local raw "`databases'/ENAHO"
    }
    local folder "`raw'/raw_`year'"
    mata: st_local("exists",strofreal(direxists(st_local("folder"))))
    if !`exists' local folder "`raw'/`year'"
    local keys conglome vivienda hogar codperso
    tempfile montos
    preserve
    use `keys' mes p523 p524a1 p524b1 p524c1 p524d1 p524e1 p524e2 ///
        using "`folder'/enaho01a-`year'-500.dta", clear
    destring mes, replace
    rename mes interview
    save "`montos'", replace
    restore
    merge 1:1 `keys' using "`montos'", keep(master match) nogen
    gen byte asalariado=inlist(estado,1,2)
    assert mes==interview if asalariado
    gen double factor=cond(p523==1,260/12,cond(p523==2,52/12,cond(p523==3,2,1))) if inrange(p523,1,4)
    gen double bruto=p524a1 if inrange(p524a1,0,99998)
    assert ingreso==bruto*factor if asalariado
    gen double liquido=p524e1 if asalariado & inrange(p524e1,0,99998) & p524e2!=1
    assert liquido<=bruto & !missing(factor) if !missing(liquido)
    * Conservar el monto declarado incluso si los descuentos no cuadran.
    gen double calculado=bruto-p524b1-p524c1-p524d1
    count if !missing(liquido) & missing(bruto)
    count if !missing(liquido,calculado) & liquido!=calculado
    replace ingreso=liquido*factor
end

if "`definiciones'"=="definiciones" exit
capture erase "$out/netEarnings.tmp"
mata: f_neto = fopen("$out/netEarnings.tmp","w")
mata: fput(f_neto,"$header")
forvalues y=`first'/`last' {
    leer_perfiles `y' precios ingreso_liquido
    mata: ingresos_perfil(f_neto,"`y'",1)
}
mata: fclose(f_neto)
copy "$out/netEarnings.tmp" "$out/netEarnings.csv", replace
erase "$out/netEarnings.tmp"
