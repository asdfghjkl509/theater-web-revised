"""Render one equirectangular light probe of the shop interior.

The browser uses it as `scene.environment`, which is what carries the authored
Cycles mood (warm pendants, blue cross-light, dark ceiling) into the realtime
view.  Light energies are left exactly as authored — that is the whole point.

Run:
  "D:/program/blender/blender.exe" -b "<blend>" -P tools/render_env_probe.py
"""
import bpy, math, sys, time
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public/assets/shop"
OUT.mkdir(parents=True, exist_ok=True)
M = "[[PROBE]]"
t0 = time.time()


def log(*a):
    print(M, *a)
    sys.stdout.flush()


scene = bpy.context.scene

# Probe camera at standing eye height in the middle of the room, looking +Y.
cam_data = bpy.data.cameras.new("probe")
cam_data.type = "PANO"
# Blender 4.x moved the panorama type onto the camera data; 3.x kept it on cycles.
if hasattr(cam_data, "panorama_type"):
    cam_data.panorama_type = "EQUIRECTANGULAR"
elif hasattr(cam_data, "cycles"):
    cam_data.cycles.panorama_type = "EQUIRECTANGULAR"
cam = bpy.data.objects.new("probe", cam_data)
scene.collection.objects.link(cam)
cam.location = (0.0, 0.0, 1.7)
cam.rotation_euler = (math.pi / 2, 0.0, 0.0)  # look along +Y with Z up
scene.camera = cam
log("probe camera placed at", tuple(cam.location))

scene.render.engine = "CYCLES"
try:
    scene.cycles.device = "GPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.get_devices()
    log("cycles devices", [(d.name, d.use) for d in prefs.devices][:4])
except Exception as e:  # CPU is fine, just slower
    log("GPU unavailable, using CPU:", e)
    scene.cycles.device = "CPU"

scene.cycles.samples = 128
scene.cycles.use_denoising = True
scene.render.resolution_x = 512
scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.image_settings.file_format = "HDR"
scene.render.image_settings.color_depth = "32"
scene.render.filepath = str(OUT / "env")

try:
    bpy.ops.render.render(write_still=True)
    made = OUT / "env.hdr"
except Exception as e:
    log("HDR render failed, retrying as OpenEXR:", e)
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    bpy.ops.render.render(write_still=True)
    made = OUT / "env.exr"

if made.exists():
    log("wrote", made.name, round(made.stat().st_size / 1024, 1), "KB")
else:
    log("ERROR: no probe file at", made)

log("DONE in", round(time.time() - t0, 1), "s")
