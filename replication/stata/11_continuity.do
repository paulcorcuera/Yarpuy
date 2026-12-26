* Contrastar sexo de las personas y sector de las empresas en las parejas de meses.
version 17
tempfile mensualpersons mensualfirms anualpersons anualfirms actual
frame create ramas
frame ramas: import delimited "$ref/payroll_industries.csv", varnames(1) encoding("UTF-8")
matrix enlaces = J(4,4,0)
forvalues y=2020/2025 {
    forvalues m=1/12 {
        local fecha = 100*`y'+`m'
        use uuid_trabajador uuid_empresa sexo sector_economico elegible if elegible==1 ///
            using "$plame/puestos_`fecha'.dta", clear
        frlink m:1 sector_economico, frame(ramas)
        frget sector, from(ramas)
        replace sector=. if sector==12
        generate byte codigo = cond(sexo=="HOMBRE",2,cond(sexo=="MUJER",1,.))
        foreach tipo in persons firms {
            local id = cond("`tipo'"=="persons","uuid_trabajador","uuid_empresa")
            local dato = cond("`tipo'"=="persons","codigo","sector")
            frame put `id' `dato', into(registros)
            frame registros {
                collapse (min) inicial=`dato' (max) final=`dato', by(`id')
                replace inicial=. if inicial!=final
                drop final
                save "`actual'", replace
                foreach intervalo in mensual anual {
                    if "`intervalo'"=="anual" & `m'!=2 continue
                    local base "``intervalo'`tipo''"
                    if `fecha'>202001 & ("`intervalo'"=="mensual" | `y'>2020) {
                        use "`actual'", clear
                        rename inicial siguiente
                        merge 1:1 `id' using "`base'", keep(using match)
                        local fila = 1 + ("`intervalo'"=="anual") + 2*("`tipo'"=="firms")
                        local origen = _N
                        quietly count if _merge==3
                        local unidos = r(N)
                        quietly count if !missing(inicial,siguiente)
                        local comparables = r(N)
                        quietly count if inicial==siguiente & !missing(inicial)
                        matrix enlaces[`fila',1] = enlaces[`fila',1]+`origen'
                        matrix enlaces[`fila',2] = enlaces[`fila',2]+`unidos'
                        matrix enlaces[`fila',3] = enlaces[`fila',3]+`comparables'
                        matrix enlaces[`fila',4] = enlaces[`fila',4]+r(N)
                    }
                    copy "`actual'" "`base'", replace
                }
            }
            frame drop registros
        }
    }
}
frame drop ramas
local j 0
foreach tipo in persons personsAnnual firms firmsAnnual {
    local ++j
    mata: genero(gen_f,"continuity.`tipo'","origin linked comparable agree",st_matrix("enlaces")[`j',.])
}
