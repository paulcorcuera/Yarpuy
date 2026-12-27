* ENAHO.04, actividad principal de los independientes. Ver replication/NEGOCIOS.md.
version 17
args first last sources
if "`first'"=="" local first 2013
if "`last'"=="" local last 2025
if "`sources'"=="" local sources : environment YARPUY_SOURCES
if "`sources'"=="" local sources ".."
if "$enaho"=="" global enaho "`sources'/ENAHO-Peru/output/stata"
if "$out"=="" global out "replication/work/stata"
if "$header"=="" global header "period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag"
capture mkdir "replication/work"
capture mkdir "$out"
local raw : environment YARPUY_ENAHO04
if "`raw'"=="" local raw : environment ENAHO_RAW
if "`raw'"=="" {
    local databases : environment PERU_DATABASES
    if "`databases'"=="" local raw "$enaho/../../data/raw"
    else local raw "`databases'/ENAHO"
}
capture program list preparar_encuesta
if _rc do replication/stata/design.do

mata:
void tabular_negocios(real scalar f, string scalar year, real scalar common)
{
    struct diseno scalar d
    real colvector area, ruc, muestra, rowsel, w, psu, values, totals, order_i, z, center, sq, units
    real colvector sales, profit, cumulative
    real rowvector cuts, N
    real matrix U, panels
    string rowvector areas, groups, metrics, shares, medians
    string scalar key, name, prefix
    real scalar i, g, j, n, base, value, se, flag, critical, total, npsu, k, pos
    d = preparar()
    area = st_data(., "area")
    muestra = st_data(., "negocio")
    ruc = st_data(., "registrado")
    psu = st_data(., "_unidad")
    areas = tokens("total urban rural")
    groups = tokens("all registered unregistered")
    if (common) {
        muestra = muestra :& (st_data(.,"cash"):<.)
        prefix = "common."
        metrics = tokens("sales profit cash")
        shares = tokens("nonpositiveProfit")
    }
    else {
        prefix = ""
        metrics = tokens("sales profit paid unpaid")
        shares = tokens("withUnpaid zeroSales zeroProfit negativeProfit nonpositiveProfit")
    }
    medians = tokens("medianSales medianProfit medianCash")
    cuts = (5,10,25,50,75,90,95)
    critical = invnormal(.975)
    for (i=1; i<=3; i++) {
        for (g=1; g<=3; g++) {
            rowsel = selectindex(muestra :& ((i==1):|(area:==i-2)) :& ((g==1):|(ruc:==3-g)))
            n = rows(rowsel)
            assert(n>=30)
            key = year+",00,"+areas[i]+","+groups[g]+","+prefix
            w = d.peso[rowsel]
            U = J(rows(d.upm),cols(shares)+1,0)
            N = J(1,cols(U),n)
            totals = psu[rowsel]
            panels = panelsetup(totals,1)
            units = totals[panels[,1]]
            sales = st_data(rowsel,"sales")
            profit = st_data(rowsel,"profit")
            if (common) U[units,.] = panelsum(w :* (J(n,1,1), profit:<=0),panels)
            else U[units,.] = panelsum(w :* (J(n,1,1), st_data(rowsel,"unpaid"):>0,
                sales:==0, profit:==0, profit:<0, profit:<=0),panels)
            npsu = rows(units)
            base = sum(w)
            guardar(f,key+"people",estimar(d,U,N,1,0,1))
            for (j=1; j<=cols(shares); j++) {
                guardar(f,key+shares[j],estimar(d,U,N,j+1,1,1))
            }
            for (j=1; j<=cols(metrics); j++) {
                values = st_data(rowsel,metrics[j])
                total = sum(w:*values)
                value = total/base
                z = J(rows(d.upm),1,0)
                z[units] = panelsum(w:*(values:-value),panels) / base
                center = panelsum(z,d.panel) :/ d.m
                sq = panelsum((z-center[d.estrato]):^2,d.panel)
                se = sqrt(sum(sq :* d.m :/ (d.m:-1)))
                flag = n<100 | npsu<30 | se<=0 | se>.15*abs(value)
                guardar(f,key+metrics[j],(n,total,base,value,se,value-critical*se,value+critical*se,flag))
                if (j<=2 | common) {
                    order_i = order(values,1)
                    cumulative = runningsum(w[order_i])
                    for (k=1; k<=cols(cuts); k++) {
                        pos = min(selectindex(cumulative:>=base*cuts[k]/100))
                        name = metrics[j]+"P"+strofreal(cuts[k])
                        if (cuts[k]==50) name = medians[j]
                        guardar(f,key+name,(n,.,base,values[order_i[pos]],.,.,.,n<100 | npsu<30))
                    }
                }
            }
        }
    }
}
end

capture erase "$out/businesses.tmp"
mata: negocios_salida = fopen("$out/businesses.tmp","w")
mata: fput(negocios_salida,"$header")
tempfile principal
local keys conglome vivienda hogar codperso
forvalues y = `first'/`last' {
    * Se omite el año con entrevistas solo de enero a marzo y de setiembre a diciembre.
    if `y' == 2020 continue
    local folder "`raw'/raw_`y'"
    mata: st_local("exists",strofreal(direxists(st_local("folder"))))
    if !`exists' local folder "`raw'/`y'"
    use `keys' mes activida e1 e8a e8b e8c e13a e13b e13c e14t e17t e20t e25st4 e25t1 e25t2 e25t3 ///
        using "`folder'/enaho04-`y'-1-preg-1-a-13.dta", clear
    destring activida mes, replace
    keep if activida==1
    isid `keys'
    rename mes interview
    quietly tab interview
    assert r(r)==12
    foreach item in e14t e17t e20t {
        replace `item' = . if `item' == 999999
    }
    egen double sales = rowtotal(e14t e17t e20t), missing
    replace sales=. if (e13a==1 & missing(e14t)) | (e13b==2 & missing(e17t)) | (e13c==3 & missing(e20t))
    gen double profit = e25t3
    gen double unpaid = e8a - e8b - 1
    gen double paid = e8b
    gen byte registrado = inlist(e1,1,2) if inlist(e1,1,2,3)
    save "`principal'", replace
    use `keys' mes edad area resident ocupado independiente p507 p530a ingreso peso fac500a he_estrato he_upm ///
        using "$enaho/personas_`y'.dta", clear
    merge 1:1 `keys' using "`principal'", keep(master match)
    assert mes==interview if _merge==3
    gen byte titular = _merge==3 & ocupado==1 & independiente==1
    assert edad>=14 & resident==1 & inlist(p507,1,2) & reldif(peso,fac500a)<1e-7 if titular
    gen byte negocio = titular & !missing(registrado,sales) & abs(profit)<9999999 & ///
        inrange(e8a,1,9998) & inrange(paid,0,9998) & unpaid>=0 & unpaid==e8c
    assert sales>=0 & profit==e25st4-e25t1-e25t2 if negocio
    gen double cash = p530a if abs(p530a)<99999
    assert cash==ingreso if negocio
    preparar_encuesta
    mata: tabular_negocios(negocios_salida,"`y'",0)
    mata: tabular_negocios(negocios_salida,"`y'",1)
}
mata: fclose(negocios_salida)
copy "$out/businesses.tmp" "$out/businesses.csv", replace
erase "$out/businesses.tmp"
