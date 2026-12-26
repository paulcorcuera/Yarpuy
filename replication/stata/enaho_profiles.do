* Estadística común para perfiles, ingresos y horas.
version 17
program define leer_perfiles
    args year precios ingresos
    if "`ingresos'"!="" local claves conglome vivienda hogar codperso
    use `claves' mes_ref mes peso he_estrato he_upm estado status area departamento sexo edad ///
        p209 nivel division ingreso libre horas_pri p517 i518 using "$enaho/personas_`year'.dta", clear
    assert peso>0 & peso<. & (`year'<2013 | inlist(sexo,1,2)) & mes_ref==ym(`year',mes)-1
    if "`ingresos'"!="" `ingresos' `year'
    if "`precios'"=="precios" {
        merge m:1 mes_ref using "$out/calendar.dta", keepusing(factor_lima factor_national rmv) ///
            keep(master match) assert(using match) nogen
        assert !missing(factor_lima,rmv) & rmv>0 & (`year'<2013 | !missing(factor_national))
        gen double nominal=ingreso
        gen double lima=ingreso*factor_lima
        gen double national=ingreso*factor_national
        gen double ratio=ingreso/rmv
    }
    gen byte age=edad
    gen byte female=100*(sexo==2)
    gen byte male=100-female
    gen byte married=100*(p209==2) if !missing(p209)
    gen byte secondary=100*(nivel>=6) if inrange(nivel,1,11)
    gen byte higher=100*inlist(nivel,8,10,11) if inrange(nivel,1,11)
    preparar_encuesta
end

mata:
struct muestra {
    real colvector ix, w
    real matrix u
    real scalar n, k, suma, ok
}

struct muestra scalar submuestra(real colvector ix, real colvector w, real colvector upm)
{
    struct muestra scalar m
    m.ix = ix
    m.w = (rows(ix) ? w[ix] : J(0,1,.))
    m.n = rows(ix)
    m.suma = sum(m.w)
    m.k = 0
    m.ok = 0
    if (m.n>=30) {
        m.u = panelsetup(upm[ix],1)
        m.k = rows(m.u)
        m.ok = m.k>=10 & m.suma^2>=20*sum(m.w:^2)
    }
    return(m)
}

real rowvector puntual(real scalar x)
{
    return((.,.,.,x,.,.,.,0))
}

real rowvector conteo(struct muestra scalar m)
{
    return((m.n,.,.,(m.ok ? m.suma : .),.,.,.,!m.ok))
}

real scalar mediana(struct muestra scalar m, real colvector y)
{
    real colvector j, p
    j = order(y, 1)
    p = selectindex(runningsum(m.w[j]):>=m.suma/2)
    return(y[j[p[1]]])
}

real rowvector media_perfil(struct diseno scalar d, struct muestra scalar m,
    real colvector upm, real colvector y, real scalar porcentaje)
{
    real scalar num, mu, se, inf, sup, marca
    real colvector z, h, n, t, q
    real matrix panel
    if (!m.ok) return((m.n,.,.,.,.,.,.,1))
    num = sum(y:*m.w)
    mu = num/m.suma
    if (rows(d.m)==0) return((m.n,num,m.suma,mu,.,.,.,0))
    // Las UPM sin observaciones en el dominio contribuyen con cero a la suma.
    z = panelsum((y:-mu):*m.w/m.suma, m.u)
    h = d.estrato[upm[m.ix[m.u[,1]]]]
    panel = panelsetup(h,1)
    n = d.m[h[panel[,1]]]
    t = panelsum(z,panel)
    q = panelsum(z:^2,panel)
    se = sqrt(max((0,sum((n:*q-t:^2):/(n:-1)))))
    inf = max((0,mu-invnormal(.975)*se))
    sup = mu+invnormal(.975)*se
    if (porcentaje) sup = min((100,sup))
    marca = m.n<100 | m.k<30 | mu<=0 | se<=0 | se>.15*mu
    return((m.n,num,m.suma,mu,se,inf,sup,marca))
}

void perfil(real scalar f, string scalar key, struct diseno scalar d, struct muestra scalar m,
            real colvector upm, real matrix y)
{
    real scalar j
    real colvector ix
    struct muestra scalar s
    string rowvector names
    names = tokens("age female male married secondary higher")
    guardar(f,key+"workers",conteo(m))
    if (!m.ok) return
    for (j=1; j<=cols(y); j++) {
        ix = select(m.ix,y[m.ix,j]:<.)
        s = submuestra(ix,d.peso,upm)
        guardar(f,key+names[j],media_perfil(d,s,upm,y[ix,j],j!=1))
    }
}

string scalar inicio_perfil(string scalar year, real scalar region, real scalar a)
{
    string rowvector areas
    areas = tokens("total urban rural")
    return(year+","+strofreal(region,"%02.0f")+","+areas[a]+",")
}
end
