// What a tool-driven action records in a service's service.json.
//
// The screens write these fields themselves after each step (Register, Stake, Supply,
// Deploy). An assistant drives the same steps through the bridge, one tool call at a
// time, and until 0.1.37 nothing was recorded for those: a service deployed that way
// showed "not deployed from this machine" in My services, and its manifest held no
// host, operator, or stake transaction. This is the same record, decided in one place.
import type { Network } from './networks'

/** The per-network fields of service.json, as the screens write them. */
export type NetManifestFields = Partial<
  Record<
    | 'register_tx'
    | 'last_update_tx'
    | 'app_stake_tx'
    | 'app_wallet'
    | 'app_address'
    | 'supplier_stake_tx'
    | 'supplier_operator'
    | 'supplier_url'
    | 'deploy_host'
    | 'deploy_path'
    | 'deployed_at'
    | 'deploy_routes',
    string
  >
>

export interface ManifestRecord {
  service_id: string
  network: Network
  fields: NetManifestFields
}

export interface ManifestContext {
  /** The Settings name of the server the call named, for server tools. */
  server?: string
  /** tx-add-service: whether the service was already on chain before the call. */
  isUpdate?: boolean
  /** tx-stake-app: the staking wallet's address, when the wallet list has it. */
  appAddress?: string
  /** ISO time of the call. */
  now: string
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/**
 * The records one finished bridge call earns: none unless it succeeded for real (a dry
 * run and a failed transaction record nothing), and none for a call with no network or
 * no service. `data` is the request as the signer received it.
 */
export function manifestRecordsFor(
  op: string,
  data: Record<string, unknown>,
  result: Record<string, unknown>,
  ctx: ManifestContext
): ManifestRecord[] {
  if (result.ok !== true || data.dry === true || result.dry === true) return []
  const network = data.network as Network | undefined
  if (network !== 'main' && network !== 'beta') return []
  const txhash = str(result.txhash)
  const txOk = txhash !== '' && Number(result.code ?? 0) === 0
  const id = str(data.service_id)
  const one = (fields: NetManifestFields): ManifestRecord[] =>
    id ? [{ service_id: id, network, fields }] : []

  switch (op) {
    case 'tx-add-service':
      return txOk ? one({ [ctx.isUpdate ? 'last_update_tx' : 'register_tx']: txhash }) : []
    case 'tx-stake-app': {
      if (!txOk) return []
      const fields: NetManifestFields = { app_stake_tx: txhash }
      if (str(data.from)) fields.app_wallet = str(data.from)
      if (ctx.appAddress) fields.app_address = ctx.appAddress
      return one(fields)
    }
    case 'remote-stake-supplier': {
      if (!txOk || !Array.isArray(data.services)) return []
      return (data.services as { service_id?: unknown; url?: unknown }[])
        .filter((s) => str(s?.service_id))
        .map((s) => ({
          service_id: str(s.service_id),
          network,
          fields: {
            supplier_stake_tx: txhash,
            supplier_operator: str(data.operator_address),
            supplier_url: str(s.url),
            ...(ctx.server ? { deploy_host: ctx.server } : {}),
            ...(str(data.path) ? { deploy_path: str(data.path) } : {})
          }
        }))
    }
    case 'supplier-run': {
      // add-service is the step that connects a backend to this network's relayer, the
      // last one the Deploy screen runs before it records the deployment.
      if (data.step === 'add-service' && data.stage !== true)
        return one({
          ...(ctx.server ? { deploy_host: ctx.server } : {}),
          ...(str(data.path) ? { deploy_path: str(data.path) } : {}),
          deployed_at: ctx.now
        })
      if (data.step === 'add-routes' && Array.isArray(data.routes))
        return one({
          deploy_routes: (data.routes as { path?: unknown }[]).map((r) => str(r?.path)).join(',')
        })
      if (data.step === 'remove-routes') return one({ deploy_routes: '' })
      return []
    }
    default:
      return []
  }
}

/**
 * service.json with one record merged into its network. Text that does not parse is
 * left alone (null): a manifest someone is editing is not replaced by a near-empty one.
 * Written as the screens write it, two-space JSON with no trailing newline.
 */
export function applyManifestRecord(text: string, rec: ManifestRecord): string | null {
  let m: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    m = parsed as Record<string, unknown>
  } catch {
    return null
  }
  const networks =
    m.networks && typeof m.networks === 'object' && !Array.isArray(m.networks)
      ? (m.networks as Record<string, unknown>)
      : {}
  const current =
    networks[rec.network] && typeof networks[rec.network] === 'object'
      ? (networks[rec.network] as Record<string, unknown>)
      : {}
  m.networks = { ...networks, [rec.network]: { ...current, ...rec.fields } }
  return JSON.stringify(m, null, 2)
}
