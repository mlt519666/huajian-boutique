import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import '../public/catalog.js'
import '../public/display.js'

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const semver = /^\d+\.\d+\.\d+$/
const validTags = new Set(['挂装', '长挂', '裤装', '叠装', '小件', '鞋包', '珠宝', '模特套', '重点款', '高价值', '仓储', '周转'])
const validProtos = new Set([
  'RACK_WALL', 'RACK_ISLAND', 'RACK_LONG', 'RACK_PANTS',
  'SHELF_WALL', 'SHELF_GRID', 'CABINET_GLASS', 'TABLE_SHOW',
  'MANNEQUIN', 'WAREHOUSE', 'DECOR', 'SERVICE'
])

export function validateConfigs() {
  const balance = load('balance.json')
  const suppliers = load('suppliers.json')
  const fixtures = load('fixtures.json')
  const catalog = load('catalog.json')
  const onlineInvite = load('online_invite.json')
  const floorsStyles = load('floors_styles.json')
  const branches = load('branches.json')
  const staff = load('staff.json')

  for (const [name, doc] of [
    ['balance', balance], ['suppliers', suppliers], ['fixtures', fixtures], ['catalog', catalog],
    ['online_invite', onlineInvite], ['floors_styles', floorsStyles], ['branches', branches], ['staff', staff]
  ]) {
    assert.match(String(doc.schema_version || ''), semver, `${name}.json missing valid schema_version`)
  }

  // Balance invariants
  assert.ok(balance.startCash > 0 && balance.dailyRent > 0 && balance.tailorReward > 0)
  assert.equal(balance.moveSpeedLevels.length, 5, 'moveSpeedLevels must define 5 tiers')
  for (let i = 1; i < balance.moveSpeedLevels.length; i++) {
    assert.ok(balance.moveSpeedLevels[i].speed > balance.moveSpeedLevels[i - 1].speed)
    assert.ok(balance.moveSpeedLevels[i].cost > balance.moveSpeedLevels[i - 1].cost)
  }

  // Suppliers invariants
  assert.ok(suppliers.carton >= 1 && suppliers.discount > 0 && suppliers.discount <= 1)
  assert.ok(suppliers.depositRate >= 0 && suppliers.depositRate < 1)
  const supplierIds = new Set()
  for (const sup of suppliers.suppliers) {
    assert.ok(sup.supplier_id && !supplierIds.has(sup.supplier_id), `duplicate supplier_id ${sup.supplier_id}`)
    supplierIds.add(sup.supplier_id)
    assert.ok(sup.dailyLimit >= sup.dispatchLimit && sup.dispatchLimit > 0)
  }
  assert.equal(suppliers.suppliers.length, 6, 'base M1 suppliers must have 6 entries')

  // Fixtures invariants & parity with ShopDisplay
  assert.equal(fixtures.prototypes.length, 10, 'must declare 10 PRD fixture prototypes')
  const protoSet = new Set(fixtures.prototypes.map(p => p.prototype_id))
  const fixtureIds = new Set()
  for (const fx of fixtures.fixtures) {
    assert.ok(fx.fixture_id && !fixtureIds.has(fx.fixture_id), `duplicate fixture_id ${fx.fixture_id}`)
    fixtureIds.add(fx.fixture_id)
    assert.ok(validProtos.has(fx.prototype), `invalid prototype ${fx.prototype}`)
    assert.ok(Number.isInteger(fx.capacity) && fx.capacity >= 0)
    assert.ok(fx.sell_price >= 0 && fx.unlock_level >= 1)
    for (const tg of fx.accept_tags) assert.ok(validTags.has(tg), `invalid accept_tag ${tg}`)
    const layoutCode = fx.id === 0 ? 0 : fx.id + 2
    assert.equal(fx.capacity, globalThis.ShopDisplay.capacity(layoutCode), `capacity drift on fixture ${fx.fixture_id}`)
  }

  // Catalog invariants & referential integrity
  const itemIds = new Set()
  for (const item of catalog.items) {
    assert.ok(item.item_id && !itemIds.has(item.item_id), `duplicate item_id ${item.item_id}`)
    itemIds.add(item.item_id)
    assert.ok(validTags.has(item.display_tag), `invalid display_tag ${item.display_tag} on ${item.item_id}`)
    assert.ok(protoSet.has(item.shelf_primary), `unknown shelf_primary ${item.shelf_primary} on ${item.item_id}`)
    assert.ok(item.cost_price > 0 && item.suggest_price >= item.cost_price, `invalid pricing on ${item.item_id}`)
    assert.ok(item.box_qty >= 1 && item.unlock_level >= 1)
    if (item.core) {
      assert.ok(supplierIds.has(item.supplier_id), `core item ${item.item_id} references unknown supplier ${item.supplier_id}`)
    }
  }
  assert.equal(catalog.items.filter(x => x.core).length, 6, 'must have 6 core items')

  // Online invite (M2) invariants
  assert.equal(onlineInvite.stranger_lobby_enabled, false, 'M2 must keep stranger lobby disabled')
  assert.equal(onlineInvite.one_job_per_friend, true)
  assert.ok(onlineInvite.invite_link_ttl_sec >= 60 && onlineInvite.pending_timeout_sec >= 60)
  assert.ok(onlineInvite.max_collaborators >= 1 && onlineInvite.max_collaborators <= 8)
  assert.equal(onlineInvite.subsidy_daily_cap, balance.subsidyDailyCap)
  assert.ok(Array.isArray(onlineInvite.allowed_jobs) && onlineInvite.allowed_jobs.length === 4)
  assert.ok(Array.isArray(onlineInvite.preset_phrases) && onlineInvite.preset_phrases.length >= 5)

  // M3 Floors & Styles invariants
  assert.equal(floorsStyles.max_floors_total, 8)
  assert.equal(floorsStyles.b1_styles.length, 3, 'B1 must offer 3-of-1 styles')
  assert.equal(floorsStyles.upper_styles.length, 7, '1F~7F must offer 7 non-repeatable styles')
  assert.equal(floorsStyles.templates.length, 5, 'must declare T01-T05 floor templates')
  const styleIds = new Set()
  for (const st of [...floorsStyles.b1_styles, ...floorsStyles.upper_styles]) {
    assert.ok(st.style_id && !styleIds.has(st.style_id), `duplicate style_id ${st.style_id}`)
    styleIds.add(st.style_id)
    assert.equal(st.irreversible, true)
    assert.equal(st.max_count_global, 1)
    assert.ok(st.rack_cap > 0 && st.cost >= 0)
  }

  // M3 Branches invariants
  assert.equal(branches.max_branches, 2)
  assert.equal(branches.sale_distress_rate, 0.6)
  assert.equal(branches.branches.length, 3)
  assert.ok(branches.max_in_transit_transfers >= 1)

  // Staff invariants
  assert.equal(staff.max_per_shop, balance.maxStaffPerShop)
  assert.equal(staff.roles.length, 6)
  const roleIds = new Set()
  for (const r of staff.roles) {
    assert.ok(r.staff_role_id && !roleIds.has(r.staff_role_id), `duplicate staff_role_id ${r.staff_role_id}`)
    roleIds.add(r.staff_role_id)
    assert.ok(r.recruit_fee > 0 && r.daily_wage > 0)
  }

  return {
    balance: balance.schema_version,
    suppliers: suppliers.suppliers.length,
    fixtures: fixtures.fixtures.length,
    catalog: catalog.items.length,
    online_invite: onlineInvite.schema_version,
    floors_styles: floorsStyles.b1_styles.length + floorsStyles.upper_styles.length,
    branches: branches.branches.length,
    staff: staff.roles.length
  }
}

if (process.argv[1]?.endsWith('validate.mjs')) {
  console.log('Config validation OK:', validateConfigs())
}
