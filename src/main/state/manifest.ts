// Writes what a bridge call earned into the service folders (core/bridge-manifest.ts).
// A service is found by the ID its service.json declares, in its source folder, the way
// the window picks it. A service with no folder on this machine is skipped.
import { promises as fs } from 'node:fs'
import { join, resolve } from 'node:path'
import { applyManifestRecord, type ManifestRecord } from '@core/bridge-manifest'
import { sourceFolderFor, type ServiceFolderInfo } from '@core/service-folders'
import { exists, readText, writeText } from './files'
import { log } from './log'
import { readSettings } from './settings'

async function serviceFolders(root: string): Promise<ServiceFolderInfo[]> {
  const out: ServiceFolderInfo[] = []
  for (const d of await fs.readdir(root, { withFileTypes: true })) {
    if (!d.isDirectory()) continue
    const text = await readText(join(root, d.name, 'service.json'))
    if (text === null) continue
    let id = ''
    let card = 'card.json'
    try {
      const m = JSON.parse(text) as { service_id?: unknown; card?: unknown }
      if (typeof m.service_id === 'string') id = m.service_id
      if (typeof m.card === 'string' && m.card) card = m.card
    } catch {
      continue
    }
    out.push({
      folder: d.name,
      id: id || d.name,
      hasCard: exists(resolve(root, d.name, card)),
      hasDockerfile: exists(join(root, d.name, 'backend', 'Dockerfile'))
    })
  }
  return out
}

/** Never throws: a record that cannot be written must not fail the call that earned it. */
export async function recordManifests(records: ManifestRecord[]): Promise<void> {
  if (!records.length) return
  try {
    const s = await readSettings()
    if (!s.servicesRoot || !exists(s.servicesRoot)) return
    const root = resolve(s.servicesRoot)
    const folders = await serviceFolders(root)
    for (const rec of records) {
      const f = sourceFolderFor(folders, rec.service_id)
      if (!f) continue
      const p = join(root, f.folder, 'service.json')
      const text = await readText(p)
      const next = text === null ? null : applyManifestRecord(text, rec)
      if (next === null) {
        log.warn('manifest not recorded', { service_id: rec.service_id, folder: f.folder })
        continue
      }
      await writeText(p, next)
    }
  } catch (e) {
    log.warn('manifest record failed', { error: (e as Error).message })
  }
}
