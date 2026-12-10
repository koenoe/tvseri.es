import Core
import SwiftUI

/// The end of a landing (the web's `LandingEndCard`): its title and line on
/// the card surface, and only Back to Discover, which returns to Discover's
/// first page however deep the stack.
struct LandingEndCard: View {
    let end: Landing.End

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Text(verbatim: end.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                Text(verbatim: end.line)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            Button { navigator?.backToDiscover() } label: {
                CapsuleLabel(title: .backToDiscover, glyph: .arrowLeft16)
            }
            .buttonStyle(.borderedCapsule())
            .accessibilityIdentifier("back-to-discover")
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s20)
        .cardSurface()
        .accessibilityElement(children: .contain)
    }
}
