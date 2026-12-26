* EPEN. Cada columna de X es una medida. Faltante indica que la persona
* queda fuera de la base. Tipo 0 = total, 1 = porcentaje, 2 = media.
version 17
capture program list ep_verificar
if !_rc exit
program define ep_verificar
    args anio
    assert anio==`anio' & inrange(edad,14,120)
    assert inlist(area,1,2) & inlist(sexo,1,2)
    assert inrange(departamento,1,25) & departamento!=7
    quietly levelsof departamento, local(codigos)
    local n : word count `codigos'
    assert `n'==24
    quietly levelsof mes, local(meses)
    if `anio'==2026 assert "`meses'"=="4 5 6"
    else assert "`meses'"=="1 2 3 4 5 6 7 8 9 10 11 12"
    assert trimestre==ceil(mes/3)
    preparar_encuesta
end

mata:
void ep_bloque(real scalar f, struct diseno scalar d,
               real colvector upm, real colvector estrato,
               string scalar prefijo, real colvector idx, real matrix X,
               string rowvector nombres, real rowvector tipo,
               real scalar edad, real scalar subempleo)
{
    real scalar gl, z, t, j, n, num, den, escala, valor, ee, lo, hi, marca
    real colvector ok, ix, w, y, aporte, lin, h, m, varianza
    real matrix base, u, p
    string scalar clave

    assert(cols(nombres)==cols(tipo) & cols(X)>=cols(nombres))
    gl = rows(d.upm)-rows(d.m)
    assert(gl>=1000)
    z = invnormal(.975)
    t = z + (z^3+z)/(4*gl) + (5*z^5+16*z^3+3*z)/(96*gl^2)
    base = X[idx,.]
    for (j=1; j<=cols(nombres); j++) {
        clave = prefijo+nombres[j]
        ok = selectindex(base[,j]:<.)
        ix = idx[ok]
        n = rows(ok)
        y = base[ok,j]
        w = d.peso[ix]
        num = sum(w:*y)
        den = tipo[j]==0 ? . : sum(w)
        if (n<30) {
            assert(!subempleo)
            guardar(f,clave,(n,num,den,.,.,.,.,1))
            continue
        }

        if (tipo[j]==0) {
            valor = num
            aporte = w
        }
        else {
            escala = tipo[j]==1 ? 100 : 1
            valor = escala*(num/den)
            aporte = escala*w:*(y:-num/den)/den
        }
        // Los índices conservan el orden de las UPM de la encuesta completa.
        // Las UPM sin observaciones en el dominio cuentan en m y aportan cero.
        u = panelsetup(upm[ix],1)
        lin = panelsum(aporte,u)
        h = estrato[ix[u[,1]]]
        p = panelsetup(h,1)
        m = d.m[h[p[,1]]]
        varianza = (panelsum(lin:^2,p) :- panelsum(lin,p):^2:/m) :* m :/ (m:-1)
        ee = sqrt(max((0,sum(varianza))))
        lo = valor-t*ee
        hi = valor+t*ee
        if (tipo[j]==1) {
            lo = max((lo,0))
            hi = min((hi,100))
        }
        marca = n<100 | rows(u)<30 | ee>.15*abs(valor)
        if (edad & round(lo,1e-8)==round(hi,1e-8)) marca = 1
        if (subempleo & num==0) marca = 1
        guardar(f,clave,(n,num,den,valor,ee,lo,hi,marca))
    }
}
end
