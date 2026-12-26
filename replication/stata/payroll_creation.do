* Creación y destrucción de puestos en la planilla privada, por tamaño inicial de cada mes.
version 17
args first last sources
if "`first'"=="" local first 2021
if "`last'"=="" local last 2025
if "`sources'"=="" local sources : environment YARPUY_SOURCES
if "`sources'"=="" local sources ".."
local input "`sources'/PLAME-Peru-public/output/stata"
if "$plame"!="" local input "$plame"
local out "replication/work/stata"
capture mkdir "replication/work"
capture mkdir "`out'"
local first = max(`first',2021)
assert inrange(`first',2021,`last') & `last'<=2025
tempfile previous months
tempname ledger output
postfile `ledger' int year byte size double(n created destroyed net reclassified stockChange) using "`months'"

* Se necesita el diciembre anterior al primer año solicitado.
local start = ym(`first',1)
local finish = ym(`last',12)
forvalues t=`=`start'-1'/`finish' {
    local year = year(dofm(`t'))
    local date = 100*`year' + month(dofm(`t'))
    display as text "PLAME | `date'"
    quietly {
        use mes uuid_empresa elegible uuid_repetido using "`input'/puestos_`date'.dta", clear
        assert mes==`date' & inlist(elegible,0,1) & uuid_repetido==0
        keep if elegible
        assert uuid_empresa!=""
        contract uuid_empresa, freq(n1)
        if `t'==`start'-1 {
            rename n1 n0
            save "`previous'", replace
            continue
        }

        * Unión completa de empleadores. A las entradas se les asigna el tramo de llegada.
        merge 1:1 uuid_empresa using "`previous'", nogen
        replace n1=0 if missing(n1)
        replace n0=0 if missing(n0)
        preserve
            keep if n1>0
            keep uuid_empresa n1
            rename n1 n0
            save "`previous'", replace
        restore
        gen long base = cond(n0==0,n1,n0)
        gen byte size = 1+(base>10)+(base>50)+(base>100)+(base>500)
        gen byte size1 = 1+(n1>10)+(n1>50)+(n1>100)+(n1>500)
        gen double created = max(n1-n0,0)
        gen double destroyed = max(n0-n1,0)
        * La planta final completa cambia de tramo cuando la empresa cruza un umbral.
        forvalues j=1/5 {
            gen double closing`j' = cond(size1==`j',n1,0)
        }
        collapse (sum) n0 n1 created destroyed closing*, by(size)
        sort size
        assert _N==5 & size==_n & created-destroyed==n1-n0
        gen double net = created-destroyed
        gen double adj = .
        forvalues j=1/5 {
            summarize closing`j', meanonly
            replace adj=r(sum)-n1 in `j'
        }
        summarize adj, meanonly
        assert r(sum)==0
        forvalues j=1/5 {
            post `ledger' (`year') (`j') (n0[`j']) (created[`j']) (destroyed[`j']) ///
                (net[`j']) (adj[`j']) (net[`j']+adj[`j'])
        }
    }
}
postclose `ledger'
use "`months'", clear
bysort year size: assert _N==12
collapse (sum) n created destroyed net reclassified stockChange, by(year size)
sort year size
assert created-destroyed==net & net+reclassified==stockChange
file open `output' using "`out'/payrollCreation.csv", write text replace
file write `output' "period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag" _n
forvalues i=1/`=_N' {
    local period = year[`i']
    local group = size[`i']
    local exposure = n[`i']
    foreach metric in created destroyed net reclassified stockChange {
        local x = `metric'[`i']
        file write `output' "`period',00,total,size`group',`metric',`exposure',`x',,`x',,,,0" _n
    }
}
file close `output'
