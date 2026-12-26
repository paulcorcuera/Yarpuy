* Paneles consecutivos. first y last se refieren al año final de cada par.
version 17
args first last
do replication/stata/mobility_profiles.do
mata:
real matrix mov_dominios()
{
    real colvector edad, sexo, area
    edad = st_data(.,"edad")
    sexo = st_data(.,"sexo")
    area = st_data(.,"area")
    return((J(rows(edad),1,1),area:==0,area:==1,sexo:==1,sexo:==2,
            edad:<25,(edad:>=25):&(edad:<=54),edad:>=55))
}

void mov_matriz(real scalar f, string scalar inicio, real matrix X)
{
    real scalar i, j, W, v, minimo, a
    real matrix D
    real rowvector n, w, oculta
    string scalar clave

    for (i=1; i<=6; i++) {
        D = select(X,X[,3]:==i)
        clave = inicio+"o"+strofreal(i)
        if (!mov_apoyo(D)) {
            guardar(f,clave,(rows(D),.,.,.,.,.,.,1))
            continue
        }
        W = sum(D[,1])
        guardar(f,clave,(rows(D),.,.,W,.,.,.,0))
        n = w = J(1,6,0)
        for (j=1; j<=6; j++) {
            n[j] = sum(D[,4]:==j)
            w[j] = sum(D[,1]:*(D[,4]:==j))
        }
        assert(sum(n)==rows(D) & abs(sum(w)/W-1)<1e-10)
        oculta = (n:>0):&(n:<5)
        // Si el resto permite identificar un destino pequeño, sumar otro.
        if (sum(oculta)>0 & (sum(oculta)==1 | sum(n:*oculta)<5)) {
            minimo = .
            for (j=1; j<=6; j++) {
                if (n[j]>=5 & n[j]<minimo) {
                    a = j
                    minimo = n[j]
                }
            }
            oculta[a] = 1
        }
        for (j=1; j<=6; j++) {
            v = oculta[j] ? . : 100*w[j]/W
            guardar(f,clave+"_d"+strofreal(j),(n[j],w[j],W,v,.,.,.,oculta[j] | n[j]<20))
        }
        v = sum(w:*oculta)
        guardar(f,clave+"_pooled",(sum(n:*oculta),v,W,100*v/W,.,.,.,0))
    }
}

void mov_panel(real scalar f, real rowvector base, string scalar encuesta, real scalar anio)
{
    string rowvector grupos, cortes, nombres
    string scalar clave
    real matrix X, D, dominios, ventanas
    real colvector origen, destino, muestra, validos
    real scalar c, g, n, enaho, perfiles
    grupos = tokens("total urban rural men women young prime older")
    enaho = encuesta=="enaho"
    perfiles = anio==2024
    nombres = tokens("peso he_upm estado destination")
    if (perfiles) nombres = nombres, tokens("formal formal_d ingreso horas_pri edad school experience tenure sexo area")
    X = st_data(.,nombres)
    dominios = mov_dominios()
    origen = st_data(.,"mes_o")
    destino = st_data(.,"mes_d")
    validos = (X[,3]:<.):&(X[,4]:<.)
    if (enaho) {
        cortes = ("waves","month","quarter")
        ventanas = (J(rows(X),1,1),origen:==destino,ceil(origen:/3):==ceil(destino:/3))
    }
    else {
        assert(all(origen:==destino))
        cortes = "month"
        ventanas = J(rows(X),1,1)
    }
    for (c=1; c<=cols(cortes); c++) {
        for (g=1; g<=cols(grupos); g++) {
            clave = strofreal(anio)+",00,"+cortes[c]+","+encuesta+"_"+grupos[g]+","
            muestra = ventanas[,c]:&dominios[,g]
            D = select(X,muestra:&validos)
            n = sum(muestra)
            assert(rows(D)<=n & n<=base[g])
            guardar(f,clave+"base",(base[g],.,.,base[g],.,.,.,0))
            guardar(f,clave+"linked",(n,.,.,n,.,.,.,0))
            guardar(f,clave+"n",(rows(D),.,.,rows(D),.,.,.,0))
            mov_matriz(f,clave,D)
            if (perfiles) mov_perfiles(f,clave,D,g,enaho)
        }
    }
}
end

local first = max(2008,`first')
if `first'>`last' exit 198
tempfile origen destino
capture erase "$out/mobility.tmp"
mata: salida = fopen("$out/mobility.tmp","w")
mata: fput(salida,"$header")
quietly forvalues fin=`first'/`last' {
    local y = `fin'-1
    local llave conglome vivienda hogar codperso
    local extra ""
    if `y'==2024 local extra p301a p301b p301c p513a1 p513a2 horas_pri ingreso
    use `llave' edad sexo area estado he_upm `extra' using "$enaho/personas_`y'.dta", clear
    keep if inlist(sexo,1,2)
    destring `llave', replace
    if `y'==2024 {
        mov_educacion p301a p301b p301c
        gen double tenure = p513a1+p513a2/12 if inrange(p513a1,0,98) & inrange(p513a2,0,11)
        replace tenure = . if tenure>edad
    }
    mata: mov_base = colsum(mov_dominios())
    rename (`llave') (=_o)
    save "`origen'", replace
    local id conglome_o vivienda_o hogar_o codperso_o
    use `id' peso mes_o mes_d estado_o estado_d formal_o formal_d ///
        using "$enaho/panel_`y'_`fin'.dta", clear
    merge 1:1 `id' using "`origen'", keep(master match)
    assert _merge==3 & estado==estado_o & peso>0 & peso<.
    rename (estado_d formal_o) (destination formal)
    mata: mov_panel(salida,mov_base,"enaho",`y')

    if `y'<2022 continue
    local llave llave_panel trimestre
    local extra ""
    if `y'==2024 {
        use `llave' formal using "$epen/entrevistas_`fin'.dta", clear
        rename formal formal_d
        save "`destino'", replace
        local extra formal c366 c366_1 c366_2 horas_pri ingreso
    }
    use `llave' mes edad sexo rural estado he_upm `extra' using "$epen/entrevistas_`y'.dta", clear
    bysort llave_panel (mes): keep if _n==1
    rename rural area
    if `y'==2024 {
        gen byte nivel = cond(c366<7,c366,cond(c366==7,12,c366-1))
        mov_educacion nivel c366_1 c366_2
        gen double tenure = .
    }
    mata: mov_base = colsum(mov_dominios())
    save "`origen'", replace
    use `llave' peso_o mes_o mes_d estado_o estado_d using "$epen/panel_`y'_`fin'.dta", clear
    merge 1:1 `llave' using "`origen'", keep(master match)
    assert _merge==3 & mes==mes_o & mes_o==mes_d & estado==estado_o & peso_o>0 & peso_o<.
    drop _merge
    rename (estado_d peso_o) (destination peso)
    if `y'==2024 {
        merge 1:1 `llave' using "`destino'", keep(master match)
        assert _merge==3
    }
    mata: mov_panel(salida,mov_base,"epen",`y')
}
mata: fclose(salida)
copy "$out/mobility.tmp" "$out/mobility.csv", replace
erase "$out/mobility.tmp"
