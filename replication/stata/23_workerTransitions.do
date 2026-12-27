* Perfil en el año de origen. Los argumentos indican el año de destino.
version 17
args first last
do replication/stata/mobility_profiles.do

mata:
real matrix categorias_panel(string scalar ola)
{
    real colvector estado, formal
    estado = st_data(.,"estado_"+ola)
    formal = st_data(.,"formal_"+ola)
    return((formal:==0, formal:==1, (estado:==1):|(estado:==2), estado:==3, estado:==2, estado:==1))
}

void perfiles_panel(real scalar f, string scalar year, string scalar encuesta)
{
    real matrix origen, destino, pares, X, grupo, D
    real colvector x
    real scalar p, a, b, j, n, apoyo, ok, num, den
    string scalar inicio, clave
    string rowvector nombres, campos
    nombres = tokens("informal formal wage independent wageInformal wageFormal")
    origen = categorias_panel("o")
    destino = categorias_panel("d")
    // Cada par en ambos sentidos y una sola referencia por categoría inicial.
    pares = (1,2 \ 3,4 \ 5,6 \ 5,4)
    pares = pares \ pares[.,(2,1)] \ ((1::6),(1::6))
    campos = tokens("age female")
    if (encuesta=="enaho") campos = campos,"married"
    campos = campos,tokens("secondary higher hours rural")
    X = st_data(.,("peso","he_upm",campos))
    inicio = year+",00,total,"+encuesta+":"
    for (p=1; p<=rows(pares); p++) {
        a = pares[p,1]
        b = pares[p,2]
        clave = inicio+nombres[a]+":"+nombres[b]+","
        grupo = select(X,origen[,a]:&destino[,b])
        n = rows(grupo)
        apoyo = mov_apoyo(grupo)
        guardar(f,clave+"n",(n,.,.,(apoyo ? n : .),.,.,.,!apoyo))
        for (j=1; j<=cols(campos); j++) {
            D = select(grupo,grupo[,j+2]:<.)
            x = D[,j+2]
            ok = apoyo & mov_apoyo(D)
            if (campos[j]!="age" & campos[j]!="hours") {
                ok = ok & sum(x:==100)>=5 & sum(x:==0)>=5
            }
            num = sum(D[,1]:*x)
            den = sum(D[,1])
            guardar(f,clave+campos[j],(rows(D),num,den,(ok ? num/den : .),.,.,.,!ok))
        }
    }
}
end

program define perfil_transicion
    args encuesta year
    assert anio_o==`year' & anio_d==`year'+1 & peso>0 & peso<.
    * La formalidad se observa para algunos ocupados sin categoría ocupacional.
    assert inlist(formal_o,0,1) if inrange(estado_o,1,4)
    assert inlist(formal_d,0,1) if inrange(estado_d,1,4)
    assert !missing(he_upm)
    rename edad_o age
    gen byte female = 100*(sexo_o==2) if inlist(sexo_o,1,2)
    if "`encuesta'"=="enaho" gen byte married = 100*(p209==2) if inrange(p209,1,6)
    gen byte secondary = 100*(nivel>=6) if inrange(nivel,1,11)
    gen byte higher = 100*inlist(nivel,8,10,11) if inrange(nivel,1,11)
    gen double hours = horas_o if inrange(horas_o,0,168)
    gen byte rural = 100*(area_o==1) if inlist(area_o,0,1)
    mata: perfiles_panel(salida,"`year'","`encuesta'")
end

tempfile origen destino
capture erase "$out/workerTransitions.tmp"
mata: salida = fopen("$out/workerTransitions.tmp","w")
mata: fput(salida,"$header")
quietly forvalues fin=`first'/`last' {
    local y = `fin'-1
    local comunes anio_o anio_d edad_o sexo_o estado_o estado_d

    * ENAHO conserva todas las olas y pondera con el factor longitudinal del par.
    local llave conglome vivienda hogar codperso
    use `llave' p209 nivel using "$enaho/personas_`y'.dta", clear
    destring `llave', replace
    rename (`llave') (=_o)
    save "`origen'", replace
    local id conglome_o vivienda_o hogar_o codperso_o
    use `id' `comunes' peso he_upm formal_o formal_d horas_o area_o ///
        using "$enaho/panel_`y'_`fin'.dta", clear
    merge 1:1 `id' using "`origen'", keep(master match)
    assert _merge==3
    perfil_transicion enaho `y'

    if `y'<2022 continue
    * EPEN enlaza la primera visita con la del mismo mes al año siguiente.
    local id llave_panel trimestre
    use `id' mes formal estado using "$epen/entrevistas_`fin'.dta", clear
    rename (mes formal estado) (mes_final formal_d estado_final)
    save "`destino'", replace
    use `id' mes formal estado he_upm nivel horas rural using "$epen/entrevistas_`y'.dta", clear
    bysort llave_panel (mes): keep if _n==1
    rename (formal horas rural) (formal_o horas_o area_o)
    save "`origen'", replace
    use `id' `comunes' peso_o mes_o mes_d using "$epen/panel_`y'_`fin'.dta", clear
    merge 1:1 `id' using "`origen'", keep(master match)
    assert _merge==3 & mes_o==mes & estado_o==estado
    drop _merge
    merge 1:1 `id' using "`destino'", keep(master match)
    assert _merge==3 & mes_d==mes_final & mes_o==mes_d & estado_d==estado_final
    rename peso_o peso
    perfil_transicion epen `y'
}
mata: fclose(salida)
copy "$out/workerTransitions.tmp" "$out/workerTransitions.csv", replace
erase "$out/workerTransitions.tmp"
