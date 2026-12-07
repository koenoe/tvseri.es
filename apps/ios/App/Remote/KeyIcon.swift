import SwiftUI

/// A key's 20 pt icon slot: the glyph in the state's ink, or the spinner
/// while the key waits (DESIGN.md: loading puts a `ProgressView` in the
/// icon slot).
struct KeyIcon: View {
    let glyph: Glyph?
    let systemName: String?
    let state: RemoteKeyState

    init(glyph: Glyph, state: RemoteKeyState) {
        self.glyph = glyph
        self.systemName = nil
        self.state = state
    }

    init(systemName: String, state: RemoteKeyState) {
        self.glyph = nil
        self.systemName = systemName
        self.state = state
    }

    var body: some View {
        ZStack {
            if state == .pending {
                ProgressView()
                    .controlSize(.small)
                    .tint(Color.rkText)
            } else if let glyph {
                // Web `Icon.tsx`: 20px icon renders a crisp 1.5px stroke (`.regular` SF weight).
                GlyphIcon(glyph: glyph, size: RemoteMetrics.icon, weight: .regular)
                    .foregroundStyle(state.ink)
            } else if let systemName {
                GlyphIcon(systemName: systemName, size: RemoteMetrics.icon, weight: .regular)
                    .foregroundStyle(state.ink)
            }
        }
        .frame(width: RemoteMetrics.icon, height: RemoteMetrics.icon)
    }
}
