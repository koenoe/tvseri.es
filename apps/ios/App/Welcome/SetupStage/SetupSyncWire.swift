import SwiftUI

/// Pulsing cyan sync dots flowing left → right into tvseri.es (pure GPU
/// repeatForever animation paused off-screen and under Reduce Motion).
struct SetupSyncWire: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var visible = false

    var body: some View {
        let pulsing = visible && !reduceMotion
        HStack(spacing: 5) {
            ForEach(0..<3, id: \.self) { index in
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 5, height: 5)
                    .opacity(reduceMotion ? 0.7 : (pulsing ? 1 : 0.25))
                    .scaleEffect(reduceMotion ? 1 : (pulsing ? 1.15 : 0.9))
                    .animation(
                        pulsing
                            ? .easeInOut(duration: 0.72)
                                .repeatForever(autoreverses: true)
                                .delay(Double(index) * 0.22)
                            : nil,
                        value: pulsing
                    )
            }
            GlyphIcon(glyph: .arrowRight16, size: 13)
                .foregroundStyle(Color.cyan)
        }
        .onAppear { visible = true }
        .onScrollVisibilityChange(threshold: 0.1) { visible = $0 }
        .onDisappear { visible = false }
    }
}
