import Core
import SwiftUI

/// The end of a landing (the web's `LandingEndCard`): its title and line on
/// the card surface, and only Back to Discover, which returns to Discover's
/// first page however deep the stack (Back, to where the landing was opened
/// from, on another tab's stack). Closed and held tall the button sits
/// under the words (20 in); open wide beside them at the right (24 in).
struct LandingEndCard: View {
    let title: String
    let line: String

    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?
    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let layout = wide
            ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s32))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s16))
        layout {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Text(verbatim: title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                Text(verbatim: line)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: wide ? .infinity : nil, alignment: .leading)
            Button { navigator?.back() } label: {
                // Back to Discover on its stack; Back to where the landing
                // was opened from on another tab's.
                CapsuleLabel(title: navigator?.onDiscover ?? true ? .backToDiscover : .back, glyph: .arrowLeft16)
            }
            .buttonStyle(.borderedCapsule())
            .fixedSize()
            .accessibilityIdentifier("back-to-discover")
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(wide ? Spacing.s24 : Spacing.s20)
        .cardSurface()
        .accessibilityElement(children: .contain)
    }
}
