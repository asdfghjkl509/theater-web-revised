"""Export the final art-shop scene to a web-ready GLB plus seat/camera data.

Run:
  "D:/program/blender/blender.exe" -b "<blend>" -P tools/export_shop.py

Writes into theater-web/public/assets/shop/:
  art-shop.glb   geometry merged per material, Draco compressed
  seats.json     106 seats with eye cameras, in three.js Y-up space
"""
import bpy, bmesh, json, math, sys, time
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "public/assets/shop"
OUT.mkdir(parents=True, exist_ok=True)
M = "[[EXPORT]]"          # unique marker so we can grep past Blender's noise
t0 = time.time()


def log(*a):
    print(M, *a)
    sys.stdout.flush()


# three.js is Y-up; Blender is Z-up.  (x, y, z)_blender -> (x, z, -y)_three
def to3(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


# ────────────────────────────────────────────────────────────────
# 1. Seat + camera data.  Collect BEFORE we start destroying the scene.
# ────────────────────────────────────────────────────────────────
SEAT_RE = ("A-", "B-", "C-")
seat_empties = {
    o.name: o for o in bpy.data.objects
    if o.type == "EMPTY" and o.name[:2] in SEAT_RE and o.name.count("-") == 2
}
cams = {o.name: o for o in bpy.data.objects if o.type == "CAMERA"}

# Per-seat eye cameras are named "<prefix> <seat id>" (the prefix is 席位 in the
# current scene).  Match on the seat id itself so a renamed prefix cannot break
# the export silently.
seat_cam = {}
for cname, cobj in cams.items():
    tail = cname.rsplit(" ", 1)[-1]
    if tail in seat_empties:
        seat_cam[tail] = cobj
log("seat empties", len(seat_empties), "cameras", len(cams), "seat cameras", len(seat_cam))


def cam_view(cam, dist=6.0):
    """Position/target/fov for a Blender camera, in three space.

    sensor_fit AUTO with sensor_width 36mm means `lens` gives the HORIZONTAL fov
    for a landscape render.  three.js wants vertical fov, so convert assuming the
    16:9 framing these reference renders were composed at.  `hfov` is kept so a
    narrow viewport can fit horizontally instead and preserve the composition.
    """
    mw = cam.matrix_world
    pos = mw.translation
    fwd = (mw.to_quaternion() @ Vector((0, 0, -1))).normalized()  # Blender cams look down local -Z
    tgt = pos + fwd * dist
    sensor = cam.data.sensor_width or 36.0
    hfov = 2 * math.atan(sensor / (2 * cam.data.lens))
    vfov = 2 * math.atan(math.tan(hfov / 2) * (9 / 16))
    return {
        "position": to3(pos),
        "target": to3(tgt),
        "fov": round(math.degrees(vfov), 3),
        "hfov": round(math.degrees(hfov), 3),
    }


def seat_surfaces(emp):
    """Seat and back collision boxes in the chair's local coordinates."""
    inverse = emp.matrix_world.inverted()
    result = {}
    for child in emp.children:
        if child.type != "MESH":
            continue
        if "坐垫" in child.name:
            part = "cushion"
        elif "软包椅背" in child.name or "软包靠背" in child.name:
            part = "back"
        else:
            continue
        points = [inverse @ child.matrix_world @ Vector(v) for v in child.bound_box]
        lo = [min(v[i] for v in points) for i in range(3)]
        hi = [max(v[i] for v in points) for i in range(3)]
        result[part] = {
            "center": to3(Vector([(a + b) / 2 for a, b in zip(lo, hi)])),
            "size": [round(hi[i] - lo[i], 4) for i in (0, 2, 1)],
        }
    return result


seats = []
missing_cam = []
for name, emp in seat_empties.items():
    zone, row, num = name.split("-")
    cam = seat_cam.get(name)
    if cam is None:
        missing_cam.append(name)
        continue
    eye = cam_view(cam)
    # The seat back is on local +Y, so the chair faces local -Y.
    fx, _, fz = to3(emp.matrix_world.to_quaternion() @ Vector((0, -1, 0)))
    L = math.hypot(fx, fz) or 1.0
    seats.append({
        "id": name,
        "zone": zone,
        "row": int(row),
        "number": int(num),
        "position": to3(emp.matrix_world.translation),
        "forward": [round(fx / L, 4), 0.0, round(fz / L, 4)],
        "heading": round(math.atan2(fx / L, -(fz / L)), 4),  # 0 = facing -Z in three space
        "eye": eye,
        "surfaces": seat_surfaces(emp),
    })

seats.sort(key=lambda s: (s["zone"], s["row"], s["number"]))
by_zone = {}
for s in seats:
    by_zone[s["zone"]] = by_zone.get(s["zone"], 0) + 1
log("seats", len(seats), "per zone", by_zone, "missing cameras", missing_cam)

# ── 灯光 ────────────────────────────────────────────────────────
# The env probe alone flattens the scene (IBL is averaged light).  Export the
# authored rig so the realtime view can rebuild the warm pendants and the
# blue/warm cross-light on the comic wall, which is what gives the Cycles
# renders their shape.
lights = []
for o in bpy.data.objects:
    if o.type != "LIGHT":
        continue
    L = o.data
    mw = o.matrix_world
    d = {
        "name": o.name,
        "kind": L.type,  # POINT | SPOT | AREA | SUN
        "position": to3(mw.translation),
        "color": [round(c, 4) for c in L.color],
        "energy": round(L.energy, 2),
    }
    # Lights point down their local -Z in Blender, same as cameras.
    fwd = (mw.to_quaternion() @ Vector((0, 0, -1))).normalized()
    tgt = mw.translation + fwd * 4.0
    d["target"] = to3(tgt)
    if L.type == "SPOT":
        d["angle"] = round(L.spot_size / 2, 4)
        d["penumbra"] = round(L.spot_blend, 4)
    if L.type == "AREA":
        d["size"] = [round(L.size, 3), round(getattr(L, "size_y", L.size), 3)]
    lights.append(d)
log("lights", len(lights), {k: sum(1 for l in lights if l["kind"] == k)
                            for k in {l["kind"] for l in lights}})

seat_cam_names = {c.name for c in seat_cam.values()}
ref_cams = [
    {"name": n, **cam_view(c, 8.0)}
    for n, c in sorted(cams.items()) if n not in seat_cam_names
]
log("reference cameras", len(ref_cams), [c["name"] for c in ref_cams][:4])

# Stage centre from the raised wooden platform collection.
stage_centre = None
deck_box = None
stage_src = "collection 03 bounds"
coll = bpy.data.collections.get("03 主台·开放横格·转角踏步·抽屉")
if coll:
    mn = Vector((1e9,) * 3)
    mx = Vector((-1e9,) * 3)
    for o in coll.objects:
        if o.type != "MESH":
            continue
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector((min(mn[i], w[i]) for i in range(3)))
            mx = Vector((max(mx[i], w[i]) for i in range(3)))
    if mn[0] < 1e8:
        stage_centre = (mn + mx) / 2
        stage_centre[2] = mx[2]  # sit the focus on the deck surface, not inside it
        _p, _q = to3(mn), to3(mx)
        deck_box = {
            "min": [min(_p[i], _q[i]) for i in range(3)],
            "max": [max(_p[i], _q[i]) for i in range(3)],
        }
        log("deck box", deck_box)
if stage_centre is None:
    stage_src = "centroid of seat eye targets"
    acc = Vector((0, 0, 0))
    for s in seats:
        acc += Vector((s["eye"]["target"][0], -s["eye"]["target"][2], s["eye"]["target"][1]))
    stage_centre = acc / max(1, len(seats))
log("stage centre", [round(v, 3) for v in stage_centre], "via", stage_src)
# Cross-check: where are all 106 seats actually looking?  If the deck bounds and
# the gaze centroid disagree badly, the deck guess is the suspect one.
if seats:
    acc = Vector((0, 0, 0))
    for s in seats:
        acc += Vector((s["eye"]["target"][0], -s["eye"]["target"][2], s["eye"]["target"][1]))
    gaze = acc / len(seats)
    log("gaze centroid", [round(v, 3) for v in gaze],
        "delta", round((gaze - stage_centre).length, 3), "m")

# Move the long platform as an assembly. The wall-side infill bridges its
# stepped rear outline to the straight paper wall without moving the papers.
paper_collection = next(c for c in bpy.data.collections if c.name.startswith("02 "))
platform = [o for o in paper_collection.objects if o.type == "MESH" and not o.name.startswith("叠贴纸片")]
for obj in platform:
    matrix = obj.matrix_world.copy()
    matrix.translation.y -= 0.39
    obj.matrix_world = matrix
bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.117, -3.965, 0.1185))
infill = bpy.context.object
infill.name = "漫画墙平台靠墙收边"
infill.dimensions = (14.418, 0.445, 0.237)
infill.data.materials.append(bpy.data.materials["漫画墙平台旧黑褐饰边"])
bpy.context.view_layer.update()
log("paper-wall platform moved", len(platform), "meshes; rear edge reaches y=-4.1875")

# Scene bounds over mesh geometry.
mn = Vector((1e9,) * 3)
mx = Vector((-1e9,) * 3)
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        mn = Vector((min(mn[i], w[i]) for i in range(3)))
        mx = Vector((max(mx[i], w[i]) for i in range(3)))

# Negating Y on the way to three space flips that axis, so re-sort the corners
# or the consumer gets a min that is larger than the max on Z.
_a, _b = to3(mn), to3(mx)
data = {
    "bounds": {
        "min": [min(_a[i], _b[i]) for i in range(3)],
        "max": [max(_a[i], _b[i]) for i in range(3)],
    },
    "stage": {"center": to3(stage_centre), "source": stage_src, "deck": deck_box},
    "seats": seats,
    "cameras": ref_cams,
    "lights": lights,
}
(OUT / "seats.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
log("wrote seats.json", (OUT / "seats.json").stat().st_size, "bytes")

# ────────────────────────────────────────────────────────────────
# 2. Strip what the web scene does not need.
# ────────────────────────────────────────────────────────────────
bpy.ops.object.select_all(action="DESELECT")
doomed = [o for o in bpy.data.objects if o.type in {"CAMERA", "LIGHT"}]
coll9 = bpy.data.collections.get("09 对照相机与逐座视线")
if coll9:
    doomed += [o for o in coll9.objects]
# Close-up trim is nearly coplanar with the upholstery and deck. After mesh
# merging and compression it flickers against the surfaces in the web model.
# The web finish renders seams in the texture, at the correct texel scale.
doomed += [o for o in bpy.data.objects if o.type == "MESH" and (
    o.name.startswith("台面窄直拼缝") or
    (len(o.data.materials) == 1 and o.data.materials[0] and
     o.data.materials[0].name == "座椅缝线")
)]
for o in set(doomed):
    bpy.data.objects.remove(o, do_unlink=True)
log("removed cameras/lights/collection-09 ->", len(bpy.data.objects), "objects left")

# Curves to mesh.
for o in [o for o in bpy.data.objects if o.type == "CURVE"]:
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
if bpy.context.selected_objects:
    bpy.ops.object.convert(target="MESH")
log("curves converted ->", sum(1 for o in bpy.data.objects if o.type == "MESH"), "meshes")

# Drop empties (seat roots) keeping child transforms, so nothing is parented.
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
for o in [o for o in bpy.data.objects if o.type == "EMPTY"]:
    bpy.data.objects.remove(o, do_unlink=True)
log("empties cleared")

# ────────────────────────────────────────────────────────────────
# Preserve procedural wall finishes as portable glTF base-color textures.
# Bake only the color input, so web lighting still reacts to the scene.
wall_names = (
    "倾斜封闭木背板与内凹窗洞", "画材店侧长墙", "看台尽端砖墙",
    "看台尽端砖墙.001", "漫画墙底墙", "画材柜后漫画墙",
)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 1
for name in wall_names:
    obj = bpy.data.objects[name]
    procedural = []
    for index, slot in enumerate(obj.material_slots):
        mat = slot.material
        if not mat or not mat.use_nodes:
            continue
        shader = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if shader and shader.inputs["Base Color"].is_linked:
            link = shader.inputs["Base Color"].links[0]
            if link.from_node.type == "VALTORGB":
                procedural.append(index)
    if not procedural:
        continue
    obj.data = obj.data.copy()
    original_uv = obj.data.uv_layers.active.name if obj.data.uv_layers.active else None
    uv_name = obj.data.uv_layers.new(name="WallColor").name
    obj.data.uv_layers.active = obj.data.uv_layers[uv_name]
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(island_margin=0.035)
    bpy.ops.object.mode_set(mode="OBJECT")

    image = bpy.data.images.new(name + " · Base Color", 512, 512, alpha=False)
    restore = []
    for index, slot in enumerate(obj.material_slots):
        if not slot.material:
            continue
        mat = slot.material.copy()
        slot.material = mat
        tree = mat.node_tree
        target = tree.nodes.new("ShaderNodeTexImage")
        target.image = image
        tree.nodes.active = target
        if index in procedural:
            shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
            output = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
            emission = tree.nodes.new("ShaderNodeEmission")
            tree.links.new(shader.inputs["Base Color"].links[0].from_socket, emission.inputs["Color"])
            tree.links.new(emission.outputs[0], output.inputs["Surface"])
            restore.append((tree, target, shader, output, emission))
    if original_uv:
        obj.data.uv_layers.active = obj.data.uv_layers[original_uv]
    bpy.ops.object.bake(type="EMIT", uv_layer=uv_name, margin=8)
    image.pack()
    for tree, target, shader, output, emission in restore:
        tree.nodes.remove(emission)
        tree.links.new(shader.outputs[0], output.inputs["Surface"])
        uv = tree.nodes.new("ShaderNodeUVMap")
        uv.uv_map = uv_name
        tree.links.new(uv.outputs[0], target.inputs["Vector"])
        tree.links.new(target.outputs["Color"], shader.inputs["Base Color"])
    log("baked wall", name)

# Use the authored ramp midpoint for remaining procedural colors that glTF
# cannot represent. Image-based finishes are already exportable.
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    for shader in [n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"]:
        color = shader.inputs["Base Color"]
        if color.is_linked and color.links[0].from_node.type == "VALTORGB":
            link = color.links[0]
            color.default_value = link.from_node.color_ramp.evaluate(0.5)
            mat.node_tree.links.remove(link)

# 3. Shrink oversized textures.
# ────────────────────────────────────────────────────────────────
LIMIT = 1024
for img in bpy.data.images:
    w, h = img.size
    if max(w, h) > LIMIT and w and h:
        k = LIMIT / max(w, h)
        img.scale(max(1, int(w * k)), max(1, int(h * k)))
        log("scaled image", img.name, f"{w}x{h} -> {img.size[0]}x{img.size[1]}")

# ────────────────────────────────────────────────────────────────
# 4. Merge meshes per material to collapse draw calls.
# ────────────────────────────────────────────────────────────────
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
log("merging", len(meshes), "meshes")

# Single-user data so transform_apply cannot fail on shared meshes.
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.make_single_user(object=True, obdata=True, material=False, animation=False)
bpy.ops.object.convert(target="MESH")  # applies modifiers
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
log("transforms applied", round(time.time() - t0, 1), "s")

groups = {}
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    key = tuple(sorted(m.name for m in o.data.materials if m)) or ("__none__",)
    groups.setdefault(key, []).append(o)
log("material groups", len(groups))

merged = 0
for key, objs in sorted(groups.items(), key=lambda kv: -len(kv[1])):
    if len(objs) < 2:
        merged += 1
        continue
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = "+".join(key)[:60]
    merged += 1
log("merged into", merged, "objects", round(time.time() - t0, 1), "s")

final_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in final_meshes)
log("final meshes", len(final_meshes), "tris", tris)

# ────────────────────────────────────────────────────────────────
# 5. Export.
# ────────────────────────────────────────────────────────────────
bpy.ops.object.select_all(action="SELECT")

common = dict(
    export_format="GLB",
    use_selection=False,
    export_yup=True,
    export_apply=True,
    export_cameras=False,
    export_lights=False,
    export_extras=False,
    export_animations=False,
    export_skins=False,
    export_morph=False,
)

img_fmt = "WEBP"
try:
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "art-shop.glb"),
        export_image_format=img_fmt,
        export_image_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=18,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        **common,
    )
except TypeError as e:
    log("WEBP export rejected, falling back to JPEG:", e)
    img_fmt = "JPEG"
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "art-shop.glb"),
        export_image_format=img_fmt,
        export_image_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=18,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        **common,
    )

size = (OUT / "art-shop.glb").stat().st_size
log("art-shop.glb", round(size / 1048576, 2), "MB", "images:", img_fmt)

log("DONE in", round(time.time() - t0, 1), "s")


