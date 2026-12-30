import { colourMatch, colourOdds, finishOf, sampleBox, type Catalogued, type Pixels, type Rgb } from '@/lib/colour';
import { COLOUR_MODEL } from '@/lib/colour-model';

const colour = (name: string, hex: string, isTrans = false): Catalogued => ({ name, hex, isTrans });
const white = colour('White', '#FFFFFF');
const black = colour('Black', '#05131D');
const red = colour('Red', '#C91A09');
const blue = colour('Blue', '#0055BF');
const tan = colour('Tan', '#E4CD9E');
const lightGray = colour('Light Bluish Gray', '#A0A5A9');
const darkGray = colour('Dark Bluish Gray', '#6C6E68');

/** What a photo shows of a solid brick, in ordinary light or with a lamp that changes it. */
function photographed({ hex }: Catalogued, lamp: Rgb = [1, 1, 1]): Rgb {
  const { gloss, loss } = COLOUR_MODEL.solid;
  return [0, 1, 2].map((c) => {
    const v = parseInt(hex.slice(1 + 2 * c, 3 + 2 * c), 16) / 255;
    const catalogue = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    const seen = Math.min((catalogue + gloss) * Math.exp(loss[c]) * lamp[c], 1);
    return 255 * (seen <= 0.0031308 ? seen * 12.92 : 1.055 * seen ** (1 / 2.4) - 0.055);
  }) as Rgb;
}

const best = (odds: number[]) => odds.indexOf(Math.max(...odds));

describe('sampleBox', () => {
  /** A 20 x 20 brick in the middle of a 40 x 40 picture of a green table. */
  function picture(channels: 3 | 4): Pixels {
    const data = new Uint8Array(40 * 40 * channels).fill(255);
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const brick = x >= 10 && x < 30 && y >= 10 && y < 30;
        data.set(brick ? [200, 30, 10] : [0, 255, 0], (y * 40 + x) * channels);
      }
    }
    return { data, width: 40, height: 40, channels };
  }

  it.each([3, 4] as const)('reads the brick and not the table around it, with %d numbers per pixel', (channels) => {
    expect(sampleBox(picture(channels), { x: 5, y: 5, width: 30, height: 30 })).toEqual([200, 30, 10]);
  });

  it('is not fooled by a small glare spot', () => {
    const p = picture(3);
    for (let x = 18; x < 21; x++) p.data.set([255, 255, 255], (20 * 40 + x) * 3);
    expect(sampleBox(p, { x: 10, y: 10, width: 20, height: 20 })).toEqual([200, 30, 10]);
  });

  it('reads tiny boxes and boxes that stick out of the picture', () => {
    expect(sampleBox(picture(3), { x: 15.4, y: 15.4, width: 0.5, height: 0.5 })).toEqual([200, 30, 10]);
    expect(sampleBox(picture(3), { x: -10, y: -10, width: 24, height: 24 })).toEqual([0, 255, 0]);
  });

  it('gives nothing for a box outside the picture', () => {
    expect(sampleBox(picture(3), { x: 100, y: 100, width: 10, height: 10 })).toBeNull();
  });
});

describe('finishOf', () => {
  it('uses the transparent flag, and the name for metallic colours', () => {
    expect(finishOf(red)).toBe('solid');
    expect(finishOf(colour('Trans-Red', '#C91A09', true))).toBe('transparent');
    for (const name of ['Pearl Gold', 'Flat Silver', 'Metallic Silver', 'Chrome Gold']) {
      expect(finishOf(colour(name, '#AA7F2E'))).toBe('metallic');
    }
  });
});

describe('colourOdds', () => {
  const all = [white, black, red, blue, tan, lightGray, darkGray];

  it.each(all.map((c) => [c.name, c] as const))('recognises %s in ordinary light', (_, wanted) => {
    const [odds] = colourOdds([{ rgb: photographed(wanted), candidates: all }]);
    expect(all[best(odds)]).toBe(wanted);
  });

  it('uses the other bricks to see that the lamp is warm', () => {
    const lamp: Rgb = [1.3, 0.95, 0.55];
    const doubtful = { rgb: photographed(white, lamp), candidates: [white, tan] };
    const others = [red, blue, black, lightGray, darkGray].map((c) => ({
      rgb: photographed(c, lamp),
      candidates: [red, blue, black, lightGray, darkGray],
    }));
    const [alone] = colourOdds([doubtful]);
    const [together] = colourOdds([doubtful, ...others, ...others]);
    expect(best(alone)).toBe(1); // on its own, white in warm light looks tan
    expect(best(together)).toBe(0);
    expect(colourMatch(together[0])).toBe('yes');
  });

  it('says no to a colour that is not in the list at all', () => {
    const [odds] = colourOdds([{ rgb: photographed(red), candidates: [blue] }]);
    expect(colourMatch(odds[0])).toBe('no');
  });

  it('copes with no bricks, and with bricks that have no candidates', () => {
    expect(colourOdds([])).toEqual([]);
    expect(colourOdds([{ rgb: [10, 20, 30], candidates: [] }])).toEqual([[]]);
  });
});

describe('colourMatch', () => {
  it('has three answers', () => {
    expect([0.95, 0.3, 0.02].map(colourMatch)).toEqual(['yes', 'maybe', 'no']);
  });
});
