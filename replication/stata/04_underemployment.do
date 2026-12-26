* Se usa la clasificación del anexo del INEI, enlazado en EPEN-Peru.
version 17
args first last
do replication/stata/epen_design.do

mata:
void ep_nivel(real scalar f, string scalar anio)
{
    struct diseno scalar d
    real colvector upm, estrato, dep, urbano, sel, idx
    real matrix X, grupos
    real rowvector tipo
    real scalar r, a, g, k
    string rowvector nombres, bases
    string scalar inicio

    d = preparar()
    upm = st_data(.,"_unidad")
    estrato = st_data(.,"_estrato")
    dep = st_data(.,"departamento")
    urbano = st_data(.,"area"):==1
    nombres = tokens("under hours income adequate unemployed")
    bases = ("pea","formal","informal")
    grupos = st_data(.,bases)
    X = st_data(.,nombres)
    tipo = J(1,5,1)
    for (r=0; r<=25; r++) {
        if (r==7) continue
        for (a=0; a<=1; a++) {
            inicio = anio+","+strofreal(r,"%02.0f")+","+(a ? "urban" : "total")+","
            sel = (r==0 :| dep:==r) :& (a==0 :| urbano)
            for (g=1; g<=3; g++) {
                k = g==1 ? 5 : 4
                idx = selectindex(sel :& grupos[,g])
                ep_bloque(f,d,upm,estrato,inicio+bases[g]+",",idx,X,nombres[1..k],tipo[1..k],0,1)
            }
        }
    }
}
end

local first = max(2022,`first')
local last = min(2024,`last')
if `first'>`last' exit 198
capture erase "$out/underemployment.tmp"
mata: salida = fopen("$out/underemployment.tmp","w")
mata: fput(salida, "$header")
quietly forvalues y=`first'/`last' {
    use anio mes trimestre edad sexo departamento area ocup300 informal_p peso he_estrato he_upm ///
        subempleo imr whorat c333 c334 using "$epen/entrevistas_`y'.dta", clear
    ep_verificar `y'
    gen byte pea = inlist(ocup300,1,2)
    assert pea==!missing(subempleo)
    assert imr>0 & !missing(imr) if pea
    assert inlist(subempleo,1,2,3)==(ocup300==1)
    assert (subempleo==4)==(ocup300==2)
    assert inlist(informal_p,1,2) if ocup300==1
    assert whorat<35 & c333==1 & c334==1 if subempleo==1
    gen byte formal = ocup300==1 & informal_p==2
    gen byte informal = ocup300==1 & informal_p==1
    gen byte under = inlist(subempleo,1,2)
    gen byte hours = subempleo==1
    gen byte income = subempleo==2
    gen byte adequate = subempleo==3
    gen byte unemployed = subempleo==4
    mata: ep_nivel(salida,"`y'")
}
mata: fclose(salida)
copy "$out/underemployment.tmp" "$out/underemployment.csv", replace
erase "$out/underemployment.tmp"
