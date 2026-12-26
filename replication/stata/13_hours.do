* Asalariados clasificados por el INEI. Ingreso monetario antes de descuentos.
version 17
args first last
use peso ocu500 area p507 ocupinf p524a1 p524a2 p523 i513t using "$enaho/personas_2025.dta", clear
keep if ocu500==1 & inlist(p507,3,4,6) & inlist(i513t,20,24,30,36,40,44,48,60)
drop if p524a2==1 | inlist(p524a1,99999,999999,9999999) | missing(p524a1,p523)
assert inlist(ocupinf,1,2) & inrange(p523,1,4)
gen double monto=p524a1*cond(p523==1,260/12,cond(p523==2,52/12,cond(p523==3,2,1)))
expand 2, generate(pais)
keep if pais==1 | area==0
gen double wy=monto*peso
gen double w2=peso^2
local celda pais ocupinf i513t
bysort `celda' (monto): gen double acumulado=sum(peso)
by `celda': gen double punto=monto if acumulado>=acumulado[_N]/2
collapse (sum) wy peso w2 (min) punto (count) n=monto, by(`celda')
assert n>=30 & peso^2>=20*w2 & _N==32
capture erase "$out/hours.tmp"
mata:
f_hours = fopen("$out/hours.tmp","w")
fput(f_hours,"$header")
x_hours = st_data(.,"pais ocupinf i513t wy peso punto n")
for (i=1; i<=rows(x_hours); i++) {
    z = x_hours[i,.]
    key = "2025,00,"+(z[1] ? "total" : "urban")+","+(z[2]==2 ? "regular" : "unregistered")+"."+strofreal(z[3])+","
    guardar(f_hours,key+"mean",(z[7],z[4],z[5],z[4]/z[5],.,.,.,0))
    guardar(f_hours,key+"median",(.,.,.,z[6],.,.,.,0))
    guardar(f_hours,key+"workers",(.,.,.,z[5],.,.,.,0))
}
fclose(f_hours)
end
copy "$out/hours.tmp" "$out/hours.csv", replace
erase "$out/hours.tmp"
