# Changelog

One line per user-visible change. Versions are tags `v<version>`; compat strings are `electron-<version>`. A release people must install now opens its section with `**Priority update.** <why>`; the app shows it as a priority update (docs/PACKAGING.md).

## 0.1.38

- Security: the tools that build the app are updated to tar 8.1.8 and cross-spawn 7.1.2, which fix the December 2026 tar advisories (unpacking archives could write outside the target folder) and a Windows command-injection issue. Neither ships inside the app; nothing changes in how it works.

## 0.1.37

- Compute units per relay can now go up to 2,097,152, the network's real maximum. The app stopped at 1,048,576 and refused a price above it that the network accepts.
- Fixed: a service that Claude registered, deployed or staked for you through the Claude bridge no longer shows "Not deployed from this machine". The app now records those steps in the service's folder the same way it does when you press the buttons yourself. Services already affected are corrected the next time one of those steps runs.
- Security: the app now runs on Electron 45.7.0, with Node.js 24.23.0 (the November 2026 Node.js security fixes) and Chromium 156 with the security fixes released up to December 9, 2026.

## 0.1.36

**Priority update.** Update stack pressed in the first minute after the app started could put a supplier stack back on an old RelayMiner that can no longer prove its work; this version never does that. Install it before you update a stack.

- Fixed: Update stack never installs an older RelayMiner than the one your stack already runs. Since 0.1.28, pressing it in the first minute after the app started, before the app had looked up the latest RelayMiner, installed RelayMiner v0.1.2. On the networks today that version cannot submit valid proofs, so the supplier stops earning.
- Update stack now also appears when a stack has an older pocketd than the app (the badge says "pocketd 0.1.37 available"), and the Dashboard tells you which servers need it. This update does not pause relays. Every stack made before this version shows it once.

## 0.1.35

- The app now signs with pocketd 0.1.37, the version both networks moved to on 12 November. Nothing you do in the app changes.
- New supplier stacks, and stacks you update or re-provision, get pocketd 0.1.37 on the server too.

## 0.1.34

**Priority update.** In 0.1.32 and 0.1.33 the Claude bridge, the update check, and the supplier monitor did not start when the app started; this version fixes that. Install it now.

- Fixed: in 0.1.32 and 0.1.33 the app stopped part-way through starting, because its tray icon was missing from the installed files. The Claude bridge did not start (or, turned on by hand, refused every call and every approval), the app did not look for updates and could not install one, and the Performance monitor and the RelayMiner and network upgrade checks did not run. All of them start again, and the tray icon shows.
- If you are on 0.1.32 or 0.1.33, the app cannot install this update for you. Update it with Scoop once; after that, updates work from the app again.
- Start Docker Desktop now also finds Docker Desktop installed for your user only, or in a folder of your choice.

## 0.1.33

**Priority update.** Both networks now run poktroll 0.1.36, and this version signs your transactions with the matching pocketd; install it now.

- The app signs with pocketd 0.1.36, the version MainNet and Beta TestNet moved to at their October upgrade. The Dashboard's notice that the network runs a newer version than the app goes away.
- Nothing else changes for you. Your supplier stacks keep serving; the Dashboard tells you when a newer RelayMiner is out for them.

## 0.1.32

**Priority update.** This version moves the app to Electron 45.2.3 for the November 2026 Node.js and Chromium security fixes; install it now.

- Security: the app now runs on Electron 45.2.3, with Node.js 24.22.2 (the October and November Node.js security fixes, which 0.1.31 could not yet include) and Chromium 156 with the security fixes released up to November 4, 2026.
- The keyring passphrase this PC keeps sealed with Windows data protection is now read and written the way Electron 45 requires. Nothing changes for you: the passphrase sealed by earlier versions opens as before.
- Security: updated the network library Electron's installer uses, and the app's build tools, past their published vulnerabilities.

## 0.1.31

**Priority update.** This version moves the app to Electron 44.9.3 for the October 2026 Chromium and V8 security fixes, and keeps Performance working as the network indexer retires the data 0.1.30 reads; install it now.

- Security: the app now runs on Electron 44.9.3, which carries the October 21, 2026 Chromium and V8 security fixes. (Electron has not yet shipped the October 21 Node.js 24.22.1 fixes; a later version will pick them up.)
- Performance reads the indexer's new claim and earnings functions, so it keeps working as the indexer retires the lists it used to read. Two columns change meaning: **Last claim** is now the newest claim in the period you chose ("none in this period" when there was none), and **Expired** is now **Unpaid**, which counts claims the network settled without paying (expired ones and ones discarded at settlement; the tooltip lists each). A period the indexer has not fully covered yet says so instead of showing numbers that look final.

## 0.1.30

- Cards you create or re-save now tell gateway operators to use SAGE's type `generic` (its name for passthrough) instead of `passthrough`. Cards with the old sentence still load and are rewritten cleanly.

## 0.1.29

**Priority update.** In 0.1.28, pressing Update stack updated the server but then failed to save, and every server disappeared from the app until it was restarted. Nothing was deleted: restarting the app brings your servers back. This version fixes it; install it before pressing Update stack.

- Fixed: after Update stack, the app could not save which RelayMiner the server now runs, and the server list went blank until the app was restarted. The update itself on the server had finished. If you pressed Update stack on 0.1.28, your server keeps offering the update; press it once more after installing this version.
- If the app ever cannot save its settings, it now says why and keeps showing what it had.

## 0.1.28

- Fixed: when an assistant asked for two approvals close together (through the local bridge), or the app opened any other dialog while one was waiting, the first request was declined on its own: the assistant got "Not approved" within seconds and you never saw it. Requests now wait their turn and open one at a time; only Decline, Escape, or the five-minute limit declines one.
- New RelayMiner releases reach your suppliers without waiting for an app update. The app checks the RelayMiner's releases on start and every six hours; when a newer one is out, Windows tells you once, the Dashboard says which servers run an older one, and Suppliers shows "RelayMiner <version> available" with Update stack. Nothing changes until you press it. Update stack downloads the release, checks your configuration with it before anything restarts, and keeps the operator key, the services, and the stake.
- The Dashboard and Settings, Start here, Updates say when the network's next upgrade is coming: its version, its height, and about when, once the release team has set it. Suppliers set up by this app use the public endpoints and need nothing for it; if this app needs an update for it, it offers one as usual.

## 0.1.27

**Priority update.** A supplier set up by this app can stop claiming the relays it serves without any sign on the server: one did for eight days. This version runs the RelayMiner release that fixes it and warns you when a supplier stops claiming. After updating, press Update stack for each of your servers under Suppliers.

- New: Performance, in the menu. For each of your suppliers it shows the claims and proofs it made, what its settled claims earned for each service, and when it last claimed, over the last day, week, or month.
- The app now checks every half hour that your suppliers are still claiming what they serve. When one stops (its miner stopped, stopped following the network, or served relays in four sessions in a row and claimed none), Windows shows a notification, Performance shows a red badge and a Restart miner button, and the Dashboard says so. Until you press Update stack for a server, its suppliers show as not checked yet.
- Closing the window now keeps the app running in the system tray, so it keeps checking; quit it from the tray icon. Under Settings, Start here, you can turn that off, or have it start in the tray when Windows starts.
- Suppliers run RelayMiner v0.1.2 after Update stack. It stops claims and proofs being lost when the network's nodes answer from slightly different heights, and restarts its connection to the network when that goes quiet, which is what stopped a supplier from claiming for eight days.

## 0.1.26

- Suppliers: "Suppliers set up outside this app" now lists every live supplier the owner wallet has, however many. An owner with more than about a thousand suppliers saw only part of them, because the network's indexer answers at most a thousand rows at a time and suppliers that had finished unstaking used up some of those. The list is now read page by page, and it loads faster for owners with many suppliers (by Jorge Cuesta).

## 0.1.25

- Provision now recognises a supplier stack this app made on the server from another PC. When this PC has no record of it, the panel looks on the server first and says so: the operator it found, whether it is staked, and whether its owner is this PC's owner wallet. It fills in the hostname the supplier stakes, and the button reads Adopt stack. Adopting keeps the operator key, the services, and the stake, and brings the stack up to this version. Before, the panel said a new operator key would be created, which was never the case for an existing stack.

## 0.1.24

- New: Service settings, under Services. A service that needs something from its operator, such as where to post its alerts, how often, or an API key, now asks for it in the app. Choose the service and its server, fill in the form, and press Save; the app checks each value first and saves it on the server, where a later deploy keeps it. Secret values stay on the server and show as set or not set. New values take effect when the service restarts: press Restart now, which says first when the restart pauses relays on both networks. If the service has a test, such as sending a test alert, the Test button runs it. Deploy now stops before building a service that is missing a required setting, and shows where to set it. My services has a Settings button for such services. Each server shows "stack update needed" once; press Update stack under Suppliers to give it what Service settings needs. The operator key, the services, and the stake stay as they are.

## 0.1.23

- Every operator address now has a Copy button beside it: in Suppliers, on the Dashboard, and in Settings under Servers. Hover over a shortened address to see it in full. The supplier editor's operator field has a Copy button too.
- My services shows each service's supplier operator address, for Beta and MainNet, with a Copy button: the operator on the server that serves the service on that network.

## 0.1.22

**Priority update.** Pressing Update failed when the app had been opened from the Start menu: Scoop stopped with "Cannot remove the item ... because it is in use". This version fixes it, but the fix cannot reach you through the old button, so update once by hand: quit the app, open PowerShell from the Start menu, run scoop update, then scoop update pocket-service-manager, and open the app again. From this version on, Update in the app works.

- Update now works when the app was opened from the Start menu. Scoop stopped partway with "Cannot remove the item ... because it is in use": the update window was working inside the app's own folder, which Scoop must remove to put the new version in. It now works from the temp folder.

## 0.1.21

- The app now runs on Electron 44, a version that still gets security fixes (39, which it ran before, no longer did). Nothing changes in how it works. File and folder pickers now open where you last picked something, or for an SSH key in your .ssh folder, instead of in Downloads.

## 0.1.20

**Priority update.** Pressing Update never worked for copies installed with Scoop: it closed the app without updating. This version fixes it, but the fix cannot reach you through the old button, so update once with Scoop yourself: open PowerShell, run scoop update, then scoop update pocket-service-manager, and open the app again. From this version on, Update in the app works.

- Update now works for copies installed with Scoop. Pressing Update closed the app but never started the update: the window that runs Scoop failed to open. It now opens, checks Scoop for the newest version first (before, Scoop could answer that you already had it), updates, and says when to open the app again. A copy in a Scoop folder with another name is now recognised as a Scoop install too.

## 0.1.19

- Suppliers: changing a supplier's stake or services now always keeps its owner and how its rewards are split, exactly as they are on the network. The app checks this itself before signing, so neither the app nor an assistant using it can hand a supplier to a different owner by mistake.
- Claude can now look over a server whose supplier was set up by hand, without changing anything on it: which RelayMiner runs there, the services it serves and their backends, what answers on the web ports, and which keyring or keys file holds the operator's key. No key is ever shown. This is the first step of importing such a supplier into the app.
- Suppliers: a custodial supplier, one whose operator is also its owner, can now be restaked from the app. The stake stays custodial: stake increases come from the operator account, and returned stake and rewards stay with it. Unstaking one from the app is not possible yet.
- Suppliers: a supplier set up by hand can now be imported into the app. Press Import next to it under "Suppliers set up outside this app". For a supplier staked with its operator as its own owner, enter its operator address under "Import a supplier by its operator address". The app looks over the server first and shows what it will do, and it will not start if something is in the way. Then it builds its own RelayMiner next to yours with the same operator key, finding the key on the server or taking it from you once, and points it at your existing backends. It stops new relays to yours and waits until your last claims are proved, then switches over. The stake, the owner, and the services on the network stay as they are. The import picks up where it left off if the app is closed partway through, and "Put theirs back" starts your own setup again.
- Provision and Deploy now work on a server where only the administrator can create folders under /opt, as on many servers set up by hand. The app creates its folders there with the server user's sudo and hands them to that user.

## 0.1.18

- Provision a supplier: a new "Public port" box for a server behind a router that forwards another port to it (for example 8445). The supplier is staked at that port, so a supplier reached as https://host:8445 keeps working when the app stakes or restakes it. Leave it empty for the usual 443.
- Suppliers: if your owner wallet has suppliers that were set up outside this app, for example with pocketd on the command line, they are now listed under "Suppliers set up outside this app", with their services, address, and stake. The app cannot manage them yet; leave them running. Importing them is coming.

## 0.1.17

- The app now tells you what happened. Copying an address, a token, or a recovery phrase shows a short "Copied to clipboard" message, also inside dialogs, where the bottom bar was hidden. Opening a link or a folder says it opened in your browser or File Explorer, or why it could not. Creating, importing, recovering, or removing a wallet, and approving or declining an assistant's request, say so where you are instead of only in the bottom bar.
- Refresh, Rescan, Re-check, Requery, and Test connection show a spinner while they work and cannot be pressed twice; then they briefly say "Updated" or show what went wrong, including when the network could not be reached. Check for updates says when you already have the latest version. Rescan says how many services it found.
- Deploy, Test, and Provision can no longer be started twice by a quick second click, and a step that fails part way now ends with its reason shown instead of leaving the app greyed out until a restart. The same holds for sending POKT, returning POKT to the owner, and the wallet and key dialogs, and for the Claude Integration buttons.
- Suppliers, supplier editor: Add adds the service the list shows without choosing it first, and the RelayMiner URL at the top now applies to every service below that has not been given its own.
- Importing from the older app: a folder chosen with Browse now shows in the box.

## 0.1.16

- My services, Edit card: saving an edited card now writes it back to the folder it came from. Before, it went to a new folder named after the service ID, so a service whose folder had a different name ended up listed twice, with the edit in the new copy and no way to remove it from the app.
- My services shows one entry per service even when two folders say they are the same service. The entry uses the folder with the service's code in it and names the other folder, which can be deleted. Deploy and Test use that same folder.
- Create refuses a new service whose ID another folder already holds, and points to that folder's Edit card instead.
- My services reads the service folders again when it opens and when you press Refresh, so a folder added, changed, or deleted outside the app shows up without restarting it.
- Dashboard: the chain panel and the services table now keep themselves up to date while the Dashboard is open, about once a block. The block height and the "next session" countdown move, and a supply marked pending turns active when its block arrives, without leaving the screen and coming back. It pauses while the window is minimised.

## 0.1.15

- Provision a supplier: setting up a new server no longer stops at "Operator public key on chain" after five minutes of waiting. The step had already worked; it was looking for the wrong word in the network's answer, so it never saw its own success. Running Provision again got past it, and now the first run does.

## 0.1.14

- Deploy service: a service deployed without its own compose file now runs with a 512 MB memory limit, so one runaway service can no longer take the memory the supplier's RelayMiner was sized with. A service that needs more says so in its own `deploy/docker-compose.yaml`. The shared Caddy on each server gets a 256 MB limit the next time the server is provisioned.

## 0.1.13

- Supplier servers: the RelayMiner now checks each relay before passing it to your service, instead of passing it first and holding the request and the answer in memory until the check is done. On a small server with several services that holding space could outgrow the memory the relayer is allowed, and a burst of traffic would restart it. Suppliers shows "stack update needed" once more for stacks updated with 0.1.12; Update stack applies it and keeps everything else.

## 0.1.12

**Priority update.** The RelayMiner published its first versioned release, and supplier servers set up by earlier versions of the app can no longer start it: new servers fail at once, and existing ones fail the next time the RelayMiner is downloaded again. Update the app, then press Update stack on each supplier (Suppliers screen).

- Supplier servers run a fixed RelayMiner version (v0.1.0) instead of one that could change underneath the app, with Redis 8.10 set never to throw away relays that have not been claimed yet. The memory each part may use is worked out from the server's own memory, so a server needs at least 3 GB. Before anything restarts, the new version checks both of its configuration files; if either check fails, nothing changes and the app says why.
- Suppliers and Settings mark a server whose supplier stack is older than this version of the app with "stack update needed" and an Update stack button. Updating keeps the operator key, the services and the stake.
- Priority updates: a release marked as a priority shows a banner with an Install now button and opens the update dialog once each time the app starts, until it is installed. This is the first version that can show one, so this release itself arrives as an ordinary update.
- Your server now comes first. Register asks for a provisioned server before a new service goes on chain, with a link to set one up; tick "Someone else will run the supplier" if another operator will supply it. The Dashboard, the welcome message, and Help put setting up the server right after importing the owner wallet.
- Claude is told the same: the app's status tells an assistant to set up the server in the app when none is provisioned, and never to provision a server or stake a supplier on the command line, and the app refuses to register a new service for an assistant until a server exists.
- Provision a supplier no longer has its own network choice. It provisions for the network the app is on, and the stack folder and hostname follow the network switch, so a folder meant for one network can no longer be used for the other.
- Dashboard: the red box listing application stakes below their minimum is gone. It could not be dismissed and repeated the badge in the Margin column; the line under the badge now says what happens and what to do.

## 0.1.11

- Deploy service: a service that keeps separate data for each network can say which port each network's RelayMiner calls, in `deploy/relayer.json`. Deploy connects the RelayMiner for the chosen network to that port and checks the service answers there, so Beta test traffic can never reach the MainNet copy. Services without the file keep using port 8080 on both networks. An extra address from `deploy/routes.json` can never point at one of these ports, since it would bypass the RelayMiner. A server provisioned by an earlier version needs Re-provision under Settings first; Deploy says so.
- Deploy service: deploying again now updates the RelayMiner's entry for the service when its port or its readiness check changed, instead of keeping the old one.

## 0.1.10

- Test service: each probe is also timed against how long gateways wait. An answer that takes more than 10 seconds still passes but shows in yellow, since gateways set to 10 seconds will cut it off; one that takes more than 30 seconds fails, because no gateway waits that long. The time is the supplier's own round trip, not the few seconds the test spends starting up.

## 0.1.9

- Deploy service: a service can ask for extra public addresses on the supplier's hostname in `deploy/routes.json`, for example a path its own copies use to talk to each other. Deploy installs them after connecting the RelayMiner, checks Caddy accepts them before anything changes (a refused route is taken back out, so the hostname keeps serving relays), and lists the web addresses they answer on. Everything else on the hostname still goes to the relayer. A server provisioned by an earlier version needs Re-provision under Settings first; Deploy says so.
- Deploy service: taking a service off a supplier also takes its extra addresses off the server once no network on that server serves it any more. While the other network still does, they stay, since they answer on both.
- Updates: the update notice in the header, the update dialog, and the Updates panel have a "See what changed" link that opens the list of changes for the new version. Releases now carry their notes too, so the dialog shows them.

## 0.1.8

- Test service: choosing a wallet that is not staked for the service now says so in a sentence, instead of showing the node's raw 500 with the request URL and JSON in it. Any error that genuinely is unexpected is trimmed to the status and the message. The badge and the Check again button sit on their own row so nothing runs together.

## 0.1.7

- Test service: a relay that never completes is sent once more instead of failing the probe. The first relay into a session that has only just started can come back truncated while the supplier's relayer catches up, which read as a broken service; the log says when it happens.
- Register, Stake application and the supplier editor fold the preflight checklist and plan into a green "Preflight passed" line once the action runs, so the run itself is what you see. Click it to read them again.

## 0.1.6

- Funding a wallet and returning POKT to the owner now show what is happening. Confirming used to close the dialog they were reporting into, so the app looked idle for the minute the transaction took; both now narrate into a modal that stays until you close it and ends with the block the transfer landed in.

## 0.1.5

- Wallets: "Return to owner" on an application wallet sends its POKT back to the owner wallet. Until now funds only went the other way, so a wallet whose service was finished, or whose stake had come back after unbonding, was a dead end. The owner address is resolved inside the app and is the only place the transfer can go.

## 0.1.4

- Stake application: an "Unstake this application" panel. The application wallet signs for itself and pays the gas, the dialog states the live unbonding period and what comes back, and staking again before the stake returns cancels it. It is in the app window only and not offered to an assistant over the bridge.
- A way back. Opening a screen from a row, or from a line that sends you somewhere to fix something, now shows "Back to ..." above it, naming the screen you came from. Choosing a screen from the menu clears it.

## 0.1.3

- A stake whose verification does not confirm is now written to the app log, so the reason survives the screen being closed. The renderer can log that one fixed report and nothing else.
- Stake supplier and Stake application: after the transaction, the app no longer calls a stake wrong when it cannot read the record back. It drops its cached copy, reads again if the node does not answer, and says which of the three things went wrong instead of one message that blamed the service list for all of them. A service scheduled for the next session boundary is reported as scheduled with its block, not as missing.

## 0.1.2

- Test service: the bad-input probe sends malformed JSON instead of an empty object. An empty object is a legal request to a service whose fields are all optional, so the probe was failing services that answered it correctly.
- Test service: before a test runs, the screen asks the network whether a supplier is serving the service in the session running now. A service staked minutes ago is not, so instead of four failed probes and a node error it says so, names the block the wait ends at, and turns the button on by itself when it does.

## 0.1.1

- Create and Register: a folder picker replaces the service folder dropdown, so a folder made outside the app is selectable at once instead of after a restart.
- The buttons beside a file or folder box match the height of the box again.

## 0.1.0

- Platform layer: main-process signer porting every `signer.ps1` operation, typed IPC with validated payloads, Docker and SSH drivers with timeouts and cancellation, structured redacted log.
- Pinned `pocketd` image `0.1.35` and `pocket-ap` `v0.1.2`.
- Same-PC importer from the internal prototype this app replaces: settings, wallet records, activity, relay log, and the keyring passphrase re-sealed with Windows data protection and verified against the keyring.
- Card validation runs in-process; Python is no longer needed.
- `npm run selftest:beta`: the headless phase 1 check against Beta TestNet.
- Renderer: every screen of the internal prototype rebuilt in React with the same class names and texts (Dashboard, My services, Create, Register, Stake application with gateway delegation, Supply service list and editor, Deploy, Test, Wallets, Settings with Provision), the frameless chrome, the owner wallet card, the accordion menu, the welcome dialog, and in-app dialogs in place of the HTA's native confirm and alert.
- First-run import from the prototype offered in the window, with the services folder confirmed before it runs.
- Reachability probes and file pickers run in the main process; the renderer's content security policy stays closed.
- NSIS installer, portable zip, `SHA256SUMS`, GitHub Actions build, and the Scoop bucket manifest.
- Screen-by-screen parity pass against the prototype on the same keyring: about fifty deviations fixed; the deliberate differences are listed in `docs/SCREENS.md`.
- Local MCP action bridge: the app exposes its own operations to Claude Code on this PC over a loopback endpoint with a per-install token; every spend or signature is confirmed in the app window, and no key or phrase is ever available to it.
- One-click "Add to Claude Code" for both the read-only Pocket tools and the bridge; Settings shows no JSON and no commands by default.
- Help screen under Settings: a five-chapter guide for a first-time service owner.
- Settings split into Start here, Servers, Suppliers, and Claude Integration tabs.
- In-app updater: checks the latest GitHub release on start and every six hours, shows a header link and a Start here panel, and installs the way the copy was installed (Scoop, installer with checksum verification, or a verified portable download).
- Fixtures and reference material carry example values only; no live service, host, or wallet detail is in the repository.
