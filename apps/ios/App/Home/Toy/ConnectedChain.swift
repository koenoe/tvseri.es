import Core
import SwiftUI

/// A path's chain (the web's `Chain`): series and people, a link between
/// each two. Open wide the links share the card's width (at least 24) and
/// the whole chain fits; closed and tall the nodes keep the web's phone
/// width and the chain scrolls sideways from the card's edge.
struct ConnectedChain: View {
    let path: Home.Toy.ConnectedBy.Path

    @Environment(\.pose) private var pose

    var body: some View {
        if pose == .wide {
            chain
        } else {
            ScrollView(.horizontal) {
                chain
            }
            .scrollIndicators(.hidden)
            // To the card's edges, its content still starting on the card's padding.
            .contentMargins(.horizontal, Spacing.cardPad, for: .scrollContent)
            .padding(.horizontal, -Spacing.cardPad)
        }
    }

    private var chain: some View {
        HStack(alignment: .top, spacing: Spacing.s8) {
            ForEach(Array(path.nodes.enumerated()), id: \.offset) { index, node in
                if index > 0 {
                    link
                }
                ConnectedNode(node: node)
            }
        }
    }

    /// The link's box: a 2 pt white/20 line ending in a chevron, as tall as
    /// a poster so it sits on the images' middle.
    private var link: some View {
        HStack(spacing: 0) {
            RoundedRectangle(cornerRadius: 2)
                .fill(.white.opacity(0.2))
                .frame(height: Spacing.s2)
            GlyphIcon(glyph: .chevronRight16, textStyle: .footnote)
                .accessibilityHidden(true)
                .foregroundStyle(.white.opacity(0.4))
        }
        .frame(minWidth: Spacing.s24, maxWidth: pose == .wide ? .infinity : Spacing.s32)
        .frame(height: ConnectedNode.imageBox)
        .accessibilityHidden(true)
    }
}
