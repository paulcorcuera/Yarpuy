* Compilador portátil para los auxiliares de las réplicas de encuesta en Windows.
version 17
local compiler : environment CXX
if "`compiler'"=="" & c(os)=="Windows" {
    local dir "`c(pwd)'/replication/.tools"
    capture mkdir "`dir'"
    local compiler "`dir'/mingw64/bin/g++.exe"
    if !fileexists("`compiler'") {
        if !fileexists("`dir'/gcc.zip") {
            copy "https://github.com/brechtsanders/winlibs_mingw/releases/download/16.2.0posix-23.1.3-14.0.0-ucrt-r3/winlibs-x86_64-posix-seh-gcc-16.2.0-mingw-w64ucrt-14.0.0-r3.zip" "`dir'/gcc.zip"
        }
        java:
        import java.nio.file.*;
        import java.security.MessageDigest;
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        var zipStream = Files.newInputStream(Paths.get(Macro.getLocal("dir"), "gcc.zip"));
        var verified = new java.security.DigestInputStream(zipStream, sha);
        verified.transferTo(java.io.OutputStream.nullOutputStream());
        verified.close();
        StringBuilder sum = new StringBuilder();
        for (byte b : sha.digest()) sum.append(String.format("%02x", b & 255));
        Macro.setLocal("hash", sum.toString());
        end
        if "`hash'"!="3c69305081e4a647144339a936244fcf7d3d9e558319e1ad7be2cd2886d4b6a1" {
            display as error "Revise la descarga de WinLibs. No coincide la huella."
            exit 459
        }
        local root "`c(pwd)'"
        quietly cd "`dir'"
        capture quietly unzipfile gcc.zip, replace
        local rc = _rc
        quietly cd "`root'"
        if `rc' exit `rc'
    }
    confirm file "`compiler'"
}
if "`compiler'"=="" local compiler g++
