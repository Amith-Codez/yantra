import { test } from "node:test";
import assert from "node:assert/strict";
import { costOfWaiting, COST_ASSUMPTIONS } from "../../public/js/components/cost-card.js";

test("costOfWaiting: breakdown costs more than a planned fix", () => {
  const c = costOfWaiting(5000, 2);
  assert.ok(c);
  assert.equal(c.planned, 10000);
  assert.equal(c.breakdownHours, 2 * COST_ASSUMPTIONS.breakdownRepairFactor + COST_ASSUMPTIONS.partsWaitHours);
  assert.equal(c.breakdown, Math.round(c.breakdownHours * 5000));
  assert.equal(c.saved, c.breakdown - c.planned);
  assert.ok(c.saved > 0);
});

test("costOfWaiting: no estimate without a loss rate or repair time", () => {
  assert.equal(costOfWaiting(0, 2), null);
  assert.equal(costOfWaiting(5000, 0), null);
  assert.equal(costOfWaiting(Number.NaN, 2), null);
});
