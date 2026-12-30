"""Make labelled pictures of bricks, to train the camera model.

    pip install -r ml/render/requirements.txt        (Python 3.13)
    python ml/render/render.py <ldraw complete.zip> <output folder> --count 200

For each picture it drops bricks on a surface, lets them settle, and photographs them with
a random camera, light and surface. A second, flat picture in which every brick has its own
colour gives the exact box around the visible part of each brick. Parts from
data/other_parts.csv are mixed in without a box, so the model learns to ignore them. Last,
the picture gets the faults of a phone photo: blur, noise and JPEG damage.

For thousands of pictures, use run.py.

Writes NNNNNN.jpg, NNNNNN.json with that picture's boxes, and _annotations.coco.json with
all of them. Picture N has the same bricks and boxes for the same seed, whatever else is
rendered; its pixels can differ by an invisible amount. Pictures that exist already are
skipped, so a stopped run can go on. Keep the output out of Git.
"""

import argparse
import colorsys
import csv
import io
import json
import math
import re
import sys
import tempfile
import time
from pathlib import Path

import bpy  # must come before mathutils
import numpy as np
from mathutils import Euler, Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "scripts" / "research"))
from build_class_list import open_library, triangles  # noqa: E402  (reads the 3D models)

SIZE = 640  # pixels, square
UNIT = 0.04  # one LDraw unit in cm. The scene is in cm, because the physics is unstable at 0.01 m
MIN_VISIBLE = 0.3  # a brick showing less than this gets no box
MIN_PIXELS = 30
OTHER = -1  # the class of parts outside our list. They get no box

# LEGO's commonest solid colours, as Rebrickable gives them
COLOURS = """05131D 0055BF 237841 C91A09 F2CD37 FFFFFF A0A5A9 6C6E68 E4CD9E 582A12 FE8A18 4B9F4A 5A93DB BBE90B
36AEBF 0A3463 720E0F 184632 352100 958A73 FC97AC C870A0 AC78BA 3F3691 F8BB3D FFF03A ADC3C0 D09168""".split()
TRANSPARENT = "FCFCFC AEEFEC C91A09 F08F1C F5CD2F 0020A0 635F52 F8F184 84B68D DF6695 FF800D D9E4A7 A5A5CB".split()
METALLIC = "AA7F2E 898788 3E3C39 9CA3A8 A5A9B4 DBAC34".split()


def linear(hex_colour: str) -> tuple[float, float, float]:
    """Screen colour to the light values Blender works with."""
    v = [int(hex_colour[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


def warmth(kelvin: float) -> tuple[float, float, float]:
    """Rough colour of a lamp: 2700 is a warm bulb, 6500 is daylight."""
    t = (kelvin - 2700) / 3800
    return (1.0, 0.68 + 0.3 * t, 0.36 + 0.64 * t)


# --- materials --------------------------------------------------------------


def new_material(name: str):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    return m, nodes, links, out


def brick_material():
    """Shiny plastic in the object's own colour, with slightly rounded edges.

    An object colour with alpha 0 is transparent. The object's "metal" is 0 or 1.
    """
    m, nodes, links, out = new_material("brick")
    shader, info, bevel = (nodes.new(f"ShaderNode{n}") for n in ("BsdfPrincipled", "ObjectInfo", "Bevel"))
    bevel.samples = 4
    bevel.inputs["Radius"].default_value = 0.02
    rough = nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value, rough.inputs["To Max"].default_value = 0.12, 0.35
    links.new(info.outputs["Color"], shader.inputs["Base Color"])
    links.new(info.outputs["Random"], rough.inputs["Value"])
    links.new(rough.outputs["Result"], shader.inputs["Roughness"])
    links.new(bevel.outputs["Normal"], shader.inputs["Normal"])
    metal, clear, shine = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeMath"), nodes.new("ShaderNodeMath")
    metal.attribute_type, metal.attribute_name = "OBJECT", "metal"
    shine.operation, shine.inputs[1].default_value = "MULTIPLY", 0.6
    links.new(metal.outputs["Fac"], shine.inputs[0])
    links.new(shine.outputs[0], shader.inputs["Metallic"])
    clear.operation, clear.inputs[0].default_value = "SUBTRACT", 1
    links.new(info.outputs["Alpha"], clear.inputs[1])
    links.new(clear.outputs[0], shader.inputs["Transmission Weight"])
    # Light goes through a transparent brick and takes its colour. Without this its shadow is black
    path, is_shadow, tint, mix = (nodes.new(f"ShaderNode{n}") for n in ("LightPath", "Math", "BsdfTransparent", "MixShader"))
    is_shadow.operation = "MULTIPLY"
    links.new(path.outputs["Is Shadow Ray"], is_shadow.inputs[0])
    links.new(clear.outputs[0], is_shadow.inputs[1])
    links.new(info.outputs["Color"], tint.inputs["Color"])
    links.new(is_shadow.outputs[0], mix.inputs[0])
    links.new(shader.outputs["BSDF"], mix.inputs[1])
    links.new(tint.outputs["BSDF"], mix.inputs[2])
    links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m


def paint(o, rng: np.random.Generator) -> None:
    """Mostly solid colours, some transparent and some metallic."""
    kind = rng.choice(["solid", "transparent", "metallic"], p=[0.88, 0.08, 0.04])
    colours = {"solid": COLOURS, "transparent": TRANSPARENT, "metallic": METALLIC}[kind]
    colour = str(rng.choice(colours))
    o.color = (*linear(colour), 0 if kind == "transparent" else 1)
    o["metal"] = float(kind == "metallic")
    o["colour"], o["finish"] = colour, str(kind)  # for the label


def label_material():
    """No light or shadow: only the object's own colour, which holds its number."""
    m, nodes, links, out = new_material("label")
    info, light = nodes.new("ShaderNodeObjectInfo"), nodes.new("ShaderNodeEmission")
    links.new(info.outputs["Color"], light.inputs["Color"])
    links.new(light.outputs["Emission"], out.inputs["Surface"])
    return m


def floor_material(rng: np.random.Generator):
    """A plain sheet, wood, carpet or speckled stone, in random colours."""
    kind = rng.choice(["plain", "wood", "carpet", "stone"])
    m, nodes, links, out = new_material(f"floor {kind}")
    shader = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(shader.outputs["BSDF"], out.inputs["Surface"])
    if kind == "wood":
        hue, sat, val = rng.uniform(0.05, 0.1), rng.uniform(0.3, 0.7), rng.uniform(0.15, 0.7)
    else:
        hue, sat, val = rng.uniform(), rng.choice([0.03, 0.12, 0.45]) * rng.uniform(0.5, 1.2), rng.uniform(0.05, 0.85)
    shader.inputs["Roughness"].default_value = {"plain": rng.uniform(0.4, 0.9), "wood": rng.uniform(0.25, 0.6), "carpet": 1.0, "stone": rng.uniform(0.15, 0.6)}[kind]
    if kind == "plain":
        if rng.random() < 0.4:  # white card, as in the photo setup
            sat, val = rng.uniform(0, 0.06), rng.uniform(0.75, 0.9)
        shader.inputs["Base Color"].default_value = (*colorsys.hsv_to_rgb(hue, sat, val), 1)
        return m, kind
    place, mapping, noise, ramp = (nodes.new(f"ShaderNode{n}") for n in ("TexCoord", "Mapping", "TexNoise", "ValToRGB"))
    mapping.inputs["Rotation"].default_value = (0, 0, rng.uniform(0, 2 * math.pi))
    mapping.inputs["Location"].default_value = (*rng.uniform(-500, 500, 2), 0)
    mapping.inputs["Scale"].default_value = (0.07, 1.6, 1) if kind == "wood" else (1, 1, 1)
    noise.inputs["Scale"].default_value = {"wood": 1.5, "carpet": rng.uniform(4, 9), "stone": rng.uniform(1, 5)}[kind]
    noise.inputs["Detail"].default_value = 8
    contrast = {"wood": rng.uniform(0.12, 0.35), "carpet": 0.35, "stone": rng.uniform(0.15, 0.6)}[kind]
    for stop, position, shade in zip(ramp.color_ramp.elements, (0.3, 0.7), (1 - contrast, 1 + contrast), strict=True):
        stop.position, stop.color = position, (*colorsys.hsv_to_rgb(hue, sat, min(val * shade, 1)), 1)
    links.new(place.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    links.new(noise.outputs[0], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    if kind == "carpet":
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.8, 0.15
        links.new(noise.outputs[0], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return m, kind


# --- the scene ---------------------------------------------------------------


def load_part(file: str, material) -> bpy.types.Mesh:
    """A part as a Blender mesh: in cm, upright, with its centre at 0."""
    corners = triangles(file).reshape(-1, 3)[:, [0, 2, 1]] * [UNIT, UNIT, -UNIT]  # in LDraw, -Y is up
    corners -= (corners.min(0) + corners.max(0)) / 2
    points, index = np.unique(corners.round(4), axis=0, return_inverse=True)
    faces = [f for f in index.reshape(-1, 3).tolist() if len(set(f)) == 3]
    mesh = bpy.data.meshes.new(file)
    mesh.from_pydata(points.tolist(), [], faces)
    mesh.validate()
    mesh.materials.append(material)
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(35))
    return mesh


def add(name: str, data) -> bpy.types.Object:
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    return o


def rigid(objects: list, kind: str, shape: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.rigidbody.objects_add(type=kind)
    for o in objects:
        body = o.rigid_body
        body.collision_shape, body.friction, body.restitution = shape, 0.5, 0.1
        body.use_margin, body.collision_margin = True, 0.004


def settle(bricks: list, floor) -> None:
    """Let the bricks fall, then keep them where they stopped."""
    scene = bpy.context.scene
    bpy.ops.rigidbody.world_add()
    world = scene.rigidbody_world
    world.substeps_per_frame, world.solver_iterations = 20, 20
    world.point_cache.frame_start, world.point_cache.frame_end = 1, 60
    rigid([floor], "PASSIVE", "BOX")
    rigid(bricks, "ACTIVE", "CONVEX_HULL")
    for frame in range(1, 61):  # 2.5 seconds
        scene.frame_set(frame)
    seen = bpy.context.evaluated_depsgraph_get()
    rest = [o.evaluated_get(seen).matrix_world.copy() for o in bricks]
    bpy.ops.rigidbody.world_remove()
    scene.frame_set(1)
    for o, where in zip(bricks, rest, strict=True):
        o.matrix_world = where


def build(rng: np.random.Generator, meshes: dict, others: list, brick_count: tuple[int, int]) -> tuple[list, object, dict]:
    """Bricks on a floor, lamps and a camera. Returns the bricks, the camera and what was chosen."""
    scene = bpy.context.scene
    distance, tilt, angle = rng.uniform(20, 50), math.radians(rng.uniform(0, 30)), math.radians(rng.uniform(45, 62))
    view = 2 * distance * math.tan(angle / 2)  # cm of table in the picture
    layout = rng.choice(["one layer", "overlap"])

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -1), scale=(400, 400, 2))
    floor = bpy.context.object
    material, surface = floor_material(rng)
    floor.data.materials.append(material)

    bricks, n = [], int(rng.integers(brick_count[0], brick_count[1] + 1))
    share = rng.uniform(0, 0.45) if others else 0  # of parts outside our list: 6 to 47% in the test sets
    half = view * (0.55 if layout == "one layer" else 0.38)
    taken: list[tuple[float, float, float]] = []
    for i in range(n):
        kind = OTHER if rng.random() < share else int(rng.choice(list(meshes)))
        o = add(f"brick {i}", others[rng.integers(len(others))] if kind == OTHER else meshes[kind])
        o["class_id"] = kind
        reach = max(o.dimensions) / 2
        x, y = rng.uniform(-half, half, 2)
        if layout == "one layer":  # look for a free spot; if there is none, it may touch a neighbour
            for _ in range(60):
                if all(math.hypot(x - a, y - b) > reach + r for a, b, r in taken):
                    break
                x, y = rng.uniform(-half, half, 2)
            taken.append((x, y, reach))
        o.location = (x, y, reach + 0.3 if layout == "one layer" else 2 + 0.22 * i)
        o.rotation_euler = Euler(rng.uniform(0, 2 * math.pi, 3))
        if rng.random() < 0.6:  # more often the right way up, as when people spread a pile
            o.rotation_euler = Euler((*rng.uniform(-0.5, 0.5, 2), rng.uniform(0, 2 * math.pi)))
        paint(o, rng)
        bricks.append(o)
    settle(bricks, floor)

    # Each light's share of the total, then scaled so that white comes out between dim and just below washed out
    lamps = [(rng.uniform(80, 200), math.radians(rng.uniform(25, 85)), rng.uniform(0, 2 * math.pi)) for _ in range(rng.integers(1, 4))]
    shares = np.array([rng.uniform(0.1, 0.5), *rng.uniform(0.3, 1, len(lamps))])
    ambient, *strengths = shares / shares.sum() * rng.uniform(0.45, 0.95)
    sky = scene.world.node_tree.nodes["Background"].inputs
    sky["Color"].default_value, sky["Strength"].default_value = (*warmth(rng.uniform(3500, 6500)), 1), ambient
    for (away, up, around), strength in zip(lamps, strengths, strict=True):
        lamp = add("lamp", bpy.data.lights.new("lamp", "AREA"))
        lamp.location = away * Vector((math.cos(up) * math.cos(around), math.cos(up) * math.sin(around), math.sin(up)))
        lamp.rotation_euler = (-lamp.location).to_track_quat("-Z", "Y").to_euler()
        lamp.data.size = rng.uniform(5, 80)  # small lamps give hard shadows
        lamp.data.energy = strength / math.sin(up) * (math.pi * away) ** 2
        lamp.data.color = warmth(rng.uniform(2700, 6500))

    camera = add("camera", bpy.data.cameras.new("camera"))
    camera.data.angle, camera.data.clip_end = angle, 1000
    around, roll = rng.uniform(0, 2 * math.pi, 2)
    aim = Vector((*rng.uniform(-0.05, 0.05, 2) * view, 0))
    camera.location = aim + distance * Vector((math.sin(tilt) * math.cos(around), math.sin(tilt) * math.sin(around), math.cos(tilt)))
    look = (aim - camera.location).to_track_quat("-Z", "Y").to_matrix().to_4x4()
    camera.matrix_world = Matrix.Translation(camera.location) @ look @ Matrix.Rotation(roll, 4, "Z")
    scene.camera = camera
    bpy.context.view_layer.update()
    return bricks, camera, {"layout": str(layout), "surface": str(surface), "others": sum(o["class_id"] == OTHER for o in bricks), "distance_cm": round(distance, 1), "tilt_deg": round(math.degrees(tilt), 1)}


def clear() -> None:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for kind in (bpy.data.lights, bpy.data.cameras):
        for item in list(kind):
            kind.remove(item)
    for m in [m for m in bpy.data.meshes if m.name.startswith("Cube")]:
        bpy.data.meshes.remove(m)
    for m in [m for m in bpy.data.materials if m.name.startswith("floor")]:
        bpy.data.materials.remove(m)


# --- pictures and boxes ------------------------------------------------------


def set_up() -> str:
    """An empty scene, rendered on the NVIDIA card if there is one."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    scene.gravity = (0, 0, -981)  # cm per second squared
    scene.render.engine = "CYCLES"
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.dither_intensity = 0
    scene.render.use_persistent_data = True  # keep what didn't change for the label picture
    settings = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA"):
        try:
            settings.compute_device_type = backend
        except TypeError:
            continue
        settings.refresh_devices()
        cards = [d for d in settings.devices if d.type == backend]
        if cards:
            for d in settings.devices:
                d.use = d.type == backend
            scene.cycles.device = "GPU"
            scene.cycles.denoising_use_gpu = True  # on the processor it takes longer than the picture itself
            return f"{cards[0].name} ({backend})"
    return "processor (slow)"


def shoot(path: Path, samples: int, view_transform: str, override=None) -> None:
    scene, cycles = bpy.context.scene, bpy.context.scene.cycles
    photo = override is None
    cycles.samples, cycles.use_denoising, cycles.use_adaptive_sampling = samples, photo, photo
    cycles.max_bounces = 6 if photo else 0
    cycles.pixel_filter_type = "BLACKMAN_HARRIS" if photo else "BOX"
    cycles.filter_width = 1.5 if photo else 0.01
    scene.view_settings.view_transform = view_transform
    bpy.context.view_layer.material_override = override
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.material_override = None


def phone_photo(rng: np.random.Generator, picture: Image.Image) -> tuple[bytes, dict]:
    """The picture as a JPEG with a phone's faults. Nothing moves, so the boxes stay right."""
    v = np.asarray(picture, np.float32) / 255
    v = v * rng.uniform(0.85, 1.12) * rng.uniform(0.94, 1.06, 3)  # exposure and white balance
    v = (v - 0.5) * rng.uniform(0.9, 1.15) + 0.5
    ys, xs = np.mgrid[-1 : 1 : SIZE * 1j, -1 : 1 : SIZE * 1j]
    v *= (1 - rng.uniform(0, 0.2) * (xs**2 + ys**2) / 2)[:, :, None]  # darker corners
    picture = Image.fromarray((v.clip(0, 1) * 255).astype(np.uint8))

    blur = str(rng.choice(["none", "focus", "motion"], p=[0.5, 0.35, 0.15]))
    if blur == "focus":
        picture = picture.filter(ImageFilter.GaussianBlur(rng.uniform(0.4, 1.3)))
    elif blur == "motion":  # the average of the picture along a short line
        length, way = rng.uniform(1.5, 5), rng.uniform(0, math.pi)
        steps = [(s * length * math.cos(way), s * length * math.sin(way)) for s in np.linspace(-0.5, 0.5, 7)]
        moved = [np.asarray(picture.transform(picture.size, Image.AFFINE, (1, 0, x, 0, 1, y), Image.BILINEAR), np.float32) for x, y in steps]
        whole = np.mean(moved, 0).astype(np.uint8)
        whole[:3], whole[-3:], whole[:, :3], whole[:, -3:] = (np.asarray(picture)[s] for s in np.s_[:3, -3:, (slice(None), slice(3)), (slice(None), slice(-3, None))])
        picture = Image.fromarray(whole)

    noise = rng.uniform(0, 8) if rng.random() < 0.6 else 0.0
    if noise:  # stronger in the dark parts, and partly the same in the three colours
        v = np.asarray(picture, np.float32)
        grain = 0.8 * rng.standard_normal((SIZE, SIZE, 1)) + 0.5 * rng.standard_normal((SIZE, SIZE, 3))
        picture = Image.fromarray((v + grain * noise * (1.2 - v / 255)).clip(0, 255).astype(np.uint8))
    if rng.random() < 0.3:  # phones sharpen their photos
        picture = picture.filter(ImageFilter.UnsharpMask(1.2, int(rng.integers(40, 130)), 2))
    quality, file = int(rng.integers(45, 96)), io.BytesIO()
    picture.save(file, "JPEG", quality=quality)
    return file.getvalue(), {"blur": blur, "noise": round(noise, 1), "jpeg": quality}


def outline_area(o, camera) -> int:
    """Pixels the brick would cover with nothing in front of it, inside the picture or not."""
    points = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get("co", points)
    to_camera = np.array(camera.matrix_world.inverted() @ o.matrix_world)
    p = points.reshape(-1, 3) @ to_camera[:3, :3].T + to_camera[:3, 3]
    xy = p[:, :2] / -p[:, 2:] * (SIZE / 2 / math.tan(camera.data.angle / 2)) * (1, -1)
    xy -= xy.min(0) - 1
    w, h = (int(v) + 3 for v in xy.max(0))
    mask = Image.new("1", (w, h))
    pen = ImageDraw.Draw(mask)
    for face in o.data.polygons:
        pen.polygon([tuple(xy[i]) for i in face.vertices], fill=1)
    return int(np.count_nonzero(np.asarray(mask)))


def find_boxes(labels: np.ndarray, bricks: list, camera) -> list[dict]:
    boxes = []
    for i, o in enumerate(bricks, 1):
        if o["class_id"] == OTHER:
            continue
        ys, xs = np.nonzero(labels == i)
        if len(xs) < MIN_PIXELS:
            continue
        visible = min(len(xs) / outline_area(o, camera), 1)
        if visible < MIN_VISIBLE:
            continue
        x, y = int(xs.min()), int(ys.min())
        w, h = int(xs.max()) - x + 1, int(ys.max()) - y + 1
        boxes.append({"category_id": o["class_id"], "bbox": [x, y, w, h], "area": len(xs), "iscrowd": 0, "visible": round(visible, 2), "colour": o["colour"], "finish": o["finish"]})
    return boxes


def write_coco(out: Path, classes: list[dict]) -> dict:
    images, annotations = [], []
    for path in sorted(p for p in (out / "labels").glob("*.json") if re.fullmatch(r"\d{6}\.json", p.name)):
        one = json.loads(path.read_text())
        images.append(one["image"])
        for box in one["boxes"]:
            annotations.append({"id": len(annotations) + 1, "image_id": one["image"]["id"], **box})
    coco = {
        "info": {"description": "BrickFinder renders. Bricks from the LDraw Parts Library (ldraw.org), CC BY 4.0."},
        "images": images,
        "annotations": annotations,
        "categories": [{"id": int(c["class_id"]), "name": c["part_num"], "supercategory": "brick"} for c in classes],
    }
    (out / "_annotations.coco.json").write_text(json.dumps(coco))
    return coco


def main() -> None:
    ask = argparse.ArgumentParser(description="Make labelled pictures of bricks.")
    ask.add_argument("library", help="LDraw's complete.zip")
    ask.add_argument("out", type=Path, help="folder for the pictures")
    ask.add_argument("--count", type=int, default=200)
    ask.add_argument("--start", type=int, default=0, help="number of the first picture")
    ask.add_argument("--seed", type=int, default=1)
    ask.add_argument("--all-classes", action="store_true", help="all 50 shapes, not only the 10 pilot ones")
    ask.add_argument("--no-others", action="store_true", help="leave out the parts that aren't in our list")
    ask.add_argument("--no-list", action="store_true", help="don't write _annotations.coco.json; run.py does that at the end")
    ask.add_argument("--bricks", type=int, nargs=2, default=(30, 80), metavar=("MIN", "MAX"))
    ask.add_argument("--samples", type=int, default=32, help="more is cleaner and slower")
    a = ask.parse_args()

    with open(ROOT / "data" / "classes.csv", encoding="utf-8") as f:
        classes = [c for c in csv.DictReader(f) if a.all_classes or c["pilot"] == "yes"]
    with open(ROOT / "data" / "other_parts.csv", encoding="utf-8") as f:
        other_files = [] if a.no_others else [p["ldraw_file"] for p in csv.DictReader(f)]
    labels = a.out / "labels"  # a folder of their own: FAT32 drives allow about 32,000 of these files per folder
    labels.mkdir(parents=True, exist_ok=True)
    print("Rendering on:", set_up(), flush=True)
    open_library(a.library)
    brick, label = brick_material(), label_material()
    meshes = {int(c["class_id"]): load_part(c["ldraw_file"], brick) for c in classes}
    others = [load_part(file, brick) for file in other_files]

    began, made = time.time(), 0
    with tempfile.TemporaryDirectory() as temp:
        flat = Path(temp) / "labels.png"
        photo = Path(temp) / "photo.png"
        for n in range(a.start, a.start + a.count):
            name = f"{n:06d}"
            if (labels / f"{name}.json").exists():
                continue
            rng = np.random.default_rng([a.seed, n])
            bricks, camera, scene = build(rng, meshes, others, a.bricks)
            bpy.context.scene.cycles.seed = n
            shoot(photo, a.samples, "Standard")
            for o in bpy.data.objects:
                o.color = (0, 0, 0, 1)
            for i, o in enumerate(bricks, 1):
                o.color = (i / 255, 0, 0, 1)
            shoot(flat, 1, "Raw", label)
            boxes = find_boxes(np.asarray(Image.open(flat).convert("RGB"))[:, :, 0], bricks, camera)
            jpeg, faults = phone_photo(np.random.default_rng([a.seed, n, 1]), Image.open(photo).convert("RGB"))
            (a.out / f"{name}.jpg").write_bytes(jpeg)
            image = {"id": n, "file_name": f"{name}.jpg", "width": SIZE, "height": SIZE, **scene, **faults}
            unfinished = labels / f"{name}.tmp"  # so that stopping never leaves half a file
            unfinished.write_text(json.dumps({"image": image, "boxes": boxes}))
            unfinished.replace(labels / f"{name}.json")
            clear()
            made += 1
            if made % 10 == 0 or made == 1:
                print(f"{made} pictures, {(time.time() - began) / made:.1f} s each", flush=True)

    if a.no_list:
        return
    coco = write_coco(a.out, classes)
    print(f"{len(coco['images'])} pictures and {len(coco['annotations'])} boxes in {a.out}")
    for c in classes:
        print(f"  {c['name']}: {sum(b['category_id'] == int(c['class_id']) for b in coco['annotations'])} boxes")


if __name__ == "__main__":
    main()
