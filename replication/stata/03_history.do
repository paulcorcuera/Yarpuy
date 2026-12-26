* ENAHO anual. El denominador de cada tasa se define junto con su numerador.
version 17
args first last
mata:
void historia(real scalar f, string scalar year)
{
    struct diseno scalar d
    real colvector depto, urbano, edad, upm, muestra, sel, hh, base, aporte
    real matrix edades, tramos, U
    real rowvector N
    string rowvector edades_txt, nombres, num, den
    string scalar clave
    real scalar region, area, g, j, ratio
    d = preparar()
    depto = st_data(., "departamento")
    urbano = st_data(., "area"):==0
    edad = st_data(., "edad")
    edades = (edad:>=14,(edad:>=15):&(edad:<=29),edad:>=30)
    edades_txt = tokens("all young adult")
    upm = st_data(.,"_unidad")
    nombres = tokens(st_local("indicadores"))
    num = tokens(st_local("numeradores"))
    den = tokens(st_local("denominadores"))
    assert(cols(nombres)==cols(num) & cols(num)==cols(den))
    for (region=0; region<=25; region++) {
        for (area=0; area<=1; area++) {
            muestra = ((depto:==region) :| region==0) :& (urbano :| area==0)
            for (g=1; g<=3; g++) {
                sel = selectindex(muestra :& edades[,g])
                tramos = panelsetup(upm[sel],1)
                hh = upm[sel[tramos[,1]]]
                clave = year+","+strofreal(region,"%02.0f")+","+(area ? "urban" : "total")+","+edades_txt[g]+","
                for (j=1; j<=cols(nombres); j++) {
                    if (area & nombres[j]=="peso") continue
                    base = st_data(sel,den[j])
                    ratio = num[j]!="_"
                    aporte = ratio ? (base :* st_data(sel,num[j])) : base
                    U = J(rows(d.upm),2,0)
                    U[hh,.] = panelsum(d.peso[sel]:*(aporte,base),tramos)
                    N = (sum(aporte),sum(base))
                    guardar(f,clave+nombres[j],estimar(d,U,N,1,2*ratio,1))
                }
            }
        }
    }
}
end
capture erase "$out/history.tmp"
mata: salida = fopen("$out/history.tmp","w")
mata: fput(salida,"$header")
forvalues y = `first'/`last' {
    use edad sexo area departamento status formal cuenta patron independiente asalariado ///
        tamano peso he_estrato he_upm p512b p517 using "$enaho/personas_`y'.dta", clear
    preparar_encuesta
    assert inlist(status,1,2,3,.) & inrange(edad,14,120)
    gen byte pet = !missing(status)
    gen byte pea = inlist(status,1,2)
    gen byte ocu = status==1
    gen byte sin = status==2
    gen byte inf = formal==0 & ocu
    gen byte frm = formal==1 & ocu
    gen byte asal = asalariado==1 & ocu
    gen byte af = asal & frm
    gen byte ai = asal & inf
    gen byte ind = independiente==1 & ocu
    gen byte seg = inrange(p517,1,7) & ocu
    gen byte mujer = sexo==2
    gen byte iu = inf & area==0
    gen byte peq = asal & tamano==1 & inrange(p512b,2,5)
    gen byte gde = asal & inlist(tamano,3,4,5)
    assert inlist(cuenta,0,1) & inlist(patron,0,1) if ocu
    replace cuenta = 0 if !ocu
    replace patron = 0 if !ocu
    * Guion bajo en numeradores identifica un total de personas.
    local indicadores informal participacion ocupacion desempleo acceso secundaria cuenta asalariado independiente patron
    local numeradores inf      pea           ocu       sin       frm    seg        cuenta asal       ind           patron
    local denominadores ocu    pet           pet       pea       pet    ocu        ocu    ocu        ocu           ocu
    local indicadores `indicadores' informal_asalariado informal_independiente mujeres empleados informales formales
    local numeradores `numeradores' inf                 inf                    mujer   _         _          _
    local denominadores `denominadores' asal            ind                    ocu     ocu       inf        frm
    local indicadores `indicadores' n_asal_formal n_asal_informal n_independiente n_secundaria peso informal_2a5 informal_51mas
    local numeradores `numeradores' _             _               _               _            iu   inf          inf
    local denominadores `denominadores' af        ai              ind             seg          ocu  peq          gde
    local indicadores `indicadores' s_asal_formal s_asal_informal s_independiente
    local numeradores `numeradores' af            ai              ind
    local denominadores `denominadores' ocu       ocu             ocu
    mata: historia(salida,"`y'")
}
mata: fclose(salida)
copy "$out/history.tmp" "$out/history.csv", replace
erase "$out/history.tmp"
