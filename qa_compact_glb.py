"""Check shipped geometry against authoring assets. Run after online/package_taptap.py."""
from zipfile import ZipFile
import numpy as np
from online.compact_glb import unpack
from online.package_taptap import OUTPUT, PUBLIC


def chunk(doc, blob, i):
    view = doc['bufferViews'][i]
    offset = view.get('byteOffset', 0)
    assert offset % 4 == 0
    return blob[offset:offset+view['byteLength']]


def values(doc, blob, i):
    a = doc['accessors'][i]
    dtype = {5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
    n = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    assert doc['bufferViews'][a['bufferView']].get('byteStride', n*np.dtype(dtype).itemsize) == n*np.dtype(dtype).itemsize
    x = np.frombuffer(chunk(doc,blob,a['bufferView']),dtype,a['count']*n,a.get('byteOffset',0)).reshape(-1,n)
    return x/65535 if a.get('normalized') else x


def verify(old, new):
    a, src = unpack(old)
    b, dst = unpack(new)
    for key in a.keys() - {'buffers','bufferViews','accessors'}:
        assert a[key] == b[key], key
    for image in a.get('images', []):
        j = image['bufferView']
        assert chunk(a,src,j) == chunk(b,dst,j)
    roles = {i:k for m in a['meshes'] for p in m['primitives'] for k,i in p['attributes'].items()}
    assert len(a['accessors']) == len(b['accessors'])
    for i in range(len(a['accessors'])):
        x,y = values(a,src,i), values(b,dst,i)
        k = roles.get(i)
        tolerance = {'NORMAL':1/32768,'TEXCOORD_0':1/65535,'WEIGHTS_0':4/65535}.get(k,0)
        np.testing.assert_allclose(x,y,rtol=0,atol=tolerance)
        if k == 'WEIGHTS_0' and b['accessors'][i].get('normalized'):
            np.testing.assert_allclose(y.sum(axis=1),1,rtol=0,atol=1e-12)


if __name__ == '__main__':
    with ZipFile(OUTPUT/'complete.zip') as z:
        names = [n for n in z.namelist() if n.endswith(('_lod0.glb','_lod1.glb')) or n.startswith('models/cat_')]
        assert len(names) == 29
        before = after = 0
        for name in names:
            source, packed = (PUBLIC/name).read_bytes(), z.read(name)
            verify(source, packed)
            before += len(source)
            after += len(packed)
        print('GLB_OK',len(names),before,after)
