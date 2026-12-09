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
        // The prefix rides with the frame: a placeholder page that becomes
        // the loaded one in place records again under the new key even when
        // nothing moved.
        content.onGeometryChange(for: Keyed.self) { Keyed(key: prefix + name, frame: $0.frame(in: .global)) } action: {
            // An empty name records nothing (a row's other tiles).
            guard !name.isEmpty else { return }
            SnapshotFrames.frames[$0.key] = $0.frame
        }
    }

    private nonisolated struct Keyed: Equatable, Sendable {
        let key: String
        let frame: CGRect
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
