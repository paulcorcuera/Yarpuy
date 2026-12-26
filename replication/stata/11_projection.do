* Corrección HO y máximo apalancamiento en la muestra leave-out.
* El JDK de Stata recibe dos columnas ordenadas de enteros locales.
version 17
args periodo sondeos ajustada
keep trabajador empresa
egen long persona = group(trabajador)
egen long firma = group(empresa)
sort persona firma
quietly summarize persona, meanonly
local nw = r(max)
quietly summarize firma, meanonly
local nf = r(max)
local fuente "`c(pwd)'/replication/stata/Projection.java"
confirm file "`fuente'"
tempfile errores
java:
import java.io.*;
import java.nio.file.*;
String jdk = Paths.get(System.getProperty("java.home"),"bin","java").toString();
ProcessBuilder programa = new ProcessBuilder(jdk, "-Xmx6g", "-XX:ActiveProcessorCount=6",
    "--source", "11", Macro.getLocal("fuente"), Macro.getLocal("sondeos"));
File log = new File(Macro.getLocal("errores"));
programa.redirectError(log);
Process proceso = programa.start();
int p = Data.getVarIndex("persona");
int j = Data.getVarIndex("firma");
int obs = (int) Data.getObsTotal();
try (DataOutputStream salida = new DataOutputStream(new BufferedOutputStream(proceso.getOutputStream()))) {
    salida.writeInt(obs);
    for (int k=1; k<=obs; k++) {
        salida.writeInt((int)Data.getNum(p,k));
        salida.writeInt((int)Data.getNum(j,k));
    }
}
String respuesta = new String(proceso.getInputStream().readAllBytes()).trim();
if (proceso.waitFor()!=0) throw new IOException(Files.readString(log.toPath()));
Macro.setLocal("diagnostico",respuesta);
end
tokenize "`diagnostico'"
local traza = real("`1'")
local error = real("`2'")
local maximo = real("`3'")
assert `maximo'<1 & `maximo'>0 & `traza'>=`nf'-1 & `error'>=0 & `error'<.
local rango = `nw'+`nf'-1
local escala = (`ajustada'-V_akm[1,1]-V_akm[2,2]-2*V_akm[1,2])/(_N-`rango')
assert `escala'>0 & `escala'<.
local persona = V_akm[1,1]-(`nw'-`nf'+`traza')*`escala'
local empresa = V_akm[2,2]-`traza'*`escala'
local covar = V_akm[1,2]-(`nf'-1-`traza')*`escala'
mata: var_efectos(var_f,"`periodo'","ho",`persona',`empresa',`covar',`ajustada')
mata: var_escribir(var_f,"`periodo'","fits.ho","probes traceMCSE",(`sondeos',`error'*`escala'))
mata: var_escribir(var_f,"`periodo'","samples.leaveout","maxLeverage sketches",(`maximo',384))
