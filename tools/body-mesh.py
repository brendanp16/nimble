"""Builds public/body.glb from Blender Studio's Human Base Meshes 1.4.1 (CC0).

Source: https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip
Run with the bpy 5.2.6 Python module, then pack with gltfpack 1.3:
  python body-mesh.py human_base_meshes_bundle.blend body-raw.glb
  gltfpack -i body-raw.glb -o body.glb -cc -kn -kv

The realistic male and female bodies share one topology, so their average is a
clean neutral figure. The face is smoothed into a mannequin. Vertex colour R
holds ambient occlusion and G marks the training suit.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
src, out = sys.argv[1:3]
passes = int(os.environ.get('FACE_PASSES', 60))
SEES = float(os.environ.get('SEES', .55))
bpy.ops.wm.read_factory_settings(use_empty=True)
names = ('GEO-body_female_realistic', 'GEO-body_male_realistic')
with bpy.data.libraries.load(src) as (found, wanted):
    wanted.objects = [n for n in found.objects if n in names]
female, male = [bpy.data.objects[n].data for n in names]
mesh = male.copy()
for i, v in enumerate(mesh.vertices):
    v.co = (male.vertices[i].co + female.vertices[i].co) / 2

# Chest, waist, hips and upper thighs are separate face sets in the source.
sets = mesh.attributes['.sculpt_face_set']
suit = mesh.attributes.new('suit', 'FLOAT', 'POINT')
total, covered = [0] * len(mesh.vertices), [0.] * len(mesh.vertices)
for p in mesh.polygons:
    on = sets.data[p.index].value in (1, 18, 19, 23, 24) and abs(p.center.x) < .24
    for v in p.vertices:
        total[v] += 1
        covered[v] += on
for i, n in enumerate(total):
    suit.data[i].value = covered[i] / max(1, n)

# The eyes and mouth are pockets behind the skin. Remove every head face that
# cannot see out, then close the openings that leaves.
bm = bmesh.new()
bm.from_mesh(mesh)
tree = BVHTree.FromBMesh(bm)
rays = [Vector((math.sqrt(1 - z * z) * math.cos(k * 2.399963), math.sqrt(1 - z * z) * math.sin(k * 2.399963), z))
        for k in range(160) for z in [1 - (2 * k + 1) / 160]]
hidden = []
for f in bm.faces:
    c, n = f.calc_center_median(), f.normal
    if c.z < 1.47 or c.y > .02 or abs(c.x) > .06:
        continue
    ahead = [r for r in rays if r.dot(n) > .1]
    clear = sum(tree.ray_cast(c + n * 1e-4, r, .3)[0] is None for r in ahead)
    if clear < len(ahead) * SEES:
        hidden.append(f)
print('hidden faces', len(hidden))
bmesh.ops.delete(bm, geom=hidden, context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
# Drop islands cut loose inside the head.
seen, islands = set(), []
for v in bm.verts:
    if v in seen:
        continue
    stack, island = [v], []
    seen.add(v)
    while stack:
        a = stack.pop()
        island.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen:
                seen.add(b)
                stack.append(b)
    islands.append(island)
islands.sort(key=len)
bmesh.ops.delete(bm, geom=[v for part in islands[:-1] for v in part], context='VERTS')
edges = [e for e in bm.edges if e.is_boundary]
print('islands', [len(k) for k in islands], 'open edges', len(edges))
filled = bmesh.ops.holes_fill(bm, edges=edges, sides=0)['faces']
bmesh.ops.triangulate(bm, faces=filled)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(mesh)
bm.free()

body = bpy.data.objects.new('body', mesh)
scene = bpy.context.scene
scene.collection.objects.link(body)
face = body.vertex_groups.new(name='face')
for i, v in enumerate(mesh.vertices):
    # The face only: ears, skull and neck keep their form.
    up = min(1, max(0, (v.co.z - 1.455) / .03))
    front = min(1, max(0, (-v.co.y + .005) / .04))
    crown = min(1, max(0, (1.655 - v.co.z) / .04))
    if up * front * crown > 0:
        face.add([i], up * front * crown, 'REPLACE')
smooth = body.modifiers.new('smooth', 'SMOOTH')
smooth.factor, smooth.iterations, smooth.vertex_group = .5, passes, 'face'
body.modifiers.new('subdivide', 'SUBSURF').levels = 1
body.modifiers.new('reduce', 'DECIMATE').ratio = .47
bpy.context.view_layer.objects.active = body
body.select_set(True)
for m in list(body.modifiers):
    bpy.ops.object.modifier_apply(modifier=m.name)
mesh = body.data
for p in mesh.polygons:
    p.use_smooth = True

scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.cycles.device = 'CPU'
scene.world = bpy.data.worlds.new('world')
scene.world.light_settings.distance = .35
occlusion = mesh.color_attributes.new('occlusion', 'FLOAT_COLOR', 'POINT')
mesh.color_attributes.active_color = occlusion
mesh.materials.clear()
mesh.materials.append(bpy.data.materials.new('bake'))
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
values = [occlusion.data[i].color[0] for i in range(len(mesh.vertices))]
masks = [d.value for d in mesh.attributes['suit'].data]
color = mesh.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
for i, pair in enumerate(zip(values, masks)):
    color.data[i].color = (*pair, 0, 1)
for name in ('occlusion', 'suit'):
    mesh.attributes.remove(mesh.attributes[name])
mesh.color_attributes.active_color = mesh.color_attributes['Color']
mesh.color_attributes.render_color_index = 0
mesh.materials.clear()
bpy.ops.export_scene.gltf(
    filepath=os.path.abspath(out), use_selection=True, export_materials='NONE',
    export_texcoords=False, export_animations=False,
    export_vertex_color='ACTIVE', export_all_vertex_colors=False)
