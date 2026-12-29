"""Pack BodyParts3D meshes into one binary per muscle group. Usage: pack.py <model-src-dir> <out-dir>"""
import collections, csv, json, os, re, struct, sys

SRC, OUT = sys.argv[1], sys.argv[2]
OBJ = os.path.join(SRC, "model", "isa_BP3D_4.0_obj_99")
GROUPS = {
    "chest": r"pectoralis major", "shoulders": r"deltoid", "triceps": r"triceps brachii",
    "biceps": r"biceps brachii|(^|left |right )brachialis$",
    "forearms": r"brachioradialis|flexor carpi|extensor carpi|flexor digitorum superficialis|pronator teres|palmaris longus|(^|left |right )extensor digitorum$",
    "abdominals": r"rectus abdominis|external oblique", "traps": r"trapezius", "lats": r"latissimus dorsi",
    "middle_back": r"rhomboid|teres major|infraspinatus",
    "lower_back": r"iliocostalis|longissimus|(^|left |right )spinalis",
    "glutes": r"gluteus maximus|gluteus medius", "quadriceps": r"rectus femoris|vastus",
    "hamstrings": r"biceps femoris|semitendinosus|semimembranosus",
    "adductors": r"adductor (longus|brevis|magnus)|gracilis|pectineus", "calves": r"gastrocnemius|soleus",
}

def rows(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as fh:
        reader = csv.reader(fh, delimiter="\t")
        next(reader)
        return [r for r in reader if r]

kids = collections.defaultdict(set)
for parent, _, child, _ in rows("isa_inclusion_relation_list.txt"):
    kids[parent].add(child)

def descendants(root):
    seen, stack = set(), [root]
    while stack:
        node = stack.pop()
        if node not in seen:
            seen.add(node)
            stack.extend(kids[node])
    return seen

elements, names = collections.defaultdict(set), {}
for concept, name, fj in rows("isa_element_parts.txt"):
    elements[concept].add(fj)
    names[concept] = name
have = {f[:-4] for f in os.listdir(OBJ)}

def files(concepts):
    return sorted({f for c in concepts for f in elements.get(c, ()) if f in have})

owner = {}
for group, pattern in GROUPS.items():
    concepts = [c for c, n in names.items() if re.search(pattern, n) and not re.search(r"artery|nerve|vein|tendon", n)]
    for f in files(concepts):
        owner.setdefault(f, group)
cats = collections.defaultdict(list)
for f, group in owner.items():
    cats[group].append(f)
for f in files(descendants("FMA5022")):  # muscle organ
    if f not in owner:
        cats["muscle_other"].append(f)
for f in files(descendants("FMA5018")):  # bone organ
    if f not in owner:
        cats["bone"].append(f)

os.makedirs(OUT, exist_ok=True)
for cat, parts in cats.items():
    pos, idx = [], []
    for part in parts:
        base = len(pos) // 3
        with open(os.path.join(OBJ, part + ".obj")) as fh:
            for line in fh:
                if line.startswith("v "):
                    pos += [float(v) for v in line.split()[1:4]]
                elif line.startswith("f "):
                    face = [int(t.split("/")[0]) for t in line.split()[1:]]
                    for k in range(1, len(face) - 1):
                        idx += [base + face[0] - 1, base + face[k] - 1, base + face[k + 1] - 1]
    with open(os.path.join(OUT, cat + ".bin"), "wb") as fh:
        fh.write(struct.pack("<II", len(pos) // 3, len(idx)))
        fh.write(struct.pack(f"<{len(pos)}f", *pos))
        fh.write(struct.pack(f"<{len(idx)}I", *idx))
    print(f"{cat:13s} files={len(parts):3d} tris={len(idx) // 3}")
with open(os.path.join(OUT, "cats.json"), "w") as fh:
    json.dump(sorted(cats), fh)
