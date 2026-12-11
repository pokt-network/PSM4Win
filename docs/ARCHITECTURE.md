# Architecture: from the HTA to Electron

This document maps every piece of the Windows HTML Application in `reference/hta-app/` onto the Electron app, and fixes the decisions that the rest of the port follows. `SIGNER-CONTRACT.md` and `SCREENS.md` hold the detail; this is the shape.

## 1. What the HTA is, mechanically

| HTA piece | Lines | Role | Electron equivalent |
|---|---|---|---|
| `PocketServiceManager.hta` | 646 | Markup only. Custom chrome plus one hidden panel per screen. | React component tree, `SCREENS.md` section 6 |
| `app.js` | 2,895 | All UI logic, ES5 for the IE11 engine. Reads the chain over HTTPS (`MSXML2.ServerXMLHTTP`), reads and writes files (`Scripting.FileSystemObject`, `ADODB.Stream`), launches the signer (`WScript.Shell`). Never touches the keyring. | `src/renderer` (screens) + `src/core` (protocol logic) + a handful of preload calls for files |
| `app.css` | 291 | Theme. No custom properties, no grid, because of IE11. | `src/renderer/styles/app.css`, converted to custom properties, otherwise the same rules and class names |
| `signer.ps1` | 1,057 | The only code that runs `pocketd` in Docker, opens the keyring, unseals the passphrase, or talks to a server over SSH. Takes a request JSON file, prints a result JSON. | `src/main/signer/` (TypeScript), same operation names, same command shapes |
| `runner.cmd` | 7 | Runs the signer hidden and leaves `.out`, `.err`, `.done` files that `app.js` polls every 300 ms with a 240 s default timeout. | Gone. `ipcMain.handle` awaits a spawned child; progress streams back as events. |
| `winshell.ps1` | ~250 | Win32 surgery: strips the native title bar mshta will not drop, sets the app identity and icon, implements minimise and maximise, stays resident so Windows keeps the icon. | Gone. `new BrowserWindow({ frame: false, icon })`, `-webkit-app-region: drag`, `win.minimize()` / `maximize()` over IPC. |
| `install-shortcut.*` | | Desktop and Start menu shortcuts with the icon. | Gone. The NSIS installer creates them. |
| `server/` | | Templates and `supplier.sh` shipped to a supplier host by Provision. | `resources/server/`, bundled as `extraResources`. Owned by this app since the HTA was retired; no longer kept byte-identical with any other copy. |
| `assets/` | | Rubik (three weights), logos, icon. | `resources/` and `src/renderer/assets/`. |

Runtime dependencies the HTA had and the Electron app drops: Windows PowerShell (all of the signer), Python (card validation via the Skill's `validate_card.py`; the app skipped validation when the script was missing), `mshta`. Dependencies it keeps: Docker Desktop, the `pocketd` and `pocket-ap` images, and the Windows OpenSSH client (`ssh`, `scp`) plus `tar`.

## 2. Process model

```
┌──────────────────────── main (Node, privileged) ─────────────────────────┐
│ state/        app data folder, settings, wallet metadata, history, log     │
│ signer/       port of signer.ps1: one module per area, named operations    │
│   docker.ts   spawn docker; the passphrase-through-environment technique   │
│   ssh.ts      spawn ssh / scp / tar with argument arrays                   │
│   wallet.ts   import, create, recover, list, export, remove, status        │
│   tx.ts       add-service, stake-app, delegate, fund, unstake              │
│   server.ts   ssh-test, supplier-ship, supplier-run, deploy, add/remove    │
│   test.ts     relay-call via pocket-ap, validate-card via core             │
│ ipc/          one ipcMain.handle per operation; zod-validated payloads;    │
│               progress events via webContents.send('psm:progress', ...)    │
│ migration/    importFromHta(): reads %LOCALAPPDATA%\PocketServiceManager   │
│ window.ts     frameless BrowserWindow, icon, min/max/close handlers        │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ contextBridge (preload)
┌───────────────────────────────┴──────────────────────────────────────────┐
│ window.psm: { wallet: {...}, tx: {...}, server: {...}, test: {...},        │
│               files: { readServiceFolders, readText, writeText, pickDir }, │
│               window: { minimize, maximize, close },                       │
│               onProgress(runId, cb) }                                      │
└───────────────────────────────┬──────────────────────────────────────────┘
┌───────────────────────────────┴──── renderer (React, sandboxed) ─────────┐
│ core/ (shared, pure)  lcd client, live params, arithmetic, preflight,      │
│                       card builder + validator, folder discovery           │
│ store/                network, theme, owner wallet, wallets, settings,     │
│                       docker status, live params, block height/time        │
│ screens/  components/  per SCREENS.md                                      │
└──────────────────────────────────────────────────────────────────────────┘
```

Decisions:

- **The renderer reads the chain directly** over `fetch` to the Sauron LCD, exactly as `app.js` did with `lcd(path)`. It is public, read-only data, and keeping it in the renderer keeps the main process small. The CSP `connect-src` lists the two LCD hosts, the two indexers (`data.pocket.network`, `data.beta.pocket.network`, for what the LCD cannot filter, such as an owner's suppliers; Electron 0.1.18), and the explorer. `src/core/lcd.ts` is shared with main so the signer can do its own preflight reads (balance before a spend, service existence) without trusting the renderer.
- **The main process owns every file the app writes.** `settings.json`, `wallet.json`, `wallets.json`, `history.jsonl`, `relay-tests.log`, `app.log`, `runs/`, `work/`. The renderer asks through `window.psm.files` and gets validated objects back, never raw paths to write to. Service folders under `settings.servicesRoot` are the exception where the renderer needs to read and write user files (`service.json`, `card.json`, `deploy/`); expose `readServiceFolders()`, `readServiceFile(id, name)`, `writeServiceFile(id, name, text)` constrained to that root.
- **Long operations narrate.** The HTA narrated multi-step runs (Provision, Deploy, Test, Supply) by appending status lines as each signer call returned. In Electron each operation gets a `runId`; the handler emits `{ runId, step, level, text, sub }` progress events and resolves with the final result. The renderer's narrated-run component subscribes by `runId`. Keep the HTA's step texts; users have seen them.
- **Timeouts and cancellation.** Default 240 s as in the HTA, per-operation overrides where the HTA had them (image pulls, provision, deploy). Cancellation kills the child process tree and marks the run cancelled in the log. The HTA had no cancel; add it, it is cheap in Node.
- **One operation at a time per keyring.** The HTA serialised signer calls implicitly through the UI. Enforce it in main with a mutex around any operation that opens the keyring, so two renderer actions cannot race a `pocketd` sequence number.

## 3. The signer port

`SIGNER-CONTRACT.md` is the specification; these are the porting rules.

- Operation names, request fields, and result fields stay identical. A screen ported later must be able to call the same operation with the same payload as `app.js` did, so that parity checks are mechanical.
- Commands are built as argument arrays. Where `signer.ps1` composed a remote shell line for `ssh` (Provision, Supply on the server), the remote string is still a string, but every interpolated value is validated against a strict pattern first (service IDs, paths, hostnames, key names, amounts), and no user free text ever reaches a remote command line.
- The passphrase never touches a host command line. The HTA passed it into the container through `docker run -e` and had `printf` pipe it to `pocketd`'s prompt inside the container. Keep exactly that: `spawn('docker', ['run', '--rm', '-v', '<volume>:/home/pocket/.pocket', '-e', 'PSM_STDIN', '--entrypoint', 'sh', image, '-c', '<printf "%s" "$PSM_STDIN" | pocketd ...>'])` with `PSM_STDIN` set in the child's environment only, and the inner command unchanged (contract section 2.5 and 4.4). Do not try stdin from Node; the HTA's author found docker's stdin from Windows unreliable, and the port should not re-learn that.
- Secrets entering the signer (a hex key at import, a mnemonic at recovery) go from the renderer to main over IPC once, in memory, and from main into the child's environment. They are never written to `runs/` (the HTA wrote request files to disk and shredded them; the port has no request files). The result of an export is returned once to the renderer and not logged.
- Verification reaches the log. The renderer confirms a transaction by reading the chain, and those reads happen in the renderer, so nothing about them used to reach `app.log`: a verification that failed because the node did not answer left no trace once the screen reloaded. `app:log-verify` is the one channel the renderer may log through (`VerifyReport` in `src/core/contract.ts`, `verifyReportSchema` in `src/main/ipc/schemas.ts`). Its fields are enums, numbers, a transaction hash and service ids that match a pattern, so nothing can carry a chosen string, secret or otherwise, into the file; unknown fields are stripped like every other payload, redaction still applies at the sink, and only a verification that did not confirm is written. It is not a general logging API and must not grow one.
- Transaction results: the signer parses the `-o json` output for `txhash` and `code` (tolerating log noise before the first `{`, and reading the gas estimate from stderr), appends to `history.jsonl`, and returns `{ ok, txhash, code, raw_log, gas, error }`. It does not wait for inclusion; the HTA's `app.js` polled the LCD afterwards and read the object back from the chain to verify. Keep that split: signer returns fast, renderer (or `core`) confirms inclusion. Explorer links are built in the renderer from `core/networks.ts`.
- The self-test mode in the HTA (`selftest` in `app.js`, which drove a scripted run against Beta and wrote `selftest.txt`) becomes `npm run selftest:beta`, a Node script that calls the signer module directly, without the renderer, and prints a table. It is the phase 1 exit criterion.

## 4. Docker and SSH drivers

- Detect Docker Desktop with `docker version --format json`; start it with the path the HTA used (`Docker Desktop.exe` under Program Files) and poll, as the HTA did. Pull images with progress streamed to the run.
- Pin the `pocketd` image tag in `src/core/versions.ts`. The HTA used `ghcr.io/pokt-network/pocketd:latest`, which means a chain upgrade could silently change behaviour between two runs. Show the pinned tag in Settings and offer "Update pocketd image" as an explicit action.
- The keyring volume is `pocket-service-manager-keyring`, mounted at the container's home. Keep the name so the volume is shared with the HTA during the transition.
- SSH uses the server entry from settings (`host`, `port`, `user`, `keyPath`) with `-o BatchMode=yes -o StrictHostKeyChecking=accept-new` as the HTA did. `scp` for single files, `tar | ssh tar` for the backend archive. Operator keys are created and used on the server and never fetched.

## 5. Window and chrome

- `BrowserWindow({ width: 1320, height: 900, minWidth: 1000, minHeight: 700, frame: false, backgroundColor: <theme background>, icon: resources/pocket.ico, webPreferences: { preload, contextIsolation: true, sandbox: true, nodeIntegration: false } })`. Centre on first launch; remember bounds in `settings.json` under `window`.
- The title bar is the HTA's own markup with `-webkit-app-region: drag`; buttons and inputs inside it get `no-drag`. Double-click toggles maximise. Resize is native (Electron handles frameless resize borders on Windows).
- `// phase 3`: on macOS this becomes `titleBarStyle: 'hidden'` with `trafficLightPosition` and the custom minimise and close buttons hidden.
- The MainNet banner and coral accent are theme state, not chrome state; they live in the store and apply a class on the root element as `app.js` did with `applyNetworkUi()`.

## 6. Data folder

`app.getPath('userData')` = `%APPDATA%\Pocket Service Manager`.

| File | Shape | Notes |
|---|---|---|
| `settings.json` | `MIGRATION.md` section 2 | Same keys as the HTA plus `window` and `schemaVersion`. |
| `wallet.json` | owner wallet name and address (exact fields in `SIGNER-CONTRACT.md`, owner import) | Owner wallet metadata. Nothing secret. |
| `wallets.json` | a JSON array of `{ name, address, service_id, created_at, source }` | Application wallets. Nothing secret. `source` is `create`, `recover`, or `import`. |
| `history.jsonl` | one JSON object per line: `{ network, op, service_id, txhash, code, extra }` plus the timestamp `Add-History` adds (see contract) | Activity screen. Append-only. |
| `relay-tests.log` | text, one run per block | Test screen's View log. |
| `keyring.pass.enc` | bytes from `safeStorage.encryptString` | The keyring passphrase. Never read outside `signer/docker.ts`. |
| `app.log` | JSON lines, redacted at the sink | New. |
| `runs/`, `work/` | scratch | Cleared on start. |

Read JSON files with a BOM-tolerant parser: the HTA's PowerShell wrote UTF-8 with a byte-order mark, and the importer copies those files as they are.

## 7. Local MCP action bridge

The bridge is the second half of phase 2: the app exposes its own operations to an assistant on the same PC, so that an assistant can drive it instead of narrating buttons. `reference/mcp/src/compat.json` records it under `electron-0.1.0` (`local_mcp_bridge`), and the remote read-only MCP server stays what it was.

**Transport.** MCP over Streamable HTTP, JSON responses only (every tool call resolves to one result; no SSE stream and no session id). The server is `node:http` in the main process (`src/main/bridge/server.ts`), bound to `127.0.0.1` on `settings.bridgePort` (default `BRIDGE_DEFAULT_PORT` in `src/core/versions.ts`), one path `/mcp`, POST only. Requests need `Authorization: Bearer <token>`; a request with an `Origin` header that is not this machine is refused (DNS rebinding). Request timeouts are disabled because a deploy can run for minutes.

**Token.** 32 random bytes as hex, stored in `bridge.token` in the app data folder, created on first start and rotated from Settings. It is compared in constant time. Settings shows it masked. "Add to Claude Code" (`src/main/bridge/claudeConfig.ts`) writes the one entry Claude Code needs, `mcpServers.psm` with the endpoint and the bearer header, into Claude Code's user-level settings file (`~/.claude.json`): the file is read whole, only that key changes, and it is written back atomically; a file that does not parse is never touched. A token rotation or port change refreshes the entry when it is installed. The same entry serves the Claude desktop app's Code tab and a terminal; the chat side's custom connectors need a public https URL and cannot use the bridge.

**Off by default.** `settings.bridgeEnabled` starts false; the Settings "Claude Integration" panel turns it on and off, changes the port, and rotates the token. Status and a per-call activity event reach the renderer over `psm:bridge-status` and `psm:bridge-activity` so the screens refresh after an assistant acts.

**Tools.** The table lives in `src/core/bridge.ts` (pure, unit-tested) as `psm_*` tools, one per named operation plus `psm_status` (network, owner address, Docker, services folder, servers and their stacks, and a `next_step` when the owner wallet is missing or no server is provisioned for the network: set up the server in the app, never provision or stake with pocketd on the command line). `psm_register_service` refuses a new service on a network with no provisioned server (`serverFirstNote()`); the app window alone can override that, for a service someone else will supply. The operations that carry a key or a phrase in either direction are not on the bridge at all: `wallet-import`, `wallet-import-app`, `wallet-create`, `wallet-recover`, `wallet-export`, `wallet-delete` (`BRIDGE_EXCLUDED_OPS`, asserted by a test), and with them `supplier-import-operator` (a pasted operator key) and, from 0.1.24, `service-settings-write` (a service's settings, secrets among them). Withheld by choice rather than for a secret (`BRIDGE_APP_ONLY_OPS`): `tx-unstake-app`, `tx-return-to-owner`, and `service-restart`, which pauses relays on every network the backend serves. A service's settings can be read (`psm_service_settings`, secrets only as set or not set) and its declared check run (`psm_service_settings_check`) over the bridge. Server-scoped tools take `server` (a Settings entry name); main resolves host, port, user, and key path from Settings and defaults the stack directory, deploy root, owner address, and operator address, so no SSH key path or address needs to travel over the bridge. Arguments are validated with the same zod request schemas as IPC before the signer runs.

**Confirmation.** `needsConfirmation(tool, args)` decides: every `tx-*` and `remote-stake-supplier` call unless `dry: true`; `wallet-remove` always; `supplier-run` only for the `publish` step, which signs a self-transfer on the server. The main process builds a plain-language summary and a facts table, sends `psm:bridge-confirm` to the window (restoring and focusing it), and waits up to five minutes for `bridge:confirm-reply` carrying the request nonce; anything else is a decline and nothing is signed. On MainNet, and for the destructive wallet removal, the dialog requires the same typed token as the screen would (service ID, wallet name, server name, `SEND`, `UNSTAKE`). A compromised renderer cannot approve on its own: the gate is main's, keyed by a nonce it generated. The window shows one request at a time, oldest first (`src/renderer/src/lib/bridge.tsx`): a request that arrives while any dialog is open waits, with a toast, and opens when that dialog closes; a request whose dialog another dialog replaces goes back to the head of the queue. Only Decline, Escape, and main's five-minute expiry decline. Until 0.1.28 a second request, or any dialog the app opened, replaced the first and declined it on the spot, so an assistant that sent two requests close together got "Not approved" within seconds for the first with no dialog ever seen (user report, 2026-10-12).

**What an assistant sees.** Results are the signer's result objects, verbatim, as both text and `structuredContent`; a failed operation is a tool result with `isError`, not a protocol error. `initialize` returns instructions that state the rules above, and every tool description says whether it confirms.

**Performance on the bridge (0.1.27).** `psm_status` carries `supplier_warnings`: the Performance monitor's latest pass, one entry per stack that has stopped claiming (`server`, `network`, `operator`, `kind`, `text`, `checked_at`). `psm_supplier_run` offers the read-only `health` step; `restart-miner` is refused there (`BRIDGE_REFUSED_STEPS`) and done in the window.

## 8. Updater

`src/main/update/index.ts` asks the repository's latest-release endpoint (`RELEASES_API` in `src/core/update.ts`) 20 s after start, every six hours, and when Settings, Start here, "Check for updates" is pressed. The tag is compared with `app.getVersion()` numerically (`compareVersions`); a newer release puts a link in the header, left of the Docker status, and an "Install" button on the Updates panel. "Install" depends on how the copy was installed (`detectInstallKind`): a Scoop copy (`...\scoop\apps\...`) opens a console running `scoop update pocket-service-manager` and quits so the files can be replaced (this is the second and last place the app relies on the user's PowerShell, through Scoop's own shim); an installer copy (an uninstaller beside the executable) downloads `PocketServiceManager-Setup-<version>.exe`, verifies its SHA-256 against the release's `SHA256SUMS`, starts it, and quits; a portable copy downloads the zip to Downloads, verifies it, and shows it; a development build reports only. Downloads are accepted only from `https://github.com/pokt-network/PSM4Win/releases/download/`, and a file whose hash does not match is deleted. The release workflow must therefore keep publishing the installer, the zip, and `SHA256SUMS` under those exact names (docs/PACKAGING.md).

## 8a. Performance monitor and the system tray (0.1.27)

**Why.** A supplier's miner can stop claiming while its container stays "running" and its relayer keeps serving: on 2026-10-04 a MainNet miner's block subscription went silent (RelayMiner issue #45) and it claimed nothing for eight days, with nothing on the server or in the app to say so. Operators who never look at their servers have to be told.

**Monitor (`src/main/performance.ts`).** In the main process, a minute after start and then every 30 minutes, also while the window is hidden: for every server and both networks with a provisioned stack, `supplier-run` `health` over SSH (read-only), the network's head height and shared parameters from the LCD, and, only when the verdict depends on them, the claims the supplier made from the indexer (`verdictWithClaims` and `claimedSessions` in `src/core/performance.ts`). `judgeStack` warns when the miner is not running; when the newest height it logged is more than four sessions behind the head; or when the last four session periods in which the miner opened sessions, all with their claim windows closed (session end + 1 + `claim_window_open_offset_blocks` + `claim_window_close_offset_blocks`), have no claim on chain. A supplier that served nothing is never warned about. The stack is judged first without claims; only a verdict that would be "not claiming" reads the claims of the four judged periods (`getCreatedClaimsList` with `fromSessionEndHeight`, one request with their count and the indexer's `_metadata.lastProcessedHeight`). When the indexer has not yet reached the close of the newest judged claim window, or the claims could not all be read, the check says it could not be made (badge "unknown", no notification) instead of "not claiming". Each new warning shows a Windows notification ("<server> is not claiming on <network>"), once per episode; clicking it opens the window on Performance. The results reach the renderer as `psm:performance` and the tray's tooltip counts the warnings. A stack whose helper predates layout 5 cannot be checked and says to press Update stack.

**Tray (`src/main/tray.ts`).** With `settings.trayEnabled` (default on), closing the window hides it and the app keeps running in the system tray; the tray menu opens the window, checks now, or quits. The first hide shows a notification saying so. Quitting from the tray, the updater, and Windows shutdown still quit (`before-quit`). `settings.startWithWindows` (default off, packaged builds only) registers a sign-in entry with `--hidden`, which starts the app in the tray; for a Scoop install the entry points at `apps\pocket-service-manager\current\`, which survives updates (`loginItemPath`). Started hidden with the tray off, the window shows, so the app is never out of reach. A second start shows the window.

## 8b. Upgrade check: RelayMiner releases and network upgrades (0.1.28)

**Decisions (product owner, 2026-10-12).** The RelayMiner releases often, and a new one must not wait for an app release: the app follows upstream's `latest` release. poktroll upgrades come with app releases when the app needs one; the app's stacks use the public endpoints (Sauron), so a network upgrade asks nothing of them and the app only says it is coming. The app never updates a stack on its own: the owner presses Update stack.

**Check (`src/main/upgrades.ts`, pure part `src/core/upgrades.ts`).** 30 s after start, every six hours, and with Settings, Start here, "Check for updates": GitHub's `releases/latest` for `pokt-network/pocket-relay-miner` (drafts and prereleases are never "latest"), counted only when the tag is a plain `vX.Y.Z` and ghcr.io serves its image (anonymous pull token, then `HEAD` the manifest). `relayminerTarget` takes it when it is newer than `RELAYMINER_VERSION`, which is now the floor and the fallback, never something to go below. Per network: `node_info` `application_version`, `cosmos/upgrade/v1beta1/current_plan`, and when there is no plan on chain the raw `tools/scripts/upgrades/upgrade_tx_v<next>_<net>.json` from poktroll `main` for the next patch and the next minor version (raw files, not the rate-limited API; `"UPDATE_ME"` means the height is not set). The time is estimated from the block time measured over the last 1,000 blocks. An upgrade whose height has been reached is no longer shown. Results reach the renderer as `psm:upgrades`.

**Update stack.** `supplier-ship` writes `RELAYMINER_IMAGE` from the target the check holds (`src/main/relayminer-target.ts`, so the signer does not load notification code) and returns it as `relayminer`; Provision records it on the stack entry (`relayminer`) when it finishes, and the import wizard when it stages. Entries from 0.1.27 (layout 5) without the field ran v0.1.2 (`stackRelayminer`). `stackNeedsUpdate(st, target)` is true for an older layout, an older RelayMiner, or an older pocketd: since 0.1.36 `supplier-ship` also returns `pocketd` (`POCKETD_VERSION`, the image it writes into `stack.env` for the operator-signed transactions `supplier.sh` runs), Provision and the import wizard record it on the stack entry, and `stackPocketdBehind` counts an entry without it (provisioned before 0.1.36) as older. Updating for pocketd alone restarts nothing: the RelayMiner image is unchanged, so relays do not pause. It never ships an older RelayMiner than the stack already runs: the SSH step that creates the directory also prints the existing `stack.env` `RELAYMINER_IMAGE` line, and `relayminerToShip` keeps that tag when it is newer than the target (a stack updated by hand, or Update stack pressed before the upgrade check has run, which until 0.1.36 put the floor back). `supplier.sh start` pulls the image and validates both configs with it before anything restarts, so a release whose config checks fail leaves the running stack as it was.

**Notices.** A newer RelayMiner than a provisioned stack runs: one Windows notification per version per run (clicking opens Suppliers), a Dashboard `.warnbox` for the current network, `badge warn` "RelayMiner <v> available" on Suppliers and Settings, Servers, and Update stack. A network upgrade: a Dashboard `.warnbox` and a line on the Updates panel, no notification. When the network runs a newer poktroll than `POCKETD_VERSION`, the same places say so and that the app will offer an update.

## 9. Versions

Keep in `src/core/versions.ts` and update here in the same commit:

| Item | Value at handoff | Pinned in `src/core/versions.ts` (2026-09-15) |
|---|---|---|
| Electron | `ELECTRON_VERSION` = 45.7.0 (Chromium 156.0.8078.129, Node 24.23.0), pinned exactly in `package.json`, for the Chromium/V8 backports up to 2026-12-09 and Node 24.23.0 (the November 2026 Node.js security release; no Electron yet bundles 24.24.0, the December one). 45.2.3 (Chromium 156, Node 24.22.2) from 0.1.32, for the November 2026 Node.js and Chromium security fixes. Electron 45 deprecates the synchronous `safeStorage` calls (removed in 46), so `src/main/signer/passphrase.ts` uses the asynchronous ones, which read files the synchronous ones sealed and re-seal when Windows rotates its key. Was 44.9.3 until 0.1.31, 44.5.1 until 0.1.30 (44.9.3 carries the 2026-10-21 Chromium and V8 security backports), and 39.8.10 until 0.1.21, which Electron no longer supported. From 42 the electron package does not download its binary on install; `postinstall` runs its installer. | 45.7.0 (2026-12-09) |
| pocketd image | `ghcr.io/pokt-network/pocketd` (HTA: `:latest`; pin to the tag matching v0.1.35 at first build) | `ghcr.io/pokt-network/pocketd:0.1.37` (the `v`-prefixed tag does not exist on ghcr); from 0.1.35, after both networks applied the v0.1.37 upgrade (MainNet at height 1005645, Beta at 814591, 2026-11-12). Its only CLI change adds the service supplier allowlist (`q service supplier-allowlist`, `q service is-supplier-allowed`, `tx service update-supplier-allowlist`), which the app does not use yet; RelayMiner v0.1.6 claims on it unchanged. Beta self-test on 0.1.37: 31 passed, 0 failed, 2 skipped. 0.1.36 until 0.1.34, 0.1.35 until 0.1.32. Both networks applied the v0.1.36 upgrade (MainNet at height 983087, 2026-10-27); the app's commands are unchanged by it (its only CLI change is in the relayer command, which the app does not use), and it already refuses a supplier or application stake below the current one, which 0.1.36 now also refuses on chain. Beta self-test on 0.1.36: 31 passed, 0 failed, 2 skipped |
| pocket-ap | v0.1.2; image `ghcr.io/pokt-network/pocket-ap:latest` pulled by the `pocketap-pull` operation (pin a tag as well) | `ghcr.io/pokt-network/pocket-ap:v0.1.2` |
| poktroll | main @ `fea9e14`, pocketd v0.1.37 (2026-11-12; the release has no notes, the diff was reviewed) |
| Chain IDs | main `pocket`, beta `pocket-lego-testnet` |
| LCD | `https://sauron-api.infra.pocket.network`, `https://sauron-api.beta.infra.pocket.network` |
| Explorer | `https://explorer.pocket.network`, `https://explorer.pocket.network/beta` |
| HTA version string | `hta-2026-09-14` (in `reference/mcp/src/compat.json`) |
| Electron version string | `APP_VERSION_PREFIX` + `package.json` version, so `electron-0.1.13` at this tag. `reference/mcp/src/compat.json` keys an entry by the version that introduced a capability set and points later versions at it with `capabilities_as`, so every released version resolves. |
| Supplier RelayMiner | From 0.1.28 `RELAYMINER_VERSION` is the floor: Update stack installs upstream's latest release when newer (section 8b). `RELAYMINER_IMAGE` = `ghcr.io/pokt-network/pocket-relay-miner:v0.1.2` from 0.1.27 (relayer and miner on one exact tag; upstream forbids mixed versions and moving tags). v0.1.0 until 0.1.26; v0.1.2 fixes claims and proofs lost behind load-balanced nodes and a block subscription that goes silent, and needs no config change. Until 0.1.11 the stack ran the moving `:rc` tag, which upstream rebuilt from v0.1.0 code on 2026-09-28 and so broke new stacks on Redis 8.4. |
| Supplier Redis | `REDIS_IMAGE` = `redis:8.10.1-alpine`, `maxmemory` sized on the server, `noeviction`: RelayMiner v0.1.0 refuses anything else. AOF data written by 8.4 loads in 8.10.1 (checked 2026-09-28). |
| pocketd on the server | `POCKETD_IMAGE`, the same pin as on this PC, written into `stack.env` (it was `:latest` in `supplier.sh` before 0.1.12). |
| Stack layout | `STACK_LAYOUT` = 5 (2: 0.1.12 pinned images and sizing; 3: 0.1.13 `default_validation_mode: eager`; 4: 0.1.24 `supplier.sh` steps for service settings; 5: 0.1.27 RelayMiner v0.1.2 and the `health` and `restart-miner` steps). Raised whenever what Provision ships changes so that a running stack needs provisioning again; the stack entry in settings records the layout it was provisioned with, and Suppliers and Settings show "stack update needed" and an "Update stack" button for older ones. |
| Supplier Caddy image | `caddy:2` in `resources/server/caddy/docker-compose.yaml`, a floating major tag. Service routes rely on an `import` glob that matches no file being a warning rather than an error, verified with `caddy:2` = v2.11.4 on 2026-09-26. |
| Bridge default port | `41777` (`BRIDGE_DEFAULT_PORT`) |
