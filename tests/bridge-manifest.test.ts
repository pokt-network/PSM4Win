import { describe, it, expect } from 'vitest'
import { applyManifestRecord, manifestRecordsFor, type ManifestRecord } from '@core/bridge-manifest'

const now = '2026-12-12T00:00:00.000Z'
const tx = { ok: true, txhash: 'ABC', code: 0 }

describe('what a bridge call records in service.json', () => {
  it('records a registration, and an update as an update', () => {
    const data = { network: 'main', service_id: 'svc', name: 'S', compute_units_per_relay: 1 }
    expect(manifestRecordsFor('tx-add-service', data, tx, { now, isUpdate: false })).toEqual([
      { service_id: 'svc', network: 'main', fields: { register_tx: 'ABC' } }
    ])
    expect(
      manifestRecordsFor('tx-add-service', data, tx, { now, isUpdate: true })[0].fields
    ).toEqual({ last_update_tx: 'ABC' })
  })

  it('records the application stake with its wallet and address', () => {
    const data = { network: 'beta', service_id: 'svc', stake_upokt: 1, from: 'app-svc' }
    expect(
      manifestRecordsFor('tx-stake-app', data, tx, { now, appAddress: 'pokt1app' })[0].fields
    ).toEqual({ app_stake_tx: 'ABC', app_wallet: 'app-svc', app_address: 'pokt1app' })
  })

  it('records a supplier stake on every service it lists, each with its own URL', () => {
    const data = {
      network: 'main',
      path: '/opt/pocket/supplier-main',
      operator_address: 'pokt1op',
      services: [
        { service_id: 'a', url: 'https://a.example', rpc_type: 'REST' },
        { service_id: 'b', url: 'https://b.example', rpc_type: 'REST' }
      ]
    }
    const recs = manifestRecordsFor('remote-stake-supplier', data, tx, { now, server: 'cherry' })
    expect(recs.map((r) => r.service_id)).toEqual(['a', 'b'])
    expect(recs[1]).toEqual({
      service_id: 'b',
      network: 'main',
      fields: {
        supplier_stake_tx: 'ABC',
        supplier_operator: 'pokt1op',
        supplier_url: 'https://b.example',
        deploy_host: 'cherry',
        deploy_path: '/opt/pocket/supplier-main'
      }
    })
  })

  it('records the deployment when the backend is connected to the relayer', () => {
    const run = (step: string, extra: Record<string, unknown> = {}): ManifestRecord[] =>
      manifestRecordsFor(
        'supplier-run',
        { network: 'main', step, service_id: 'svc', path: '/opt/pocket/supplier-main', ...extra },
        { ok: true },
        { now, server: 'cherry' }
      )
    expect(run('add-service')).toEqual([
      {
        service_id: 'svc',
        network: 'main',
        fields: {
          deploy_host: 'cherry',
          deploy_path: '/opt/pocket/supplier-main',
          deployed_at: now
        }
      }
    ])
    // A staged add-service starts nothing; the other steps deploy nothing by themselves.
    expect(run('add-service', { stage: true })).toEqual([])
    expect(run('deploy')).toEqual([])
    expect(run('status')).toEqual([])
    expect(run('add-routes', { routes: [{ path: '/peer', port: 9000 }] })[0].fields).toEqual({
      deploy_routes: '/peer'
    })
    expect(run('remove-routes')[0].fields).toEqual({ deploy_routes: '' })
  })

  it('records nothing for a dry run, a failure, or a transaction the chain refused', () => {
    const data = { network: 'main', service_id: 'svc' }
    expect(manifestRecordsFor('tx-add-service', { ...data, dry: true }, tx, { now })).toEqual([])
    expect(manifestRecordsFor('tx-add-service', data, { ok: true, dry: true }, { now })).toEqual([])
    expect(manifestRecordsFor('tx-add-service', data, { ok: false }, { now })).toEqual([])
    expect(
      manifestRecordsFor('tx-add-service', data, { ok: true, txhash: 'ABC', code: 5 }, { now })
    ).toEqual([])
    expect(manifestRecordsFor('tx-fund-wallet', data, tx, { now })).toEqual([])
    expect(
      manifestRecordsFor('supplier-run', { step: 'add-service' }, { ok: true }, { now })
    ).toEqual([])
  })
})

describe('merging a record into service.json', () => {
  const rec = { service_id: 'svc', network: 'main' as const, fields: { deployed_at: now } }

  it('keeps every other field and the other network', () => {
    const before = JSON.stringify({
      service_id: 'svc',
      compute_units_per_relay: 5,
      networks: { beta: { register_tx: 'B' }, main: { register_tx: 'M' } }
    })
    expect(JSON.parse(applyManifestRecord(before, rec) as string)).toEqual({
      service_id: 'svc',
      compute_units_per_relay: 5,
      networks: { beta: { register_tx: 'B' }, main: { register_tx: 'M', deployed_at: now } }
    })
  })

  it('creates networks when the manifest has none', () => {
    const out = applyManifestRecord('{"service_id":"svc"}', rec) as string
    expect(JSON.parse(out).networks.main.deployed_at).toBe(now)
    expect(out.endsWith('}')).toBe(true)
  })

  it('leaves a manifest it cannot parse alone', () => {
    expect(applyManifestRecord('{ not json', rec)).toBeNull()
    expect(applyManifestRecord('[]', rec)).toBeNull()
  })
})
