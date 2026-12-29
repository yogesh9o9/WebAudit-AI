import { loadMicroPython } from "./micropython.mjs";
self.onmessage = async ({ data }) => {
  try {
    const mp = await loadMicroPython({
      url: new URL("./micropython.wasm", import.meta.url).href,
      heapsize: 6291456,
    });
    const src = await fetch(new URL("./audit.py", import.meta.url));
    if (!src.ok) throw new Error("Could not load the audit engine");
    mp.runPython(await src.text());
    mp.globals.set("page_data", JSON.stringify(data));
    self.postMessage(
      JSON.parse(mp.globals.get("run")(mp.globals.get("page_data"))),
    );
  } catch (e) {
    console.error(e);
    self.postMessage({
      error:
        "The Python engine could not load. Refresh in a browser with WebAssembly enabled.",
    });
  }
};
