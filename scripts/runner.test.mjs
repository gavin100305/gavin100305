import {test} from 'node:test';
import assert from 'node:assert/strict';
import {jumpPath} from './runner.mjs';

for (const [name, heights] of Object.entries({
  quiet: Array(53).fill(0),
  busy: Array(53).fill(39),
  alternating: Array.from({length:53}, (_,i) => i%2 ? 39 : 0),
  isolated: Array.from({length:53}, (_,i) => i===25 ? 39 : 0),
})) {
  test('runner clears ' + name + ' weeks and stays below the calendar', () => {
    const path = jumpPath(heights,14);
    assert(path[0].x < -20 && path.at(-1).x > 53*14+20);
    for (let i=1; i<path.length; i++) {
      const a=path[i-1], b=path[i];
      assert(b.x>a.x);
      assert(b.h + 25 < 90);
      // Interpolate between keyframes, including the incoming and outgoing edges.
      heights.forEach((h,j) => {
        const start = Math.max(a.x,j*14-9);
        const end = Math.min(b.x,j*14+20);
        if (start>end) return;
        for (const x of [start,end]) {
          const feet = a.h + (b.h-a.h)*(x-a.x)/(b.x-a.x);
          assert(feet >= h-.001);
        }
      });
    }
  });
}
