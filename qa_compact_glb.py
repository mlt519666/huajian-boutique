"""Check shipped geometry and WebP textures against authoring assets. Run after online/package_taptap.py."""
import io
import math
from zipfile import ZipFile
import numpy as np
from PIL import Image
from online.compact_glb import DATA_SLOTS, image_roles, unpack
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


def verify_images(a, src, b, dst):
    src_imgs, dst_imgs = a.get('images', []), b.get('images', [])
    assert len(src_imgs) == len(dst_imgs)
    roles = image_roles(a)
    src_img_bytes = dst_img_bytes = webp_count = 0
    for ii, (si, di) in enumerate(zip(src_imgs, dst_imgs)):
        raw_s = chunk(a, src, si['bufferView'])
        raw_d = chunk(b, dst, di['bufferView'])
        src_img_bytes += len(raw_s)
        dst_img_bytes += len(raw_d)
        if raw_s == raw_d:
            assert si.get('mimeType') == di.get('mimeType')
            continue
        assert di.get('mimeType') == 'image/webp'
        assert len(raw_d) < len(raw_s)
        webp_count += 1
        im_s = Image.open(io.BytesIO(raw_s))
        im_d = Image.open(io.BytesIO(raw_d))
        assert im_s.size == im_d.size, (ii, im_s.size, im_d.size)
        is_data = bool(roles[ii] & DATA_SLOTS)
        if is_data:
            arr_s = np.asarray(im_s.convert('RGBA'))
            arr_d = np.asarray(im_d.convert('RGBA'))
            assert np.array_equal(arr_s, arr_d), f'lossless data map mismatch #{ii}'
        else:
            has_alpha = im_s.mode in ('RGBA', 'LA') and im_s.getextrema()[-1][0] < 255
            if has_alpha:
                arr_s = np.asarray(im_s.convert('RGBA'), dtype=np.float64)
                arr_d = np.asarray(im_d.convert('RGBA'), dtype=np.float64)
                a_diff = np.abs(arr_s[..., 3] - arr_d[..., 3])
                a_mae = float(a_diff.mean())
                a_mse = float((a_diff ** 2).mean())
                a_psnr = 99.0 if a_mse == 0 else 10.0 * math.log10((255.0 ** 2) / a_mse)
                assert a_mae < 1.0 and a_psnr > 40.0, (ii, 'alpha', a_mae, a_psnr)
                vis = arr_s[..., 3] > 8
                diff = np.abs(arr_s[..., :3][vis] - arr_d[..., :3][vis]) if vis.any() else np.zeros(1)
            else:
                arr_s = np.asarray(im_s.convert('RGB'), dtype=np.float64)
                arr_d = np.asarray(im_d.convert('RGB'), dtype=np.float64)
                diff = np.abs(arr_s - arr_d)
            mae = float(diff.mean())
            mse = float((diff ** 2).mean())
            psnr = 99.0 if mse == 0 else 10.0 * math.log10((255.0 ** 2) / mse)
            assert mae < 4.5 and psnr > 32.0, (ii, mae, psnr)
    # Verify every texture still resolves to the exact same image index
    assert len(a.get('textures', [])) == len(b.get('textures', []))
    for st, dt in zip(a.get('textures', []), b.get('textures', [])):
        s_idx = st.get('extensions', {}).get('EXT_texture_webp', {}).get('source', st.get('source'))
        d_idx = dt.get('extensions', {}).get('EXT_texture_webp', {}).get('source', dt.get('source'))
        assert s_idx == d_idx, (st, dt)
        assert st.get('sampler') == dt.get('sampler')
    return src_img_bytes, dst_img_bytes, webp_count


def verify(old, new):
    a, src = unpack(old)
    b, dst = unpack(new)
    ignored = {'buffers', 'bufferViews', 'accessors', 'images', 'textures', 'extensionsUsed', 'extensionsRequired'}
    for key in a.keys() - ignored:
        assert a[key] == b[key], key
    img_stats = verify_images(a, src, b, dst)
    roles = {i:k for m in a['meshes'] for p in m['primitives'] for k,i in p['attributes'].items()}
    assert len(a['accessors']) == len(b['accessors'])
    for i in range(len(a['accessors'])):
        x,y = values(a,src,i), values(b,dst,i)
        k = roles.get(i)
        tolerance = {'NORMAL':1/32768,'TEXCOORD_0':1/65535,'WEIGHTS_0':4/65535}.get(k,0)
        np.testing.assert_allclose(x,y,rtol=0,atol=tolerance)
        if k == 'WEIGHTS_0' and b['accessors'][i].get('normalized'):
            np.testing.assert_allclose(y.sum(axis=1),1,rtol=0,atol=1e-12)
    return img_stats


if __name__ == '__main__':
    with ZipFile(OUTPUT/'complete.zip') as z:
        names = [
            n for n in z.namelist()
            if n.endswith(('_lod0.glb','_lod1.glb')) or n.startswith('models/cat_') or n == 'models/prop_mannequin.glb'
        ]
        assert len(names) == 30, len(names)
        before = after = img_before = img_after = webp_total = 0
        for name in names:
            source, packed = (PUBLIC/name).read_bytes(), z.read(name)
            ib, ia, wc = verify(source, packed)
            before += len(source)
            after += len(packed)
            img_before += ib
            img_after += ia
            webp_total += wc
        print('GLB_OK', len(names), before, after, 'IMAGES', img_before, img_after, 'WEBP', webp_total)
