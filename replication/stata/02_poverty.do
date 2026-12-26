* ENAHO. Pobreza del hogar y formalidad del empleo principal de los ocupados.
version 17
args first last
mata:
void pobreza(real scalar f, string scalar year)
{
    struct diseno scalar d
    real matrix grupos, U, dominios
    real colvector departamento, urbano, ocupado, pobre, cat, formal, sel
    real rowvector N
    real scalar region, area, g, j, a, b
    string rowvector nombres, campos
    string scalar inicio, clave
    d = preparar()
    departamento = st_data(., "departamento")
    urbano = st_data(., "area"):==0
    ocupado = st_data(., "ocupado"):==1
    pobre = st_data(., "pobre"):==1
    formal = st_data(., "formal")
    cat = st_data(., "estado")
    grupos = (ocupado,formal:==1,formal:==0,cat:==1,cat:==2,cat:==3,(cat:<1):|(cat:>3))
    nombres = tokens("all formal informal formalEmployee informalEmployee independent other")
    campos = tokens("poor nonpoor total")
    for (region=0; region<=25; region++) {
        for (area=0; area<=1; area++) {
            sel = ocupado :& ((departamento:==region) :| region==0) :& (urbano :| area==0)
            inicio = year+","+strofreal(region,"%02.0f")+","+(area ? "urban" : "total")+","
            // Las tres primeras columnas contienen el universo de referencia.
            U = J(rows(d.upm),0,.)
            N = J(1,0,.)
            for (g=1; g<=cols(grupos); g++) {
                dominios = (sel:*grupos[,g]) :* (pobre,1:-pobre,J(rows(sel),1,1))
                U = U, panelsum(d.peso:*dominios,d.upm)
                N = N, colsum(dominios)
                b = 3*g
                for (j=1; j<=3; j++) {
                    a = b-3+j
                    clave = inicio+nombres[g]+","+campos[j]
                    guardar(f, clave, estimar(d,U,N,a,0,0))
                    guardar(f, clave+"Share", estimar(d,U,N,a,3,0))
                    if (j<3) {
                        // Rate usa a todo el grupo. Mix usa a los pobres o no pobres.
                        guardar(f, clave+"Rate", estimar(d,U,N,a,b,0))
                        guardar(f, clave+"Mix", estimar(d,U,N,a,j,0))
                    }
                }
            }
        }
    }
}
end
capture erase "$out/poverty.tmp"
mata: salida = fopen("$out/poverty.tmp","w")
mata: fput(salida, "$header")
forvalues y = `first'/`last' {
    use anio edad ocupado status area departamento pobre formal estado peso he_estrato he_upm ///
        using "$enaho/personas_`y'.dta", clear
    assert anio==`y' & inrange(edad,14,120) & (ocupado==1)==(status==1)
    assert inlist(area,0,1) & inrange(departamento,1,25)
    assert inlist(formal,0,1) & inlist(pobre,0,1) if ocupado==1
    preparar_encuesta
    mata: pobreza(salida,"`y'")
}
mata: fclose(salida)
copy "$out/poverty.tmp" "$out/poverty.csv", replace
erase "$out/poverty.tmp"
