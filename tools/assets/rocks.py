# Kıyı kayaları: düzlemlerle kesilmiş, pürüzlü bloklar (kırıklı kireçtaşı) ve yuvarlanmış lav blokları; az üçgenli ağ ve ayrıntılı yüzeyin normali.
# Kullanım: python rocks.py <çıktı.json>
import bpy, sys, os, json, math, base64
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tiles as TL
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def lowpoly(B, Fi, tris):
    me = bpy.data.meshes.new('k'); me.from_pydata([tuple(v) for v in B], [], Fi); o = bpy.data.objects.new('k', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(me.polygons); dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); V = np.array([v.co[:] for v in e.vertices]); F = np.array([t.vertices[:] for t in e.loop_triangles]); N = np.array([v.normal[:] for v in e.vertices]); bpy.data.objects.remove(o); return V, F, N
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); out = []
    for k, (seed, cuts, tris) in enumerate([(201, 13, 220), (207, 18, 220), (213, 15, 200), (219, 22, 200), (231, 34, 160)]):
        B, Fi = TL.boulder(seed, cuts, 5); hi = BVHTree.FromPolygons([Vector(v) for v in B], Fi); V, F, N = lowpoly(B, Fi, tris)
        # normal: ayrıntılı yüzeyin komşuluk ortalaması ile kaba yüzün normali arasında (kenarlar okunur, yüz yüz kırık durmaz)
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1)[:, None], 1e-9); P = V[F].reshape(-1, 3); nn = (N[F].reshape(-1, 3) * 0.45 + np.repeat(fn, 3, 0) * 0.55); nn /= np.linalg.norm(nn, axis=1)[:, None]
        # Blender z yukarı -> oyun y yukarı (x, z, -y)
        P = P[:, [0, 2, 1]] * [1, 1, -1]; nn = nn[:, [0, 2, 1]] * [1, 1, -1]; s = np.abs(P).max(); q = np.concatenate([np.rint(P / s * 127), np.rint(nn * 127)], 1).astype(np.int8); out.append(dict(n=len(q), s=float(s), d=base64.b64encode(q.tobytes()).decode())); print(k, 'üçgen', len(q) // 3, 'ölçek %.2f' % s)
    json.dump(out, open(sys.argv[1], 'w'), separators=(',', ':')); print(os.path.getsize(sys.argv[1]) // 1024, 'KB')
