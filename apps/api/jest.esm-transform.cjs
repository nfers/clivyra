const ts = require('typescript')

/**
 * O NestJS 12 é publicado só em ESM. O Node carrega esses pacotes com require(),
 * mas o runtime do Jest 29 não, então eles são convertidos para CommonJS nos testes.
 */
module.exports = {
  process(source, filename) {
    const { outputText } = ts.transpileModule(source, {
      fileName: filename,
      compilerOptions: {
        allowJs: true,
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    })
    return {
      code: outputText.replaceAll('import.meta.url', "require('node:url').pathToFileURL(__filename).href"),
    }
  },
}
