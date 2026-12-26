* Exposición a la RMV. Los cocientes se calculan con los acumulados empresariales.
version 17
mata:
void exp_campos(real scalar f, string scalar prefijo, real scalar n,
                string rowvector nombres, real rowvector valores)
{
    real scalar k
    assert(cols(nombres)==cols(valores) & !hasmissing(valores))
    for (k=1; k<=cols(valores); k++) {
        guardar(f,prefijo+nombres[k],(n,.,.,valores[k],.,.,.,0))
    }
}

// Las columnas 8 a 14 corresponden a todos los pagos y 15 a 21 excluyen tiempo parcial.
real matrix exp_pagos(real matrix datos, real scalar parcial)
{
    real matrix pagos
    pagos = datos[, (8..14):+(7*parcial)]
    return(select(pagos,pagos[,1]:>0))
}

string rowvector exp_nombres()
{
    return(tokens("exposedFirms belowJobs bill billExposed billPooled below belowExposed belowPooled"))
}

// Promedio simple, media entre expuestas y cociente de las dos sumas.
real rowvector exp_razones(real matrix pagos, real scalar entre)
{
    real colvector debajo, brecha, expuestas, costo, proporcion
    debajo = pagos[,4] - entre*pagos[,2]
    brecha = pagos[,6+entre]
    expuestas = debajo:>0
    assert(sum(expuestas)>=30 & all(expuestas:==(brecha:>0)))
    costo = 100*brecha:/pagos[,5]
    proporcion = 100*debajo:/pagos[,1]
    return((sum(expuestas),sum(debajo),mean(costo),mean(select(costo,expuestas)),
            100*sum(brecha)/sum(pagos[,5]),mean(proporcion),mean(select(proporcion,expuestas)),
            100*sum(debajo)/sum(pagos[,1])))
}

// Los empates en un punto de corte se reparten en proporción al tramo que ocupan.
void exp_cuartiles(real scalar f, string scalar clave, real matrix perfil, real scalar indicador)
{
    real colvector orden, valor, peso, inicio, fin
    real matrix bloques, datos
    real scalar q, n
    string rowvector campos
    campos = tokens("firms size commerce services manufacturing temporary partTime below bill")
    n = rows(perfil)
    assert(n>=120)
    valor = round(perfil[,indicador],1e-10)
    orden = order(valor,1)
    datos = perfil[orden,.]
    bloques = panelsetup(valor[orden],1)
    inicio = bloques[,1]:-1
    fin = bloques[,2]
    for (q=0; q<=3; q++) {
        peso = rowmin((fin,J(rows(fin),1,(q+1)*n/4))) - rowmax((inicio,J(rows(inicio),1,q*n/4)))
        peso = rowmax((peso,J(rows(peso),1,0))) :/ (fin-inicio)
        assert(abs(sum(peso:*(fin-inicio))-n/4)<1e-6)
        exp_campos(f,clave+cifra(q)+",",n,campos,(n/4,(peso'*panelsum(datos,bloques))/(n/4)))
    }
}

void exp_region(real scalar f, string scalar clave, real matrix d, real scalar todos)
{
    real scalar entre, parcial, n
    real matrix p, perfil
    string scalar base, sufijo
    string rowvector campos
    n = rows(d)
    for (entre=0; entre<=1; entre++) {
        base = clave+(entre ? "between" : "regions")
        exp_campos(f,base+",",n,"allJobs",todos)
        for (parcial=0; parcial<=1; parcial++) {
            p = exp_pagos(d,parcial)
            sufijo = (parcial ? "NoPart" : "")
            campos = tokens("firms jobs belowOldJobs atOldJobs belowOld atOld"),exp_nombres()
            exp_campos(f,base+",",n,campos:+sufijo,
                (rows(p),sum(p[,1]),sum(p[,2]),sum(p[,3]),mean(100*p[,2]:/p[,1]),
                 mean(100*p[,3]:/p[,1]),exp_razones(p,entre)))
        }
        perfil = (d[,22],100*(d[,3]:==1),100*(d[,3]:==2),100*(d[,3]:==3),
                  100*d[,6]:/d[,4],100*d[,7]:/d[,4],100*(d[,11]-entre*d[,9]):/d[,8],
                  100*d[,13+entre]:/d[,12])
        exp_cuartiles(f,base+".quartiles.",perfil,7)
        exp_cuartiles(f,base+".billQuartiles.",perfil,8)
    }
}

// Resultado del grupo como fracción de la masa salarial de su grupo padre.
void exp_grupo(real scalar f, string scalar clave, real matrix d, real rowvector masa)
{
    real scalar parcial
    real matrix p
    string scalar base
    for (parcial=0; parcial<=1; parcial++) {
        p = exp_pagos(d,parcial)
        base = clave+(parcial ? ".noPart," : ".all,")
        exp_campos(f,base,rows(p),tokens("firms jobs payShare"),
            (rows(p),sum(p[,1]),100*sum(p[,5])/masa[1+parcial]))
        exp_campos(f,base+"benchmark.",rows(p),exp_nombres(),exp_razones(p,0))
        exp_campos(f,base+"between.",rows(p),exp_nombres(),exp_razones(p,1))
    }
}

// Combinar tamaños adyacentes, comenzando por la cola superior. El límite 0 indica
// que no hay cota superior. Evaluar el número de expuestas sin tiempo parcial.
real matrix exp_tramos(real matrix d, real rowvector limites)
{
    real scalar k, lo, hi
    real matrix bandas
    real colvector base, grupo
    hi = limites[cols(limites)]
    base = (d[,22]:<=hi) :| (hi==0)
    bandas = J(0,2,.)
    for (k=cols(limites)-1; k>=1; k--) {
        lo = limites[k]
        grupo = base :& (d[,22]:>lo)
        if (sum(grupo :& (d[,21]:>0))>=30) {
            bandas = (lo,hi) \ bandas
            base = base :& !grupo
            hi = lo
        }
    }
    if (rows(bandas)>0 & sum(base)>0) bandas[1,1] = 0
    return(bandas)
}

void exp_tamanos(real scalar f, string scalar clave, real matrix d)
{
    real matrix bandas
    real scalar detalle, i, lo, hi
    real colvector incluir
    real rowvector masa
    string scalar prefijo
    masa = colsum(d[,(12,19)])
    bandas = exp_tramos(d,(0,10,50,100,500,0))
    assert(rows(bandas)>0)
    for (detalle=0; detalle<=1; detalle++) {
        if (detalle) {
            if (bandas[1,2]!=10) return
            bandas = exp_tramos(d,(0,1,5,10))
            if (rows(bandas)<2) return
        }
        for (i=1; i<=rows(bandas); i++) {
            lo = bandas[i,1]
            hi = bandas[i,2]
            incluir = (d[,22]:>lo) :& ((hi==0) :| (d[,22]:<=hi))
            prefijo = clave+(detalle ? ".detail." : ".bands.")+cifra(lo)+"."+cifra(hi)
            exp_grupo(f,prefijo,select(d,incluir),masa)
        }
    }
}

// Conservar las actividades con al menos 30 firmas expuestas en la definición
// más restrictiva. Si el residual es pequeño, sumar administración pública.
void exp_sectores(real scalar f, string scalar clave, real matrix d)
{
    real colvector expuestas, incluir, chicas, independientes, ids
    real rowvector masa
    real scalar i, extra
    real matrix grupo
    string scalar codigo
    masa = colsum(d[,(12,19)])
    expuestas = J(18,1,.)
    for (i=1; i<=18; i++) {
        incluir = d[,2]:==i
        if (sum(incluir)) expuestas[i] = sum(incluir :& (d[,21]:>0))
    }
    chicas = expuestas:<30
    independientes = (expuestas:>=30) :& (expuestas:<.)
    if (any(chicas) & sum(select(expuestas,chicas))<30) {
        ids = selectindex(independientes)
        extra = independientes[2] ? 2 : ids[selectindex(expuestas[ids]:==min(expuestas[ids]))[1]]
        independientes[extra] = 0
        chicas[extra] = 1
    }
    for (i=1; i<=19; i++) {
        if (i<=18) {
            if (!independientes[i]) continue
            incluir = d[,2]:==i
            codigo = cifra(i)
        }
        else {
            if (!any(chicas)) continue
            incluir = chicas[d[,2]]
            codigo = invtokens(strofreal(selectindex(chicas))',"-")
        }
        grupo = select(d,incluir)
        exp_grupo(f,clave+codigo,grupo,masa)
        exp_tamanos(f,clave+codigo,grupo)
    }
}

void exp_evento(real scalar f, string scalar periodo, string scalar variante,
                real scalar anterior, real scalar nueva, string scalar meses)
{
    real matrix d, zona, firmas
    real scalar i
    string scalar clave
    string rowvector columnas
    exp_campos(f,periodo+",00,"+variante+",event,",1,tokens("old new month0 month1 month2"),
               (anterior,nueva,strtoreal(tokens(meses))))
    columnas = tokens("region sector rama_id jobs active temporary partTime")
    columnas = columnas,tokens("paid belowOld atOld below pay gap bandGap")
    columnas = columnas,tokens("paidNoPart belowOldNoPart atOldNoPart belowNoPart payNoPart gapNoPart bandGapNoPart size")
    d = st_data(.,columnas)
    for (i=0; i<=25; i++) {
        zona = select(d,(d[,1]:==i) :| (i==0))
        firmas = select(zona,zona[,8]:>0)
        clave = periodo+","+strofreal(i,"%02.0f")+","+variante+","
        exp_region(f,clave,firmas,sum(zona[,4]))
        exp_tamanos(f,clave+"bySize",firmas)
        exp_sectores(f,clave+"bySector.",firmas)
    }
}
end
