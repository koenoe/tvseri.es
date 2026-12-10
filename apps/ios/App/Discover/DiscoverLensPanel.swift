import Core
import SwiftUI

/// Discover open wide (`D-refined`): the name, its line and the lenses on
/// the Library's frosted panel (`LibrarySidebarSurface`) left of the fold,
/// each lens a menu row (`MenuRowLabel`, the Library menu's and Settings'
/// row), the shown one marked. The page scrolls beside it.
struct DiscoverLensPanel: View {
    let discover: Discover
    let selected: LandingKind?
    let select: (LandingKind) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            DiscoverHeader(title: discover.title, subtitle: discover.subtitle, inPanel: true)
                .padding(.horizontal, Spacing.s12)
                .padding(.bottom, Spacing.s8)

            ScrollView {
                VStack(spacing: MenuRowLabel.spacing) {
                    ForEach(discover.lenses) { lens in
                        Button { select(lens.id) } label: {
                            MenuRowLabel(glyph: lens.id.rowGlyph, title: lens.title, selected: lens.id == selected)
                        }
                        .buttonStyle(.menuRow)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        }
        .padding(EdgeInsets(top: Spacing.s24, leading: Spacing.s12, bottom: Spacing.s12, trailing: Spacing.s12))
        .frame(maxHeight: .infinity, alignment: .top)
        .modifier(LibrarySidebarSurface())
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(.discoverLenses))
    }
}
