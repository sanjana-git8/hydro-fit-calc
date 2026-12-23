import assert from "node:assert/strict";
import test from "node:test";
import { autoFit, faceCut, pieceGrams } from "../frontend/src/lib/fitting.ts";
import { catalog, defaultPort, ferrules, forms, seals } from "../frontend/src/lib/threadCatalog.ts";
import { shop } from "../frontend/src/lib/shopRules.ts";

const port = overrides => ({ ...defaultPort, ...overrides });
const fit = (shape, ...ports) => autoFit(shape, ports);
const weight = f => pieceGrams(f.body, f.ports, shop.defaultDensity);

test("equal and reducing tees use independent legs and a common block", () => {
  const equal = fit("Tee", defaultPort, defaultPort, defaultPort);
  assert.equal(new Set(equal.legs).size, 1);
  const mixed = fit("Tee", port({size:"1"}), port({family:"NPT"}), port({family:"BSPT", size:"3/8"}));
  assert.equal(new Set(mixed.legs).size, 3);
  assert.ok(mixed.body.width >= Math.max(...mixed.ports.map(p => p.head.collarDia)));
  assert.ok(weight(mixed) > weight(equal));
});

test("only active ports size two-port shapes", () => {
  for (const shape of ["Elbow","Adapter"]) {
    const small = port({size:"1/8", seal:seals[4]}), large = port({size:"2", seal:seals[4]});
    assert.deepEqual(fit(shape, small, small, large), fit(shape, small, small));
    assert.ok(weight(fit(shape, large, large)) > weight(fit(shape, small, small)));
    assert.ok(faceCut(fit(shape, small, small).ports[0].head).chamfer);
  }
});

test("metric ferrules and UNF grooves fit available hex stock", () => {
  const metric = port({family:"Metric",size:"M22 × 1.5",seal:seals[2],ferrule:"L 15"});
  const large = port({...metric,size:"M52 × 2",ferrule:"S 38"});
  const unf = port({family:"UNF",size:"1 11/16",seal:seals[3]});
  for (const pair of [[metric,large],[unf,port({...unf,size:"2 1/2"})]]) {
    const f = fit("Adapter", ...pair);
    assert.equal(f.body.width, shop.hexAF.find(af => f.ports.every(p => p.head.collarDia <= af)));
    assert.equal(f.overallHeight, f.legs[0] + f.legs[1]);
    assert.ok(f.legs[1] > f.legs[0]);
  }
  assert.ok(faceCut(fit("Adapter", unf).ports[0].head).depth > 0);
  assert.ok(weight(fit("Adapter",port({...metric,ferrule:"S 38"}))) > weight(fit("Adapter",metric)));
  assert.deepEqual(fit("Adapter", unf),fit("Adapter",port({...unf,ferrule:"S 38"})));
});

test("every thread, connection and seal yields a positive finite estimate", () => {
  assert.deepEqual(Object.values(catalog).map(rows => rows.length), [10,8,8,17,16]);
  assert.equal(Object.values(ferrules).flat().length,23);
  assert.equal(catalog.BSP[0].tpi,28);
  for (const [family,rows] of Object.entries(catalog)) {
    for (const {name:size} of rows) for (const form of forms) for (const seal of seals) {
      const f = fit("Adapter",port({family,size,form,seal}));
      assert.ok(Number.isFinite(weight(f)) && weight(f) > 0);
      assert.ok(f.legs.every(Number.isFinite));
    }
  }
});

test("all ferrule series sizes fit each active port and body", () => {
  for (const shape of ["Tee","Elbow","Adapter"]) {
    for (const [series,sizes] of Object.entries(ferrules)) for (const size of sizes) for (const form of forms) {
      const selection=port({family:"Ferrule Degree",size:String(size),ferrule:series+" "+size,seal:"Ferrule Degree",form});
      const result=fit(shape,selection,selection,selection);
      for (const {head} of result.ports) {
        assert.ok(head.headOD>size && head.pitch>0 && head.bore<head.headOD);
        assert.ok(result.body.width>=head.collarDia);
        assert.ok(head.name.includes(series+" "+size+" mm"));
      }
      assert.ok(Number.isFinite(weight(result)));
    }
  }
});
