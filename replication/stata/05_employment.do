* Empleo y estructura. La última observación usa la encuesta trimestral de 2026.
version 17
args first last
do replication/stata/epen_design.do

mata:
void ep_empleo(real scalar f, string scalar periodo, real scalar ultimos)
{
    struct diseno scalar d
    real colvector upm, estrato, area, sexo, idx
    real matrix X, grupos
    real scalar g
    string rowvector nombres, bases
    string scalar clave

    d = preparar()
    upm = st_data(.,"_unidad")
    estrato = st_data(.,"_estrato")
    area = st_data(.,"area")
    sexo = st_data(.,"sexo")
    nombres = tokens("participation employment jobless employee own employer unpaid")
    bases = tokens("nacional urbano rural women men")
    grupos = (J(rows(area),1,1),area:==1,area:==2,sexo:==2,sexo:==1)
    X = st_data(.,nombres)
    for (g=1; g<=(ultimos ? 5 : 1); g++) {
        idx = selectindex(grupos[,g])
        clave = periodo+",00,total,"+bases[g]+","
        ep_bloque(f,d,upm,estrato,clave,idx,X,nombres,J(1,7,1),0,0)
    }
}
end

local first = max(2022,`first')
if `first'>`last' exit 198
if `last'==2025 local last 2026
capture erase "$out/employment.tmp"
mata: salida = fopen("$out/employment.tmp","w")
mata: fput(salida, "$header")
quietly forvalues y=`first'/`last' {
    local archivo = cond(`y'==2026,"2026T2","`y'")
    local periodo = cond(`y'==2026,"2026Q2","`y'")
    use anio mes trimestre edad sexo departamento area ocup300 c310 peso he_estrato he_upm ///
        using "$epen/entrevistas_`archivo'.dta", clear
    ep_verificar `y'
    assert inrange(c310,1,10) if ocup300==1
    gen byte participation = inlist(ocup300,1,2) if inrange(ocup300,1,4)
    gen byte employment = ocup300==1 if inrange(ocup300,1,4)
    gen byte jobless = ocup300==2 if inlist(ocup300,1,2)
    gen byte employee = inlist(c310,3,6,7) if ocup300==1
    gen byte own = c310==2 if ocup300==1
    gen byte employer = c310==1 if ocup300==1
    gen byte unpaid = inlist(c310,4,5,8,9,10) if ocup300==1
    assert employee+own+employer+unpaid==1 if ocup300==1
    mata: ep_empleo(salida,"`periodo'",`y'>=2025)
}
mata: fclose(salida)
copy "$out/employment.tmp" "$out/employment.csv", replace
erase "$out/employment.tmp"
