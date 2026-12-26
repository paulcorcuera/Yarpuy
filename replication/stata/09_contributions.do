* Planilla 2024–2025. Simular aportes en soles nominales por tramos de la RMV.
version 17
args first last months
local first = max(`first',2024)
if "`months'"=="" local months "1 2 3 4 5 6 7 8 9 10 11 12"

mata:
void aportes_escribir(real scalar f, string scalar periodo, real scalar rmv,
                      real matrix montos, real rowvector cobertura)
{
    string rowvector variables
    string scalar clave
    real rowvector unidades, valores
    real scalar k, i, n, v
    clave = periodo+",00,total,"
    variables = tokens("rmv jobs unidentifiedHealth unidentifiedPension")
    valores = rmv,cobertura
    for (k=1; k<=4; k++) {
        guardar(f,clave+"coverage,"+variables[k],(cobertura[1],.,.,valores[k],.,.,.,0))
    }
    variables = tokens("count pay health healthNoFloor pension")
    unidades = (1,100,10000,10000,10000)
    assert(rows(montos)==7 & min(montos[,1])>0)
    montos = colsum(montos) \ montos
    for (i=1; i<=8; i++) {
        n = montos[i,1]
        for (k=1; k<=5; k++) {
            v = montos[i,k]
            guardar(f,clave+"band"+cifra(i-1)+","+variables[k],(n,v,unidades[k],v/unidades[k],.,.,.,0))
        }
    }
}
end

capture erase "$out/contributions.tmp"
mata: aporte_f = fopen("$out/contributions.tmp","w")
mata: fput(aporte_f,"$header")
forvalues y=`first'/`last' {
    use year month rmv using "$out/calendar.dta" if year==`y', clear
    assert _N==12 & rmv==rmv[1]
    local rmv = rmv[1]
    mata: anual = J(7,5,0)
    mata: personas = J(1,3,0)
    foreach m of local months {
        local fecha = 100*`y'+`m'
        local mes : display %02.0f `m'
        display as text "Aportes | `y'-`mes'"
        use mes remuneracion regimen_salud regimen_pension regimen_laboral ///
            using "$plame/puestos_`fecha'.dta", clear
        assert mes==`fecha' & remuneracion>=0
        local puestos = _N
        keep if !missing(remuneracion) & remuneracion>0

        * 1. Salarios en céntimos y aportes en centésimas de céntimo.
        generate double pay = round(100*remuneracion)
        assert abs(pay-100*remuneracion)<1e-5
        generate byte regular = inlist(regimen_salud,"ESSALUD REGULAR (EXCLUSIVAMENTE)", ///
            "ESSALUD REGULAR Y EPS/SERV. PROPIOS")
        generate byte agrario = regular & regimen_laboral=="RÉGIMEN LABORAL AGRARIO LEY N° 31110"
        generate byte pesca = regimen_salud=="ESSALUD TRABAJADORES PESQUEROS"
        generate byte sis = regimen_salud=="SIS-MICROEMPRESA"
        assert regular | pesca | sis | regimen_salud=="NO DETERMINADO"
        quietly count if regimen_salud=="NO DETERMINADO"
        local sin_salud = r(N)
        generate double healthNoFloor = pay*(9*(regular|pesca)-3*agrario)+150000*sis
        generate double health = healthNoFloor
        replace health = health + 9*max(100*`rmv'-pay,0) if regular & !agrario
        replace health = health + 9*max(440*`rmv'-pay,0) if pesca

        * 2. ONP 13% y cuenta individual del SPP 10%.
        generate byte onp = regimen_pension=="DECRETO LEY 19990 - SISTEMA NACIONAL DE PENSIONES (ONP)"
        generate byte spp = regimen_pension=="SISTEMA PRIVADO DE PENSIONES (SPP)"
        generate byte pendiente = inlist(regimen_pension,"NO DETERMINADO","OTROS", ///
            "PENDIENTE DE ELECCIÓN DE RÉGIMEN PENSIONARIO")
        assert onp | spp | pendiente | regimen_pension=="SIN RÉGIMEN PENSIONARIO - NO APLICA"
        quietly count if pendiente
        local sin_pension = r(N)
        generate double pension = pay*(13*onp + 10*spp)

        * 3. Incluir cada umbral en el tramo que comienza en ese punto.
        generate byte tramo = 1
        foreach corte in 50 100 150 200 300 500 {
            replace tramo = tramo+1 if pay>=`corte'*`rmv'
        }
        generate double puestos = 1
        collapse (sum) puestos pay health healthNoFloor pension, by(tramo)
        assert tramo==_n & _N==7
        mata: montos = st_data(.,"puestos pay health healthNoFloor pension")
        mata: cobertura = (`puestos',`sin_salud',`sin_pension')
        mata: anual = anual + montos
        mata: personas = personas + cobertura
        mata: aportes_escribir(aporte_f,"`y'-`mes'",`rmv',montos,cobertura)
    }
    if "`months'"=="1 2 3 4 5 6 7 8 9 10 11 12" {
        mata: aportes_escribir(aporte_f,"`y'",`rmv',anual,personas)
    }
}
mata: fclose(aporte_f)
copy "$out/contributions.tmp" "$out/contributions.csv", replace
erase "$out/contributions.tmp"
