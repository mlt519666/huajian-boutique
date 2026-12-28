"""Build-only GLB conversion for single-buffer, tightly packed boutique meshes and textures."""
from collections import Counter
import io
import json
import struct

import numpy as np
from PIL import Image

DATA_SLOTS = {'normalTexture', 'metallicRoughnessTexture', 'occlusionTexture'}


def unpack(data):
    magic, version, total, size, kind = struct.unpack_from('<4sIII4s', data)
    assert (magic, version, total, kind) == (b'glTF', 2, len(data), b'JSON')
    length, kind = struct.unpack_from('<I4s', data, 20+size)
    assert kind == b'BIN\0' and length+size+28 == total
    doc = json.loads(data[20:20+size])
    assert len(doc['buffers']) == 1 and 'uri' not in doc['buffers'][0]
    return doc, data[28+size:]


def image_roles(doc):
    tex_to_img = {}
    for ti, tex in enumerate(doc.get('textures', [])):
        src = tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source', tex.get('source'))
        if src is not None:
            tex_to_img[ti] = src
    roles = {i: set() for i in range(len(doc.get('images', [])))}
    for mat in doc.get('materials', []):
        pbr = mat.get('pbrMetallicRoughness', {})
        for slot in ('baseColorTexture', 'metallicRoughnessTexture'):
            if slot in pbr:
                ii = tex_to_img.get(pbr[slot]['index'])
                if ii is not None:
                    roles[ii].add(slot)
        for slot in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if slot in mat:
                ii = tex_to_img.get(mat[slot]['index'])
                if ii is not None:
                    roles[ii].add(slot)
    return roles


def compress_image(raw, is_data):
    im = Image.open(io.BytesIO(raw))
    has_alpha = im.mode in ('RGBA', 'LA') and im.getextrema()[-1][0] < 255
    buf = io.BytesIO()
    if is_data:
        im.save(buf, format='WEBP', lossless=True, quality=80, method=4)
    elif has_alpha:
        im.save(buf, format='WEBP', quality=86, alpha_quality=95, method=4)
    else:
        if im.mode != 'RGB':
            im = im.convert('RGB')
        im.save(buf, format='WEBP', quality=84, method=4)
    cand = buf.getvalue()
    return cand if len(cand) < len(raw) else None


def compact(data, compress_textures=True):
    doc, blob = unpack(data)
    views, acc = doc['bufferViews'], doc['accessors']
    uses = Counter(a['bufferView'] for a in acc)
    img_uses = Counter(img['bufferView'] for img in doc.get('images', []) if 'bufferView' in img)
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
                if uses[j] != 1 or img_uses[j] or a.get('byteOffset') or 'sparse' in a:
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

    webp_images = set()
    if compress_textures and doc.get('images'):
        roles = image_roles(doc)
        for ii, img in enumerate(doc['images']):
            if 'bufferView' not in img or img.get('mimeType') == 'image/webp':
                continue
            j = img['bufferView']
            if uses[j] or img_uses[j] != 1:
                continue
            cand = compress_image(chunks[j], bool(roles[ii] & DATA_SLOTS))
            if cand is not None:
                chunks[j] = cand
                img['mimeType'] = 'image/webp'
                webp_images.add(ii)
        if webp_images:
            for tex in doc.get('textures', []):
                src = tex.get('source')
                if src in webp_images:
                    tex.pop('source', None)
                    tex.setdefault('extensions', {})['EXT_texture_webp'] = {'source': src}
            for ext_field in ('extensionsUsed', 'extensionsRequired'):
                exts = doc.setdefault(ext_field, [])
                if 'EXT_texture_webp' not in exts:
                    exts.append('EXT_texture_webp')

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
