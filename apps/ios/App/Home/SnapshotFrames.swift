import SwiftUI

extension View {
    /// Debug builds: where a Home section lands in the window, by its kind,
    /// for the snapshot tests' crops (`HomeSnapshotTests`).
    @ViewBuilder func recordsSnapshotFrame(_ name: String) -> some View {
        #if DEBUG
        modifier(SnapshotFrameRecorder(name: name))
        #else
        self
        #endif
    }

    /// Debug builds: names every frame recorded inside with `prefix` first,
    /// so a page drawn twice (the loading page under the loaded one) keeps
    /// its frames apart.
    @ViewBuilder func snapshotFramePrefix(_ prefix: String) -> some View {
        #if DEBUG
        environment(\.snapshotFramePrefix, prefix)
        #else
        self
        #endif
    }
}

#if DEBUG
private struct SnapshotFrameRecorder: ViewModifier {
    let name: String
    @Environment(\.snapshotFramePrefix) private var prefix

    func body(content: Content) -> some View {
        content.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { SnapshotFrames.frames[prefix + name] = $0 }
    }
}

extension EnvironmentValues {
    @Entry var snapshotFramePrefix = ""
}

/// The frames `recordsSnapshotFrame` saw last.
enum SnapshotFrames {
    static var frames: [String: CGRect] = [:]
}
#endif
