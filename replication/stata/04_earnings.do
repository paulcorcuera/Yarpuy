* Perfiles y distribución del ingreso de la ocupación principal.
version 17
args first last definiciones
capture program list leer_perfiles
if _rc do replication/stata/enaho_profiles.do
mata:
void distribucion(real scalar f, string scalar key, struct diseno scalar d, struct muestra scalar m,
    real colvector upm, real colvector y, real scalar paso)
{
    real scalar i, norm, den, x, cola
    real colvector v, pos, neg, soporte, w
    guardar(f,key+"mean",media_perfil(d,m,upm,y,0))
    guardar(f,key+"median",puntual(mediana(m,y)))
    cola = sum(m.w:*(y:>60*paso))
    guardar(f,key+"tail",puntual(100*cola/m.suma))
    // Reflejar el núcleo en cero. Conservar la cola en la normalización.
    v = y/paso
    pos = selectindex(v:<=73.5)
    neg = selectindex(v:<=13.5)
    soporte = v[pos] \ (-v[neg])
    w = m.w[pos] \ m.w[neg]
    norm = 100/(sqrt(2*pi())*1.5*m.suma)
    for (i=0; i<=60; i++) {
        den = sum(w:*exp(-.5:*(((soporte:-i)/1.5):^2)))*norm
        guardar(f,key+"density."+strofreal(i),puntual(den))
    }
    if (paso==.1) {
        guardar(f,key+"below",media_perfil(d,m,upm,100:*(y:<1),1))
        for (i=0; i<=60; i++) {
            x = 100*sum(m.w:*(y:<=i/10))/m.suma
            guardar(f,key+"cdf."+strofreal(i),puntual(x))
        }
    }
}

void ingresos_perfil(real scalar f, string scalar year, real scalar neto, | real scalar solo_cdf)
{
    struct diseno scalar d
    struct muestra scalar m
    real matrix vars, pagos
    real colvector dep, area, edad, upm, ocup, ix, region, grupo, tramo
    real scalar r, a, b, c, j, i, p
    string rowvector edades, grupos, series
    string scalar key, prefijo
    if (args()==3) solo_cdf = 0
    d = preparar()
    vars = st_data(.,"age female male married secondary higher")
    pagos = st_data(.,"nominal national lima ratio")
    dep = st_data(.,"departamento")
    area = st_data(.,"area")
    edad = st_data(.,"edad")
    ocup = st_data(.,"estado")
    upm = st_data(.,"_unidad")
    edades = tokens("all young adult")
    grupos = tokens("formal informal independent")
    series = tokens("nominal national lima rmv")
    for (r=0; r<=25; r++) {
        region = selectindex(((dep:==r):|(r==0)) :& (ocup:<=3))
        for (a=1; a<=2; a++) {
            ix = select(region,(a==1):|(area[region]:==0))
            for (b=1; b<=3; b++) {
                tramo = ix
                if (b==2) tramo = select(ix,(edad[ix]:>=15):&(edad[ix]:<=29))
                if (b==3) tramo = select(ix,edad[ix]:>=30)
                for (c=1; c<=3-neto; c++) {
                    key = inicio_perfil(year,r,a)+edades[b]+"."+grupos[c]+","
                    grupo = select(tramo,ocup[tramo]:==c)
                    m = submuestra(grupo,d.peso,upm)
                    if (!solo_cdf) {
                        if (neto) guardar(f,key+"workers",conteo(m))
                        else perfil(f,key,d,m,upm,vars)
                    }
                    if (!m.ok) continue
                    grupo = select(grupo,(pagos[grupo,1]:>0):&(pagos[grupo,1]:<.))
                    m = submuestra(grupo,d.peso,upm)
                    if (!solo_cdf) guardar(f,key+"positiveWorkers",conteo(m))
                    if (!m.ok) continue
                    if (solo_cdf) {
                        // La base es la de la densidad y conserva la cola superior.
                        for (j=1; j<=3; j++) {
                            prefijo = key+(neto ? "net." : "gross.")+series[j]+".cdf."
                            for (i=0; i<=60; i++) {
                                p = 100*sum(m.w:*(pagos[grupo,j]:<=100*i))/m.suma
                                guardar(f,prefijo+strofreal(i),puntual(p))
                            }
                        }
                        continue
                    }
                    for (j=1; j<=4; j++) {
                        distribucion(f,key+series[j]+".",d,m,upm,pagos[grupo,j],j==4 ? .1 : 100)
                    }
                }
            }
        }
    }
}
end
if "`definiciones'"=="definiciones" exit
capture erase "$out/earnings.tmp"
mata: f_earnings = fopen("$out/earnings.tmp","w")
mata: fput(f_earnings,"$header")
forvalues y=`first'/`last' {
    leer_perfiles `y' precios
    mata: ingresos_perfil(f_earnings,"`y'",0)
}
mata: fclose(f_earnings)
copy "$out/earnings.tmp" "$out/earnings.csv", replace
erase "$out/earnings.tmp"
