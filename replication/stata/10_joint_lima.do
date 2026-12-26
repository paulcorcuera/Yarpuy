* Lima y Callao como un único dominio de ENAHO. Conservar todas las UPM.
version 17
args first last
mata:
void conjunta(real scalar f, string scalar y)
{
    struct diseno scalar d
    real colvector zona, urb, ocu, asal, ind, formal, inf, sel
    real matrix casos, U, pares
    real rowvector n
    real scalar i, j
    string rowvector nombres
    string scalar key
    d = preparar()
    zona = (st_data(.,"departamento"):==7) :| (st_data(.,"departamento"):==15)
    urb = st_data(.,"area"):==0
    ocu = st_data(.,"status"):==1
    asal = ocu :& (st_data(.,"asalariado"):==1)
    ind = ocu :& (st_data(.,"independiente"):==1)
    formal = asal :& (st_data(.,"formal"):==1)
    inf = asal :& (st_data(.,"formal"):==0)
    nombres = tokens("empleados informal_asalariado n_asal_formal n_asal_informal n_independiente s_asal_formal s_asal_informal s_independiente")
    pares = (1,0 \ 4,2 \ 3,0 \ 4,0 \ 5,0 \ 3,1 \ 4,1 \ 5,1)
    for (i=0;i<=1;i++) {
        sel = zona :& (urb :| (i==0))
        casos = sel :* (ocu,asal,formal,inf,ind)
        U = panelsum(d.peso:*casos,d.upm)
        n = colsum(casos)
        key = y+",15,"+(i ? "urban" : "total")+",all,"
        for (j=1;j<=cols(nombres);j++) {
            guardar(f,key+nombres[j],estimar(d,U,n,pares[j,1],pares[j,2],1))
        }
    }
}
end
capture erase "$out/jointLima.tmp"
mata: salida = fopen("$out/jointLima.tmp","w")
mata: fput(salida,"$header")
forvalues y=`first'/`last' {
    use departamento area status asalariado independiente formal peso he_estrato he_upm ///
        using "$enaho/personas_`y'.dta", clear
    preparar_encuesta
    mata: conjunta(salida,"`y'")
}
mata: fclose(salida)
copy "$out/jointLima.tmp" "$out/jointLima.csv", replace
erase "$out/jointLima.tmp"
