import SwiftUI

extension View {
    /// Debug builds: where a Home section lands in the window, by its kind,
    /// for the window tests.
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
    @Environment(\.snapshotLandmarks) private var landmarks
    @Environment(\.snapshotFramePrefix) private var prefix
    /// This recorder's own place in `SnapshotFrames.mounted`: a window an
    /// earlier test hid can disappear late, after the next test cleared the
    /// counts, and a bare count then took the new window's view off screen.
    @State private var token = UUID()

    func body(content: Content) -> some View {
        // The prefix rides with the frame: a placeholder page that becomes
        // the loaded one in place records again under the new key even when
        // nothing moved.
        content.onGeometryChange(for: Keyed.self) { [key = prefix + name] in Keyed(key: key, frame: $0.frame(in: .global)) } action: {
            // An empty name records nothing (a row's other tiles).
            guard !name.isEmpty else { return }
            SnapshotFrames.frames[$0.key] = $0.frame
        }
        .background {
            if landmarks.contains(name) { WindowFrameProbe(identifier: name) }
        }
        .onAppear { SnapshotFrames.appeared(prefix + name, token) }
        .onDisappear { SnapshotFrames.disappeared(prefix + name, token) }
        // A placeholder that becomes the loaded view in place moves its count.
        .onChange(of: prefix) { old, new in
            SnapshotFrames.disappeared(old + name, token)
            SnapshotFrames.appeared(new + name, token)
        }
    }

    private nonisolated struct Keyed: Equatable, Sendable {
        let key: String
        let frame: CGRect
    }
}

extension EnvironmentValues {
    @Entry var snapshotFramePrefix = ""
    /// Only motion tests need the actual presentation layers.
    @Entry var snapshotLandmarks: Set<String> = []
}

/// The frames `recordsSnapshotFrame` saw last, and how many of each are
/// on screen now (a frame stays recorded after its view went away).
enum SnapshotFrames {
    static var frames: [String: CGRect] = [:]
    /// The recorders on screen now, by name, each once.
    private static var onScreen: [String: Set<UUID>] = [:]

    /// How many of each are on screen now.
    static var mounted: [String: Int] { onScreen.mapValues(\.count) }

    /// The most of each on screen at once since `clearMounted`: a check
    /// between frames can miss two that overlap for a moment.
    private(set) static var peak: [String: Int] = [:]

    /// A test's clean start: what earlier windows left counts for nothing,
    /// even when they disappear after it.
    static func clearMounted() {
        onScreen = [:]
        peak = [:]
    }

    static func appeared(_ name: String, _ token: UUID) {
        onScreen[name, default: []].insert(token)
        peak[name] = max(peak[name] ?? 0, onScreen[name]?.count ?? 0)
    }

    /// Only takes away what it added: a recorder cleared since is a no-op.
    static func disappeared(_ name: String, _ token: UUID) {
        onScreen[name]?.remove(token)
    }

    /// Whether `name` is drawn now, inside `bounds` (a hidden column slides
    /// off the window without leaving it).
    static func isShown(_ name: String, in bounds: CGRect) -> Bool {
        guard (mounted[name] ?? 0) > 0, let frame = frames[name] else { return false }
        return frame.width > 1 && frame.intersects(bounds.insetBy(dx: 1, dy: 1))
    }
}
#endif
