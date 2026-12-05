import csv, gzip, sys, collections

D = sys.argv[1]
def rows(name):
    with gzip.open(f"{D}/{name}.csv.gz", "rt", encoding="utf-8") as f:
        yield from csv.DictReader(f)

themes = {r["id"]: r for r in rows("themes")}
def root_theme(tid):
    while themes[tid]["parent_id"]:
        tid = themes[tid]["parent_id"]
    return themes[tid]["name"]

sets = {r["set_num"]: r for r in rows("sets")}
parts = {r["part_num"]: r for r in rows("parts")}
cats = {r["id"]: r["name"] for r in rows("part_categories")}
colors = {r["id"]: r["name"] for r in rows("colors")}

# latest inventory version per set
inv = {}
for r in rows("inventories"):
    s = r["set_num"]
    if s in sets and (s not in inv or int(r["version"]) > int(inv[s][1])):
        inv[s] = (r["id"], r["version"])
inv_to_set = {v[0]: k for k, v in inv.items()}

YEARS = range(2022, 2027)
EXCL_CATS = {"Minifig", "Sticker", "Stickers", "Minifig Accessories", "Minifig Heads", "Minifig Upper Body",
             "Minifig Lower Body", "Minifig Headwear", "Minifig Headwear Accessories", "Minifig Shields, Weapons & Tools",
             "Non-LEGO", "Bricks Printed", "Plates Printed", "Tiles Printed", "Bricks Sloped Printed", "Clikits",
             "Large Buildable Figures", "Duplo, Quatro and Primo", "Belville, Scala and Fabuland", "Electronics",
             "Pneumatics", "Power Functions, Mindstorms & Electric"}
def bad_cat(p):
    c = cats.get(parts.get(p, {}).get("part_cat_id", ""), "")
    return any(c.startswith(x) for x in EXCL_CATS) or "Minifig" in c or "Sticker" in c or "Printed" in c

set_parts = collections.defaultdict(list)  # set -> [(part, color, qty)]
for r in rows("inventory_parts"):
    s = inv_to_set.get(r["inventory_id"])
    if not s or r["is_spare"] in ("True", "t", "true"):
        continue
    if int(sets[s]["year"]) not in YEARS:
        continue
    set_parts[s].append((r["part_num"], r["color_id"], int(r["quantity"])))

# Top parts (shape only) by number of recent sets containing them
part_sets = collections.Counter()
part_qty = collections.Counter()
for s, lst in set_parts.items():
    seen = set()
    for p, c, q in lst:
        if bad_cat(p):
            continue
        part_qty[p] += q
        if p not in seen:
            part_sets[p] += 1; seen.add(p)

top = [p for p, _ in part_sets.most_common(50)]
print(f"recent sets with inventories: {len(set_parts)}")
print("\nTOP 50 PARTS (by # of 2022-2026 sets containing)")
for i, p in enumerate(top, 1):
    print(f"{i:2} | {p} | {parts[p]['name']} | {cats.get(parts[p]['part_cat_id'],'')} | sets={part_sets[p]} | qty={part_qty[p]}")
topset = set(top)

# Candidate test sets
MAIN = {"Creator", "City", "Classic", "Friends", "Technic"}
cands = []
for s, lst in set_parts.items():
    rt = root_theme(sets[s]["theme_id"])
    if rt not in MAIN:
        continue
    total = sum(q for p, c, q in lst)
    if total < 80:
        continue
    cov = sum(q for p, c, q in lst if p in topset) / total
    ncol = len({c for p, c, q in lst})
    nuniq = len({(p, c) for p, c, q in lst})
    cands.append((s, sets[s]["name"], rt, int(sets[s]["year"]), total, cov, ncol, nuniq))

for lo, hi, label in [(100, 250, "SMALL"), (350, 700, "MEDIUM"), (800, 1600, "LARGE")]:
    print(f"\n{label} {lo}-{hi} (sorted by top-50 coverage)")
    sel = sorted([c for c in cands if lo <= c[4] <= hi and c[2] != "Technic"], key=lambda c: -c[5])[:12]
    for c in sel:
        print(f"{c[0]} | {c[1]} | {c[2]} | {c[3]} | pcs={c[4]} | top50cov={c[5]:.0%} | colors={c[6]} | uniq={c[7]}")
