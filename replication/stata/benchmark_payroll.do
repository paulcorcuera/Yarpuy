* Stocks medios mensuales. Identificar el puesto principal antes del corte geográfico.
version 17
args first last output
local start = cond(`first'==2024,2023,`first')
local stop = cond(`last'==2023,2024,`last')
tempfile totals map
import delimited using "$ref/payroll_industries.csv", varnames(1) encoding("UTF-8") clear
keep sector sector_economico
isid sector_economico
save "`map'"
local init 1
local files
forvalues year=`start'/`stop' {
    forvalues m=1/12 {
        local ym=`year'*100+`m'
        display as text "Comparación de Planilla y encuestas: `ym'"
        quietly {
            use uuid_empresa departamento sector_economico principal remuneracion using "$plame/puestos_`ym'.dta", clear
            replace sector_economico="NO DETERMINADO" if inlist(sector_economico,"","Sin información")
            merge m:1 sector_economico using "`map'", keep(master match) assert(using match) nogen
            gen byte lima=inlist(departamento,"LIMA","CALLAO")
            gen int year=`year'
            gen byte paid=principal==1 & remuneracion>0 & !missing(remuneracion)
            keep uuid_empresa sector year lima principal paid
            assert inrange(sector,1,18) & inlist(principal,0,1)
            if inlist(`year',2023,2024) {
                * La clasificación estable se identifica en la ventana conjunta de dos años.
                preserve
                keep uuid_empresa sector year lima
                contract uuid_empresa sector year lima, freq(jobs)
                tempfile month`ym'
                save "`month`ym''"
                restore
                local files `"`files' "`month`ym''""'
            }
            collapse (count) puestos=principal (sum) personas=principal paid, by(year lima sector)
            if !`init' append using "`totals'"
            local init 0
            save "`totals'", replace
        }
    }
}
recast double puestos personas paid
collapse (sum) puestos personas paid, by(year lima sector)
save "`totals'", replace
if `start'<=2024 & `stop'>=2023 {
    clear
    append using `files'
    gen byte valid=sector if sector!=12 & uuid_empresa!=""
    bysort uuid_empresa: egen byte lo=min(valid)
    by uuid_empresa: egen byte hi=max(valid)
    replace sector=lo if sector==12 & !missing(lo) & lo==hi
    recast double jobs
    collapse (sum) stable=jobs, by(year lima sector)
    merge 1:1 year lima sector using "`totals'", nogen
}
else {
    use "`totals'", clear
    gen double stable=.
}
keep if inrange(year,`first',`last')
expand 2 if lima, generate(local)
gen byte region=15*local
* Códigos del MTPE según reference/payroll_industries.csv.
recode sector (3 15=1) (7=2) (10=3) (17=4) (5=5) (4=6) (9=7) (18=8) (11=9) ///
    (1=10) (6=11) (16=12) (2 8 13 14=13) (12=14), generate(branch)
collapse (sum) puestos personas paid stable, by(year region branch)
foreach v of varlist puestos personas paid stable {
    replace `v'=`v'/12
}
replace stable=. if !inlist(year,2023,2024)
replace paid=. if !inlist(year,2023,2024)
isid year region branch
save "`output'", replace
