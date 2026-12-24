import SwiftUI

/// What a key or a section's head shows beside its words: one of the web's
/// glyphs, or a system symbol where iOS has the better one.
enum KeyMark {
    case glyph(Glyph)
    case symbol(String)
}

/// A key's 20 pt icon slot: the glyph in the state's ink, or the spinner
/// while the key waits (DESIGN.md: loading puts a `ProgressView` in the
/// icon slot).
struct KeyIcon: View {
    let mark: KeyMark
    let state: RemoteKeyState

    var body: some View {
        ZStack {
            if state == .pending {
                ProgressView()
                    .controlSize(.small)
                    .tint(Color.rkText)
            } else {
                // Web `Icon.tsx`: 20px icon renders a crisp 1.5px stroke (`.regular` SF weight).
                icon.foregroundStyle(state.ink)
            }
        }
        .frame(width: RemoteMetrics.icon, height: RemoteMetrics.icon)
    }

    private var icon: GlyphIcon {
        switch mark {
        case let .glyph(glyph): GlyphIcon(glyph: glyph, size: RemoteMetrics.icon, weight: .regular)
        case let .symbol(name): GlyphIcon(systemName: name, size: RemoteMetrics.icon, weight: .regular)
        }
    }
}
