import bpy, os, math, mathutils
model=os.environ.get('GLADE_MODEL','Glade')
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.fps=24
bpy.ops.import_scene.gltf(filepath=root+'/assets/'+model+'.glb')
s.frame_end=120
for ob in s.objects:
    if ob.type=='MESH':
        for p in ob.data.polygons: p.use_smooth=True
    if ob.animation_data:
        for track in ob.animation_data.nla_tracks:
            track.mute=track.name.lower()!='observe'
def point(o,at):
    o.rotation_euler=(mathutils.Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.0,-6.6,2.45))
cam=bpy.context.object
cam.data.lens=64
point(cam,(0,0,1.15))
s.camera=cam
for loc,pow,size in [((-3,-4,6),500,4),((3,2,5),650,3),((2,-3,2),100,5)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    ob=bpy.context.object
    ob.data.energy=pow
    ob.data.shape='DISK'
    ob.data.size=size
    point(ob,(0,0,1))
s.world=bpy.data.worlds.new('Morning light')
s.world.color=(.29,.48,.54)
s.render.resolution_x=900
s.render.resolution_y=1000
s.render.resolution_percentage=100
s.render.engine='CYCLES'
s.cycles.samples=8
s.render.film_transparent=True
s.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.overlay.show_overlays=False
        view.region_3d.view_perspective='CAMERA'
        view.shading.color_type='MATERIAL'
        view.shading.light='STUDIO'
bpy.data.texts.new('Glade rig').write("Articulated objects use local origins. Select the head, hips, helmet fins, hands or feet to edit. The NLA tracks store nine loops. Enable one matching track on each joint to isolate a pose. The source rig and exporter are in public/rig.mjs and tools/export.mjs. This file contains no inhabitant state.")
print("ASSET",len(s.objects),"OBJECTS",len(bpy.data.actions),"ACTIONS",len(bpy.data.meshes),"MESHES")
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/'+model+'.blend',compress=True)

