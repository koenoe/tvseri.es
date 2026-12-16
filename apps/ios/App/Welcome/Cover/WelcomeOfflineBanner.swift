import Network
import SwiftUI

/// A glass line under the top chrome while the device is offline: picks
/// can't save until it reconnects.
struct WelcomeOfflineBanner: View {
    let text: String

    var body: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .history13, size: 14)
                .foregroundStyle(.white.opacity(0.75))
                .accessibilityHidden(true)
            Text(verbatim: text)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.9))
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s8)
        .glassEffect(.regular, in: .capsule)
    }

    /// The network's reachability, as it changes.
    static func offlineStream() -> AsyncStream<Bool> {
        AsyncStream { continuation in
            let monitor = NWPathMonitor()
            monitor.pathUpdateHandler = { path in
                continuation.yield(path.status != .satisfied)
            }
            monitor.start(queue: DispatchQueue(label: "es.tvseri.welcome.network"))
            continuation.onTermination = { _ in
                monitor.cancel()
            }
        }
    }
}
