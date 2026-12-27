* ENAHO. Todos los asalariados y regla de Fietz para Perú 2022, con muestra común.
version 17
args first last

mata:
void pension_tasa(real scalar f, struct diseno scalar d, string scalar clave,
                  real colvector casos, real colvector base)
{
    real matrix U
    real rowvector N
    U = panelsum(d.peso:*(casos,base),d.upm)
    N = (sum(casos),sum(base))
    guardar(f,clave,estimar(d,U,N,1,2,1))
}

void pensiones(real scalar f, string scalar year, string scalar regla)
{
    struct diseno scalar d
    real colvector elegible, estado, area, clasificado, obligado, aporta
    real colvector seleccion, base, con, sin
    real scalar a, g
    string rowvector zonas, grupos
    string scalar clave
    d = preparar()
    elegible = st_data(.,"elegible")
    area = st_data(.,"area")
    estado = st_data(.,"estado")
    clasificado = st_data(.,"clasificado")
    obligado = st_data(.,regla):==1
    aporta = st_data(.,"aporta"):==1
    zonas = tokens("total urban rural")
    grupos = tokens("all formal informal independent other")
    for (a=1; a<=3; a++) {
        for (g=1; g<=5; g++) {
            clave = year+",00,"+zonas[a]+","+regla+":"+grupos[g]+","
            seleccion = elegible :& (a==1 :| area:==a-2)
            if (g==5) seleccion = seleccion :& ((estado:<1) :| (estado:>3))
            else if (g>1) seleccion = seleccion :& (estado:==g-1)
            base = seleccion :& clasificado
            con = base :& obligado
            sin = base :& !obligado
            pension_tasa(f,d,clave+"coverage",base,seleccion)
            pension_tasa(f,d,clave+"mandatedYes",con :& aporta,base)
            pension_tasa(f,d,clave+"mandatedNo",con :& !aporta,base)
            pension_tasa(f,d,clave+"exemptYes",sin :& aporta,base)
            pension_tasa(f,d,clave+"exemptNo",sin :& !aporta,base)
            pension_tasa(f,d,clave+"mandated",con,base)
            pension_tasa(f,d,clave+"contributes",base :& aporta,base)
            pension_tasa(f,d,clave+"compliance",con :& aporta,con)
            pension_tasa(f,d,clave+"voluntary",sin :& aporta,sin)
        }
    }
}
end

capture erase "$out/pensions.tmp"
mata: salida = fopen("$out/pensions.tmp","w")
mata: fput(salida,"$header")
quietly forvalues y=`first'/`last' {
    use anio resident edad p203 p501 p502 p503 p507 p510 p512b mes p558a5 p558b1 p558b2 p558b3 ///
        estado area facpob07 he_estrato he_upm using "$enaho/personas_`y'.dta", clear
    assert anio==`y' & inlist(area,0,1)
    * Conservar todas las UPM y usar el factor poblacional del módulo de personas.
    rename facpob07 peso
    preparar_encuesta
    gen byte elegible = resident==1 & !inlist(p203,8,9) & inrange(edad,15,65) ///
        & (p501==1 | p502==1 | p503==1)

    * El tipo de empleador y el tamaño son independientes del aporte observado.
    gen byte baseline = inlist(p507,3,4,6)
    gen byte publico = baseline & inlist(p510,1,2,3)
    replace p512b = . if p512b==9998
    gen byte fietz = publico | ((baseline | p507==1) & p512b>100 & p512b<.)
    replace fietz = . if baseline & !publico & missing(p512b)

    * Aporte en el mes de entrevista o en el anterior. Se respeta el cambio de año.
    gen double demora = 12*(`y'-p558b2)+mes-p558b1 if inrange(p558b1,1,12) & p558b2>0 & p558b2<.
    gen byte aporta = inrange(demora,0,1)
    replace aporta = . if p558a5==0 & (missing(demora) | p558b3==1)
    gen byte clasificado = !missing(fietz,aporta)
    assert baseline == inlist(estado,1,2) if elegible & clasificado
    mata: pensiones(salida,"`y'","baseline")
    mata: pensiones(salida,"`y'","fietz")
}
mata: fclose(salida)
copy "$out/pensions.tmp" "$out/pensions.csv", replace
erase "$out/pensions.tmp"
