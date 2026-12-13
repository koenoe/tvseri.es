import Core
import SwiftUI

extension EnvironmentValues {
    /// Settings built unseen to resolve its view types (`SettingsWarmup`):
    /// it loads nothing and paints nothing.
    @Entry var settingsWarmup = false
}

/// Settings' two forms built once, unseen, as the shell first shows. The
/// first build of a view type in a process resolves its generic metadata and
/// protocol conformances in the Swift runtime (`swift_getTypeByMangledName`,
/// `swift_conformsToProtocol`, profiled 12 Dec): for Settings' tree that was
/// 160 ms to 1.5 s on the main thread in the frame Settings first opened
/// (Debug, the Duo simulator), a stall at every first open. Built here the
/// runtime's caches hold them before anyone taps the gear; the copy leaves
/// the tree a moment later and never draws, loads or records a frame.
///
/// Not a flatter Settings instead: the cost is spread over about 20 of its
/// view types, the largest 14 of 162 runtime samples, so concrete subviews
/// move it rather than remove it; optimised (-O) the first open was still
/// 248 ms open wide and 176 held tall without this, against 86 and 131 with
/// it. Built after the first frame instead of in it, the open stayed at
/// 184 ms (12 Dec).
struct SettingsWarmup: View {
    @State private var done = false
    @State private var navigation = SettingsNavigation()
    @State private var connectedApps = ConnectedAppsPlace()

    var body: some View {
        if !done {
            ZStack {
                // Open wide's list and section side by side; held tall and
                // closed, the list alone.
                SettingsModal(navigation: $navigation, split: true, connectedApps: connectedApps, onClose: {})
                SettingsModal(navigation: $navigation, split: false, connectedApps: connectedApps, onClose: {})
            }
            .environment(\.settingsWarmup, true)
            .snapshotFramePrefix("settings-warmup-")
            .opacity(0)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
            .task {
                // Built and laid out once: that's the work kept from the open.
                try? await Task.sleep(for: .milliseconds(100))
                done = true
            }
        }
    }
}
