* Series EPEN. Los trimestres son dominios de las entrevistas del archivo anual.
* Se publican razones trimestrales y los totales se reservan al año completo.
version 17
args first last
do replication/stata/epen_design.do

mata:
void ep_tendencias(real scalar f, string scalar anio)
{
    struct diseno scalar d
    real matrix X, edad
    real colvector upm, estrato, dep, urbano, tri, sel, region, idx, sub
    real rowvector tipo
    real scalar r, a, q, g, k
    string rowvector nombres, grupos
    string scalar ambito, periodo, clave

    d = preparar()
    upm = st_data(.,"_unidad")
    estrato = st_data(.,"_estrato")
    dep = st_data(.,"departamento")
    urbano = st_data(.,"area"):==1
    tri = st_data(.,"trimestre")
    edad = st_data(.,("joven","adulto"))
    grupos = ("all","young","adult")
    nombres = tokens(st_local("medidas"))
    X = st_data(.,nombres)
    nombres[cols(nombres)] = "peso"
    tipo = (J(1,17,1),J(1,10,2),J(1,7,0),J(1,3,1))
    assert(cols(nombres)==cols(tipo))
    for (r=0; r<=25; r++) {
        if (r==7) continue
        for (a=0; a<=1; a++) {
            sel = (r==0 :| dep:==r) :& (a==0 :| urbano)
            region = selectindex(sel)
            ambito = ","+strofreal(r,"%02.0f")+","+(a ? "urban" : "total")+","
            for (q=0; q<=4; q++) {
                periodo = anio+(q ? "Q"+strofreal(q) : "")
                idx = q ? region[selectindex(tri[region]:==q)] : region
                // La última tasa (peso) usa a todos los ocupados del departamento.
                k = q ? 27 : (cols(nombres)-a)
                for (g=1; g<=3; g++) {
                    sub = g==1 ? idx : idx[selectindex(edad[idx,g-1])]
                    clave = periodo+ambito+grupos[g]+","
                    ep_bloque(f,d,upm,estrato,clave,sub,X,nombres[1..k],tipo[1..k],g>1,0)
                }
            }
        }
    }
}
end

local first = max(2022,`first')
local last = min(2025,`last')
if `first'>`last' exit 198
local medidas informal participacion ocupacion desempleo acceso cuenta asalariado independiente ///
    s_asal_formal s_asal_informal s_independiente patron informal_asalariado ///
    informal_independiente mujeres pension secundaria horas ingreso ingreso_nac ingreso_lima ///
    ingreso_principal ingreso_principal_nac ingreso_principal_lima ///
    ingreso_secundario ingreso_secundario_nac ingreso_secundario_lima ///
    empleados informales formales n_asal_formal n_asal_informal n_independiente n_secundaria ///
    informal_2a5 informal_51mas peso_urbano
capture erase "$out/trends.tmp"
mata: salida = fopen("$out/trends.tmp","w")
mata: fput(salida, "$header")
quietly forvalues y=`first'/`last' {
    use anio mes trimestre mes_ref edad sexo departamento area ocup300 c310 informal_p ///
        peso he_estrato he_upm c317 c317a c318_t c328_t c364_1 c364_2 c364_3 c364_4 ///
        ingtrabw ingtotp i345_1 i348 d347_t d350 using "$epen/entrevistas_`y'.dta", clear
    assert mes_ref==ym(anio,mes)-1
    merge m:1 mes_ref using "$out/calendar.dta", keep(master match) keepusing(factor_national factor_lima)
    assert _merge==3 & !missing(factor_national,factor_lima)
    drop _merge
    ep_verificar `y'
    gen byte joven = inrange(edad,15,29)
    gen byte adulto = edad>=30
    gen byte pet = inrange(ocup300,1,4)
    gen byte activo = inlist(ocup300,1,2)
    gen byte ocupado = ocup300==1
    assert inlist(informal_p,1,2) if ocupado
    gen byte categoria = ocupado & inrange(c310,1,10)
    gen byte pago = inlist(c310,3,6,7)
    gen byte propio = inlist(c310,1,2)

    gen byte informal = informal_p==1 if ocupado
    gen byte participacion = activo if pet
    gen byte ocupacion = ocupado if pet
    gen byte desempleo = ocup300==2 if activo
    gen byte acceso = ocupado & informal_p==2 if pet
    gen byte cuenta = c310==2 if categoria
    gen byte asalariado = pago if categoria
    gen byte independiente = propio if categoria
    gen byte s_asal_formal = pago & informal_p==2 if ocupado
    gen byte s_asal_informal = pago & informal_p==1 if ocupado
    gen byte s_independiente = propio if ocupado
    gen byte patron = c310==1 if categoria
    gen byte informal_asalariado = informal if ocupado & pago
    gen byte informal_independiente = informal if ocupado & propio
    gen byte mujeres = sexo==2 if ocupado
    gen byte pension = inlist(1,c364_1,c364_2,c364_3,c364_4) if ocupado & !missing(c364_1,c364_2,c364_3,c364_4)
    gen byte secundaria = c328_t>0 & c328_t<=168 if ocupado
    gen double horas = c318_t+cond(secundaria,c328_t,0) if ocupado & c318_t>=0
    replace horas = . if horas>168

    * Ingresos positivos por concepto. Los pagos extraordinarios solo entran al ingreso conjunto.
    egen double secundario = rowtotal(i345_1 i348 d347_t d350), missing
    gen double ingreso = ingtrabw if ocupado & ingtrabw>0
    gen double ingreso_principal = ingtotp if ocupado & ingtotp>0
    gen double ingreso_secundario = secundario if ocupado & secundario>0
    foreach v in ingreso ingreso_principal ingreso_secundario {
        gen double `v'_nac = `v'*factor_national
        gen double `v'_lima = `v'*factor_lima
    }

    gen byte empleados = 1 if ocupado
    gen byte informales = 1 if informal==1
    gen byte formales = 1 if informal==0
    foreach g in asal_formal asal_informal independiente {
        gen byte n_`g' = 1 if s_`g'==1
    }
    gen byte n_secundaria = 1 if secundaria==1
    gen byte informal_2a5 = informal if ocupado & pago & c317==1 & inrange(c317a,2,5)
    gen byte informal_51mas = informal if ocupado & pago & inlist(c317,3,4,5)
    gen byte peso_urbano = area==1 & informal_p==1 if ocupado
    mata: ep_tendencias(salida,"`y'")
}
mata: fclose(salida)
copy "$out/trends.tmp" "$out/trends.csv", replace
erase "$out/trends.tmp"
