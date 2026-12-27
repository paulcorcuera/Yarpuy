* Desde la raíz de Yarpuy ejecutar do replication/stata/0_master.do poverty 2025 2025
version 17
clear all
set more off
args topic first last sources
if "`topic'"=="" local topic all
if "`sources'"=="" local sources : environment YARPUY_SOURCES
if "`sources'"=="" local sources ".."
global enaho "`sources'/ENAHO-Peru/output/stata"
global epen "`sources'/EPEN-Peru/output/stata"
global plame "`sources'/PLAME-Peru-public/output/stata"
global ref "replication/reference"
global out "replication/work/stata"
global header "period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag"
capture mkdir "replication/work"
capture mkdir "$out"

local temas all surveys prices poverty history trends earnings underemployment deciles employment imr market mobility profiles incomeGroups piura surveyContributions jointLima growth hours surveyGaps informality surveyControls surveyBreakdown browser payroll contributions exposure gender variance benchmark
local temas `temas' salariedSize businesses payrollCreation netEarnings earningsCdf pensions workerTransitions workerEvents
local existe : list topic in temas
if !`existe' exit 198
if "`last'"=="" local last 2025
if "`first'"=="" local first 2007
assert inrange(`first',2007,`last') & `last'<=2025

* Referencias comunes. Las encuestas y los modelos leen archivos locales.
local precios all surveys prices market growth earnings netEarnings earningsCdf payroll trends contributions ///
    surveyContributions exposure gender variance levels benchmark
local usa_ipc : list topic in precios
if `usa_ipc' {
    do replication/stata/design.do
    do replication/stata/01_prices.do
}

* Cada módulo comienza con su propio espacio de trabajo y límites de años.

if inlist("`topic'","all","surveys","poverty") {
    local desde = max(`first',2013)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/02_poverty.do `desde' `hasta'
    }
    else if "`topic'"=="poverty" exit 198
}

if inlist("`topic'","all","surveys","history") {
    local desde = max(`first',2013)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/03_history.do `desde' `hasta'
    }
    else if "`topic'"=="history" exit 198
}

if inlist("`topic'","all","surveys","trends") {
    local desde = max(`first',2022)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/03_trends.do `desde' `hasta'
    }
    else if "`topic'"=="trends" exit 198
}

if inlist("`topic'","all","surveys","earnings") {
    local desde = max(`first',2013)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/04_earnings.do `desde' `hasta'
    }
    else if "`topic'"=="earnings" exit 198
}

if inlist("`topic'","all","surveys","netEarnings") {
    local desde = max(`first',2013)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/20_netEarnings.do `desde' `hasta'
    }
    else if "`topic'"=="netEarnings" exit 198
}

if inlist("`topic'","all","surveys","earningsCdf") {
    local desde = max(`first',2013)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/21_earningsCdf.do `desde' `hasta'
    }
    else if "`topic'"=="earningsCdf" exit 198
}

if inlist("`topic'","all","surveys","pensions") {
    local desde = max(`first',2013)
    if `desde'<=`last' {
        clear all
        do replication/stata/design.do
        do replication/stata/22_pensions.do `desde' `last'
    }
    else if "`topic'"=="pensions" exit 198
}

if inlist("`topic'","all","surveys","underemployment") {
    local desde = max(`first',2022)
    local hasta = min(`last',2024)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/04_underemployment.do `desde' `hasta'
    }
    else if "`topic'"=="underemployment" exit 198
}

if inlist("`topic'","all","surveys","deciles") {
    local desde = max(`first',2025)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/05_deciles.do `desde' `hasta'
    }
    else if "`topic'"=="deciles" exit 198
}

if inlist("`topic'","all","surveys","employment") {
    local desde = max(`first',2022)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/05_employment.do `desde' `hasta'
    }
    else if "`topic'"=="employment" exit 198
}

if inlist("`topic'","all","surveys","imr") {
    local desde = max(`first',2025)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/05_imr.do `desde' `hasta'
    }
    else if "`topic'"=="imr" exit 198
}

if inlist("`topic'","all","surveys","market") {
    local desde = max(`first',2007)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/05_market.do `desde' `hasta'
    }
    else if "`topic'"=="market" exit 198
}

if inlist("`topic'","all","surveys","mobility") {
    local desde = max(`first',2008)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/06_mobility.do `desde' `hasta'
    }
    else if "`topic'"=="mobility" exit 198
}

if inlist("`topic'","all","surveys","workerTransitions") {
    local desde = max(`first',2008)
    if `desde'<=`last' {
        clear all
        do replication/stata/design.do
        do replication/stata/23_workerTransitions.do `desde' `last'
    }
    else if "`topic'"=="workerTransitions" exit 198
}

if inlist("`topic'","all","surveys","workerEvents") {
    local desde = max(`first',2008)
    if `desde'<=`last' {
        clear all
        do replication/stata/24_workerEvents.do `desde' `last'
    }
    else if "`topic'"=="workerEvents" exit 198
}

if inlist("`topic'","all","surveys","profiles") {
    local desde = max(`first',2013)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/06_profiles.do `desde' `hasta'
    }
    else if "`topic'"=="profiles" exit 198
}

if inlist("`topic'","all","surveys","incomeGroups") {
    local desde = max(`first',2024)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/07_incomeGroups.do `desde' `hasta'
    }
    else if "`topic'"=="incomeGroups" exit 198
}

if inlist("`topic'","all","surveys","piura") {
    local desde = max(`first',2025)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/07_piura.do `desde' `hasta'
    }
    else if "`topic'"=="piura" exit 198
}

if inlist("`topic'","all","surveys","surveyContributions") {
    local desde = max(`first',2023)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/09_survey_contributions.do `desde' `hasta'
    }
    else if "`topic'"=="surveyContributions" exit 198
}

if inlist("`topic'","all","surveys","jointLima") {
    local desde = max(`first',2022)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/10_joint_lima.do `desde' `hasta'
    }
    else if "`topic'"=="jointLima" exit 198
}

if inlist("`topic'","all","surveys","growth") {
    local desde = max(`first',2007)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/12_growth.do `desde' `hasta'
    }
    else if "`topic'"=="growth" exit 198
}

if inlist("`topic'","all","surveys","hours") {
    local desde = max(`first',2025)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/13_hours.do `desde' `hasta'
    }
    else if "`topic'"=="hours" exit 198
}

if inlist("`topic'","all","surveys","surveyGaps") {
    local desde = max(`first',2025)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/13_surveyGaps.do `desde' `hasta'
    }
    else if "`topic'"=="surveyGaps" exit 198
}

if inlist("`topic'","all","surveys","informality") {
    local desde = max(`first',2012)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/14_informality.do `desde' `hasta'
    }
    else if "`topic'"=="informality" exit 198
}

if inlist("`topic'","all","surveys","surveyControls") {
    local desde = max(`first',2025)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/14_surveyControls.do `desde' `hasta'
    }
    else if "`topic'"=="surveyControls" exit 198
}

if inlist("`topic'","all","surveys","surveyBreakdown") {
    local desde = max(`first',2022)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/15_surveyBreakdown.do `desde' `hasta'
    }
    else if "`topic'"=="surveyBreakdown" exit 198
}

if inlist("`topic'","all","surveys","salariedSize") & `last'>=2013 {
    local desde = max(`first',2013)
    clear all
    do replication/stata/design.do
    do replication/stata/17_salariedSize.do `desde' `last'
}
else if "`topic'"=="salariedSize" exit 198

if inlist("`topic'","all","surveys","businesses") & `last'>=2013 & !(`first'==2020 & `last'==2020) {
    local desde = max(`first',2013)
    clear all
    do replication/stata/design.do
    do replication/stata/19_businesses.do `desde' `last'
}
else if "`topic'"=="businesses" exit 198

if inlist("`topic'","all","payrollCreation") & `last'>=2021 {
    local desde = max(`first',2021)
    clear all
    do replication/stata/payroll_creation.do `desde' `last'
}
else if "`topic'"=="payrollCreation" exit 198

if inlist("`topic'","all","payroll") {
    local desde = max(`first',2020)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/08_payroll.do `desde' `hasta'
    }
    else if "`topic'"=="payroll" exit 198
}

if inlist("`topic'","all","contributions") {
    local desde = max(`first',2024)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/09_contributions.do `desde' `hasta'
    }
    else if "`topic'"=="contributions" exit 198
}

if inlist("`topic'","all","exposure") {
    local desde = max(`first',2022)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/10_exposure.do `desde' `hasta'
    }
    else if "`topic'"=="exposure" exit 198
}

if inlist("`topic'","all","gender") {
    local desde = max(`first',2020)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/11_gender.do `desde' `hasta'
    }
    else if "`topic'"=="gender" exit 198
}

if inlist("`topic'","all","variance") {
    local desde = max(`first',2020)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/11_variance.do `desde' `hasta'
    }
    else if "`topic'"=="variance" exit 198
}

if inlist("`topic'","all","benchmark") {
    local desde = max(`first',2022)
    local hasta = min(`last',2025)
    if `desde'<=`hasta' {
        clear all
        do replication/stata/design.do
        do replication/stata/16_benchmark.do `desde' `hasta'
    }
    else if "`topic'"=="benchmark" exit 198
}

* El visor calcula porcentajes e índices con los resultados del mismo lenguaje.
* El tema browser también permite cotejar una edición archivada por separado.
local completa = inlist("`topic'","all","surveys") & `first'==2007 & `last'==2025
if `completa' | "`topic'"=="browser" {
    if `last'<2025 exit 198
    clear all
    if `completa' {
        local opcion ""
        if "`topic'"=="surveys" local opcion "--surveys"
        do replication/stata/browser_tables.do `opcion'
    }
    do replication/stata/design.do
    do replication/stata/18_browser.do 2025 2025
    if `completa' do replication/stata/browser_tables.do --seal
}
