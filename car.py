"""Run in Blender background mode. Local X points aft, Z points up."""
import bpy as b, math, os, sys
from math import sin,cos,pi,sqrt
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
def mat(name,c,metal=0,rough=.4,glow=0,alpha=1):
    m=b.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value=(*c,1);p['Metallic'].default_value=metal;p['Roughness'].default_value=rough
    if glow:
        p['Emission Color'].default_value=(*c,1);p['Emission Strength'].default_value=glow
    if alpha<1:
        p['Alpha'].default_value=alpha;m.surface_render_method='BLENDED'
    return m
silver=mat('Glacier titanium',(.5,.61,.72),.76,.23)
trim=mat('Carbon',(.015,.023,.035),.46,.29)
black=mat('Recess',(.003,.005,.009),0,.65)
rubber=mat('Rubber',(.016,.018,.023),0,.62)
alloy=mat('Forged alloy',(.32,.39,.5),.9,.19)
blue=mat('Ion blue',(.008,.14,.63),.48,.28)
cyan=mat('Ice',(.018,.4,1),0,.23,3)
white=mat('LED',(.54,.87,1),0,.18,6)
red=mat('Ruby',(1,.008,.018),0,.2,4)
glass=mat('Smoked crystal',(.045,.105,.16),.35,.12,0,.27)
seat=mat('Nappa',(.033,.047,.069),0,.5)
suede=mat('Alcantara',(.075,.1,.14),0,.83)
mirror=mat('Mirror',(.76,.84,.91),1,.05)
parent=None
def group(n,pos):
    o=b.data.objects.new(n,None);S.collection.objects.link(o);o.parent=parent;o.location=pos;return o
def finish(o,n,m,bev=0,smooth=False):
    o.name=n;o.parent=parent;o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
    if bev:
        mod=o.modifiers.new('Radius','BEVEL');mod.width=bev;mod.segments=3;mod.harden_normals=True
    return o
def mesh(n,v,f,m,bev=0,smooth=False):
    d=b.data.meshes.new(n);d.from_pydata(v,[],f);d.update()
    o=b.data.objects.new(n,d);S.collection.objects.link(o)
    return finish(o,n,m,bev,smooth)
def grid(n,rows,m,flip=False):
    k=len(rows[0]);faces=[]
    for i in range(len(rows)-1):
        for j in range(k-1):
            a=i*k+j;f=[a,a+k,a+k+1,a+1];faces.append(f[::-1] if flip else f)
    return mesh(n,sum(rows,[]),faces,m,0,True)
def box(n,pos,size,m,r=0,rot=(0,0,0)):
    b.ops.mesh.primitive_cube_add(size=1,location=pos)
    o=b.context.object
    for v in o.data.vertices:v.co=Vector([a*d for a,d in zip(v.co,size)])
    o.rotation_euler=rot;return finish(o,n,m,r)
def cyl(n,pos,r,h,m,axis=1,count=40):
    b.ops.mesh.primitive_cylinder_add(vertices=count,radius=r,depth=h,location=pos,rotation=[(0,pi/2,0),(pi/2,0,0),(0,0,0)][axis])
    o=finish(b.context.object,n,m)
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
def tor(n,pos,r,t,m,axis=1,N=48,K=10):
    b.ops.mesh.primitive_torus_add(major_segments=N,minor_segments=K,major_radius=r,minor_radius=t,location=pos,rotation=[(0,pi/2,0),(pi/2,0,0),(0,0,0)][axis])
    return finish(b.context.object,n,m,0,True)
def line(n,pts,r,m,k=6):
    pts=[Vector(p) for p in pts];rows=[];u=None
    for i,p in enumerate(pts):
        a=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        if u is None:u=a.orthogonal()
        v=a.cross(u).normalized();u=v.cross(a)
        rows.append([p+r*(u*cos(j*2*pi/k)+v*sin(j*2*pi/k)) for j in range(k+1)])
    return grid(n,rows,m,True)
def panel(n,x,coords,m,depth=.01):
    v=[(x,y,z) for y,z in coords];l=len(v)
    v+= [(x+depth,y,z) for y,z in coords]
    return mesh(n,v,[list(reversed(range(l))),list(range(l,2*l))]+[(i,(i+1)%l,(i+1)%l+l,i+l) for i in range(l)],m,.003)
def interp(data,x):
    for a,d in zip(data,data[1:]):
        if x<=d[0]:return [p+(q-p)*(x-a[0])/(d[0]-a[0]) for p,q in zip(a[1:],d[1:])]
    return data[-1][1:]
root=parent=group('Vortex_GT',(0,0,0))
# Cross sections: station, half beam, spine height, fender crest
spec=[(-2.27,.89,.598,.632),(-2.16,.958,.644,.698),(-1.86,.992,.688,.794),(-1.43,1.006,.732,.838),(-1.12,.983,.764,.816),(-.84,.951,.786,.802),(-.55,.927,.78,.79),(.34,.933,.78,.797),(.82,.981,.794,.843),(1.34,1.025,.815,.884),(1.66,1.019,.809,.862),(2.03,.99,.781,.807),(2.22,.934,.754,.766)]
axles=(-1.43,1.38)
def arch(x):
    d=min(abs(x-a) for a in axles)
    return .35+sqrt(max(0,.396**2-d*d)) if d<=.396001 else .146
xs=sorted(set([q[0] for q in spec]+[a+.396*cos(i*pi/26) for a in axles for i in range(27)]+[a+s*.397 for a in axles for s in (-1,1)]))
def surf(x,t):
    w,h,c=interp(spec,x)
    return interp([(0,h),(.42,h-.012),(.59,h-.022),(.73,c-.028),(.82,c),(.9,c-.009),(.97,c-.043),(1,c-.096)],t)[0]
for s in [-1,1]:
    rows=[]
    for x in xs:
        w,h,c=interp(spec,x);z=arch(x)
        row=[(x,s*w*t,surf(x,t)) for t in [0,.42,.59,.73,.82,.9,.97]]
        row+=[(x,s*w,max(c-.096,z+.018)),(x,s*(w-.013),max(c-.172,z+.009)),(x,s*(w-.038),z)]
        rows.append(row)
    for section,base in [(rows[0],.56),(rows[-1],.71)]:
        grid('Return',[[v,(v[0],v[1],base)] for v in section[:7]],silver)
    # leave cabin open
    for i,row in enumerate(rows):
        if -.84<=row[0][0]<=1.34:
            for j in range(4):row[j]=(row[j][0],s*.71,.765)
    body=grid('Sculpted shell',rows,silver,s<0)
    import bmesh
    bm=bmesh.new();bm.from_mesh(body.data)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if -.84<f.calc_center_median().x<1.34 and abs(f.calc_center_median().y)<.705],context='FACES');bm.to_mesh(body.data);bm.free()
    for a in axles:
        path=[(x,s*(interp(spec,x)[0]-.036),arch(x)) for x in xs if abs(x-a)<.39601]
        grid('Inner arch', [[(x,s*.64,z),(x,s*.64,.14)] for x,y,z in path],black)
        line('Wheel lip',path,.012,silver)
        grid('Arch liner',[[p,(p[0],s*.64,p[2])] for p in path],black)
    for t in [.59,.725]:
        line('Bonnet crease',[(x,s*t*interp(spec,x)[0],surf(x,t)+.002) for x in xs if x<=-.84],.004,trim if t==.59 else silver)
    box('Sill',(-.02,s*.928,.146),(1.98,.105,.112),trim,.029)
    box('Sill light',(-.02,s*.983,.133),(1.91,.008,.012),cyan,.003)
    def side(x,z):return (x,s*(interp(spec,x)[0]-.038+.025*min(1,(z-.146)/.47)+max(0,z-.62)*.15+.003),z)
    line('Door reveal',[side(x,z) for x,z in [(-.86,.723),(-.92,.59),(-.87,.29),(-.76,.215),(-.55,.205),(.34,.205),(.54,.24),(.68,.49),(.72,.72)]],.005,trim)
    def inset(x,z,offset=.01):
        _,y,_=side(x,z)
        return (x,y+s*offset,z)
    vent=[inset(x,z) for x,z in [(.54,.235),(.727,.537),(.877,.571),(.801,.251)]]
    mesh('Side duct',vent,[(0,1,2),(0,2,3)],black)
    line('Duct surround',vent+[vent[0]],.009,trim)
    for j in range(4):
        line('Duct vane',[inset(.65+j*.032,.29+j*.06,.016),inset(.803+j*.012,.3+j*.06,.016)],.006,alloy)
    line('Rocker sweep',[inset(x,z,.016) for x,z in [(-.91,.222),(-.56,.232),(.28,.264),(.484,.309),(.596,.403)]],.009,alloy)
    box('Door pull',(.48,s*.949,.663),(.17,.024,.032),trim,.013)
    line('Mirror stalk',[(-.61,s*.818,.812),(-.565,s*1.047,.908)],.025,trim)
    box('Mirror housing',(-.56,s*1.083,.933),(.149,.233,.111),silver,.047)
    box('Mirror lens',(-.481,s*1.085,.933),(.009,.179,.074),mirror,.004)
    box('Indicator',(-.635,s*1.086,.93),(.008,.144,.009),white)
box('Floor pan',(0,0,.155),(3.92,1.34,.094),black,.04)
# Fascias
for x,w,h in [(-2.25,.89,.595),(2.2,.931,.748)]:
    box('Bumper',(x,0,(h+.14)/2),(.052,w*2,h-.14),silver,.023)
    box('Aero blade',(x,0,.134),(.23,2*w+.079,.064),trim,.027)
panel('Central intake',-2.287,[(-.486,.181),(.486,.181),(.37,.435),(-.37,.435)],black)
for i in range(5):box('Intake fin',(-2.291,0,.21+i*.044),(.013,.9-i*.041,.009),trim)
for s in [-1,1]:
    def face(x,pts,m):panel('Fascia insert',x,[(s*y,z) for y,z in pts][::s],m)
    face(-2.289,[(.55,.19),(.846,.19),(.849,.45),(.469,.41)],trim)
    for i in range(3):box('Vent',(-2.295,s*.694,.235+.06*i),(.023,.245,.019),black,.006)
    face(-2.29,[(.298,.535),(.493,.461),(.87,.488),(.869,.598),(.392,.576)],trim)
    for z in [.0,.043]:
        line('Daylight',[(-2.302,s*y,h+z) for y,h in [(.39,.535),(.515,.497),(.824,.515),(.854,.544)]],.009,white if z else cyan)
    box('Splitter edge',(-2.37,s*.685,.145),(.009,.395,.012),blue)
    for i in range(4):
        x=-1.74+i*.057
        line('Hood extractor',[(x,s*t*interp(spec,x)[0],surf(x,t)+.003) for t in [.44,.567]],.012,trim)
box('Tail mask',(2.238,0,.622),(.028,1.826,.161),trim,.014)
box('Light bridge',(2.256,0,.644),(.009,1.713,.016),red,.004)
box('Diffuser',(2.235,0,.261),(.129,1.754,.242),trim,.054)
for i in range(-3,4):box('Strake',(2.221,i*.164,.169),(.317,.021,.152),black,.009,(0,-.22,0))
for s in [-1,1]:
    line('Tail hook',[(2.26,s*y,z) for y,z in [(.848,.644),(.777,.585),(.437,.585),(.391,.61)]],.012,red)
    for y in [.655,.796]:
        cyl('Exhaust',(2.31,s*y,.266),.062,.124,alloy,0)
        cyl('Pipe',(2.374,s*y,.266),.052,.006,black,0)
    box('Wing support',(1.919,s*.58,.914),(.093,.046,.262),trim,.014,(0,.34,0))
    box('Endplate',(1.991,s*.946,1.036),(.307,.022,.121),trim,.01,(0,-.12,0))
box('Airfoil',(1.983,0,1.043),(.258,1.893,.048),trim,.022,(0,-.09,0))
box('Wing edge',(2.112,0,1.054),(.006,1.87,.009),blue)
# Greenhouse: curved screen, roof and hatch
cab=[(-.91,.802,.795),(-.76,.779,.882),(-.16,.66,1.213),(-.065,.648,1.242),(.18,.647,1.259),(.58,.665,1.247),(.718,.683,1.215),(1.21,.766,.98),(1.596,.838,.82)]
def roof(i,t):
    x,w,h=cab[i];return (x,w*t,h-.045*t*t)
for i,j,m in [(0,2,glass),(2,6,silver),(6,8,glass)]:
    grid('Canopy',[[roof(l,t/12) for t in range(-12,13)] for l in range(i,j+1)],m)
for i in [0,2,6,8]:line('Header',[roof(i,t/12) for t in range(-12,13)],.023,trim)
for s in [-1,1]:
    top=[roof(i,s) for i in range(9)]
    low=[(x,s*(.83+.018*x),.778+max(0,x)*.026) for x,y,z in top]
    grid('Side windows',[[top[i],low[i]] for i in range(8)],glass,s<0)
    line('Roof rail',top,.034,silver)
    line('Belt',low,.023,trim)
    line('Pillar',[top[5],low[5]],.04,trim)
    mesh('Sail',[top[6],top[7],top[8],low[8],low[6]],[(0,1,4),(1,2,3,4)],silver)
    line('Quarter',[top[6],low[6]],.036,silver)
    box('Inner door',(.024,s*.793,.493),(1.76,.088,.562),seat,.042)
    box('Armrest',(.03,s*.731,.508),(.66,.113,.083),suede,.035)
    box('Door strip',(-.013,s*.744,.67),(1.35,.012,.009),cyan)
    box('Latch',(-.194,s*.733,.602),(.162,.036,.029),alloy,.012)
# Rolling assemblies. Each hub spins around local Y under a steering pivot.
for a,label in zip(axles,'FR'):
    for s,lr in [(-1,'L'),(1,'R')]:
        corner=label+lr
        pivot=group('Steer_'+corner,(a,s*(.847 if a<0 else .866),.35))
        parent=pivot
        box('Caliper',(.179,s*.071,0),(.077,.058,.213),blue,.018)
        parent=group('Spin_'+corner,(0,0,0))
        profile=[(.259,-.126),(.308,-.126),(.341,-.108),(.35,-.083),(.35,.083),(.341,.108),(.308,.126),(.259,.126),(.259,-.126)]
        grid('Tire',[[(r*cos(i*pi/32),y,r*sin(i*pi/32)) for r,y in profile] for i in range(65)],rubber,True)
        for r in [.28,.316]:tor('Sidewall',(0,s*.126,0),r,.0025,rubber,K=5)
        cyl('Barrel',(0,0,0),.263,.087,trim)
        cyl('Brake disc',(0,s*.049,0),.217,.019,alloy)
        tor('Lip',(0,s*.121,0),.257,.012,alloy)
        for i in range(10):
            t=i*pi/5
            def pt(r,d,y):return (r*cos(t+d),s*y,r*sin(t+d))
            line('Spoke',[pt(.044,0,.106),pt(.164,.088,.129),pt(.256,.208,.118)],.017,alloy,5)
            if i%2==0:line('Fork',[pt(.11,.052,.119),pt(.25,-.055,.122)],.01,alloy,5)
            for r in [.17,.193]:cyl('Cross drill',pt(r,.32,.06),.006,.004,trim,1,6)
        cyl('Hub',(0,s*.113,0),.069,.044,trim)
        tor('Hub ring',(0,s*.139,0),.047,.005,blue,K=5)
        parent=root
# Cabin
box('Carpet',(0,0,.211),(2.14,1.51,.051),rubber)
box('Bulkhead',(.877,0,.504),(.126,1.555,.591),seat,.04)
box('Shelf',(1.133,0,.774),(.583,1.552,.057),seat,.023)
for s in [-1,1]:
    y=s*.416
    box('Bucket',(.206,y,.328),(.556,.518,.174),seat,.076)
    box('Seat back',(.463,y,.623),(.157,.516,.662),seat,.071,(0,.183,0))
    box('Inset',(.37,y,.639),(.06,.326,.481),suede,.029,(0,.183,0))
    box('Headrest',(.53,y,1.006),(.173,.31,.217),seat,.064,(0,.19,0))
    for d in [-1,1]:
        box('Bolster',(.339,y+d*.208,.64),(.178,.112,.531),seat,.052,(0,.204,0))
        line('Piping',[(.196,y+d*.197,.425),(.296,y+d*.197,.841)],.005,blue)
        box('Thigh support',(.164,y+d*.196,.411),(.428,.097,.118),suede,.041)
    for i in range(6):box('Rib',(.296+.014*i,y,.49+i*.063),(.029,.297,.018),seat,.008)
box('Console',(.023,0,.408),(1.218,.25,.39),seat,.047)
box('Selector plate',(.012,0,.604),(.28,.192,.02),trim,.009)
cyl('Gear stem',(-.033,0,.652),.021,.101,alloy,2)
box('Shifter',(-.033,0,.709),(.089,.063,.063),trim,.029)
box('Dash',(-.687,0,.625),(.459,1.565,.322),seat,.067)
box('Brow',(-.583,-.414,.774),(.281,.529,.121),trim,.058)
box('Trim strip',(-.452,0,.699),(.023,1.472,.014),cyan,.006)
box('Instrument panel',(-.431,-.416,.705),(.046,.466,.214),black,.022)
def lettering(word,pos,size,m):
    b.ops.object.text_add(location=pos,rotation=(pi/2,0,pi/2))
    o=b.context.object;o.data.body=word;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=size
    b.ops.object.convert(target='MESH');finish(b.context.object,'Readout',m)
for y in [-.55,-.282]:
    tor('Dial',(-.403,y,.712),.069,.002,cyan,0)
    for i in range(19):
        t=-.69+i*.253
        box('Tick',(-.401,y+.058*cos(t),.712+.058*sin(t)),(.004,.009,.003),white if i>3 else red,0,(t,0,0))
    line('Needle',[(-.397,y,.712),(-.397,y-.047,.691)],.002,red)
lettering('0',(-.4,-.416,.694),.044,white)
lettering('km/h',(-.4,-.416,.653),.015,cyan)
box('Display',(-.42,.028,.677),(.064,.322,.182),trim,.018)
box('Screen',(-.385,.028,.677),(.008,.29,.15),black)
lettering('NIGHT   /   01',(-.377,.028,.719),.025,white)
for i in range(26):
    box('EQ',(-.377,-.095+i*.0098,.648),(.004,.006,.009+.044*cos(i*.422)**2),cyan)
for y in [-.091,0,.091]:
    cyl('Climate',(-.407,y,.532),.03,.093,trim,0)
    tor('Ring',(-.357,y,.532),.023,.002,cyan,0,24,5)
for y in [-.707,.306,.648]:
    box('Air vent',(-.449,y,.631),(.046,.127,.085),black,.012)
    for j in range(4):box('Vane',(-.424,y,.605+j*.017),(.014,.116,.004),alloy)
for y in [-.479,-.35]:box('Pedal',(-.696,y,.313),(.043,.085,.148),alloy,.009,(0,.36,0))
cyl('Column',(-.327,-.416,.604),.052,.197,trim,0)
parent=group('SteeringWheel',(-.201,-.416,.644));parent.rotation_euler.y=-.32
tor('Rim',(0,0,0),.177,.019,seat,0,64,12)
tor('Stitch',(.017,0,0),.177,.002,blue,0,64,5)
box('Center mark',(0,0,.177),(.042,.017,.041),cyan,.006)
for s in [-1,1]:
    line('Grip',[(0,s*.163,.017),(.003,s*.122,-.019),(.01,s*.049,-.029)],.026,trim)
    line('Blade',[(.025,s*.158,.009),(.03,s*.064,-.038),(0,s*.031,-.166)],.008,alloy)
    box('Paddle',(-.036,s*.124,.036),(.015,.039,.125),alloy,.007)
    for k in range(3):box('Switch',(.033,s*(.085+.017*k),-.006),(.009,.009,.008),cyan)
cyl('Boss',(.015,0,0),.071,.058,seat,0)
tor('Bezel',(.047,0,0),.056,.003,alloy,0,32,6)
parent=root
line('Rearview stem',[(-.17,0,1.205),(-.231,0,1.089)],.012,trim)
box('Rearview',(-.232,0,1.082),(.038,.286,.083),trim,.017)
box('Reflection',(-.211,0,1.082),(.006,.263,.066),mirror)
# Merge fixed meshes by material in each pivot space to limit draw calls
b.ops.object.select_all(action='DESELECT')
for o in S.objects:
    if o.type=='MESH':o.select_set(True);b.context.view_layer.objects.active=o
b.ops.object.convert(target='MESH')
from collections import defaultdict
batches=defaultdict(list)
for o in S.objects:
    if o.type=='MESH':batches[o.parent,o.data.materials[0]].append(o)
for (p,m),objs in batches.items():
    b.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    b.context.view_layer.objects.active=objs[0]
    if len(objs)>1:b.ops.object.join()
    objs[0].name=p.name+' '+m.name
b.ops.object.select_all(action='DESELECT')
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Vortex.blend'))
b.ops.export_scene.gltf(filepath=os.path.abspath('Vortex.glb'),export_format='GLB',export_tangents=False)
