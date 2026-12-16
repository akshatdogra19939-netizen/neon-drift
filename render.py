import bpy as b,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=os.path.abspath('Vortex.glb'))
s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=int(os.getenv('SAMPLES',20));s.cycles.use_denoising=True;s.cycles.max_bounces=5
s.render.resolution_x=1600;s.render.resolution_y=960;s.render.resolution_percentage=int(os.getenv('SIZE',100))
s.world=b.data.worlds.new('World');s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.044,.066,.115,1)
s.view_settings.look='AgX - Medium High Contrast'
b.ops.mesh.primitive_plane_add(size=2000,location=(0,0,-.002))
m=b.data.materials.new('Stage');m.use_nodes=True
p=m.node_tree.nodes.get('Principled BSDF').inputs;p['Base Color'].default_value=(.032,.042,.07,1);p['Roughness'].default_value=.32
b.context.object.data.materials.append(m)
def aim(o,pos,target):
    o.location=pos;o.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
def area(pos,power,w,h,color,target=(0,0,.5)):
    b.ops.object.light_add(type='AREA');o=b.context.object;aim(o,pos,target);l=o.data;l.energy=power;l.shape='RECTANGLE';l.size=w;l.size_y=h;l.color=color
    return o
area((0,1,5),660,6,2,(.88,.94,1))
area((-3,-4,3),480,5,1,(.8,.92,1))
area((2,3,2.3),550,5,.8,(.14,.44,1))
area((4,-2,2),340,3,.6,(1,.54,.36))
area((-4,2,1.8),280,3,.5,(.31,.5,1))
area((0,0,.102),13,1.8,.85,(.01,.21,1),(0,0,0))
b.ops.object.camera_add();cam=s.camera=b.context.object;cam.data.clip_start=.01
for name,pos,target,lens in [('side',(0,-8.6,1.26),(0,0,.635),52),('front',(-6.29,-2.05,1.58),(-.61,-.174,.51),45),('back',(6.38,-2.18,1.64),(.64,-.131,.52),45),('driver',(.269,-.416,1.031),(-.65,-.258,.62),15)]:
    if name not in os.getenv('VIEWS','side front back driver'):continue
    if name=='driver':
        area((.13,-.13,1.1),4,.6,.15,(.7,.84,1),(-.4,-.31,.6))
    cam.data.lens=lens;aim(cam,pos,target)
    s.render.filepath=os.path.abspath(name+'.png');b.ops.render.render(write_still=True)
