"""Blender 5.3, background mode. Build custom stadium shell around the game's crowd planes."""
import bpy
import sys
import math
from mathutils import Vector
from pathlib import Path
assert bpy.app.background, 'Run this generator in a fresh background session'
bpy.ops.wm.read_factory_settings(use_empty=True)
verts=[]; faces=[];colors=[]
steel='45536a'; ice='e2edf7'; navy='122339'; teal='24c9b0'; panel='253b54'; bright='f7fbff'
def section(x,d,y):
    # Local long axis, depth measured from centre line, and elevation.
    return Vector((x*cx+d*sx,-d*cx+x*sx,y))
def box(x,d,z,w,b,h,c,tilt=0):
    a=math.cos(tilt);t=math.sin(tilt);i=len(verts)
    for k in (-1,1):
        for j in (-1,1):
            for l in (-1,1):
                verts.append(section(x+l*w/2,d+a*j*b/2-t*k*h/2,z+t*j*b/2+a*k*h/2))
                colors.append([pow(int(c[n:n+2],16)/255,2.2) for n in (0,2,4)]+[1])
    for f in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
        faces.append([i+j for j in f])
for side in range(4):
    angle=side*math.pi/2
    cx,sx=math.cos(angle),math.sin(angle)
    end=side%2
    edge=58 if end else 38
    length=120 if end else 158
    count=12 if end else 16
    step=length/count
    box(0,edge+27,11,length+8,1,22,navy)
    box(0,edge+17,21.8,length,17,.6,panel)
    for tier in range(3):
        at=edge+8*tier+8
        level=6.68+tier*7.4
        box(0,at-.5,level,length-20+tier*13,.72,1.34,navy)
        box(0,at-.96,level+.54,length-20+tier*13,.24,.14,teal if tier==1 else ice)
    for i in range(count):
        x=step*(i-(count-1)*.5)
        box(x,edge+26,15,.72,1.74,30,steel)
        box(x,edge+25,25,step-.38,.48,5,navy)
        box(x,edge+14,28.5,step-.15,26,.36,ice if i%2 else 'b2c2d6',.128)
        box(x,edge+14,27.7,.45,27,.56,steel,.128)
        box(x,edge+15,26.8,.33,24,.34,panel,-.08)
        box(x,edge+15,26.9,.26,24,.23,ice,.27)
        box(x,edge+1,26.7,step-.06,.58,1.24,navy)
        box(x,edge+.62,26.2,step-.15,.24,.25,teal)
        box(x,edge+9,22.95,step-.4,.65,1.7,'28435e')
        for u in (-3,-1,1,3):
            box(x+u,edge+8.64,23.2,1.72,.1,1.05,('b4ddf9' if (i+u)%3 else '557592'))
        if i%2:
            box(x,edge+1.5,25.9,8,.6,1.35,steel,.47)
            for u in range(5):box(x+1.4*(u-2),edge+1.14,25.74,1.2,.23,.88,bright,.47)
    for x in range(-48 if end else -60,49 if end else 61,12):
        box(x,edge+1.7,1.24,3.8,5.6,2.56,navy)
        box(x,edge-.32,1.35,3.1,.19,2.45,'050f20')
        box(x,edge-.39,2.54,3.9,.25,.22,ice)
        for j in (-1,1):box(x+j*1.76,edge-.4,1.24,.23,.24,2.5,teal)
    if side==2:
        for i in [-1,1]:
            box(i*14,edge-1.6,2.52,12,2.9,.24,panel,.11)
            box(i*14,edge-1.6,1.2,12,.42,2.3,steel)
            for j in range(11):box(i*14+j-5,edge-2.1,.79,.8,.67,1.13,teal if j%3 else navy)
m=bpy.data.meshes.new('Astra Park')
m.from_pydata(verts,[],faces);m.update()
a=m.color_attributes.new(name='COLOR_0',type='FLOAT_COLOR',domain='POINT')
for v,c in zip(a.data,colors):v.color=c
o=bpy.data.objects.new('Astra Park',m);bpy.context.scene.collection.objects.link(o)
path=Path(__file__).resolve().parents[1]/'public/arena/park.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_materials='NONE',export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_normals=False)
if '--' in sys.argv:bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1],compress=True)
print('Astra Park triangles',len(faces)*2)
