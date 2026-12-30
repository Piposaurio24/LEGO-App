// Runs the app's own look-alike rule for check.py, so what is measured is what the phone will run.
// Reads one line of JSON from stdin for each picture, and writes one back.
import { createInterface } from 'node:readline';

import { nameBricks, type Guess } from '../../src/lib/look-alikes.ts';

type Job = { guesses: Guess[]; sets: number[][] };

for await (const line of createInterface({ input: process.stdin })) {
  const { guesses, sets }: Job = JSON.parse(line);
  console.log(JSON.stringify(sets.map((shapes) => nameBricks(guesses, new Set(shapes)).map((b) => ({ ...b, shapes: [...b.shapes] })))));
}
