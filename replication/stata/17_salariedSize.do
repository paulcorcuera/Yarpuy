* Asalariados en la ocupación principal. Los dominios retienen el diseño completo.
version 17
args first last
do replication/stata/epen_design.do

mata:
void asal_tamano(real scalar f, string scalar anio, string scalar fuente)
{
    struct diseno scalar d
    real colvector upm, estrato, dominio, ocupado, informal, tramo, urbano, base, casos
    real matrix totales, X
    real rowvector n
    real scalar g, k
    string scalar origen, clave
    d = preparar()
    upm = st_data(.,"_unidad")
    estrato = st_data(.,"_estrato")
    ocupado = st_data(.,"asal")
    informal = st_data(.,"inf")
    tramo = st_data(.,"tramo")
    urbano = st_data(.,"urbano")
    for (g=0; g<=2; g++) {
        if (g==2 & (fuente!="epen" | anio!="2025")) continue
        dominio = g==2 ? st_data(.,"privado") : ocupado :& (g==0 :| urbano)
        origen = g==2 ? "private" : fuente
        for (k=(g==2 ? 2 : 0); k<=6; k++) {
            clave = anio+",00,"+(g==1 ? "urban" : "total")+","+origen+"_"+strofreal(k)+","
            base = dominio :& (tramo:==k)
            casos = base :& informal
            if (fuente=="epen") {
                // En ep_bloque, los faltantes indican quién queda fuera del dominio.
                X = ((k ? informal:/base : 1:/base), 1:/casos)
                ep_bloque(f,d,upm,estrato,clave,1::rows(base),X,
                    ((k ? "rate" : "salaried"),"people"), ((k>0),0), 0, 0)
            }
            else {
                totales = panelsum(d.peso:*(casos,base),d.upm)
                n = (sum(casos),sum(base))
                if (k) guardar(f,clave+"rate",estimar(d,totales,n,1,2,1))
                else guardar(f,clave+"salaried",estimar(d,totales,n,2,0,1))
                guardar(f,clave+"people",estimar(d,totales,n,1,0,1))
            }
        }
    }
}
end

capture erase "$out/salariedSize.tmp"
mata: salida = fopen("$out/salariedSize.tmp","w")
mata: fput(salida,"$header")
quietly forvalues y = `first'/`last' {
    foreach fuente in epen enaho {
        if "`fuente'"=="epen" {
            if `y'<2022 continue
            use anio mes trimestre edad sexo departamento area ocup300 c310 c311 c317 c317a ///
                informal_p peso he_estrato he_upm using "$epen/entrevistas_`y'.dta", clear
            ep_verificar `y'
            gen byte asal = ocup300==1 & inlist(c310,3,6,7)
            gen byte inf = informal_p==1
            gen byte urbano = area==1
            gen byte privado = asal & c310==3 & inlist(c311,4,5)
            assert inlist(informal_p,1,2) if asal
            rename (c317 c317a) (clase personas)
        }
        else {
            use edad area status formal asalariado tamano p512b peso he_estrato he_upm ///
                using "$enaho/personas_`y'.dta", clear
            preparar_encuesta
            assert inrange(edad,14,120)
            gen byte asal = status==1 & asalariado==1
            gen byte inf = formal==0
            gen byte urbano = area==0
            assert inlist(formal,0,1) if asal
            rename (tamano p512b) (clase personas)
        }
        * Tramo 0 conserva los casos sin tamaño o con solo la respuesta hasta 20.
        gen byte tramo = 0
        replace tramo = 1 if clase==1 & personas==1
        replace tramo = 2 if clase==1 & inrange(personas,2,5)
        replace tramo = 3 if clase==1 & inrange(personas,6,10)
        replace tramo = 4 if clase==1 & inrange(personas,11,20)
        replace tramo = 5 if clase==2
        replace tramo = 6 if inrange(clase,3,5)
        if "`fuente'"=="epen" {
            assert c310==6 if asal & tramo==1
            if `y'>=2024 assert tramo>0 if asal
            if `y'==2025 assert tramo>=2 if privado
        }
        mata: asal_tamano(salida,"`y'","`fuente'")
    }
}
mata: fclose(salida)
copy "$out/salariedSize.tmp" "$out/salariedSize.csv", replace
erase "$out/salariedSize.tmp"
