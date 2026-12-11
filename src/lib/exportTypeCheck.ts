/**
 * Checks for the copyable code the site hands out (tests only): it must compile, and type-check strictly as if
 * pasted into a fresh React project with nothing but React installed.
 */
import path from "node:path";
import ts from "typescript";

export function syntaxErrors(src: string, fileName: string) {
  const out = ts.transpileModule(src, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  });
  return (out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

/** Full strict type-check of generated files, as if pasted into a fresh React project. */
export function typeErrors(files: Record<string, string>) {
  const root = path.join(process.cwd(), "__kinetix_export_check__");
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ["lib.es2020.d.ts", "lib.dom.d.ts"],
    types: [],
    skipLibCheck: true,
  };
  const inMemory = new Map(Object.entries(files).map(([name, src]) => [path.join(root, name), src]));
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  host.getSourceFile = (name, lang, ...rest) =>
    inMemory.has(name) ? ts.createSourceFile(name, inMemory.get(name)!, lang) : getSourceFile(name, lang, ...rest);
  host.fileExists = (name) => inMemory.has(name) || fileExists(name);
  host.readFile = (name) => inMemory.get(name) ?? readFile(name);
  const directoryExists = host.directoryExists?.bind(host);
  host.directoryExists = (dir) => dir === root || (directoryExists ? directoryExists(dir) : true);
  const program = ts.createProgram([...inMemory.keys()], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((d) => `${d.file ? path.basename(d.file.fileName) : ""}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`);
}
