import {copyFileSync} from "node:fs";
for(const file of ["micropython.mjs","micropython.wasm"]) {
  copyFileSync("node_modules/@micropython/micropython-webassembly-pyscript/"+file,"public/engine/"+file);
}
