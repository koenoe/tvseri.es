import SwiftUI

/// A key's 20 pt icon slot: the glyph in the state's ink, or the spinner
/// while the key waits (DESIGN.md: loading puts a `ProgressView` in the
/// icon slot).
struct KeyIcon: View {
    let glyph: Glyph
    let state: RemoteKeyState


    var body: some View {
        ZStack {
            if state == .pending {
                ProgressView()
                    .controlSize(.small)
                    .tint(Color.rkText)
            } else {
                // Web `Icon.tsx`: 20px icon renders a crisp 1.5px stroke (`.regular` SF weight).
                GlyphIcon(glyph: glyph, weight: .regular)
                    .foregroundStyle(state.ink)
            }
        }
        .frame(width: RemoteMetrics.icon, height: RemoteMetrics.icon)
    }
}
