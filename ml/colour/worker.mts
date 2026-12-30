// Runs the app's own colour check for check.py, so what is measured is what the phone will run.
// Reads from stdin, for each picture: the length of a JSON text (4 bytes), the text, the pixels.
// Writes one line of JSON for each picture.
import { colourMatch, colourOdds, sampleBox, type Box, type Catalogued } from '../../src/lib/colour.ts';

type Job = { width: number; height: number; boxes: Box[]; candidates: Catalogued[][] | null };

let waiting = Buffer.alloc(0);
for await (const chunk of process.stdin) {
  waiting = Buffer.concat([waiting, chunk]);
  while (waiting.length >= 4) {
    const start = 4 + waiting.readUInt32LE(0);
    if (waiting.length < start) break;
    const { width, height, boxes, candidates }: Job = JSON.parse(waiting.toString('utf8', 4, start));
    const end = start + width * height * 3;
    if (waiting.length < end) break;
    const pixels = { data: waiting.subarray(start, end), width, height, channels: 3 as const };
    const samples = boxes.map((b) => sampleBox(pixels, b));
    // The samples alone are enough to fit the model
    const odds = candidates && colourOdds(samples.map((rgb, i) => ({ rgb: rgb ?? [0, 0, 0], candidates: candidates[i] })));
    const alone = candidates && samples.map((rgb, i) => colourOdds([{ rgb: rgb ?? [0, 0, 0], candidates: candidates[i] }])[0]);
    console.log(JSON.stringify({ samples, odds, alone, match: odds?.map((o) => o.map(colourMatch)) }));
    waiting = waiting.subarray(end);
  }
}
