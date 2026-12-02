import bpy, json
names = sorted(o.name for o in bpy.data.objects if o.type == 'CAMERA')
print("[[CAM]] total", len(names))
for n in names[:6]:
    print("[[CAM]] repr", repr(n), "codepoints", [hex(ord(c)) for c in n[:6]])
print("[[CAM]] json", json.dumps(names[:140], ensure_ascii=False))
