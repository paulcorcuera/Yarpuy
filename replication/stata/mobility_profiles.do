* Perfiles del origen (2024). Columnas de X en la matriz de observaciones.
* 1 peso, 2 UPM, 3 estado inicial, 4 estado final, 5 formal, 6 formal al final,
* 7 ingreso, 8 horas, 9 edad, 10 escolaridad, 11 experiencia, 12 antigüedad,
* 13 sexo, 14 área.
version 17
mata:
real scalar mov_apoyo(real matrix X)
{
    if (rows(X)<100) return(0)
    if (rows(uniqrows(X[,2]))<30) return(0)
    return(sum(X[,1])^2 >= 50*sum(X[,1]:^2))
}

real rowvector mov_resumen(real matrix X, real scalar j)
{
    real matrix D
    real colvector x,w,orden
    real scalar valor
    D = select(X,X[,j]:<.)
    if (!mov_apoyo(D)) return((.,.))
    x = D[,j]
    w = D[,1]
    if (j==7) {
        orden = order(x,1)
        valor = x[orden[selectindex(runningsum(w[orden]):>=sum(w)/2)[1]]]
    }
    else if (j==13 | j==14) {
        x = x:==(j==13 ? 2 : 1)
        if (min((sum(x),sum(1:-x)))<5) return((.,.))
        valor = 100*sum(w:*x)/sum(w)
    }
    else valor = sum(w:*x)/sum(w)
    return((rows(D),valor))
}

void mov_modelo(real scalar f, string scalar clave, real matrix cambian,
                real matrix siguen, real rowvector terminos, real scalar enaho)
{
    real matrix A, B, D, X, V, panel
    real colvector y, w, cambio, beta, influencia, orden, suma
    real rowvector centro, escala, valores
    real scalar nm, ns, n, k, g, bruta, ee
    A = select(cambian,rowmissing(cambian[.,(7,terminos)]):==0)
    B = select(siguen,rowmissing(siguen[.,(7,terminos)]):==0)
    if (!mov_apoyo(A) | !mov_apoyo(B)) return
    D = A \ B
    nm = rows(A)
    ns = rows(B)
    n = nm+ns
    y = ln(D[,7])
    w = D[,1]
    bruta = mean(ln(A[,7]),A[,1]) - mean(ln(B[,7]),B[,1])
    cambio = J(nm,1,1) \ J(ns,1,0)
    X = D[.,terminos]
    centro = mean(X,w)
    escala = sqrt(colsum((X:-mean(X)):^2)/n)
    if (min(escala)<1e-10) return
    X = (X:-centro):/escala
    // Los cuadrados se añaden tras centrar y normalizar las variables.
    X = X, X[,2]:^2
    if (enaho) X = X, X[,4]:^2
    X = J(n,1,1), cambio, X
    k = cols(X)
    V = invsym(quadcross(X,w,X))
    if (diag0cnt(V)>0) return
    beta = V*quadcross(X,w,y)
    influencia = (X*V[,2]):*w:*(y-X*beta)
    orden = order(D[,2],1)
    panel = panelsetup(D[orden,2],1)
    suma = panelsum(influencia[orden],panel)
    g = rows(panel)
    ee = sqrt(sum(suma:^2)*(g/(g-1))*((n-1)/(n-k)))
    valores = 100*(exp((bruta,beta[2],beta[2]-1.96*ee,beta[2]+1.96*ee)):-1)
    guardar(f,clave+"_raw",(nm,ns,g,valores[1],.,.,.,0))
    guardar(f,clave+"_adjusted",(nm,ns,g,valores[2],ee,valores[3],valores[4],0))
}

void mov_perfiles(real scalar f, string scalar inicio, real matrix X,
                  real scalar grupo, real scalar enaho)
{
    real matrix ocupados, pares, A, B
    real scalar tipo, formal, valido, i, j
    real rowvector terminos, campos, a, b
    string scalar clave, parte
    string rowvector etiquetas, nombres
    ocupados = select(X,(X[,3]:<=4):&(X[,4]:<=4))
    assert(!hasmissing(ocupados[.,(5,6)]))
    terminos = (10,11,8)
    if (enaho) terminos = terminos,12
    if (grupo!=4 & grupo!=5) terminos = terminos,13
    if (grupo!=2 & grupo!=3) terminos = terminos,14
    campos = (7,9,terminos)
    nombres = tokens("peso upm origen destino formal formal_d ingreso horas_pri edad school experience tenure sexo area")
    etiquetas = ("if","fi","wageIF","wageFI")
    for (tipo=1; tipo<=4; tipo++) {
        formal = mod(tipo-1,2)
        pares = select(ocupados,ocupados[,5]:==formal)
        if (tipo>=3) pares = select(pares,(pares[,3]:<=2):&(pares[,4]:<=2))
        A = select(pares,pares[,6]:!=formal)
        B = select(pares,pares[,6]:==formal)
        clave = inicio+etiquetas[tipo]
        valido = mov_apoyo(A) & mov_apoyo(B)
        guardar(f,clave,(rows(A),rows(B),.,(valido ? 1 : .),.,.,.,!valido))
        if (!valido) continue
        for (i=1; i<=cols(campos); i++) {
            j = campos[i]
            a = mov_resumen(A,j)
            b = mov_resumen(B,j)
            if (a[1]==. | b[1]==.) continue
            parte = clave+"_"+nombres[j]+"_"
            guardar(f,parte+"movers",(a[1],.,.,a[2],.,.,.,0))
            guardar(f,parte+"stayers",(b[1],.,.,b[2],.,.,.,0))
        }
        mov_modelo(f,clave,A,B,terminos,enaho)
    }
}
end

capture program drop mov_educacion
program define mov_educacion
    args nivel anio grado
    gen double primaria = cond(missing(`grado'),`anio',`grado')
    gen double school = 0 if inlist(`nivel',1,2)
    replace school = primaria if `nivel'==3 & inrange(primaria,0,5)
    replace school = 6 if `nivel'==4
    replace school = 6+`anio' if `nivel'==5 & inrange(`anio',1,4)
    replace school = 11 if `nivel'==6
    replace school = 11+`anio' if inrange(`nivel',7,10) & inrange(`anio',1,7)
    replace school = 16+`anio' if `nivel'==11 & inrange(`anio',1,4)
    replace school = . if school>edad
    gen double experience = max(0,edad-school-6) if !missing(school)
    replace horas_pri = . if !inrange(horas_pri,1,168)
    replace ingreso = . if ingreso<=0
end
