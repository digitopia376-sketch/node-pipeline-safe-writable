# Safe Writable for stream.pipeline

Tested Node.js utility — verified before publication (syntax check + executed test).

# end is called twice when using `pipeline`

Issue d'origine : https://github.com/nodejs/node/issues/42866

## Résumé
Fix double end() calls in custom Writable streams when used with stream/promises pipeline by correctly overriding Writable.prototype.end or avoiding manual end calling conflicts.

## Explication
Root cause: In Node.js stream pipeline implementations, the pipeline helper coordinates stream finishing and may invoke `end()` on the destination writable stream while the underlying stream machinery also triggers `_final()` or calls `end()` internally, especially if a custom Writable overrides `end()` incorrectly or duplicates state transitions. When using `pipeline`, Node.js internally finalizes the writable stream. If a custom Writable overrides `end()` and invokes completion logic inside both `end()` and `_final()`, or if the native pipeline logic calls `end()` on a stream that already handles it, it gets called twice. To prevent this, custom streams should implement `_final(callback)` for cleanup/finalization tasks instead of overriding the public `end()` method directly, allowing Node's base Writable class to manage the lifecycle correctly.

Usage: Extend `Writable` and implement `_final` rather than overriding `end()`. If overriding `end` is strictly necessary, ensure it delegates to `super.end()` safely without duplicating internal call counters or triggering side-effects twice.

## Utilisation
```bash
node solution.mjs   # importer les fonctions exportées
node test.mjs       # exécuter les tests
```

## Tests exécutés avant publication
```text
TESTS PASSED
```


**Qualité vérifiée : 10/10** (syntaxe + tests exécutés avant publication)

---

## Verified source
Original tested gist: https://gist.github.com/digitopia376-sketch/2aae75879c72955a324565484488a098

## Run the tests
```bash
npm test   # or: node test.mjs
```
Expected output: `TESTS PASSED`

## Need this adapted to your project?
I build tested Node.js fixes for clients — first diagnostic free, fixed price before any payment.
Open a request: https://github.com/digitopia376-sketch/digitopia376-sketch/issues/new?template=client-request.yml
