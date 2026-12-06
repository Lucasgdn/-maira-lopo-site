import assert from "node:assert/strict";
import test from "node:test";

import { formatCents, parsePriceToCents } from "./money.ts";

test("converte precos em formato brasileiro", () => {
  assert.equal(parsePriceToCents("R$ 50,00"), 5000);
  assert.equal(parsePriceToCents("R$ 120,00"), 12000);
  assert.equal(parsePriceToCents("R$ 1.234,56"), 123456);
  assert.equal(parsePriceToCents("50,5"), 5050);
  assert.equal(parsePriceToCents("50"), 5000);
});

test("converte numeros", () => {
  assert.equal(parsePriceToCents(50), 5000);
  assert.equal(parsePriceToCents(49.9), 4990);
});

test("rejeita valores invalidos", () => {
  assert.equal(parsePriceToCents(""), null);
  assert.equal(parsePriceToCents("abc"), null);
  assert.equal(parsePriceToCents(null), null);
  assert.equal(parsePriceToCents(undefined), null);
  assert.equal(parsePriceToCents(Number.NaN), null);
});

test("formata centavos em reais", () => {
  assert.equal(formatCents(5000), "R$ 50,00");
  assert.equal(formatCents(123456), "R$ 1.234,56");
  assert.equal(formatCents(5), "R$ 0,05");
  assert.equal(formatCents(0), "R$ 0,00");
  assert.equal(formatCents(-2500), "-R$ 25,00");
});

test("ida e volta preserva o valor", () => {
  for (const value of [0, 1, 999, 5000, 123456, 99999999]) {
    assert.equal(parsePriceToCents(formatCents(value)), value);
  }
});
