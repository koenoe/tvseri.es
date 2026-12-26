import SwiftUI

@main
struct TvseriesApp: App {
    @UIApplicationDelegateAdaptor private var delegate: AppDelegate

    var body: some Scene {
        // The scene's closure builds the host and nothing else, outside the
        // main actor: iOS 27's SwiftUI can call it on its async render
        // thread, where a main-actor closure trips Swift's isolation check
        // and the app crashed at launch (11 Dec, `closure #1 in
        // TvseriesApp.body.getter` on com.apple.SwiftUI.AsyncRenderer).
        WindowGroup { @Sendable in AppHost() }
    }
}
