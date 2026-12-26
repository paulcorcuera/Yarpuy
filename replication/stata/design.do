* Cada columna de U contiene un total por UPM, incluyendo las UPM fuera del dominio.
* Antes de llamar estas funciones, ordenar los datos por estrato y UPM.
version 17
mata:
struct diseno {
    real colvector peso, estrato, m
    real matrix upm, panel
}

struct diseno scalar preparar()
{
    struct diseno scalar d
    real colvector h
    d.peso = st_data(., "peso")
    d.upm = panelsetup(st_data(., "_unidad"), 1)
    h = st_data(d.upm[,1], "_estrato")
    d.estrato = h
    d.panel = panelsetup(h, 1)
    d.m = d.panel[,2] - d.panel[,1] :+ 1
    assert(min(d.m)>1 & min(d.peso)>0 & max(d.peso)<.)
    return(d)
}

string scalar cifra(real scalar x)
{
    return(x==. ? "" : strtrim(strofreal(x,"%24.17g")))
}

void guardar(real scalar f, string scalar key, real rowvector stats)
{
    real scalar i
    string scalar line
    line = key
    for (i=1; i<=cols(stats); i++) line = line + "," + cifra(stats[i])
    fput(f, line)
}

real rowvector estimar(struct diseno scalar d, real matrix U, real rowvector N,
                       real scalar a, real scalar b, real scalar ocultar)
{
    real scalar n, num, den, valor, ee, lo, hi, marca, k
    real colvector z, centro, cuad
    k = (b==0 ? a : b)
    n = N[k]
    num = sum(U[,a])
    den = b==0 ? . : sum(U[,b])
    if (n<30 & (b>0 | ocultar)) return((n,num,den,.,.,.,.,1))
    valor = num
    z = U[,a]
    if (b>0) {
        valor = 100*(num/den)
        z = (z - U[,b]*(num/den)) * (100/den)
    }
    // Varianza entre UPM dentro de cada estrato, con corrección m/(m-1).
    centro = panelsum(z,d.panel) :/ d.m
    cuad = panelsum((z-centro[d.estrato]):^2,d.panel)
    ee = sqrt(sum(cuad :* d.m :/ (d.m:-1)))
    lo = max((0,valor-invnormal(.975)*ee))
    hi = valor+invnormal(.975)*ee
    if (b>0) hi = min((100,hi))
    marca = a!=b & (n<100 | sum(U[,k]:>0)<30 | ee<=0 | ee>.15*valor)
    return((n,num,den,valor,ee,lo,hi,marca))
}
end

capture program drop preparar_encuesta
program define preparar_encuesta
    assert !missing(he_estrato, he_upm, peso) & peso>0
    egen long _estrato = group(he_estrato)
    egen long _unidad = group(he_estrato he_upm)
    sort _estrato _unidad, stable
end
