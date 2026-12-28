"""Build-only GLB conversion for single-buffer, tightly packed boutique meshes."""
from collections import Counter
import json
import struct

import numpy as np


def unpack(data):
    magic, version, total, size, kind = struct.unpack_from('<4sIII4s', data)
    assert (magic, version, total, kind) == (b'glTF', 2, len(data), b'JSON')
    length, kind = struct.unpack_from('<I4s', data, 20+size)
    assert kind == b'BIN\0' and length+size+28 == total
    doc = json.loads(data[20:20+size])
    assert len(doc['buffers']) == 1 and 'uri' not in doc['buffers'][0]
    return doc, data[28+size:]


def compact(data):
    doc, blob = unpack(data)
    views, acc = doc['bufferViews'], doc['accessors']
    uses = Counter(a['bufferView'] for a in acc)
    chunks = [blob[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']] for v in views]
    done = set()
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            attrs = dict(prim['attributes'])
            if 'indices' in prim:
                attrs['indices'] = prim['indices']
            for key, i in attrs.items():
                if i in done:
                    continue
                done.add(i)
                a = acc[i]
                j = a['bufferView']
                v = views[j]
                if uses[j] != 1 or a.get('byteOffset') or 'sparse' in a:
                    continue
                n = {'NORMAL':3, 'TEXCOORD_0':2, 'WEIGHTS_0':4, 'indices':1}.get(key)
                index = key == 'indices'
                if not n or a['componentType'] != (5125 if index else 5126):
                    continue
                if len(chunks[j]) != 4*n*a['count'] or v.get('byteStride', 4*n) != 4*n:
                    continue
                x = np.frombuffer(chunks[j], '<u4' if index else '<f4').reshape(-1,n)
                if index:
                    if x.max() >= 65535:
                        continue
                    y = x.astype('<u2')
                elif key == 'NORMAL':
                    # Keep float normals for both loaders. Zero noisy low bits for DEFLATE.
                    y = np.rint(x*16384)/16384
                else:
                    if x.min() < 0 or x.max() > 1:
                        continue
                    q = np.rint(x.astype('float64')*65535).astype('int32')
                    if key == 'WEIGHTS_0':
                        q[np.arange(len(q)), x.argmax(axis=1)] += 65535-q.sum(axis=1)
                        if q.min() < 0 or q.max() > 65535 or abs(q/65535-x).max() > 4/65535:
                            continue
                    y = q.astype('<u2')
                    a['normalized'] = True
                if y.dtype == np.dtype('<u2'):
                    a['componentType'] = 5123
                for field, op in [('min', np.min), ('max', np.max)]:
                    if field in a:
                        a[field] = op(y,axis=0).tolist()
                if 'byteStride' in v:
                    v['byteStride'] = y.strides[0]
                chunks[j] = y.tobytes()
    out = bytearray()
    offsets = {}
    for v, chunk in zip(views, chunks):
        assert v['buffer'] == 0 and 'extensions' not in v
        if chunk not in offsets:
            offsets[chunk] = len(out)
            out.extend(chunk)
            out.extend(bytes(-len(out)%4))
        v.update(byteOffset=offsets[chunk], byteLength=len(chunk))
    doc['buffers'][0]['byteLength'] = len(out)
    meta = json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
    meta += b' '*(-len(meta)%4)
    return (struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(out),len(meta),b'JSON')
            +meta+struct.pack('<I4s',len(out),b'BIN\0')+out)
