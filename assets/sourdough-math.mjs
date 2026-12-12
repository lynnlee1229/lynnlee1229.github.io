// All inputs are grams or percentages (e.g. 75, not 0.75). Calculations
// retain unrounded amounts so several loaves scale as one batch.
function check(input, ranges) {
  for (const [field, min, max] of ranges) {
    const value = input[field];
    if (!Number.isFinite(value) || value < min || value > max ||
        (field === 'count' && !Number.isInteger(value))) throw new RangeError(field);
  }
}

const common = [['starter', 0, 100000], ['starterHydration', 1, 500]];
function splitStarter(input) {
  check(input, common);
  const starterFlour = input.starter / (1 + input.starterHydration / 100);
  return {starterFlour, starterWater: input.starter - starterFlour};
}

function summarize({flour, water, starter, starterHydration, salt}, split, count) {
  const totalFlour = flour + split.starterFlour;
  const totalWater = water + split.starterWater;
  const mass = flour + water + starter + salt;
  return {
    flour, water, salt, starter, starterHydration, ...split,
    totalFlour, totalWater, mass, count, each: mass / count,
    hydration: 100 * totalWater / totalFlour,
    saltPct: 100 * salt / totalFlour,
    prefermented: 100 * split.starterFlour / totalFlour
  };
}

export function checkRecipe(input) {
  check(input, [['flour', 1, 100000], ['water', 0, 100000], ['salt', 0, 10000], ['target', 1, 250]]);
  const result = summarize(input, splitStarter(input), 1);
  const delta = result.totalFlour * input.target / 100 - result.totalWater;
  return {...result, target: input.target,
    addWater: Math.max(0, delta), addFlour: Math.max(0, -delta / (input.target / 100))};
}

export function planDough(input) {
  check(input, [['count', 1, 100], ['piece', 10, 10000], ['target', 1, 250], ['saltPct', 0, 10]]);
  const split = splitStarter(input);
  const totalFlour = input.count * input.piece / (1 + (input.target + input.saltPct) / 100);
  const flour = totalFlour - split.starterFlour;
  const water = totalFlour * input.target / 100 - split.starterWater;
  if (flour < -1e-8 || water < -1e-8) throw new RangeError('excessStarter');
  return summarize({...input, flour: Math.max(0, flour), water: Math.max(0, water),
    salt: totalFlour * input.saltPct / 100}, split, input.count);
}
