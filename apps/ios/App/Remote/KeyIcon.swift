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
                GlyphIcon(glyph: glyph)
                    .foregroundStyle(state.ink)
            }
        }
        .frame(width: RemoteMetrics.icon, height: RemoteMetrics.icon)
    }
}
