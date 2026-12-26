* Muestras de 2025. Se genera una matriz temporal de trabajo, sin códigos
* de persona u hogar. El auxiliar C++ recibe la matriz y réplicas comunes.
version 17
args topic
if !inlist("`topic'","surveyControls","surveyGaps") exit 198
local destinos epen
local ruta_enaho "none"
if "`topic'"=="surveyControls" local destinos epen enaho
foreach s of local destinos {
    if "`s'"=="epen" {
        use estrato conglomerado peso departamento edad sexo mes ocup300 informal_p c310 ///
            c309_cod c366 c366_1 c366_2 ingtotp c318_t using "$epen/entrevistas_2025.dta", clear
        egen long psu = group(estrato conglomerado)
        quietly summarize psu, meanonly
        assert r(max)==13054
        keep if ocup300==1
        assert inlist(informal_p,1,2) & ingtotp>=0 & !missing(ingtotp)
        gen double y = ingtotp
        gen byte formal = informal_p==2
        gen byte empleado = inlist(c310,3,6,7)
        gen byte nivel = cond(c366<7,c366,cond(c366==7,12,c366-1))
        gen int division = floor(c309_cod/100)
        rename (c366_1 c366_2 c318_t) (curso grado horas)
        gen double tenure = -1
    }
    else {
        use estrato conglome peso departamento edad p207 mes ocu500 ocupinf p507 p506r4 ///
            p301a p301b p301c p513t p523 p524a1 p513a1 p513a2 using "$enaho/personas_2025.dta", clear
        egen long psu = group(estrato conglome)
        quietly summarize psu, meanonly
        assert r(max)==5359
        keep if ocu500==1 & inlist(p507,3,4,6) & !missing(p301a) & inrange(p523,1,4)
        keep if p524a1>0 & !missing(p524a1) & !inlist(p524a1,99999,999999,9999999)
        gen double y = p524a1*cond(p523==1,260,cond(p523==2,52,cond(p523==3,24,12)))/12
        gen byte formal = ocupinf==2
        gen byte empleado = 1
        gen int division = floor(p506r4/100)
        rename (p207 p301a p301b p301c p513t) (sexo nivel curso grado horas)
        gen double tenure = p513a1+p513a2/12 if inrange(p513a1,0,98) & inrange(p513a2,0,11)
        replace tenure = -1 if tenure>edad
    }
    gen byte educ = cond(inlist(nivel,1,2,3,4,12),1,cond(nivel<=6,2,cond(nivel<=8,3,4)))
    gen byte sector = cond(inrange(division,1,9),1,cond(inrange(division,10,33),2, ///
        cond(inrange(division,41,43),3,cond(inrange(division,45,47),4,5))))
    gen byte urbano = estrato<=5
    gen double primaria = cond(missing(grado),curso,grado)
    gen double school = 0 if inlist(nivel,1,2)
    replace school = primaria if nivel==3 & inrange(primaria,0,5)
    replace school = 6 if nivel==4
    replace school = 6+curso if nivel==5 & inrange(curso,1,4)
    replace school = 11 if nivel==6
    replace school = 11+curso if inrange(nivel,7,10) & inrange(curso,1,7)
    replace school = 16+curso if nivel==11 & inrange(curso,1,4)
    gen double exp_pot = cond(school>edad,-1,max(0,edad-school-6))
    replace horas = -1 if !inrange(horas,0,168)
    local campos psu peso y edad educ sexo urbano departamento mes sector empleado formal horas exp_pot tenure
    keep `campos'
    order `campos'
    format _all %24.17g
    tempfile ruta_`s'
    export delimited `campos' using "`ruta_`s''", replace delimiter(" ") novarnames nolabel datafmt
}
local bin "$out/`topic'_calc"
if c(os)=="Windows" local bin "`bin'.exe"
capture erase "`bin'"
capture erase "$out/`topic'.tmp"
local raiz "`c(pwd)'"
local log "$out/`topic'_calc.log"
include replication/stata/compiler.do
local seeds "$ref/rao_wu.csv"
local target "$out/`topic'.tmp"
local codigo "replication/stata/`topic'.cpp"
* Java espera a que termine cada proceso incluso en Stata por lotes.
java:
import java.io.File;
File surveyRoot = new File(Macro.getLocal("raiz"));
File surveyLog = new File(surveyRoot, Macro.getLocal("log"));
String binary = new File(surveyRoot, Macro.getLocal("bin")).getAbsolutePath();
ProcessBuilder compiler = new ProcessBuilder(Macro.getLocal("compiler"), "-std=c++17", "-pthread",
    "-O3", Macro.getLocal("codigo"), "-o", binary);
if (File.separatorChar == '\\') compiler.command().add("-static");
compiler.directory(surveyRoot).redirectErrorStream(true).redirectOutput(surveyLog);
int rc = compiler.start().waitFor();
if (rc==0) {
    ProcessBuilder run = new ProcessBuilder(binary, Macro.getLocal("seeds"), Macro.getLocal("target"),
        Macro.getLocal("ruta_epen"), Macro.getLocal("ruta_enaho"));
    run.directory(surveyRoot).redirectErrorStream(true).redirectOutput(surveyLog);
    rc = run.start().waitFor();
}
Macro.setLocal("rc", Integer.toString(rc));
end
type "`log'"
if `rc' exit 459
confirm file "$out/`topic'.tmp"
import delimited "$out/`topic'.tmp", clear varnames(1) stringcols(1 2 3 4 5)
assert !missing(estimate) & inlist(n,1,499) if !inlist(subinstr(metric,"."," ",.),"full a","full b","common a","common b")
assert !missing(se,lower,upper) & se>=0 & lower<=upper if n==499
isid period region area group metric
copy "$out/`topic'.tmp" "$out/`topic'.csv", replace
erase "$out/`topic'.tmp"
erase "`bin'"
