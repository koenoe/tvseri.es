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
///
/// With it the last answers come off the disk into memory, so Settings and
/// Connected apps open on them: read only as Settings opened, its passes
/// were grey and guessed at first, and moved as the real ones came (owner,
/// 19 Dec).
struct SettingsWarmup: View {
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.displayScale) private var displayScale
    @State private var done = false
    @State private var place = SettingsPlace()

    var body: some View {
        Color.clear
            .frame(width: 0, height: 0)
            .task {
                // After Home's own start, long before a tap on the gear
                try? await Task.sleep(for: .milliseconds(300))
                await SettingsData.keepAtHand(model, logos: ServiceLogoWarm(pose: pose, displayScale: displayScale))
            }
        if !done {
            ZStack {
                // Open wide's list and section side by side; held tall and
                // closed, the list alone.
                SettingsColumns(place: place, split: true)
                SettingsColumns(place: place, split: false)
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
