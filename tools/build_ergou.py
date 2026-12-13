# Blender 5: blender -b -t 4 -P tools/build_ergou.py
import bpy, math, random
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi

out = Path(__file__).resolve().parents[1] / 'public/assets/ergou'
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(114)

def material(name, color, tex=None, metal=0, light=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(node for node in m.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    rgba = tuple((v/255)**2.2 for v in bytes.fromhex(color)) + (1,)
    p.inputs['Base Color'].default_value = rgba
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = .58
    if tex:
        image = m.node_tree.nodes.new('ShaderNodeTexImage')
        image.image = bpy.data.images.load(str(out / ('live-'+tex+'.png')))
        m.node_tree.links.new(image.outputs[0],p.inputs['Base Color'])
    if light:
        p.inputs['Emission Color'].default_value = rgba
        p.inputs['Emission Strength'].default_value = light
    return m

steel = material('Oxide steel','605147',metal=.62)
bronze = material('Bronze','a27c54',metal=.44)
red = material('Red LED','ff1906',light=3)
gold = material('Lamp','ffe196',light=3)
velvet = material('Velvet','670707')
black = material('Wings','190f11')
rock = material('Ink','ffffff','rock')
stone = material('Tile','ffffff','slab')
screen = material('Title','ffffff','led')
cloth = material('Rust','ffffff','rust')

# Batch stationary details into one mesh per moving assembly.
class Part:
    def __init__(self):
        self.verts, self.faces, self.indices, self.mats, self.uv, self.smooth = [],[],[],[],[],[]

    def mesh(self, verts, faces, mat, smooth=False, uv=None):
        if mat not in self.mats:
            self.mats.append(mat)
        offset = len(self.verts)
        self.verts.extend(verts)
        for f in faces:
            self.faces.append([offset+i for i in f])
            self.indices.append(self.mats.index(mat))
            self.smooth.append(smooth)
            if uv:
                self.uv.extend(uv[i] for i in f)
            else:
                self.uv.extend([(0,0),(1,0),(1,1),(0,1)][:len(f)])

    def box(self, pos, size, mat, rotation=None):
        a,b,c = [v/2 for v in size]
        verts = [Vector((x,y,z)) for z in (-c,c) for x,y in [(-a,-b),(a,-b),(a,b),(-a,b)]]
        self.mesh([Vector(pos)+(rotation@v if rotation else v) for v in verts],
                  [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

    def beam(self, a, b, width, mat, depth=None):
        delta = Vector(b)-Vector(a)
        self.box((Vector(a)+Vector(b))*.5,(width,depth or width,delta.length),mat,delta.to_track_quat('Z','Y'))

    def rings(self, sections, mat, n=20, uv_scale=None):
        verts,faces,uv = [],[],[]
        for j,(x,y,z,w,d) in enumerate(sections):
            for i in range(n):
                angle = i*2*pi/n
                verts.append((x+w*cos(angle),y+d*sin(angle),z))
                uv.append((.5+w*cos(angle)/uv_scale,.5+d*sin(angle)/uv_scale) if uv_scale else (i/n,j/len(sections)))
                if j:
                    k = j*n+i
                    h = j*n+(i+1)%n
                    faces.append((k-n,h-n,h,k))
        end = len(verts)-n
        for i in range(1,n-1):
            faces.extend([(0,i+1,i),(end,end+i,end+i+1)])
        self.mesh(verts,faces,mat,True,uv)

    def oval(self,x,y,z,w,d,h,mat,n=16):
        angles = [pi*(i/10-.5) for i in range(11)]
        self.rings([(x,y,z+h*sin(t),w*cos(t),d*cos(t)) for t in angles],mat,n)

    def save(self,name,loc=(0,0,0)):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts,[],self.faces)
        for m in self.mats:
            data.materials.append(m)
        for face,index,smooth in zip(data.polygons,self.indices,self.smooth):
            face.material_index = index
            face.use_smooth = smooth
        uv = data.uv_layers.new()
        for loop,co in zip(uv.data,self.uv):
            loop.uv = co
        obj = bpy.data.objects.new(name,data)
        bpy.context.collection.objects.link(obj)
        obj.location = loc
        return obj

stage = Part()
for i in range(-9,9):
    for j in range(-6,6):
        stage.box((i+.5,j+.5,0),(.996,.996,.055),stone)
for side in [-1,1]:
    for j in range(3):
        x,y = side*(8.1-j*.95),-3.8+j*3.1
        stage.box((x,y,1.46),(1.6,.89,2.88),rock)
        stage.box((x,y-.45,1.17),(.67,.05,.12),steel)
        for k in range(-2,3):
            stage.oval(x+.12*k,y-.485,1.17,.034,.02,.034,gold,8)
    for i in range(15):
        x = side*(8.55+.128*i)
        stage.rings([(x,-5.7,0,.14,.18),(x,-5.7,7.6,.13,.16)],velvet,12)
stage.box((0,5.22,.21),(16,.12,.13),steel)
for i in range(106):
    stage.box((i*.15-7.9,5.14,.21),(.086,.045,.075),red)
stage.save('House')

disk = Part()
for z,r,h,mat in [(.065,4,.055,bronze),(.2,3.91,.24,black),(.318,4,.04,bronze),(.367,4,.062,stone)]:
    disk.rings([(0,0,z-h/2,r,r),(0,0,z+h/2,r,r)],mat,144,2.5)
for i in range(96):
    a,b = i*pi/48,(i+1)*pi/48
    for z1,z2 in [(.09,.30),(.30,.09)]:
        disk.beam((3.98*cos(a),3.98*sin(a),z1),(3.98*cos(b),3.98*sin(b),z2),.029,bronze)
for i in range(-3,4):
    length = 2*math.sqrt(16-i*i)
    disk.box((0,i,.399),(length,.008,.002),steel)
    disk.box((i,0,.399),(.008,length,.002),steel)
disk.save('Turntable')

bridge = Part()
for z in [.436,.81]:
    bridge.box((0,2,z),(.6,4,.07),steel)
for s in [-1,1]:
    for i in range(10):
        for z1,z2 in [(.47,.78),(.78,.47)]:
            bridge.beam((s*.28,i*.4,z1),(s*.28,i*.4+.4,z2),.03,bronze)
bridge.save('Bridge').rotation_euler.z = .24
led = Part()
led.box((0,5.7,2.91),(15.9,.16,5.6),screen)
led.save('LED')

rig = Part()
for y in [-1.65,-.55,.55,1.65]:
    for z in [0,.28]:
        rig.box((0,y,z),(6.5,.23,.05),steel)
    rig.box((0,y,.14),(6.48,.06,.24),steel)
    rig.box((0,y-.128,.016),(6.1,.05,.077),red)
    for x in [-2.32,2.32]:
        rig.box((x,y,-.15),(.47,.4,.32),steel)
        rig.beam((x,y,.25),(x,y,2.6),.016,steel)
        for dx in [-.15,.15]:
            rig.oval(x+dx,y-.21,-.12,.032,.02,.032,bronze,8)
for x in [-2.32,2.32]:
    rig.box((x,0,-.31),(.26,4,.32),steel)
    rig.box((x,0,-.48),(.245,3.96,.052),red)
rig.save('Rig',(0,0,5.95))
back = Part()
for panel in range(4):
    left = panel*4-8
    heights = [2.78+random.uniform(-.45,.32)+.28*sin(i*.46) for i in range(65)]
    for i in range(64):
        a,b = left+i/16,left+(i+1)/16
        z1,z2 = heights[i:i+2]
        y = 4.65+.045*panel
        back.mesh([(a,y,z1),(b,y,z2),(b,y,7),(a,y,7)],[(0,1,2,3)],cloth,False,
                  [(i/64,(z1-2)/5),((i+1)/64,(z2-2)/5),((i+1)/64,1),(i/64,1)])
back.save('Torn')
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out.parents[2]/'tools/ErgouStage.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'stage.glb'),export_format='GLB',export_yup=True)
