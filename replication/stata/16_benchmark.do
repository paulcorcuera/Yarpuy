* Cruce de las encuestas de hogares con Planilla por residencia y rama económica.
version 17
args first last
tempfile admin
do replication/stata/benchmark_payroll.do `first' `last' "`admin'"

mata:
string rowvector ramas_bm()
{
    return(tokens("agro mining manufacture energy construction commerce hotels transport finance services education health other primary businessFinance care personal broad ALL unknown"))
}

real matrix ramas_matriz(real colvector group)
{
    real matrix codes
    real scalar j
    codes = J(rows(group),20,0)
    for (j=1; j<=13; j++) codes[,j] = (group:==j)
    codes[,14] = codes[,1]+codes[,2]+codes[,4]
    codes[,15] = codes[,8]+codes[,9]+codes[,10]
    codes[,16] = codes[,11]+codes[,12]
    codes[,17] = codes[,7]+codes[,13]
    codes[,18] = (group:>=7):&(group:<=13)
    codes[,19] = (group:>=1):&(group:<=14)
    codes[,20] = group:==14
    return(codes)
}

string scalar clave_bm(string scalar year, real scalar area)
{
    return(year+","+(area==1 ? "00" : "15")+",total,")
}

real matrix puestos_bm(real scalar f, string scalar year)
{
    real matrix m, data, groups
    real colvector region, ix
    real scalar j, a, k
    string rowvector names, types
    names = ramas_bm()
    types = tokens("puestos personas paid stable")
    region = st_data(.,"region")
    groups = ramas_matriz(st_data(.,"branch"))
    data = st_data(.,"puestos personas paid stable")
    m = J(40,4,.)
    for (a=1; a<=2; a++) {
        ix = selectindex(region:==(a-1)*15)
        for (k=1; k<=4; k++) {
            if (k>2 & year!="2023" & year!="2024") continue
            for (j=1; j<=20; j++) {
                m[j+(a-1)*20,k] = sum(groups[ix,j]:*data[ix,k])
                guardar(f,clave_bm(year,a)+names[j]+","+types[k],(.,.,.,m[j+(a-1)*20,k],.,.,.,0))
            }
        }
    }
    return(m)
}

real rowvector estimacion_bm(struct diseno scalar d, real colvector mask, real scalar ep)
{
    real rowvector z
    real scalar g, t, q
    z = estimar(d,panelsum(d.peso:*mask,d.upm),sum(mask),1,0,1)
    if (ep & z[1]>=30) {
        g = rows(d.upm)-rows(d.m)
        q = invnormal(.975)
        t = q+(q^3+q)/(4*g)+(5*q^5+16*q^3+3*q)/(96*g^2)
        z[6] = z[4]-z[5]*t
        z[7] = z[4]+z[5]*t
    }
    return(z)
}

void encuesta_bm(real scalar f, string scalar year, string scalar s, real matrix admin)
{
    struct diseno scalar d
    real scalar ep, a, k, j, extra, scale, geo, jobs, n, R, L
    real matrix branches, v
    real colvector lima, formal, ix, mask
    real rowvector z, diff, sectors
    string rowvector names, vars, metrics
    string scalar key
    d = preparar()
    ep = s=="epen"
    extra = year=="2023" | year=="2024"
    names = ramas_bm()
    lima = st_data(.,"lima")
    formal = st_data(.,"private_formal")
    branches = ramas_matriz(st_data(.,"industry"))
    v = J(19,2,.)
    for (a=1; a<=2; a++) {
        ix = formal :& ((a==1) :| lima)
        for (k=1; k<=19; k++) {
            z = estimacion_bm(d,ix:*branches[,k],ep)
            guardar(f,clave_bm(year,a)+names[k]+","+s,z)
            v[k,a] = z[4]
        }
        if (ep) {
            z = estimacion_bm(d,ix:*st_data(.,"ordinary"),1)
            guardar(f,clave_bm(year,a)+"epen.extras,no_trainees",z)
        }
    }
    if (!extra | s=="old") return
    vars = tokens("secondary broad scenario informalRuc")
    if (!ep) vars = vars,"work"
    key = clave_bm(year,2)+s+".extras,"
    for (j=1; j<=cols(vars); j++) {
        mask = st_data(.,vars[j])
        if (vars[j]!="work") mask = mask:*lima
        guardar(f,key+vars[j],estimacion_bm(d,mask,ep))
    }
    // Descomposición simétrica de escala nacional y localización.
    n = v[19,1]
    jobs = admin[39,1]
    R = jobs/admin[19,1]
    L = v[19,2]/n
    scale = (admin[19,1]-n)*(R+L)/2
    geo = (R-L)*(admin[19,1]+n)/2
    diff = (jobs-v[19,2],admin[39,2]-v[19,2],admin[39,3]-v[19,2],scale,geo)
    assert(abs(scale+geo-diff[1])<1e-6)
    metrics = tokens("gap afterId afterPay scale geography")
    key = clave_bm(year,2)+s+".levels,"
    for (j=1; j<=5; j++) guardar(f,key+metrics[j],(.,.,.,diff[j],.,.,.,0))
    sectors = (14,3,5,6,15,16,17)
    for (j=1; j<=7; j++) {
        k = sectors[j]
        guardar(f,key+names[k],(.,.,.,admin[k+20,3]-v[k,2],.,.,.,0))
    }
}
end

capture erase "$out/benchmark.tmp"
mata: f_bench = fopen("$out/benchmark.tmp","w")
mata: fput(f_bench,"$header")
local ids conglome vivienda hogar codperso
local raw : environment ENAHO_RAW
local code2022 784
local code2023 906
local code2024 966
local code2025 1031
forvalues y=`first'/`last' {
    use if year==`y' using "`admin'", clear
    mata: admin = puestos_bm(f_bench,"`y'")
    * El módulo 500 incluye la revisión CIIU anterior y las preguntas de lugar de trabajo.
    local name enaho01a-`y'-500.dta
    local folder "$enaho/../../data/raw/`y'/m05"
    if "`raw'"!="" {
        local folder "`raw'/raw_`y'"
        if !fileexists("`folder'/`name'") local folder "`raw'/`y'"
    }
    if !fileexists("`folder'/`name'") local folder "`folder'/`code`y''-Modulo05"
    local extra ""
    if inlist(`y',2023,2024) local extra p510a1 p517a p558d2_1 p558d2_2
    use `ids' p506 `extra' using "`folder'/`name'", clear
    tempfile original
    save "`original'"
    use `ids' peso he_estrato he_upm departamento status formal p507 p510 division p511a p524b1 p524b2 p517 ///
        using "$enaho/personas_`y'.dta", clear
    merge 1:1 `ids' using "`original'", assert(match using) keep(match) nogen
    gen byte lima=inlist(departamento,7,15)
    gen byte private=status==1 & inlist(p507,3,4) & inlist(p510,5,6)
    gen byte private_formal=private & formal==1
    if inlist(`y',2023,2024) {
        gen byte valid=mod(p558d2_2,1)==0 & inlist(floor(p558d2_2/10000),7,15) ///
            & inrange(mod(floor(p558d2_2/100),100),1,20) & inrange(mod(p558d2_2,100),1,49)
        gen byte work=private_formal & ((p558d2_1==1 & lima) | (p558d2_1==2 & valid))
        gen byte secondary=status==1 & inlist(p517,3,4) & inlist(p517a,5,6) & !private_formal
        gen byte broad=private_formal | (private & (inlist(p511a,1,2) | (inrange(p524b1,1,999998) & p524b2!=1)))
        gen byte scenario=broad | secondary
        gen byte informalRuc=private & !private_formal & inlist(p510a1,1,2)
    }
    preparar_encuesta
    gen byte old=floor(p506/100)
    recode old (1 2 5=1) (10/14=2) (15/37=3) (40 41=4) (45=5) (50/52=6) (55=7) ///
        (60/64=8) (65/67=9) (70/74=10) (80=11) (85=12) (75 90/93 95 99=13) ///
        (else=.), generate(industry)
    assert !missing(industry) if private_formal
    mata: encuesta_bm(f_bench,"`y'","old",admin)
    drop industry
    foreach s in enaho epen {
        if "`s'"=="epen" {
            use peso he_estrato he_upm departamento ocup300 c310 c311 c312 c309_cod informal_p ///
                i345_1 c365_1 c365_2 c365_3 c365_4 using "$epen/entrevistas_`y'.dta", clear
            gen byte lima=departamento==15
            gen byte private=ocup300==1 & inlist(c310,3,7) & inlist(c311,4,5)
            gen byte private_formal=private & informal_p==2
            gen byte ordinary=c310==3
            gen byte division=floor(c309_cod/100)
            if inlist(`y',2023,2024) {
                gen byte secondary=ocup300==1 & i345_1>0 & !missing(i345_1) & !private_formal
                gen byte broad=private_formal | (private & inlist(1,c365_1,c365_2,c365_3,c365_4))
                gen byte scenario=broad | secondary
                gen byte informalRuc=private & !private_formal & inlist(c312,1,2)
            }
            preparar_encuesta
        }
        recode division (1/3=1) (5/9=2) (10/33 58=3) (35/39=4) (41/43=5) (45/47=6) ///
            (55 56=7) (49/53 61 79=8) (64/66=9) (62 63 68/74 77 78 80/82=10) (85=11) ///
            (75 86/88=12) (59 60 84 90/99=13) (else=.), generate(industry)
        assert !missing(industry) if private_formal
        mata: encuesta_bm(f_bench,"`y'","`s'",admin)
    }
}
mata: fclose(f_bench)
copy "$out/benchmark.tmp" "$out/benchmark.csv", replace
erase "$out/benchmark.tmp"
