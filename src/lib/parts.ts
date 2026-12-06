// Turns Rebrickable's raw set + parts rows into the manifest the checklist uses.
// Pure functions, no React Native imports, so scripts can test it under plain Node.

/** The fields we read from GET /lego/sets/{set_num}/ */
export type RawSet = {
  set_num: string;
  name: string;
  year: number;
  num_parts: number;
  set_img_url: string | null;
};

/** The fields we read from one row of GET /lego/sets/{set_num}/parts/ */
export type RawPartRow = {
  id: number;
  quantity: number;
  is_spare: boolean;
  element_id: string | null;
  part: {
    part_num: string;
    name: string;
    part_cat_id: number;
    part_img_url: string | null;
  };
  color: {
    id: number;
    name: string;
    rgb: string;
    is_trans: boolean;
  };
};

export type PartColor = {
  id: number;
  name: string;
  /** "#RRGGBB" */
  hex: string;
  isTrans: boolean;
};

/** One line of the checklist: one part in one colour. */
export type PartLine = {
  /** Stable id for this line within a set: "<part_num>:<color_id>". */
  key: string;
  partNum: string;
  name: string;
  categoryId: number;
  color: PartColor;
  /** How many the build needs (spares not counted). */
  quantity: number;
  /** Extra pieces LEGO packs in as spares. */
  spares: number;
  imageUrl: string | null;
  elementId: string | null;
};

export type SetManifest = {
  setNum: string;
  name: string;
  year: number;
  imageUrl: string | null;
  /** Lines sorted by colour name, then part name. */
  parts: PartLine[];
  /** Pieces needed for the build, the sum of every line's quantity. */
  totalPieces: number;
  colorCount: number;
  fetchedAt: string;
};

/** Accepts "31058", "31058-1", " 31058 - 2 " and returns Rebrickable's "31058-1" form, or null. */
export function normalizeSetNum(input: string): string | null {
  const s = input.trim().replace(/\s+/g, '');
  const m = /^([0-9A-Za-z]{3,10})(?:-(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return `${m[1]}-${m[2] ?? '1'}`;
}

function toLine(row: RawPartRow): PartLine {
  return {
    key: `${row.part.part_num}:${row.color.id}`,
    partNum: row.part.part_num,
    name: row.part.name,
    categoryId: row.part.part_cat_id,
    color: {
      id: row.color.id,
      name: row.color.name,
      hex: `#${row.color.rgb.toUpperCase()}`,
      isTrans: row.color.is_trans,
    },
    quantity: 0,
    spares: 0,
    imageUrl: row.part.part_img_url,
    elementId: row.element_id,
  };
}

/**
 * Merges rows of the same part in the same colour (Rebrickable lists spares,
 * and sometimes minifig parts, as separate rows) into one checklist line.
 */
export function parseManifest(set: RawSet, rows: RawPartRow[], now = new Date()): SetManifest {
  const lines = new Map<string, PartLine>();
  for (const row of rows) {
    const key = `${row.part.part_num}:${row.color.id}`;
    let line = lines.get(key);
    if (!line) {
      line = toLine(row);
      lines.set(key, line);
    }
    if (row.is_spare) line.spares += row.quantity;
    else line.quantity += row.quantity;
    line.imageUrl ??= row.part.part_img_url;
    line.elementId ??= row.element_id;
  }

  // A line that only exists as a spare is not needed for the build.
  const parts = [...lines.values()]
    .filter((l) => l.quantity > 0)
    .sort((a, b) => a.color.name.localeCompare(b.color.name) || a.name.localeCompare(b.name));

  return {
    setNum: set.set_num,
    name: set.name,
    year: set.year,
    imageUrl: set.set_img_url,
    parts,
    totalPieces: parts.reduce((n, l) => n + l.quantity, 0),
    colorCount: new Set(parts.map((l) => l.color.id)).size,
    fetchedAt: now.toISOString(),
  };
}
