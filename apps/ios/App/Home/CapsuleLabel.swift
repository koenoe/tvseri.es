import SwiftUI

/// A bordered capsule's label on Home (Watchlist, Roll again): the words in
/// bodySm 500 and the icon's symbol at 16 pt (the callout style), weight
/// matched (Guide · Typography, Symbols: "16 in labels"), scaling with
/// Dynamic Type; one line, never truncated.
struct CapsuleLabel: View {
    let title: LocalizedStringResource
    let glyph: Glyph

    var body: some View {
        Label {
            Text(title)
                .kitFont(.bodySm, weight: .medium)
        } icon: {
            GlyphIcon(glyph: glyph, textStyle: .callout)
        }
        .lineLimit(1)
    }
}
