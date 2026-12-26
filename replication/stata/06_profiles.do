* Actividad por edad y sexo. Horas de la ocupación principal y de todas las ocupaciones.
version 17
args first last
capture program list leer_perfiles
if _rc do replication/stata/enaho_profiles.do
mata:
void edades_perfil(real scalar f, string scalar key, struct diseno scalar d, real colvector upm,
                   real colvector ix, real colvector cat, real colvector ocupado)
{
    struct muestra scalar m
    real scalar j
    real colvector grupo
    m = submuestra(ix,d.peso,upm)
    guardar(f,key+"people",conteo(m))
    if (!m.ok) return
    for (j=0; j<7; j++) {
        guardar(f,key+"population."+strofreal(j),media_perfil(d,m,upm,100:*(cat[ix]:==j),1))
    }
    grupo = select(ix,ocupado[ix])
    m = submuestra(grupo,d.peso,upm)
    guardar(f,key+"workers",conteo(m))
    if (!m.ok) return
    for (j=0; j<7; j++) {
        if (j==4 | j==5) continue
        guardar(f,key+"employment."+strofreal(j),media_perfil(d,m,upm,100:*(cat[grupo]:==j),1))
    }
}

void horas_perfil(real scalar f, string scalar key, struct diseno scalar d, real colvector upm,
                  real colvector ix, real colvector hrs)
{
    struct muestra scalar m
    real scalar j, b
    real colvector h, hist
    m = submuestra(ix,d.peso,upm)
    guardar(f,key+"workers",conteo(m))
    if (!m.ok) return
    h = hrs[ix]
    guardar(f,key+"mean",media_perfil(d,m,upm,h,0))
    guardar(f,key+"median",puntual(mediana(m,h)))
    // Agrupar medias horas hacia arriba solo en el histograma.
    hist = J(169,1,0)
    for (j=1; j<=m.n; j++) {
        b = floor(h[j]+.5)+1
        hist[b] = hist[b]+m.w[j]
    }
    for (j=1; j<=169; j++) {
        if (hist[j]>0) guardar(f,key+"mass."+strofreal(j-1),puntual(100*hist[j]/m.suma))
    }
}

void jornada(real scalar f, string scalar year)
{
    real colvector edad, cat, sexo, ocupado, upm, dep, area, region, ix, grupo, valid, trabaja
    real matrix horas, cortes, sexos
    real scalar r, a, i, j, k
    real rowvector bajo, alto
    string rowvector rangos, conceptos, nombres, generos
    string scalar key, pref
    struct diseno scalar d
    d = preparar()
    dep = st_data(.,"departamento")
    area = st_data(.,"area")
    upm = st_data(.,"_unidad")
    sexo = st_data(.,"sexo")
    edad = st_data(.,"edad")
    cat = st_data(.,"categoria")
    ocupado = st_data(.,"status"):==1
    horas = st_data(.,"horas_pri jornada")
    conceptos = tokens("main all")
    bajo = (14,15,20,25,30,35,40,45,50,55,60,65,15,30,30,60)
    alto = (14,19,24,29,34,39,44,49,54,59,64,120,29,120,59,120)
    rangos = tokens("14 15-19 20-24 25-29 30-34 35-39 40-44 45-49 50-54 55-59 60-64 65+ young adult 30-59 60+")
    generos = tokens("all men women")
    sexos = (st_data(.,"status"):<.,sexo:==1,sexo:==2)
    nombres = tokens("all men women young adult 30-59 60+ formal informal independent family young-men young-women adult-men adult-women")
    cortes = (sexos,(edad:>=15):&(edad:<=29),edad:>=30,(edad:>=30):&(edad:<=59),edad:>=60,cat:==0,cat:==1,cat:==2,cat:==3)
    cortes = (cortes,cortes[,4]:*sexos[,(2,3)],cortes[,5]:*sexos[,(2,3)])
    for (r=0; r<=25; r++) {
        region = selectindex(((dep:==r):|(r==0)) :& sexos[,1])
        for (a=1; a<=2; a++) {
            ix = select(region,(a==1):|(area[region]:==0))
            pref = inicio_perfil(year,r,a)
            for (i=1; i<=3; i++) {
                grupo = select(ix,sexos[ix,i])
                for (j=1; j<=cols(rangos); j++) {
                    key = pref+"age."+generos[i]+"."+rangos[j]+","
                    valid = select(grupo,(edad[grupo]:>=bajo[j]):&(edad[grupo]:<=alto[j]))
                    edades_perfil(f,key,d,upm,valid,cat,ocupado)
                }
            }
            trabaja = select(ix,ocupado[ix])
            for (k=1; k<=2; k++) {
                for (i=1; i<=cols(cortes); i++) {
                    key = pref+"hours."+conceptos[k]+"."+nombres[i]+","
                    valid = select(trabaja,cortes[trabaja,i]:&(horas[trabaja,k]:<.))
                    horas_perfil(f,key,d,upm,valid,horas[,k])
                }
            }
        }
    }
}
end
capture erase "$out/profiles.tmp"
mata: f_profiles = fopen("$out/profiles.tmp","w")
mata: fput(f_profiles,"$header")
forvalues y=`first'/`last' {
    leer_perfiles `y'
    gen byte categoria=cond(missing(estado),6,estado-1)
    assert (inlist(categoria,0,1,2,3,6) & !missing(status))==(status==1)
    assert missing(i518) | i518<=0 if status==1 & !inrange(p517,1,7)
    gen double jornada=horas_pri+cond(inrange(p517,1,7),i518,0)
    foreach v in horas_pri jornada {
        assert inrange(`v',0,168) & mod(`v'*2,1)==0 if status==1 & !missing(`v')
    }
    mata: jornada(f_profiles,"`y'")
}
mata: fclose(f_profiles)
copy "$out/profiles.tmp" "$out/profiles.csv", replace
erase "$out/profiles.tmp"
