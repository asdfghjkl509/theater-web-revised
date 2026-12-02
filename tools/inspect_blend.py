"""Report the scene graph of the final shop blend so the web export can be planned."""
import bpy, json, collections

scene = bpy.context.scene
print("=== SCENE ===", scene.name, "unit", scene.unit_settings.scale_length)
print("=== COLLECTIONS ===")
for c in bpy.data.collections:
    print(f"  {c.name}: objects={len(c.objects)} children={[x.name for x in c.children]}")

kinds = collections.Counter(o.type for o in bpy.data.objects)
print("=== OBJECT TYPES ===", dict(kinds))

print("=== CAMERAS ===")
cams = [o for o in bpy.data.objects if o.type == 'CAMERA']
print("count", len(cams))
for o in cams[:8]:
    print(f"  {o.name} loc={[round(v,3) for v in o.location]} rot={[round(v,3) for v in o.rotation_euler]} lens={o.data.lens}")

print("=== LIGHTS ===")
for o in [o for o in bpy.data.objects if o.type == 'LIGHT'][:20]:
    print(f"  {o.name} type={o.data.type} energy={o.data.energy} color={tuple(round(c,3) for c in o.data.color)} loc={[round(v,3) for v in o.location]}")

print("=== TOP LEVEL EMPTIES / ROOTS ===")
roots = [o for o in bpy.data.objects if o.parent is None]
print("root count", len(roots))
for o in roots[:60]:
    print(f"  {o.type:9} {o.name}  children={len(o.children)}")

print("=== MESH STATS ===")
tris = 0
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
for o in meshes:
    tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
print("mesh objects", len(meshes), "approx tris", tris)
big = sorted(meshes, key=lambda o: -len(o.data.polygons))[:25]
for o in big:
    print(f"  {len(o.data.polygons):7} polys  {o.name}  parent={o.parent.name if o.parent else None}")

print("=== MATERIALS ===", len(bpy.data.materials))
for m in bpy.data.materials:
    imgs = []
    if m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                imgs.append((n.image.name, tuple(n.image.size), n.image.filepath))
    print(f"  {m.name} images={imgs}")

print("=== IMAGES ===", len(bpy.data.images))
for i in bpy.data.images:
    print(f"  {i.name} {tuple(i.size)} packed={i.packed_file is not None} path={i.filepath}")

print("=== SEAT-LIKE OBJECTS ===")
seatish = [o for o in bpy.data.objects if any(k in o.name for k in ('座', 'Seat', 'seat', 'chair', '椅')) or o.name[:2] in ('A-', 'B-', 'C-')]
print("count", len(seatish))
for o in seatish[:20]:
    print(f"  {o.type:9} {o.name} loc={[round(v,3) for v in o.location]} rotz={round(o.rotation_euler.z,3)} parent={o.parent.name if o.parent else None}")

print("=== WORLD ===")
w = scene.world
print("world", w.name if w else None)

print("=== BOUNDS ===")
import mathutils
mn = [1e9] * 3; mx = [-1e9] * 3
for o in meshes:
    for corner in o.bound_box:
        v = o.matrix_world @ mathutils.Vector(corner)
        for i in range(3):
            mn[i] = min(mn[i], v[i]); mx[i] = max(mx[i], v[i])
print("min", [round(v, 2) for v in mn], "max", [round(v, 2) for v in mx])
