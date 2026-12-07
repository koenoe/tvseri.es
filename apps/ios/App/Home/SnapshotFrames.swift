import SwiftUI

extension View {
    /// Debug builds: where a Home section lands in the window, by its kind,
    /// for the snapshot tests' crops (`HomeSnapshotTests`).
    @ViewBuilder func recordsSnapshotFrame(_ name: String) -> some View {
        #if DEBUG
        onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { SnapshotFrames.frames[name] = $0 }
        #else
        self
        #endif
    }
}

#if DEBUG
/// The frames `recordsSnapshotFrame` saw last.
enum SnapshotFrames {
    static var frames: [String: CGRect] = [:]
}
#endif
