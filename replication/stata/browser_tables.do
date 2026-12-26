* Preparar entradas locales del visor y registrar las tablas usadas por Stata.
version 17
args option
local node : environment YARPUY_NODE
if "`node'"=="" & c(os)=="Windows" {
    local dir "`c(pwd)'/replication/.tools/v24.24.0"
    capture mkdir "replication/.tools"
    capture mkdir "`dir'"
    local node "`dir'/node.exe"
    local source "`node'"
    if !fileexists("`node'") {
        local source "`dir'/stata.part"
        copy "https://nodejs.org/dist/v24.24.0/win-x64/node.exe" "`source'", replace
    }
    java:
    import java.nio.file.*;
    import java.security.MessageDigest;
    var shaNode = MessageDigest.getInstance("SHA-256");
    var nodeInput = Files.newInputStream(Paths.get(Macro.getLocal("source")));
    var nodeChecked = new java.security.DigestInputStream(nodeInput, shaNode);
    nodeChecked.transferTo(java.io.OutputStream.nullOutputStream());
    nodeChecked.close();
    var hexNode = new StringBuilder();
    for (byte b : shaNode.digest()) hexNode.append(String.format("%02x", b & 255));
    Macro.setLocal("sha", hexNode.toString());
    end
    if "`sha'"!="48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e" {
        display as error "Revise la descarga de Node.js. No coincide la huella."
        exit 459
    }
    if "`source'"!="`node'" {
        copy "`source'" "`node'", replace
        erase "`source'"
    }
}
if "`node'"=="" local node node

local pwdRoot "`c(pwd)'"
local log "`c(pwd)'/$out/browser_tables.log"
java:
import java.io.File;
import java.util.ArrayList;
var nodeArgs = new ArrayList<String>();
nodeArgs.add(Macro.getLocal("node"));
nodeArgs.add("replication/checks/browser_tables.mjs");
nodeArgs.add("stata");
var nodeOption = Macro.getLocal("option");
if (nodeOption != null && !nodeOption.isEmpty()) nodeArgs.add(nodeOption);
var nodeRun = new ProcessBuilder(nodeArgs).directory(new File(Macro.getLocal("pwdRoot")));
nodeRun.redirectErrorStream(true).redirectOutput(new File(Macro.getLocal("log")));
Macro.setLocal("rc", Integer.toString(nodeRun.start().waitFor()));
end
type "`log'"
if `rc' exit 459
