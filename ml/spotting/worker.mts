// Runs the app's own spotting for score.py, so what is measured is what the phone will run.
// Reads from stdin, for each picture: the length of a JSON text (4 bytes), the text, the pixels.
// Writes one line of JSON for each picture: for each list, for each wanted part, where it is.
import type { Guess } from '../../src/lib/look-alikes.ts';
import { readPile, spot, type Part } from '../../src/lib/spotting.ts';

type Job = { width: number; height: number; guesses: Guess[]; lists: { parts: Part[]; wanted: number[] }[] };

let chunks: Buffer[] = [];
let size = 0;
for await (const chunk of process.stdin) {
  chunks.push(chunk);
  size += chunk.length;
  while (size >= 4) {
    if (chunks[0].length < 4) chunks = [Buffer.concat(chunks)];
    const start = 4 + chunks[0].readUInt32LE(0);
    if (size < start) break;
    if (chunks[0].length < start) chunks = [Buffer.concat(chunks)];
    const { width, height, guesses, lists }: Job = JSON.parse(chunks[0].toString('utf8', 4, start));
    const end = start + width * height * 3;
    if (size < end) break;
    const all = Buffer.concat(chunks);
    const pixels = { data: all.subarray(start, end), width, height, channels: 3 as const };
    const answer = lists.map(({ parts, wanted }) => {
      const bricks = readPile(guesses, pixels, parts);
      return wanted.map((i) => spot(bricks, parts[i], parts));
    });
    console.log(JSON.stringify(answer));
    chunks = [all.subarray(end)];
    size -= end;
  }
}
