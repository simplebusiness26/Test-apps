# blender -b -t 6 -P island.py -- /tmp/sites.json /mnt/data
import bpy as b, sys, math as m, random as r, json, os
from mathutils import Vector
src,out=sys.argv[-2:]
sites=json.load(open(src))
r.seed(84)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=24
s.cycles.use_denoising=False
s.render.resolution_x=1080
s.render.resolution_y=810
s.render.resolution_percentage=100
s.world=b.data.worlds.new('Sky')
s.world.color=(.58,.74,.9)
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
mats={}
def mat(c):
 if c not in mats:
  a=b.data.materials.new(c)
  a.diffuse_color=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
  mats[c]=a
 return mats[c]
def shape(name,pos,scale,c,kind=0,rot=0):
 if kind==0:b.ops.mesh.primitive_cube_add(size=2)
 if kind==1:b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1)
 if kind==2:b.ops.mesh.primitive_cone_add(vertices=7,radius1=1,depth=2)
 if kind==3:b.ops.mesh.primitive_cylinder_add(vertices=9,radius=1,depth=2)
 o=b.context.object;o.name=name;o.location=pos;o.scale=scale;o.rotation_euler.z=rot;o.data.materials.append(mat(c));return o
shape('Sea',(0,0,-.25),(80,80,.25),'197987')
def island(x,y,rx,ry):
 n=42
 vertices=[];faces=[]
 noise=[1+r.uniform(-.06,.06) for _ in range(n)]
 for j,(rad,z) in enumerate([(1.15,.009),(1.05,.018),(1,.045),(.96,.19),(.90,.48),(.87,.55)]):
  for i in range(n):
   t=m.tau*i/n
   a=noise[i]*rad
   vertices.append((x+rx*m.cos(t)*a,y+ry*m.sin(t)*a,z))
   if j:
    k=j*n+i;l=j*n+(i+1)%n
    faces.append((k-n,l-n,l,k))
 faces.append(tuple(range(5*n,6*n)))
 mesh=b.data.meshes.new('Shore');mesh.from_pydata(vertices,[],faces)
 o=b.data.objects.new('Island',mesh);s.collection.objects.link(o)
 for c in ['43b7b2','94e1cf','fbd291','bc8760','789757','a2c667']:mesh.materials.append(mat(c))
 for i,p in enumerate(mesh.polygons):p.material_index=i//n
def tree(x,y):
 h=r.uniform(.55,1.18)
 shape('Trunk',(x,y,.7),(.075,.075,.21),'714634',3)
 for k in range(2):
  a=h*(.35-.07*k)
  shape('Pine',(x,y,.72+h*(.31+k*.32)),(a,a,h*.46),['18594b','307554','4e9459'][k+r.randint(0,1)],2)
for j,(x,y,rx,ry) in enumerate([(-3,-1.35,4.5,3.65),(0,5,3.8,2.36),(5,.4,2.83,2.72)]):
 q=sites[j];island(x,y,rx,ry)
 if j==1:
  for dx,dy,h in [(-1.55,.3,2.3),(.15,.5,3.45),(1.7,.12,1.9)]:
   shape('Crag',(x+dx,y+dy,.55+h/2),(1.48,1.25,h/2),'596a70',2)
   shape('Snow',(x+dx,y+dy,.55+h*.842),(.49,.42,h*.166),'fff9e8',2)
 for i in range(round(q['wood']/6)):
  t=r.random()*m.tau
  tree(x+rx*.72*m.cos(t),y+ry*.71*m.sin(t))
 for i in range(q['plots']):
  u=x-2.06+i%5*.78;v=y-.27+i//5*.58
  shape('Plot %02d'%i,(u,v,.59),(.365,.263,.045),'935732')
  c=r.choice(['ed9e31','ffce51','8eb638','cbdf62'])
  for a in range(4):shape('Crop',(u-.27+.18*a,v,.68),(.064,.238,.064),c)
 for i in range(q['population']):
  a=i*2.4
  d=.41*m.sqrt(i)
  u=x+d*m.cos(a)+(.42 if not j else 0);v=y+.54*d*m.sin(a)-(1.38 if not j else 0)
  shape('Resident',(u,v,.735),(.115,.115,.19),r.choice(['ed5336','143a59','ffb41c','14797c']),2)
  shape('Head',(u,v,.96),(.098,)*3,'f2b57f',1)
  shape('Hat',(u,v,1.032),(.135,.135,.044),'fff2b4',3)
 for i in range(4 if not j else 2 if j==2 else 0):
  u=x+2.09 if not j else x-.6+i*1.04;v=y-.25+i*.79 if not j else y+1.04
  shape('Illustrative shelter',(u,v,.83),(.38,.31,.28),'ffebbb')
  roof=shape('Roof',(u,v,1.13),(.63,.53,.34),'bb4726',2)
  shape('Door',(u,v-.315,.74),(.11,.02,.19),'55342e')
for i in range(140):
 x=r.uniform(-11,11);y=r.uniform(-9,10)
 shape('Ripple',(x,y,.004),(r.uniform(.06,.36),.013,.003),'86d6d6',1)
b.ops.object.light_add(type='SUN',location=(-6,-5,10))
sun=b.context.object;sun.rotation_euler=(.45,-.55,-.35);sun.data.energy=4;sun.data.angle=.18;sun.data.color=(1,.86,.65)
b.ops.object.camera_add(location=(6,-23,20))
cam=b.context.object;cam.rotation_euler=(Vector((0,.68,.65))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=18.7;s.camera=cam
s.render.filepath=os.path.join(out,'Genesis-Day30.png')
b.ops.wm.save_as_mainfile(filepath=os.path.join(out,'Genesis-Day30.blend'),compress=True)
b.ops.render.render(write_still=True)
