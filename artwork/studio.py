"""Original miniature objects for the Gongjung web app. Run in Blender background mode."""
import bpy, math, sys
from mathutils import Vector, Quaternion
from math import sin,cos,pi
from pathlib import Path
D=Path(__file__).resolve().parent
out=D.parent/'tmp'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=40
s.cycles.use_denoising=True
s.cycles.max_bounces=7
s.render.film_transparent=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.resolution_percentage=100
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=-.28
s.world=bpy.data.worlds.new("Cloudy day")
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.47,.5,.56,1)
s.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.67
def material(name,c,m=0,r=.3,coat=.0):
    a=bpy.data.materials.new(name);a.use_nodes=True
    p=a.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=m
    p.inputs['Roughness'].default_value=r;p.inputs['Coat Weight'].default_value=coat
    return a
milk=material('Porcelain',(.93,.94,.96),.1,.28,.12)
ink=material('Onyx',(.014,.016,.021),.22,.33,.12)
matte=material('Cashmere',(.024,.029,.039),.05,.64)
eye=material('Obsidian',(.004,.005,.008),.05,.28,.16)
silver=material('Nickel',(.52,.56,.62),.92,.215,.19)
dark=material('Graphite',(.058,.066,.084),.82,.24,.12)
glaze=material('Mist',(.38,.412,.46),.37,.34,.07)
light=material('Platinum',(.83,.85,.91),.73,.29)
cheek=material('Petal',(.81,.53,.49),.0,.49)
def finish(o,m,b=0):
    if m: o.data.materials.append(m)
    if b:
        mod=o.modifiers.new('Soft edges','BEVEL');mod.width=b;mod.segments=6;mod.harden_normals=True
    if o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
        if b: o.modifiers.new('Specular','WEIGHTED_NORMAL')
    return o
def ball(loc,sc,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,location=loc,rotation=rot)
    o=bpy.context.object;o.scale=sc if isinstance(sc,tuple) else (sc,)*3
    return finish(o,m)
def box(p,d,m,b=.05,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot)
    o=bpy.context.object;o.dimensions=d;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,m,b)
def rod(a,b,r,m,edge=.018,r2=None):
    a,b=Vector(a),Vector(b);v=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=80,radius1=r,radius2=r if r2 is None else r2,depth=v.length, location=(a+b)/2)
    o=bpy.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return finish(o,m,edge)
def line(coords,r,m,smooth=False):
    c=bpy.data.curves.new('Stroke','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=6;c.use_fill_caps=True;c.resolution_u=24
    sp=c.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        sp.bezier_points.add(len(coords)-1)
        for p,co in zip(sp.bezier_points,coords):
            p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    else:
        sp.points.add(len(coords)-1)
        for p,co in zip(sp.points,coords):p.co=(*co,1)
    o=bpy.data.objects.new('Stroke',c);s.collection.objects.link(o)
    return finish(o,m)
def ring(p,major,minor,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(location=p,major_segments=72,minor_segments=14,major_radius=major,minor_radius=minor,rotation=rot)
    return finish(bpy.context.object,m)
def group(fn,p,rot):
    before=set(s.objects);fn()
    q=bpy.data.objects.new('Assembly',None);s.collection.objects.link(q)
    for o in set(s.objects)-before-{q}:
        if o.parent is None:o.parent=q
    q.location=p;q.rotation_euler=rot
    return q
def plate(x,z):
    y=.08
    for a in [pi/2,7*pi/6,11*pi/6]:
        rod((x,y,z),(x+.509*cos(a),y+.509*sin(a),z-.995),.0165,silver,.006)
    ball((x,y,z-.999),(.556,.556,.166),silver)
    rod((x,y,z-1.005),(x,y,z-.96),.547,light,.014)
    ring((x,y,z-.972),.539,.022,silver)
    ring((x,y,z),.087,.023,dark,(pi/2,0,0))
def gavel():
    rod((0,0,-.88),(0,0,.34),.091,ink,.039,.07)
    rod((0,0,-.89),(0,0,-.79),.104,silver,.025)
    rod((0,0,.07),(0,0,.28),.098,silver,.021)
    rod((-.43,0,.42),(.43,0,.42),.207,dark,.038)
    for i in [-1,1]:
        rod((i*.29,0,.42),(i*.48,0,.42),.257,ink,.04)
        rod((i*.23,0,.42),(i*.31,0,.42),.237,light,.019)
        rod((i*.46,0,.42),(i*.50,0,.42),.216,silver,.012)
def face():
    ball((0,0,1.62),(1.12,.94,1.026),milk)
    for i in [-1,1]:
        ball((i*.351,-.904,1.7),(.084,.069,.155),eye,(0,0,i*.18))
        ball((i*.576,-.804,1.493),(.118,.017,.049),cheek,(0,.01,-i*-.50))
    pts=[(-.143,-.94,1.546),(0,-.94,1.452),(.143,-.94,1.546)]
    line(pts,.026,ink,True)
    for p in [pts[0],pts[-1]]:ball(p,.026,ink)
def judge():
    group(face,(0,0,0),(0,-.041,-.12))
    ball((0,.04,.562),(.873,.723,.562),matte)
    for i in [-1,1]:
        ball((.435*i,-.208,.125),(.356,.39,.166),ink)
        ball((i*.705,-.14,.52),(.315,.465,.33),matte)
        ball((i*.798,-.527,.545),(.225,.228,.222),milk)
        ball((i*.154,-.65,.704),(.169,.092,.233),milk,(.19,i*.35,0))
    ball((0,-.784,.62),.072,silver)
    group(gavel,(1.047,-.69,.922),(-.13,.56,-.13))
    ball((0,.07,2.57),(.306,.29,.118),dark)
    rod((0,.07,2.584),(0,.07,2.922),.128,silver,.04,.083)
    rod((-1.95,.08,2.79),(1.95,.08,3.03),.068,silver,.048)
    for i in [-1,1]:
        x=i*1.848;z=2.91+i*.114
        ball((x,.08,z),.103,dark);plate(x,z-.071)
    ball((0,.063,2.904),.194,silver)
    rod((0,-.1,2.907),(0,-.143,2.907),.114,dark,.025)
    ball((0,-.146,2.907),(.053,.014,.053),light)
def clock():
    rod((0,.167,0),(0,-.16,0),1,dark,.1)
    ring((0,-.161,0),.922,.085,silver,(pi/2,0,0))
    rod((0,-.16,0),(0,-.22,0),.86,milk,.025)
    for i in range(12):
        t=i*pi/6
        box((.74*cos(t),-.23,.74*sin(t)),(.115 if i%3==0 else .073,.026,.043),dark,.012,(0,-t,0))
    for x,z in [(-.32,.34),(.45,.303)]:
        rod((0,-.282,0),(x,-.282,z),.049,ink,.02)
        ball((x,-.282,z),.049,ink)
    ball((0,-.275,0),.093,silver)
def receipt():
    box((-.12,0,.09),(1.45,.24,1.935),milk,.108)
    box((-.12,-.145,.893),(1.68,.30,.268),dark,.091)
    for n in range(4):
        z=.501-n*.23
        box((-.42,-.134,z),(.48 if n%2==0 else .34,.037,.072),dark,.015)
        box((.206,-.134,z),(.32,.042,.072),glaze,.017)
    rod((.48,-.18,-.426),(.48,-.39,-.426),.55,silver,.056)
    ring((.48,-.392,-.426),.47,.027,light,(pi/2,0,0))
    w=[(.24,-.427,-.24),(.36,-.427,-.616),(.48,-.427,-.29),(.6,-.427,-.616),(.72,-.427,-.24)]
    line(w,.036,ink);line([(.166,-.43,-.403),(.794,-.43,-.403)],.025,ink)
def friends():
    for x,y,z,m in [( .36,.14,.22,silver),(-.31,-.28,-.04,ink)]:
        ball((x,y,z+.445),.433,m)
        ball((x,y,z-.52),(.684,.432,.478),m)
def heart():
    coords=[];faces=[]
    for j in range(-19,20):
        t=j*pi/40
        for i in range(96):
            a=i*pi/48
            x=(.872*sin(a)**3+.08*sin(a))*cos(t)
            z=(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)+2)*.058*cos(t)
            coords.append((x,.49*sin(t),z))
            if j>-19:
                k=(j+19)*96
                l=(i+1)%96
                faces.append([k-96+i,k-96+l,k+l,k+i])
    faces.extend([list(range(95,-1,-1)),list(range(38*96,39*96))])
    mesh=bpy.data.meshes.new('Heart');mesh.from_pydata(coords,[],faces);mesh.update()
    ob=bpy.data.objects.new('Heart',mesh);s.collection.objects.link(ob)
    so=ob.modifiers.new('Depth','SUBSURF');so.render_levels=2
    finish(ob,dark)
def mini():
    group(face,(0,0,-1.62),(0,0,0))
def scene(model):
    for obj in list(s.objects):bpy.data.objects.remove(obj,do_unlink=True)
    hero=model=='judge';z=1.51 if hero else 0
    def aim(o):o.rotation_euler=(Vector((0,0,z))-o.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(2.55,-11,z+(2.23 if hero else 3.35)))
    cam=bpy.context.object;s.camera=cam;cam.data.type='ORTHO';aim(cam)
    cam.data.ortho_scale=5.67 if hero else 2.58
    def soft(p,power,a,b,color):
        bpy.ops.object.light_add(type='AREA',location=p)
        o=bpy.context.object;aim(o);l=o.data;l.energy=power;l.shape='RECTANGLE';l.size=a;l.size_y=b;l.color=color
    soft((-4,-4.7,6.1),750,4.8,4.1,(1,.977,.939))
    soft((3.65,1.7,4.7),940,2,3.6,(.89,.93,1))
    soft((-4,2,1.4),420,2,4,(1,1,1))
    soft((4,-4,1.3),135,1,3.1,(.89,.93,1))
    soft((.22,-1,7.1),265,3.3,1.25,(1,1,1))
    s.render.resolution_x=1280 if hero else 448;s.render.resolution_y=848 if hero else 448
    if model=='appicon':
        cam.location=(1.65,-11,1.7);aim(cam);cam.data.ortho_scale=2.87
        group(mini,(0,0,0),(-.07,-.08,.11))
        mint=material('Fresh mint',(.026,.781,.455),0,.85)
        bpy.ops.mesh.primitive_plane_add(size=12,location=(0,1.32,-.16))
        plane=bpy.context.object;plane.rotation_euler=cam.rotation_euler;plane.data.materials.append(mint)
        s.render.image_settings.color_mode='RGB'
        for px in [512,192,180]:
            s.render.resolution_x=px;s.render.resolution_y=px
            s.render.filepath=str(D.parent/'public'/'art'/('app-'+str(px)+'.png'))
            bpy.ops.render.render(write_still=True)
        s.render.image_settings.color_mode='RGBA'
        return
    group(globals()[model],(0,0,0),{'judge':(0,0,-.055),'clock':(-.1,.17,-.2),'friends':(0,-.075,.07),'heart':(-.13,-.19,-.19),'receipt':(-.05,-.15,-.17),'mini':(0,0,.13)}[model])
    s.render.filepath=str(out/(model+'.png'));bpy.ops.render.render(write_still=True)
for name in sys.argv[sys.argv.index('--')+1:]:scene(name)
