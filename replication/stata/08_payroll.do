* Planilla privada. Puestos, remuneraciones, nuevos vínculos y cambios de contrato.
version 17
args first last periods
local first = max(`first',2020)
if "`periods'"=="" {
    forvalues y=`first'/`last' {
        forvalues m=1/12 {
            local fecha = 100*`y'+`m'
            local periods "`periods' `fecha'"
        }
    }
}

********************************************************************************
**# 1. Referencias comunes. Cada programa calcula sus propios indicadores
********************************************************************************
frame create pl_grupos
frame pl_grupos {
    import delimited "$ref/payroll_groups.csv", stringcols(_all) varnames(1) encoding("UTF-8")
    isid grupo
    isid dimension categoria
    assert _N==49
    frame put categoria region if dimension=="departamento", into(pl_deptos)
}
frame pl_deptos {
    rename categoria departamento
    destring region, replace
    isid region
    assert _N==25
}
use year month factor_national using "$out/calendar.dta", clear
quietly forvalues i=1/`=_N' {
    local fecha = 100*year[`i']+month[`i']
    local ipc`fecha' : display %24.17g factor_national[`i']
}

mata:
void pl_sueldos(real scalar f, string scalar mes, real scalar ipc, real matrix puestos)
{
    string scalar clave
    real scalar i, n, p, media, mediana
    for (i=1; i<=st_nobs(); i++) {
        clave = mes+","+st_sdata(i,"region")+",total,"+st_sdata(i,"grupo")+","
        n = st_data(i,"valid")
        p = st_data(i,"posts")
        media = st_data(i,"mean")
        mediana = st_data(i,"median")
        puestos[rows(puestos),st_data(i,"pl_grupos")] = p
        guardar(f,clave+"posts",(p,p,.,p,.,.,.,0))
        guardar(f,clave+"valid",(n,n,.,n,.,.,.,0))
        guardar(f,clave+"mean",(n,.,.,media,.,.,.,0))
        guardar(f,clave+"median",(n,.,.,mediana,.,.,.,0))
        guardar(f,clave+"meanReal",(n,.,.,media*ipc,.,.,.,0))
        guardar(f,clave+"medianReal",(n,.,.,mediana*ipc,.,.,.,0))
    }
}

// Promediar existencias mensuales solo en trimestres y años completos.
void pl_medias(real scalar f, real matrix puestos, real colvector fechas)
{
    real scalar y, q, k, i, total
    real colvector meses
    string scalar periodo, indicador, clave
    for (y=2020; y<=2025; y++) {
        for (q=0; q<=4; q++) {
            k = (q==0 ? 12 : 3)
            meses = selectindex((floor(fechas:/100):==y) :&
                    ((ceil(mod(fechas,100):/3):==q) :| (q==0)))
            if (rows(meses)!=k) continue
            periodo = cifra(y)+(q==0 ? "" : "Q"+cifra(q))
            indicador = (q==0 ? "annual" : "quarter")
            for (i=1; i<=st_nobs(); i++) {
                total = sum(puestos[meses,i])
                clave = periodo+","+st_sdata(i,"region")+",total,"+st_sdata(i,"grupo")+","
                guardar(f,clave+indicador,(k,total,k,total/k,.,.,.,0))
            }
        }
    }
}

// La fila 1 es nacional. La fila 27 recoge establecimientos sin departamento.
void pl_transiciones(real scalar f, string scalar periodo)
{
    real matrix conteos, ocultar
    real colvector total, candidatos
    real scalar i, r, j, grupo, mayor, socio, n, x, reserva
    string scalar clave
    string rowvector destinos
    destinos = tokens("T_mismo P_mismo T_otro P_otro sin_planilla otro_o_incierto")
    for (grupo=1; grupo<=2; grupo++) {
        conteos = J(27,6,0)
        for (i=1; i<=st_nobs(); i++) {
            if (st_data(i,"tipo")==grupo) {
                r = st_data(i,"region")+1
                j = st_data(i,"destino")
                conteos[r,j] = st_data(i,"n")
            }
        }
        conteos[1,.] = colsum(conteos)
        assert(min(conteos[1,.])>=10)
        total = rowsum(conteos)
        ocultar = (conteos:>0) :& (conteos:<10)

        // Reservar celdas pequeñas y proteger las restas por fila y columna.
        for (r=2; r<=27; r++) {
            if (any(ocultar[r,.])) {
                mayor = selectindex(conteos[r,.]:==max(conteos[r,.]))[1]
                ocultar[r,mayor] = 1
            }
            if (total[r]>0 & total[r]<1000) ocultar[r,.] = J(1,6,1)
        }
        if (any(ocultar)) {
            candidatos = selectindex((rowmin(conteos):>=10) :& (total:>=1000) :&
                                     (rowsum(ocultar):==0) :& ((1::27):>1))
            assert(rows(candidatos)>0)
            socio = candidatos[selectindex(total[candidatos]:==min(total[candidatos]))[1]]
            ocultar[socio,.] = colsum(ocultar):>0
        }
        assert(!any(rowsum(ocultar):==1) & !any(colsum(ocultar):==1))
        for (r=1; r<=26; r++) {
            clave = periodo+","+strofreal(r-1,"%02.0f")+",total,"+(grupo==1 ? "T" : "P")+","
            n = total[r]
            reserva = n<1000 | all(ocultar[r,.])
            guardar(f,clave+"total",(n,n,.,(reserva ? . : n),.,.,.,reserva))
            for (j=1; j<=6; j++) {
                x = conteos[r,j]
                reserva = ocultar[r,j]
                guardar(f,clave+destinos[j],(n,x,n,(reserva ? . : x),.,.,.,reserva))
            }
        }
    }
}
end

capture erase "$out/payroll.tmp"
mata: pl_f = fopen("$out/payroll.tmp","w")
mata: fput(pl_f,"$header")
mata: pl_puestos = J(0,49,.)
mata: pl_fechas = J(0,1,.)
local previo 0
foreach fecha of local periods {
    assert `fecha'>`previo'
    local y = floor(`fecha'/100)
    local m = mod(`fecha',100)
    local mes : display %02.0f `m'
    local periodo "`y'-`mes'"
    local factor = `ipc`fecha''
    assert `factor'>0 & `factor'<.
    display as text "PLAME | `periodo'"

    ****************************************************************************
    **# 2. Existencias, media y mediana. El IPC es el del mes del puesto
    ****************************************************************************
    use mes uuid_trabajador uuid_empresa elegible principal principal_incierto ///
        tipo_contrato remuneracion sexo departamento sector_economico tamano_empresa ///
        using "$plame/puestos_`fecha'.dta", clear
    assert mes==`fecha' & remuneracion>=0
    recast double remuneracion
    local puestos = _N
    quietly count if !missing(remuneracion)
    local pagos = r(N)
    mata: pl_puestos = pl_puestos \ J(1,49,.)
    mata: pl_fechas = pl_fechas \ `fecha'
    generate str8 total = "Nacional"
    quietly foreach dim in total sexo departamento sector_economico tamano_empresa {
        frame put remuneracion `dim', into(pl_corte)
        frame pl_corte {
            rename `dim' categoria
            generate double posts = 1
            collapse (sum) posts (count) valid=remuneracion (mean) mean=remuneracion ///
                (median) median=remuneracion, by(categoria)
            summarize posts, meanonly
            assert r(sum)==`puestos'
            summarize valid, meanonly
            assert r(sum)==`pagos'
            generate str20 dimension = "`dim'"
            frlink m:1 dimension categoria, frame(pl_grupos)
            keep if !missing(pl_grupos)
            frget region grupo, from(pl_grupos)
            assert inrange(valid,1000,posts)
            mata: pl_sueldos(pl_f,"`periodo'",`factor',pl_puestos)
        }
        frame drop pl_corte
    }
    mata: assert(!hasmissing(pl_puestos[rows(pl_puestos),.]))
    drop total sexo sector_economico tamano_empresa remuneracion mes

    ****************************************************************************
    **# 3. Contratos del D. Leg. 728 y vínculos ausentes el mes anterior
    ****************************************************************************
    generate byte tipo = 1 if inlist(tipo_contrato,"POR INICIO O INCREMENTO DE ACTIVIDADES", ///
        "POR NECESIDADES DE MERCADO","POR RECONVERSIÓN EMPRESARIAL","OCASIONAL", ///
        "DE SUPLENCIA","DE EMERGENCIA","PARA OBRA DETERMINADA O SERVICIO ESPECÍFICO", ///
        "INTERMITENTE","DE TEMPORADA")
    replace tipo = 2 if tipo_contrato=="A PLAZO INDETERMINADO - DL 728"
    replace tipo = 3 if inlist(tipo_contrato,"A DOMICILIO","A TIEMPO PARCIAL", ///
        "DE EXPORTACIÓN NO TRADICIONAL DL 22342","DE EXTRANJERO DL 689", ///
        "FUTBOLISTAS PROFESIONALES","MIGRANTE ANDINO DECISIÓN 545")
    replace tipo = 3 if inlist(tipo_contrato,"NO DETERMINADO","OTROS NO PREVISTOS","Sin información","")
    assert !missing(tipo)
    generate byte desconocido = tipo_contrato=="NO DETERMINADO"
    drop tipo_contrato
    quietly count if tipo==1
    local temporales = r(N)
    frame put uuid_trabajador uuid_empresa tipo desconocido if elegible, into(pl_vinculos)
    frame pl_vinculos {
        isid uuid_trabajador uuid_empresa, sort
        tempfile actual
        save "`actual'"
        if `previo'==`fecha'-cond(`m'==1,89,1) {
            merge 1:1 uuid_trabajador uuid_empresa using "`anterior'", keep(master match)
            local jobs = `puestos'
            local temporaryJobs = `temporales'
            quietly count if _merge==1
            local hires = r(N)
            quietly count if _merge==1 & tipo==1
            local temporaryHires = r(N)
            quietly count if _merge==1 & desconocido
            local undeterminedHires = r(N)
            foreach k in jobs temporaryJobs hires temporaryHires undeterminedHires {
                local n = ``k''
                mata: guardar(pl_f,"`periodo',00,total,contracts,`k'",(`n',`n',.,`n',.,.,.,0))
            }
        }
        local anterior "`actual'"
    }
    frame drop pl_vinculos
    local previo = `fecha'

    ****************************************************************************
    **# 4. Contrato principal del mismo trabajador doce meses después
    ****************************************************************************
    keep if principal
    keep uuid_trabajador uuid_empresa tipo principal_incierto departamento
    replace tipo = 3 if principal_incierto
    frlink m:1 departamento, frame(pl_deptos)
    frget region, from(pl_deptos)
    assert inlist(departamento,"","Sin información") if missing(region)
    replace region = 26 if missing(region)
    keep uuid_trabajador uuid_empresa tipo region
    isid uuid_trabajador, sort
    local anterior_anual = `fecha'-100
    local siguiente_anual = `fecha'+100
    if strpos(" `periods' "," `siguiente_anual' ") {
        tempfile principal
        save "`principal'"
        local base`fecha' "`principal'"
    }
    if strpos(" `periods' "," `anterior_anual' ") {
        drop region
        rename (uuid_empresa tipo) (empresa_final tipo_final)
        merge 1:1 uuid_trabajador using "`base`anterior_anual''", keep(using match)
        keep if inlist(tipo,1,2)
        generate byte destino = cond(_merge==2,5,cond(tipo_final==3,6, ///
            tipo_final+2*(uuid_empresa!=empresa_final)))
        contract region tipo destino, freq(n)
        local origen = `y'-1
        mata: pl_transiciones(pl_f,"`origen'-`mes'")
    }
}
frame pl_grupos: mata: pl_medias(pl_f,pl_puestos,pl_fechas)
mata: fclose(pl_f)
frame drop pl_grupos
frame drop pl_deptos
copy "$out/payroll.tmp" "$out/payroll.csv", replace
erase "$out/payroll.tmp"
