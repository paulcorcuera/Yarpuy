* Asalariados informales y formales en servicios. Estandarizar a la población común.
version 17
args first last
mata:
void rama_servicio(real scalar f, struct diseno scalar d, string scalar key,
                  real colvector keep)
{
    real rowvector stats
    stats = estimar(d,panelsum(d.peso:*keep,d.upm),sum(keep),1,0,0)
    assert(stats[8]==0)
    guardar(f,key,stats)
}

real matrix empleados_servicios(real scalar f, string scalar year, string scalar source, real scalar publish)
{
    struct diseno scalar d
    real matrix margins, ramas
    real colvector demo, informal, cat, div, empleador, grupo, sel
    real scalar j, k, h
    string rowvector names, levels, codes, employer
    string scalar prefix, key, lista
    d = preparar()
    demo = st_data(.,"demo")
    cat = st_data(.,"category")
    informal = cat:==2
    margins = J(20,2,0)
    for (j=1; j<=20; j++) {
        sel = demo:==j
        assert(sum(sel)>=100)
        margins[j,.] = (sum(sel:*d.peso),sum(sel:*d.peso:*informal))
    }
    if (!publish) return(margins)
    prefix = year+",00,total,"+source
    rama_servicio(f,d,prefix+",employees",informal:*st_data(.,"ordinary"))
    names = tokens("IU I JKL M N O P Q PQ RSU T RSTU")
    ramas = st_data(.,names)
    empleador = st_data(.,"employer")
    levels = tokens("formal informal")
    employer = tokens("total privado publico hogar")
    for (k=1; k<=2; k++) {
        for (h=1; h<=4; h++) {
            if (h==4 & k==1) continue
            grupo = (cat:==k):&((h==1):|(empleador:==h))
            key = prefix+"."+levels[k]+"."+employer[h]+","
            if (h==1) lista = "IU I JKL M N O P Q "+(k==2 ? "RSU T" : "RSTU")
            if (h==2) lista = "IU I JKL M N P Q RSU"
            if (h==3) lista = "IU O "+(k==2 ? "PQ" : "P Q")
            if (h==4) lista = "IU"
            codes = tokens(lista)
            for (j=1; j<=cols(names); j++) {
                if (any(codes:==names[j])) rama_servicio(f,d,key+names[j],grupo:*ramas[,j])
            }
        }
    }
    return(margins)
}

void estandarizar_servicios(real scalar f, string scalar year, real matrix M, real colvector common,
                            real colvector fixed, string scalar source)
{
    string scalar key
    real colvector rate
    key = year+",00,total,"+source+","
    rate = M[,2]:/M[,1]
    guardar(f,key+"common",(.,.,.,sum(rate:*common),.,.,.,0))
    guardar(f,key+"fixed",(.,.,.,sum(rate:*fixed),.,.,.,0))
}
end

capture erase "$out/surveyBreakdown.tmp"
mata: f_bd = fopen("$out/surveyBreakdown.tmp","w")
mata: fput(f_bd,"$header")
forvalues y=2022/`last' {
    if `y'<`first' & `y'!=2022 continue
    local core edad sexo area peso he_estrato he_upm
    foreach s in ENAHO EPEN {
        if "`s'"=="ENAHO" {
            use `core' division estado p507 p510 using "$enaho/personas_`y'.dta", clear
            gen byte urban=area==0
            gen byte category=estado
            gen byte ordinary=inlist(p507,3,4)
            gen byte employer=2 if inlist(p510,5,6)
            replace employer=3 if inlist(p510,1,2,3)
            replace employer=4 if p507==6
        }
        else {
            use `core' c309_cod ocup300 c310 c311 informal_p using "$epen/entrevistas_`y'.dta", clear
            gen byte urban=area==1
            gen byte division=floor(c309_cod/100)
            gen byte category=3-informal_p if ocup300==1 & inlist(c310,3,6,7)
            gen byte ordinary=c310==3
            gen byte employer=2 if inlist(c311,4,5)
            replace employer=3 if inlist(c311,1,2,3)
            replace employer=4 if c310==6
        }
        assert !missing(employer) if inlist(category,1,2)
        gen byte demo=1+(sexo-1)*10+5*urban+(edad>=25)+(edad>=35)+(edad>=45)+(edad>=55)
        gen byte IU=inrange(division,55,99)
        gen byte I=inrange(division,55,56)
        gen byte JKL=inrange(division,58,66) | division==68
        gen byte M=inrange(division,69,75)
        gen byte N=inrange(division,77,82)
        gen byte O=division==84
        gen byte P=division==85
        gen byte Q=inrange(division,86,88)
        gen byte PQ=P|Q
        gen byte RSU=inrange(division,90,96) | division==99
        gen byte T=inrange(division,97,98)
        gen byte RSTU=RSU|T
        preparar_encuesta
        mata: m_`s' = empleados_servicios(f_bd,"`y'","`s'",`y'>=`first')
    }
    mata: bd_common = (m_ENAHO[,1]+m_EPEN[,1])/2
    if `y'==2022 mata: bd_fixed = bd_common
    if `y'>=`first' {
        foreach s in ENAHO EPEN {
            mata: estandarizar_servicios(f_bd,"`y'",m_`s',bd_common,bd_fixed,"`s'")
        }
    }
}
mata: fclose(f_bd)
copy "$out/surveyBreakdown.tmp" "$out/surveyBreakdown.csv", replace
erase "$out/surveyBreakdown.tmp"
