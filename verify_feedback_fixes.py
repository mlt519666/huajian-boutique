"""Targeted Edge Playwright verification for user playtest feedback fixes:
1. No red carpet blocking 1F cashier counter on flagship load; cashier staff behind counter; customer visible at counter.
2. B1 fashion show unrolls red carpet + spotlights + slow realistic models (~0.95 m/s) and retracts cleanly after show ends.
3. Diverse real-life customer demographics: women, men, boys, and girls present in 3D scene.
4. Jewelry case, shoe/bag rack, and warehouse rack items are pickable in 3D and clickable to open dedicated management modals.
"""
import os, sys, time, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
port = 8792
env = os.environ.copy()
env['PYTHONUTF8'] = '1'
db_path = ROOT / '.local' / 'verify_feedback_tmp.sqlite'
env['SHOP_DB'] = str(db_path)
if db_path.exists():
    db_path.unlink()

srv = subprocess.Popen(
    [sys.executable, 'server.py', '--port', str(port)],
    cwd=str(ROOT), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
)
time.sleep(1.3)

hook = """
window.__seen=new Set()
function watchVisits(){
 for(const v of window.__visits()){
  if(v.shape==='tea'&&v.age>2.4&&v.party[0][3]&&v.party[1]?.[0]==='barista')window.__seen.add('tea')
  if(v.shape==='bench'&&v.party[0][1]<-.2)window.__seen.add('bench')
  if(v.shape==='desk'&&v.party[1]?.[0]==='promoter'&&v.party[1][2])window.__seen.add('desk')
 }
 requestAnimationFrame(watchVisits)
}
requestAnimationFrame(watchVisits)
window.__visits = () => [...visits].map(v=>({shape:v.shape,age:v.age,party:v.party.map(({o})=>[o.role||'guest',o.av.root.position.y,o.av.line,!!o.av.cup?.visible])}))
window.__fbProbe = () => ({
  floor: data?.shop?.currentFloor,
  showUntil: data?.shop?.showUntil,
  showFloor: data?.shop?.showFloor,
  runwayVisible: runwayGroup.visible,
  runwayRoll: runwayRoll,
  runwayModelsZ: runwayModels.map(m => Number(m.root.position.z.toFixed(3))),
  demos: [...walkers.values(), ...streetWalkers.map(x=>x.av), ...transitShoppers.map(x=>x.av)].map(w => w.demoType),
  glbLoaded: Object.keys(charGLBs).sort(),
  propsLoaded: Object.keys(propGLBs).sort(),
  glbWalkers: [...walkers.values(), ...streetWalkers.map(x=>x.av)].every(w => !!w.isGLB),
  staffPitch: [...staffAvatars.values()].map(s => ({name: s.name, role: s.role, phase: s.pitchPhase, heldSku: s.heldSku, bubble: !!s.pitchBubble, expr: s.av.expr, uv: s.av.faceMat?.map?.offset?.toArray()||null, x: Number(s.av.root.position.x.toFixed(2)), z: Number(s.av.root.position.z.toFixed(2))})),
  exprCheck: (() => {
    const dbg = window.floor3d.debug().expressions;
    const allStreet = dbg.street.map(x => x.expr);
    const uvs = dbg.street.map(x => JSON.stringify(x.uv));
    // Verify per-instance texture isolation: setting annoyed on streetWalkers[0] only changes [0], not [1]!
    const prev0 = streetWalkers[0].av.expr;
    setExpression(streetWalkers[0].av, 'annoyed');
    const uv0 = streetWalkers[0].av.faceMat?.map?.offset?.toArray() || null;
    const uv1 = streetWalkers[1].av.faceMat?.map?.offset?.toArray() || null;
    setExpression(streetWalkers[0].av, prev0);
    return {streetExprs: [...new Set(allStreet)], uniqueUvs: new Set(uvs).size, annoyedUv0: uv0, isolatedUv1: uv1};
  })(),
  staffPos: [...staffAvatars.values()].map(s => ({role: s.role, x: Number(s.av.root.position.x.toFixed(2)), z: Number(s.av.root.position.z.toFixed(2))})),
  pickables: displayItems.filter(a => a.label).map(a => a.label),
  visibleWalkers: [...walkers.values()].filter(w => w.root.visible).map(w => ({demo: w.demoType, z: Number(w.root.position.z.toFixed(2))}))
});
window.__fbSetShowEnd = (secOffset) => {
  if (data?.shop) data.shop.showUntil = (data.now + (performance.now()-stamp)/1000) + secOffset;
};
window.__fbLookAt = (x, z, yw, pt) => {
  player.set(x, 1.61, z); yaw = yw; pitch = pt;
};
window.__fbLiftLabel = (substr) => {
  const item = displayItems.find(a => a.label && a.label.includes(substr));
  if (!item) return null;
  lift(item, {clientX: innerWidth*0.52, clientY: innerHeight*0.55});
  return item.label;
};
window.__fbPutDown = () => putDown();
"""

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='msedge', args=['--enable-unsafe-swiftshader'])
        page = b.new_page(viewport={'width': 1180, 'height': 640}, has_touch=True)
        page.set_default_timeout(60000)
        errors = []
        page.on('pageerror', lambda e: (print('PAGEERROR:', e, flush=True), errors.append(str(e))))
        page.on('console', lambda m: print('CONSOLE', m.type, m.text, flush=True) if m.type == 'error' else None)
        page.route('**/scene.js*', lambda route: route.fulfill(
            content_type='text/javascript; charset=utf-8',
            body=(ROOT / 'public' / 'scene.js').read_text('utf-8') + hook
        ))
        page.goto(f'http://127.0.0.1:{port}/?showcase=1')
        page.wait_for_function('typeof d !== "undefined" && d && window.floor3d && window.__fbProbe')
        page.evaluate("() => sync({...jobContext(), action:'showcase'})")
        page.wait_for_function('d?.shop?.scale === 2 && d?.shop?.hasBasement')
        page.wait_for_timeout(1200)

        # 1. Check 1F flagship: NO red carpet blocking cashier, Blender GLBs active, diverse demographics
        p1 = page.evaluate('window.__fbProbe()')
        print('1F flagship probe:', {k: p1[k] for k in ('floor', 'runwayVisible', 'glbLoaded', 'propsLoaded', 'glbWalkers', 'staffPos')})
        assert p1['floor'] == 1, p1
        assert p1['runwayVisible'] is False, f"Red carpet should NOT be visible on 1F load! {p1}"
        assert p1['glbLoaded'] == ['boy', 'girl', 'man', 'woman'], f"Not all 4 Blender GLBs loaded! {p1['glbLoaded']}"
        assert p1['propsLoaded'] == ['bench', 'chandelier', 'counter', 'facade', 'fitting_room', 'gacha', 'island', 'jewelry_case', 'kiosk', 'mannequin', 'mirror', 'photo_wall', 'planter', 'rack', 'sofa', 'streetlamp', 'tailor_bench', 'tea_bar'], f"Not all 18 boutique GLBs loaded! {p1['propsLoaded']}"
        perf1 = page.evaluate('window.floor3d.perf()')
        print('Perf telemetry (1F):', perf1)
        assert perf1['glbsLoaded'] == 22 and perf1['calls'] > 0 and perf1['textures'] > 0, perf1
        # Verify TapTap host bridge & default-off zero-intrusiveness rewarded ad slot + audio suspend/resume
        tap_check = page.evaluate("""() => {
          const defaultOff = typeof window.rewardedConstruction === 'undefined';
          const okReg = window.taptapBridge.registerRewardedAd({available: () => true, request: async () => ({cancelled: true})});
          const hasAfter = typeof window.rewardedConstruction?.available === 'function';
          window.taptapBridge.clearRewardedAd();
          const cleared = typeof window.rewardedConstruction === 'undefined';
          window.sfx.setPaused(true);
          const paused = window.sfx.isPaused();
          window.sfx.setPaused(false);
          const resumed = !window.sfx.isPaused();
          return {defaultOff, okReg, hasAfter, cleared, paused, resumed};
        }""")
        print('TapTap bridge & ad-slot contract:', tap_check)
        assert all(tap_check.values()), f"TapTap bridge contract failed: {tap_check}"
        assert p1['glbWalkers'] is True, "Some avatars fell back from Blender GLB!"
        ec = p1['exprCheck']
        print('Dynamic expressions check:', ec)
        assert len(ec['streetExprs']) >= 3 and ec['uniqueUvs'] >= 3, f"Expressions not varied across characters! {ec}"
        assert ec['annoyedUv0'] == [0.5, 0.5] and ec['isolatedUv1'] != [0.5, 0.5], f"Per-character expression UV isolation failed! {ec}"
        cashier_st = [s for s in p1['staffPos'] if s['role'] == 'cashier']
        assert cashier_st and cashier_st[0]['z'] < -3.8, f"Cashier staff should stand behind counter: {cashier_st}"
        demo_set = set(p1['demos'])
        print('Demographics present:', demo_set)
        assert {'woman', 'man', 'boy', 'girl'}.issubset(demo_set), f"Missing demographics: {demo_set}"

        # Screenshot 1F counter view (clean aisle, Blender GLB characters!)
        page.evaluate('window.__fbLookAt(0.0, 1.8, 0.0, -0.10)')
        page.wait_for_timeout(450)
        page.screenshot(path=str(ROOT / '.local' / 'verify_1f_clean.png'))

        # Real scene animation, without injecting positions or advancing the clock.
        page.wait_for_function("window.__seen.has('tea')",timeout=75000)
        page.evaluate("window.__fbLookAt(0.6,8.4,1.12,-.14)")
        page.wait_for_timeout(300)
        page.screenshot(path=str(ROOT / '.local' / 'verify_visits.png'))
        page.wait_for_function("window.__seen.size===3",timeout=75000)
        print("Observed activities",page.evaluate("[...window.__seen]"))
        page.evaluate("window.prop('serve_tea')")
        assert page.locator('[data-a=serveTea]').count() or '端出香氛花茶' in page.locator('body').inner_text()
        page.evaluate("document.querySelector('dialog[open]').close()")
        # 1b. Verify in-store staff garment-pickup -> walk to customer -> hold-up pitch interaction!
        ok_pitch = page.evaluate('window.floor3d.triggerPitch(0)')
        assert ok_pitch is True, "triggerPitch(0) failed!"
        pitched_state = None
        for _ in range(35):
            page.wait_for_timeout(350)
            st = page.evaluate('window.__fbProbe().staffPitch')
            active = [x for x in st if x['phase'] == 'pitching' and x['heldSku'] >= 0 and x['bubble']]
            if active:
                pitched_state = active[0]
                break
        print('Staff pitch state:', pitched_state)
        assert pitched_state is not None, f"Staff did not reach pitching state with garment & bubble! {st}"
        assert pitched_state['expr'] == 'excited' and pitched_state['uv'] == [0.5, 0], f"Pitching staff should display excited expression! {pitched_state}"
        # Frame camera cleanly on the pitching staff & customer
        sx, sz = pitched_state['x'], pitched_state['z']
        page.evaluate(f'window.__fbLookAt({sx + 0.1}, {sz + 2.1}, 0.0, -0.08)')
        page.wait_for_timeout(300)
        page.screenshot(path=str(ROOT / '.local' / 'verify_staff_pitch.png'))

        # Screenshot street view showing men, women, boys & girls + exterior Parisian storefront facade!
        page.evaluate('window.__fbLookAt(0.0, 11.4, 3.14, -0.06)')
        page.wait_for_timeout(450)
        page.screenshot(path=str(ROOT / '.local' / 'verify_diverse_crowd.png'))
        # Turn around on Spring Street (z=16.5 on expanded flagship) to face our sculpted Parisian storefront facade!
        page.evaluate('window.__fbLookAt(-0.4, 15.8, 0.0, 0.04)')
        page.wait_for_timeout(450)
        page.screenshot(path=str(ROOT / '.local' / 'verify_facade_live.png'))

        # 2. Check Jewelry & Bag/Shoe 3D pickup + click interaction modal on 1F & warehouse on layout
        print('Pickable count on 1F:', len(p1['pickables']), 'sample:', p1['pickables'][:6])
        assert any('珠宝' in x or '首饰' in x or '珍珠' in x for x in p1['pickables']), p1['pickables']
        assert any('鞋' in x for x in p1['pickables']), p1['pickables']
        # Lift a jewelry item into right hand and verify + screenshot
        lifted = page.evaluate("window.__fbLiftLabel('珍珠')")
        assert lifted, 'Failed to lift jewelry piece!'
        page.wait_for_timeout(350)
        page.screenshot(path=str(ROOT / '.local' / 'verify_jewelry_pickup.png'))
        page.evaluate('window.__fbPutDown()')

        # Click jewelry cabinet (fixture kind 39 -> FIXTURES_60[37] jewelry_case) & warehouse rack (fixture kind 55 -> FIXTURES_60[53] warehouse_rack)
        page.evaluate('window.inspectFixture(39, -1)')
        page.wait_for_timeout(250)
        j_title = page.locator('#panel h2').inner_text()
        print('Jewelry modal title:', j_title)
        assert '珍宝' in j_title or '首饰' in j_title
        page.evaluate('window.inspectFixture(55, -1)')
        page.wait_for_timeout(250)
        w_title = page.locator('#panel h2').inner_text()
        print('Warehouse modal title:', w_title)
        assert '仓储' in w_title and '库存' in w_title
        page.locator('dialog').evaluate('el => el.close()')

        # 3. Trigger B1 Runway Show -> auto-switches to B1, deploys carpet + spotlights, slow realistic speed, retracts cleanly
        page.evaluate("() => sync({...jobContext(), action:'store_event', event:'runway'})")
        page.wait_for_function('d?.shop?.currentFloor === 0')
        page.wait_for_timeout(1200)
        page.evaluate('window.__fbLookAt(0.0, 5.2, 0.0, -0.14)')
        page.wait_for_timeout(400)
        p_show1 = page.evaluate('window.__fbProbe()')
        t0 = time.time()
        page.wait_for_timeout(1000)
        p_show2 = page.evaluate('window.__fbProbe()')
        dt = time.time() - t0
        speeds = [abs(b - a) / dt for a, b in zip(p_show1['runwayModelsZ'], p_show2['runwayModelsZ'])]
        print('B1 live show probe:', p_show2['runwayVisible'], 'roll:', round(p_show2['runwayRoll'], 2), 'model speeds (m/s):', [round(v, 2) for v in speeds])
        assert p_show2['runwayVisible'] is True and p_show2['runwayRoll'] > 0.7
        assert max(speeds) < 1.6, f"Runway models still too fast! {speeds}"
        page.screenshot(path=str(ROOT / '.local' / 'verify_b1_show_live.png'))

        # Expire show cleanly in SQLite (simulating real server time expiry) -> verify red carpet retracts and hides completely!
        import sqlite3, json
        with sqlite3.connect(db_path) as db:
            raw = db.execute('select data from state').fetchone()[0]
            st = json.loads(raw)
            for u in st['users'].values():
                for sh in u.get('shops', []):
                    sh['showUntil'] = 0
            db.execute('update state set data=?', (json.dumps(st),))
            db.commit()
        page.wait_for_timeout(1600)
        p_after = page.evaluate('window.__fbProbe()')
        print('B1 after show probe:', p_after['runwayVisible'], 'roll:', p_after['runwayRoll'])
        assert p_after['runwayVisible'] is False and p_after['runwayRoll'] == 0, f"Red carpet did not retract! {p_after}"
        page.screenshot(path=str(ROOT / '.local' / 'verify_b1_retracted.png'))

        # 4. Verify multi-floor switching (2F -> 3F -> 4F -> 1F) keeps GPU label/cloth VRAM caches strictly bounded!
        for fl in (2, 3, 4, 1):
            page.evaluate(f"() => sync({{...jobContext(), action:'switch_floor', floor:{fl}}})")
            page.wait_for_function(f'd?.shop?.currentFloor === {fl}')
            page.wait_for_timeout(250)
            if fl == 3:
                page.evaluate("window.__fbLookAt(3.5,2.6,0,0)")
                page.evaluate("() => sync({...jobContext(),action:'serve_tea'})")
                page.wait_for_function("d.shop.teaCount>0",timeout=10000)
                print("3F tea accepted")
        perf_after = page.evaluate('window.floor3d.perf()')
        print('Perf telemetry after 5-floor tour:', perf_after)
        assert perf_after['labelCache'] <= 96 and perf_after['clothCache'] <= max(48, perf1['clothCache'] + 4), f"Floor VRAM cache leaked: {perf_after}"

        assert not errors, f"Page errors: {errors}"
        print('ALL FEEDBACK FIXES VERIFIED OK!')
        b.close()
finally:
    srv.terminate()
    try:
        srv.wait(timeout=3)
    except Exception:
        srv.kill()
    if db_path.exists():
        try: db_path.unlink()
        except OSError: pass
