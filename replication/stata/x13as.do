* El motor oficial solo recibe las seis series agregadas, guardadas en archivos SPC.
version 17
args folder
local engine : environment X13AS
local windows = "`c(os)'"=="Windows"
if "`engine'"=="" {
    if !`windows' {
        display as error "Defina X13AS con el ejecutable ASCII 1.1 Build 62 de Census."
        exit 601
    }
    if !fileexists("`folder'/x13as_ascii.exe") & !fileexists("`folder'/census.zip") {
        copy "https://www2.census.gov/software/x-13arima-seats/x13as/windows/program-archives/x13as_ascii-v1-1-b62.zip" "`folder'/census.zip"
    }
}
else confirm file "`engine'"

* El proceso en modo por lotes espera al ejecutable con la interfaz Java de Stata.
java:
import java.io.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.zip.ZipFile;
File dir = new File(Macro.getLocal("folder"));
String exe = Macro.getLocal("engine");
if (exe.isEmpty()) {
    File engineFile = new File(dir,"x13as_ascii.exe");
    if (!engineFile.isFile()) {
        File archive = new File(dir,"census.zip");
        byte[] raw = Files.readAllBytes(archive.toPath());
        StringBuilder checksum = new StringBuilder();
        for (byte b: MessageDigest.getInstance("SHA-256").digest(raw)) checksum.append(String.format("%02x",b & 255));
        if (!checksum.toString().equals("c6bd65132a3219555d00abf794649e75c133f23c0db066ed03c0b5ca30e694c2"))
            throw new IllegalArgumentException("El ZIP de Census no coincide con la version documentada");
        try (ZipFile zip = new ZipFile(archive)) {
            try (InputStream src = zip.getInputStream(zip.getEntry("x13as/x13as_ascii.exe"))) {
                Files.copy(src,engineFile.toPath());
            }
        }
    }
    exe = engineFile.getAbsolutePath();
}
if (Macro.getLocal("windows").equals("1")) {
    byte[] bytes = Files.readAllBytes(Paths.get(exe));
    StringBuilder calc = new StringBuilder();
    for (byte b: MessageDigest.getInstance("SHA-256").digest(bytes)) calc.append(String.format("%02x",b & 255));
    if (!calc.toString().equals("2e43194361ee096797f0431765193c316196ea6776f11535e76281a413d49669"))
        throw new IllegalArgumentException("X-13 debe ser la edicion ASCII 1.1 Build 62");
}
for (String area: new String[]{"total","urban","rural"}) {
    for (String series: new String[]{"informal","inside"}) {
        String name = area+"_"+series;
        ProcessBuilder pb = new ProcessBuilder(exe,name,"-s");
        pb.directory(dir);
        pb.redirectErrorStream(true);
        pb.redirectOutput(new File(dir,name+".log"));
        int status = pb.start().waitFor();
        if (status != 0) throw new IOException("X-13: " + name + ", codigo " + status);
    }
}
end
