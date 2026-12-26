* ENAHO. Aportes de asalariados privados con información de ingreso y seguro.
version 17
args first last
mata:
void aportes(real scalar f,string scalar y)
{
    struct diseno scalar d
    real colvector base, ok, incluir, rmv
    real matrix U, pagos
    real rowvector N
    real scalar i, b, j, n
    string scalar key, grupo
    string rowvector campos
    d = preparar()
    campos = tokens("pay health healthNoFloor pension")
    pagos = st_data(.,campos)
    rmv = st_data(.,"rmv")
    for (i=1; i<=2; i++) {
        grupo = y+",00,total,"+(i==1 ? "private" : "formal")+","
        base = st_data(.,"privado") :& ((i==1) :| (st_data(.,"formal"):==1))
        ok = base :& st_data(.,"completo")
        U = panelsum(d.peso:*(ok,base),d.upm)
        N = (sum(ok),sum(base))
        guardar(f,grupo+"coverage",estimar(d,U,N,1,2,0))
        guardar(f,grupo+"rmv",(N[1],.,.,max(select(rmv,ok)),.,.,.,0))
        guardar(f,grupo+"rmvMin",(N[1],.,.,min(select(rmv,ok)),.,.,.,0))
        for (b=0; b<=7; b++) {
            incluir = ok :& ((b==0) :| (st_data(.,"tramo"):==b))
            n = sum(incluir)
            U = panelsum((incluir:*d.peso):*(pagos,J(rows(d.peso),1,1)),d.upm)
            assert(n>=30 & sum(U[,5]:>0)>=10 & sum(U[,5])^2>=20*sum(incluir:*d.peso:^2))
            N = J(1,5,n)
            key = grupo+cifra(b)+"_"
            guardar(f,key+"count",estimar(d,U,N,5,0,0))
            for (j=1; j<=4; j++) {
                guardar(f,key+campos[j],estimar(d,U,N,j,0,0))
                if (j>1) guardar(f,key+campos[j]+"Rate",estimar(d,U,N,j,1,0))
            }
        }
    }
}
end
capture erase "$out/surveyContributions.tmp"
mata: salida = fopen("$out/surveyContributions.tmp","w")
mata: fput(salida,"$header")
quietly forvalues y=`first'/`last' {
    use status formal p507 p510 mes_ref peso he_upm he_estrato p523 p524a1 p524a2 ///
        p524b1 p524b2 p4191 p419a1 using "$enaho/personas_`y'.dta", clear
    merge m:1 mes_ref using "$out/calendar.dta", keepusing(rmv) keep(master match) assert(match using) nogen
    preparar_encuesta
    gen byte privado = status==1 & inlist(p507,3,4) & inlist(p510,5,6)
    recode p523 (1=260) (2=52) (3=24) (4=12) (else=.), gen(pagos)
    gen double pay = p524a1*(pagos/12) if p524a2==0 & inrange(p524a1,1,99998)
    gen double pension = p524b1*(pagos/12) if p524b2==0 & inrange(p524b1,0,99998)
    gen byte completo = !missing(pay,pension) & (p4191==2 | (p4191==1 & inrange(p419a1,1,4)))
    gen byte empleador = p4191==1 & p419a1==1
    gen double health = .09*max(pay,rmv)*empleador
    gen double healthNoFloor = .09*pay*empleador
    foreach monto in pay health pension healthNoFloor {
        replace `monto' = 0 if !completo
    }
    gen byte tramo = 1
    foreach limite in .5 1 1.5 2 3 5 {
        replace tramo = tramo+1 if pay/rmv>=`limite'
    }
    mata: aportes(salida,"`y'")
}
mata: fclose(salida)
copy "$out/surveyContributions.tmp" "$out/surveyContributions.csv", replace
erase "$out/surveyContributions.tmp"
