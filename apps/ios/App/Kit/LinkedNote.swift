import SwiftUI

/// A quiet note whose last words link somewhere (the web's `NOTE_LINK`):
/// its icon, the lead, then the link's words underlined, all one button.
/// Connected apps' order hint (to Streaming services) and Your services'
/// note (to Connected apps) read the same way.
struct LinkedNote: View {
    let glyph: Glyph
    var size: CGFloat = 14
    let lead: String
    let link: String
    /// After the link's words: the note's full stop, where it has one
    var end: String = ""
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            IconLine(glyph, size: size) {
                Text(words)
                    .kitFont(.meta)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .foregroundStyle(.white.opacity(0.6))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(.isLink)
    }

    private var words: AttributedString {
        var linked = AttributedString(link)
        linked.underlineStyle = Text.LineStyle(pattern: .solid, color: .white.opacity(0.35))
        linked.foregroundColor = .white.opacity(0.8)
        return AttributedString(lead + " ") + linked + AttributedString(end)
    }
}
