* Tasas trimestrales declaradas por año de entrevista. Ajuste de la serie 2012T1–2025T4.
version 17
args first last
tempfile quarters
forvalues year=`first'/`last' {
    use trimestre mes peso area ocu500 ocupinf emplpsec using "$enaho/personas_`year'.dta", clear
    keep if ocu500==1
    assert inlist(ocupinf,1,2)
    assert inlist(emplpsec,1,2) if ocupinf==1
    gen int year=`year'
    gen double informal=peso*(ocupinf==1)
    gen double inside=peso*(ocupinf==1 & emplpsec==1)
    expand 2, generate(total)
    gen str5 domain=cond(total,"total",cond(area==0,"urban","rural"))
    bysort domain trimestre mes: gen byte meses=_n==1
    collapse (sum) informal inside peso meses (count) n=mes, by(year trimestre domain)
    assert meses==3 & _N==12
    if `year'>`first' append using "`quarters'"
    save "`quarters'", replace
}
sort domain year trimestre
gen str6 period=string(year)+"Q"+string(trimestre)
isid domain period
foreach v in informal inside {
    gen double `v'_rate=(`v'/peso)*100
}
capture erase "$out/informality.tmp"
mata:
void guardar_d11(string scalar area, string scalar variable, real scalar alert)
{
    real scalar f, j
    string scalar prefix
    f = fopen("$out/informality.tmp","a")
    for (j=1; j<=st_nobs(); j++) {
        prefix = st_sdata(j,"period")+",00,"+area+","+variable+",adjusted"
        guardar(f,prefix,(.,.,.,st_data(j,"v2"),.,.,.,alert))
    }
    fclose(f)
}
f_quarter = fopen("$out/informality.tmp","w")
fput(f_quarter,"$header")
for (i=1; i<=st_nobs(); i++) {
    key = st_sdata(i,"period")+",00,"+st_sdata(i,"domain")+","
    y = st_data(i,"year")
    for (j=1; j<=2; j++) {
        nm = (j==1 ? "informal" : "inside")
        z = st_data(i,("n",nm,"peso",nm+"_rate"))
        guardar(f_quarter,key+nm+",raw",(z,.,.,.,0))
    }
    guardar(f_quarter,key+"flags,field",(.,.,.,(y==2020 | y==2021),.,.,.,0))
    guardar(f_quarter,key+"flags,local",(.,.,.,(y==2024 | y==2025),.,.,.,0))
    guardar(f_quarter,key+"flags,end",(.,.,.,(y==2025),.,.,.,0))
}
fclose(f_quarter)
end

* Reestimar con un subconjunto de trimestres alteraría la serie publicada.
if `first'==2012 & `last'==2025 {
    capture mkdir "$out/x13"
    local folder "`c(pwd)'/$out/x13"
    tempname spec
    foreach zone in total urban rural {
        preserve
        keep if domain=="`zone'"
        sort year trimestre
        assert _N==56
        foreach v in informal inside {
            local name `zone'_`v'
            file open `spec' using "`folder'/`name'.spc", write text replace
            file write `spec' "series{" _n `" title="ENAHO `name'""' _n " period=4" _n " start=2012.1" _n " data=(" _n
            forvalues j=1/56 {
                file write `spec' %23.14f (`v'_rate[`j']) _n
            }
            file write `spec' " )" _n "}" _n "transform{function=none}" _n "automdl{}" _n ///
                "regression{variables=(ao2020.2)}" _n "outlier{types=(ao ls tc)}" _n ///
                "forecast{maxlead=4}" _n "check{maxlag=12}" _n ///
                "x11{mode=add seasonalma=s3x5 save=(d10 d11 d13)}" _n ///
                "history{estimates=sadj start=2023.1 save=sar}" _n
            file close `spec'
            capture erase "`folder'/`name'.d11"
            capture erase "`folder'/`name'.udg"
        }
        restore
    }

    do replication/stata/x13as.do "`folder'"
    foreach zone in total urban rural {
        foreach v in informal inside {
            local name `zone'_`v'
            import delimited using "`folder'/`name'.udg", clear delimiters(":") ///
                varnames(nonames) stringcols(_all) bindquote(nobind)
            replace v1=strtrim(v1)
            replace v2=strtrim(v2)
            foreach stat in build nobs converged f2.idseasonal f3.q f3.m07 qssadj {
                quietly count if v1=="`stat'"
                assert r(N)==1
            }
            assert v2=="62" if v1=="build"
            assert v2=="56" if v1=="nobs"
            assert v2=="yes" if v1=="converged"
            count if (v1=="f2.idseasonal" & v2!="yes") | (inlist(v1,"f3.q","f3.m07") & real(v2)>=1) ///
                | (v1=="qssadj" & real(word(v2,2))<.05)
            local alert=r(N)>0
            import delimited using "`folder'/`name'.d11", clear delimiters(tab) varnames(nonames) rowrange(3:) asdouble
            assert _N==56 & inrange(mod(v1,100),1,4) & !missing(v2)
            assert yq(floor(v1/100),mod(v1,100))==yq(2012,1)+_n-1
            gen str6 period=string(floor(v1/100))+"Q"+string(mod(v1,100))
            mata: guardar_d11("`zone'","`v'",`alert')
        }
    }
}
copy "$out/informality.tmp" "$out/informality.csv", replace
erase "$out/informality.tmp"
