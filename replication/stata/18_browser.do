* Cálculos del visor. Preparar los niveles desde la raíz con
* node replication/checks/browser_tables.mjs stata (o browser_inputs.mjs para cotejar la web).
version 17
args first last
if `last'!=2025 exit 198
local modo edition
if fileexists("$out/browser_source.txt") {
    tempname selector
    file open `selector' using "$out/browser_source.txt", read text
    file read `selector' modo
    file close `selector'
}
if !inlist("`modo'","edition","tables","surveys") {
    display as error "Termine de preparar los niveles de Stata"
    exit 459
}
local tabla "$out/browser_inputs.csv"
if "`modo'"=="edition" local tabla "replication/work/browser_inputs.csv"
display as text "Visor (`modo') `tabla'"
tempfile manifiesto
if "`modo'"!="edition" copy "$out/browser_inputs.json" "`manifiesto'", replace
import delimited "`tabla'", clear asdouble varnames(1) stringcols(1/5)
isid period region area group item
gen str4 fecha = substr(period,1,4)
gen int anio = real(fecha)
gen str3 sufijo = substr(period,5,.)
gen str30 referencia = substr(item,1,strpos(item,".")-1) if group=="benchmark"
gen byte agregado = strpos(item,".ALL")>0 if group=="benchmark"
replace x = x*w/(w-u) if group=="benchmark" & k==1
replace v = v*h/(h-j) if group=="benchmark" & k==1
drop if group=="benchmark" & missing(x,y,z,v,s,t)
gen double de = abs(100*s/y-100*v/x) if group=="benchmark"
gen double dp = abs(100*t/z-100*v/x) if group=="benchmark"
local sector group period region area referencia
bysort `sector': egen double peso = total(x*(!agregado)) if group=="benchmark"
by `sector': egen double en = total(de*x*(!agregado)) if group=="benchmark"
by `sector': egen double ep = total(dp*x*(!agregado)) if group=="benchmark"
by `sector': egen int ramas = total(!agregado) if group=="benchmark"

bysort group fecha (period): gen byte ultimo = _n==_N
by group fecha: egen double tmp = total(x) if group=="contracts"
by group fecha: egen double altas = total(y) if group=="contracts"
by group fecha: egen byte sobre = total(x>.8*y) if group=="contracts"
replace x = . if group=="series" & y==1
gen byte base = inlist(period,"2022","2022Q1","2022-01")
bysort group region area item: egen double inicial = max(cond(base,x,.)) if group=="series"
bysort group region area item sufijo (anio): gen double previo = x[_n-1] if group=="series" & anio==anio[_n-1]+1

mata:
void web_valores(real scalar f, string scalar clave, string scalar nombres, real rowvector valores)
{
    string rowvector campos
    real scalar i,valor
    campos=tokens(nombres)
    assert(cols(campos)==cols(valores))
    for (i=1;i<=cols(campos);i++) {
        valor=valores[i]
        guardar(f,clave+campos[i],(1,.,.,valor,.,.,.,valor==.))
    }
}

void web_tabla(real scalar f)
{
    string matrix keys
    string scalar clave,grupo
    real matrix C
    real scalar i,x,y,z,w,u,v,s,t,h,ocupados,a,b,r
    real rowvector cortes
    keys=st_sdata(.,tokens("period region area group item referencia"))
    C=st_data(.,tokens("x y z w u v s t h j k m inicial previo de dp agregado peso en ep ramas ultimo tmp altas sobre"))
    for (i=1;i<=rows(C);i++) {
        grupo=keys[i,4]
        clave=keys[i,1]+","+keys[i,2]+","+keys[i,3]+","+grupo+"."+keys[i,5]+","
        x=C[i,1]
        y=C[i,2]
        z=C[i,3]
        w=C[i,4]
        u=C[i,5]
        v=C[i,6]
        s=C[i,7]
        t=C[i,8]
        h=C[i,9]
        if (grupo=="series") {
            a=C[i,13]
            b=C[i,14]
            web_valores(f,clave,"index growth points",((a>0 ? 100*x/a : .),(b>0 ? 100*(x/b-1) : .),x-b))
        }
        else if (grupo=="contracts") {
            web_valores(f,clave,"hires jobs gap unknown net separations",
                (100*x/y,100*z/w,100*(x/y-z/w),100*u/y,w-v,y-w+v))
            if (C[i,22]) {
                a=C[i,23]
                b=C[i,24]
                web_valores(f,substr(keys[i,1],1,4)+",00,total,contracts.annual,",
                            "temporary hires share above80",(a,b,100*a/b,C[i,25]))
            }
        }
        else if (grupo=="age") {
            ocupados=x+y+z+w+s
            web_valores(f,clave,"informal independent base informalRatio",
                (100*y/ocupados,100*z/ocupados,ocupados,y/z))
        }
        else if (grupo=="mobility") web_valores(f,clave,"independent formal stay gap",(z,x,y,z-x))
        else if (grupo=="wages") {
            assert(z<=x & x<=w)
            web_valores(f,clave,"adjusted raw low high gap",(x,y,z,w,y-x))
        }
        else if (grupo=="poverty") web_valores(f,clave,"mix rate rest",(100*x/y,100*x/z,100-100*x/z))
        else if (grupo=="under") web_valores(f,clave,"income hours under",(100*x/z,100*y/z,100*(x+y)/z))
        else if (grupo=="wageIndex") web_valores(f,clave,"earnings rmv gap",(100*x/y,100*z/w,100*(x/y-z/w)))
        else if (grupo=="threshold") {
            assert(x>=y & x<=100 & w>=0)
            web_valores(f,clave,"through mass density",(x,x-y,w))
            if (u==10) web_valores(f,clave,"below ties",(z,x-z))
        }
        else if (grupo=="decile") {
            cortes=C[i,4..12]
            web_valores(f,clave,"below equal above mass",
                (sum(cortes:<x-1),sum(cortes:<x),sum(cortes:<x+1),z-y))
        }
        else if (grupo=="imr") {
            assert(x>0 & x<.)
            r=y ? 4 : 3
            web_valores(f,clave,"below equal above hours",(2,r,r,1))
        }
        else if (grupo=="shares") {
            web_valores(f,clave,"firms jobs pay bill pooled below jobPooled",
                (100*x/y,100*z/w,u,v*x/y,s*u/100,t*x/y,h*z/w))
        }
        else if (grupo=="benchmark") {
            web_valores(f,clave,"payroll enaho epen distanceEnaho distanceEpen",
                (100*(v/x-1),100*(s/y-1),100*(t/z-1),C[i,15],C[i,16]))
            if (C[i,17]) {
                clave=keys[i,1]+","+keys[i,2]+","+keys[i,3]+",score."+keys[i,6]+","
                web_valores(f,clave,"enaho epen branches",(C[i,19]/C[i,18],C[i,20]/C[i,18],C[i,21]))
            }
        }
        else assert(0)
    }
}
end
capture erase "$out/browser.tmp"
mata: salida = fopen("$out/browser.tmp","w")
mata: fput(salida,"$header")
mata: web_tabla(salida)
mata: fclose(salida)
copy "$out/browser.tmp" "$out/browser.csv", replace
erase "$out/browser.tmp"
if "`modo'"!="edition" copy "`manifiesto'" "$out/browser_run.json", replace
