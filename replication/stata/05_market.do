* Ingreso de quienes perciben un monto positivo. Composición de todos los ocupados.
version 17
args first last
capture program list leer_perfiles
if _rc do replication/stata/enaho_profiles.do
mata:
void composicion(real scalar f, string scalar key, struct diseno scalar d, real colvector upm,
                 real colvector ix, real colvector grupo, real scalar k)
{
    real scalar i
    struct muestra scalar m
    m = submuestra(ix,d.peso,upm)
    guardar(f,key+"workers",conteo(m))
    if (!m.ok) return
    for (i=0; i<k; i++) {
        guardar(f,key+strofreal(i), media_perfil(d,m,upm,100:*(grupo[ix]:==i),1))
    }
}

void mercado(real scalar f, string scalar year)
{
    struct diseno scalar d
    struct muestra scalar m
    real scalar i, j, r, a, k, moderno
    real matrix montos, exc, vars
    real colvector dep, area, upm, ocup, empleado, libre, pago, recibe, rama, cat, ix, region, grupo
    string rowvector series
    string scalar key, pref, nombre
    moderno = strtoreal(year)>=2013
    if (moderno) d = preparar()
    else {
        // En los primeros años hay estratos con una UPM. Publicar solo estadísticos puntuales.
        d.peso = st_data(.,"peso")
        d.m = J(0,1,.)
    }
    pago = st_data(.,"ingreso")
    libre = st_data(.,"libre")
    empleado = st_data(.,"status"):==1
    ocup = st_data(.,"estado")
    upm = st_data(.,"_unidad")
    montos = st_data(.,"lima national")
    series = tokens("lima national")
    recibe = empleado :& (pago:>0) :& (pago:<.)
    exc = (libre:==1,(libre:==0):&(pago:==0),pago:<0,pago:>=.)
    assert(sum(recibe)+sum(empleado:*exc)==sum(empleado))
    for (j=1; j<=4; j++) {
        key = year+",00,total,exclusions,"+strofreal(j-1)
        guardar(f,key,puntual(sum(empleado:*exc[,j])))
    }
    for (i=0; i<=3; i++) {
        key = year+",00,total,paid."+strofreal(i)+","
        ix = selectindex(recibe :& ((i==3) :| (ocup:==(i+1))))
        m = submuestra(ix,d.peso,upm)
        assert(m.ok)
        guardar(f,key+"workers",conteo(m))
        for (j=1; j<=1+moderno; j++) {
            guardar(f,key+series[j]+"_mean",media_perfil(d,m,upm,montos[ix,j],0))
            guardar(f,key+series[j]+"_median",puntual(mediana(m,montos[ix,j])))
        }
    }
    if (!moderno) return
    dep = st_data(.,"departamento")
    area = st_data(.,"area")
    rama = st_data(.,"industria")
    cat = st_data(.,"categoria")
    vars = st_data(.,"age female male married secondary higher")
    for (r=0; r<=25; r++) {
        region = selectindex(((dep:==r) :| (r==0)) :& empleado)
        for (a=1; a<=3; a++) {
            ix = select(region,(a==1):|(area[region]:==(a-2)))
            if (!rows(ix)) continue
            pref = inicio_perfil(year,r,a)
            for (j=0; j<=4; j++) {
                grupo = select(ix,(j==0):|(cat[ix]:==(j-1)))
                composicion(f,pref+"mix."+strofreal(j)+",",d,upm,grupo,rama,8)
            }
            for (i=0; i<8; i++) {
                grupo = select(ix,rama[ix]:==i)
                composicion(f,pref+"within."+strofreal(i)+",",d,upm,grupo,cat,4)
            }
            for (i=0; i<8+(a==3); i++) {
                grupo = select(ix,(i==8):|(rama[ix]:==i))
                if (rows(grupo)<30) continue
                nombre = (i==8 ? "all" : strofreal(i))
                for (j=0; j<3; j++) {
                    if (sum(cat[grupo]:==j)<30) continue
                    m = submuestra(select(grupo,cat[grupo]:==j),d.peso,upm)
                    if (m.ok) perfil(f,pref+"profile."+nombre+"."+strofreal(j)+",",d,m,upm,vars)
                }
            }
        }
    }
}
end
capture erase "$out/market.tmp"
mata: f_market = fopen("$out/market.tmp","w")
mata: fput(f_market,"$header")
forvalues y=`first'/`last' {
    leer_perfiles `y' precios
    * CIIU Rev. 4. Usar solo códigos asignados.
    gen byte industria=0 if inrange(division,1,3)
    replace industria=1 if inrange(division,5,9)
    replace industria=2 if inrange(division,10,33)
    replace industria=3 if inrange(division,41,43)
    replace industria=4 if inrange(division,45,47)
    replace industria=5 if inrange(division,49,53)
    replace industria=6 if inrange(division,55,56) | inrange(division,58,66) | ///
        inrange(division,68,75) | inrange(division,77,82) | inrange(division,84,88) | inrange(division,90,99)
    replace industria=7 if inrange(division,35,39)
    if `y'>=2013 assert !missing(industria) if status==1
    gen byte categoria=cond(inrange(estado,1,3),estado-1,3)
    assert inrange(estado,1,3) if status==1 & inrange(ingreso,1e-10,1e10)
    mata: mercado(f_market,"`y'")
}
mata: fclose(f_market)
copy "$out/market.tmp" "$out/market.csv", replace
erase "$out/market.tmp"
