export async function runQpdfInBrowser(
  input: Uint8Array,
  args: string[],
  outputName: string,
): Promise<Uint8Array> {
  const { createQpdfRunner } = await import("qpdf-run");
  // Keep these as absolute HTTP URLs. Webpack's import.meta.url shim can
  // resolve new URL() asset imports to file:/// paths inside qpdf-run's
  // classic worker, where importScripts() cannot load the runtime.
  const engineUrl = new URL("/qpdf-engine/", window.location.origin);
  const runner = await createQpdfRunner({
    workerUrl: new URL("worker.js", engineUrl).href,
    qpdfJsUrl: new URL("qpdf.js", engineUrl).href,
    wasmUrl: new URL("qpdf.wasm", engineUrl).href,
    timeoutMs: 120_000,
  });

  try {
    return await runner.runOne({
      input,
      inputName: "source.pdf",
      outputName,
      args: [...args, "--", "source.pdf", outputName],
    });
  } finally {
    await runner.destroy();
  }
}
