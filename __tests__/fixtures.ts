import type { RawPartRow, RawSet } from '@/lib/parts';

export const rawSet: RawSet = {
  set_num: '42678-1',
  name: 'Pet Accessories Van',
  year: 2026,
  num_parts: 6,
  set_img_url: 'https://img.example/set.jpg',
};

export function row(
  partNum: string,
  colorId: number,
  quantity: number,
  isSpare = false,
  overrides: Partial<RawPartRow['part']> = {},
): RawPartRow {
  return {
    id: Math.floor(Math.random() * 1e6),
    quantity,
    is_spare: isSpare,
    element_id: `${partNum}${colorId}`,
    part: {
      part_num: partNum,
      name: `Part ${partNum}`,
      part_cat_id: 14,
      part_img_url: `https://img.example/${partNum}.png`,
      ...overrides,
    },
    color: { id: colorId, name: colorId === 4 ? 'Red' : 'Blue', rgb: colorId === 4 ? 'c91a09' : '0055bf', is_trans: false },
  };
}

/** A minimal fetch Response stand-in. */
export function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => headers[k] ?? null },
    json: async () => JSON.parse(text),
    text: async () => text,
  } as unknown as Response;
}
