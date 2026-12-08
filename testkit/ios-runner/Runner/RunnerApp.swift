import SwiftUI

// Host app the UI test bundle needs; the tests drive Safari and the system sheets, not this app.
@main
struct RunnerApp: App {
    var body: some Scene { WindowGroup { Text("KeyMesh test runner") } }
}
