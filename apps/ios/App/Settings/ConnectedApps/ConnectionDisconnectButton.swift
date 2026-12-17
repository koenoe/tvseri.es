import SwiftUI

/// Disconnect on a linked card and on Plex's: the web's `ServiceAccountActions`
/// button, its close glyph before the server's word. The ask comes after it.
struct ConnectionDisconnectButton: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(role: .destructive, action: action) {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .close16, size: 16).accessibilityHidden(true)
                Text(verbatim: label)
            }
        }
        .buttonStyle(BorderedCapsule(size: .sm))
    }
}
