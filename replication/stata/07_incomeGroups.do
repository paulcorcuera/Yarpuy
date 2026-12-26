* Comparador de remuneraciones. Centavos redondeados al entero par más cercano.
version 17
args first last
capture program list leer_perfiles
if _rc do replication/stata/enaho_profiles.do
mata:
void comparador_celda(real scalar f, string scalar key, struct diseno scalar d, real colvector upm,
                      real colvector ix, real colvector y)
{
    struct muestra scalar m
    real colvector x, c, seq, cum, mass, edges, count, hidden, pos, neg, w, grid
    real matrix cuts
    real rowvector base
    real scalar i, p, a, b, q, k, prev, hide, val, norm
    string scalar name
    m = submuestra(ix,d.peso,upm)
    if (!m.ok) {
        guardar(f,key+"base",(.,.,.,.,.,.,.,1))
        return
    }
    x = y[ix]
    c = x:*100
    c = floor(c:+.5) :- ((c:-floor(c):==.5):&(mod(floor(c),2):==0))
    seq = order(c,1)
    c = c[seq]
    cum = (0 \ runningsum(m.w[seq]))
    cum[m.n+1] = m.suma
    cuts = J(9,3,.)
    for (i=1; i<=9; i++) {
        p = 10*i
        k = 1+sum(cum:<m.suma*p/100)
        q = c[k-1]
        a = sum(c:<q)
        b = sum(c:<=q)
        if (min((b,m.n-a))<5) {
            guardar(f,key+"base",(.,.,.,.,.,.,.,1))
            return
        }
        cuts[i,.] = (q, 100*cum[a+1]/m.suma, 100*cum[b+1]/m.suma)
    }
    base = media_perfil(d,m,upm,x,0)
    base[8] = base[8] | m.suma^2<100*sum(m.w:^2)
    guardar(f,key+"base",base)
    for (i=1; i<=9; i++) {
        name = key+"p"+strofreal(10*i)+"_"
        guardar(f,name+"cents",puntual(cuts[i,1]))
        guardar(f,name+"below",puntual(cuts[i,2]))
        guardar(f,name+"through",puntual(cuts[i,3]))
    }
    prev = 0
    for (i=0; i<=60; i++) {
        a = sum(c:<=10000*i)
        hide = (a<m.n & m.n-a<5) | (a>prev & a-prev<5)
        if (!hide) prev = a
        val = (hide ? . : 100*cum[a+1]/m.suma)
        guardar(f,key+"cdf."+strofreal(i),(.,.,.,val,.,.,.,hide))
    }
    edges = J(22,1,0)
    edges[22] = m.n
    for (i=1; i<=20; i++) edges[i+1] = sum(c:<=25000*i)
    count = edges[2..22] - edges[1..21]
    mass = 100*(cum[edges[2..22]:+1]-cum[edges[1..21]:+1])/m.suma
    hidden = (count:>0):&(count:<5)
    if (sum(hidden)==1) {
        count = count:*(count:>=5)+(m.n+1):*(count:<5)
        pos = selectindex(count:==min(count))
        hidden[pos[1]] = 1
    }
    for (i=1; i<=21; i++) {
        val = (hidden[i] ? . : mass[i])
        guardar(f,key+"bins."+strofreal(i-1),(.,.,.,val,.,.,.,hidden[i]))
    }
    x = x/100
    pos = selectindex(x:<=73.5)
    neg = selectindex(x:<=13.5)
    grid = x[pos]
    w = m.w[pos]
    if (length(neg)) {
        grid = grid \ (-x[neg])
        w = w \ m.w[neg]
    }
    norm = 100/(sqrt(2*pi())*1.5*m.suma)
    for (i=0; i<=60; i++) {
        val = sum(w:*exp(-.5:*(((grid:-i)/1.5):^2)))*norm
        guardar(f,key+"density."+strofreal(i),puntual(val))
    }
}

void comparador(real scalar f, string scalar year, string scalar survey)
{
    struct diseno scalar d
    real colvector upm, urban, dep, cat, work, y, here, ix, group
    real matrix earned
    real scalar r, a, i, j
    string rowvector concepts, names
    string scalar key
    d = preparar()
    upm = st_data(.,"_unidad")
    dep = st_data(.,"departamento")
    cat = st_data(.,"category")
    work = st_data(.,"work")
    urban = st_data(.,"urban")
    earned = st_data(.,"main secondary both")
    concepts = tokens("main secondary both")
    names = tokens("formal informal independent all")
    for (i=1; i<=3; i++) {
        y = earned[,i]
        for (r=0; r<=25; r++) {
            if (survey=="epen" & r==7) continue
            here = selectindex(work :& (y:>0) :& (y:<.) :& ((r==0):|(dep:==r)))
            for (a=1; a<=3; a++) {
                ix = here
                if (rows(here) & a>1) ix = select(here,urban[here]:==(3-a))
                for (j=1; j<=4; j++) {
                    key = inicio_perfil(year,r,a)+survey+"."+concepts[i]+"."+names[j]+","
                    if (rows(ix)<30) {
                        guardar(f,key+"base",(.,.,.,.,.,.,.,1))
                        continue
                    }
                    group = ix
                    if (j<4) group = select(ix,cat[ix]:==j)
                    comparador_celda(f,key,d,upm,group,y)
                }
            }
        }
    }
}
end
capture erase "$out/incomeGroups.tmp"
mata: f_income = fopen("$out/incomeGroups.tmp","w")
mata: fput(f_income,"$header")
forvalues y=`first'/`last' {
    use peso he_upm he_estrato ingreso estado departamento area status p514 p517 p538a1 p541a ///
        using "$enaho/personas_`y'.dta", clear
    gen byte work=status==1
    gen byte category=estado
    gen byte urban=area==0
    assert p514==2 | inrange(p517,1,7) if work
    gen byte sin_pago=missing(p538a1)
    foreach v in p538a1 p541a {
        replace `v'=. if inlist(`v',99999,999999,9999999)
    }
    gen double main=ingreso
    gen double secondary=0 if !inrange(p517,1,7) | p517==5
    replace secondary=p538a1 if inlist(p517,3,4,6)
    replace secondary=p541a+cond(sin_pago,0,p538a1) if inlist(p517,1,2)
    gen double both=main+secondary
    preparar_encuesta
    mata: comparador(f_income,"`y'","enaho")

    use peso he_upm he_estrato departamento area ocup300 c310 informal_p ingtotp ingtrabw ///
        i345_1 i348 d347_t d350 c328_t using "$epen/entrevistas_`y'.dta", clear
    gen byte work=ocup300==1
    gen byte category=0
    replace category=3 if inlist(c310,1,2)
    replace category=cond(informal_p==2,1,2) if inlist(c310,3,6,7)
    gen byte urban=area==1
    gen double main=ingtotp
    egen double secondary=rowtotal(i345_1 i348 d347_t d350)
    assert inrange(c328_t,1,168) if work & secondary>0
    gen double both=ingtrabw
    preparar_encuesta
    mata: comparador(f_income,"`y'","epen")
}
mata: fclose(f_income)
copy "$out/incomeGroups.tmp" "$out/incomeGroups.csv", replace
erase "$out/incomeGroups.tmp"
