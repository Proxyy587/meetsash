import AppKit

#if DEBUG
Milestones.mark("main")
#endif
// Two copies would fight over the same windows, so the newer one steps aside. This comes before anything that
// touches the socket, which belongs to the copy that is already running.
let twins = Bundle.main.bundleIdentifier.map(NSRunningApplication.runningApplications(withBundleIdentifier:)) ?? []
if let other = twins.first(where: { $0.processIdentifier != getpid() }) { _ = NSApplication.shared; other.activate(); exit(0) }

// Listen before AppKit, the permission check and the menu-bar item, which all wait on other processes and are slow
// on a busy Mac. Commands that arrive early are held until the app is ready.
let server = ControlServer()
server.start()
#if DEBUG
Milestones.mark("listening")
#endif

let app = NSApplication.shared
let controller = AppController(server: server)
app.setActivationPolicy(.accessory)
#if DEBUG
Milestones.mark("app created")
#endif
app.delegate = controller
app.run()
