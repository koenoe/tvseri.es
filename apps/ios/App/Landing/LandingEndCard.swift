import Core
import SwiftUI

/// The end of a landing (the web's `LandingEndCard`): its title and line on
/// the card surface. No Back of its own: Back is the bar's (ACTION-AUDIT
/// LA6, rule 1: page actions only in the toolbar).
struct LandingEndCard: View {
    let title: String
    let line: String

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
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
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(wide ? Spacing.s24 : Spacing.s20)
        .cardSurface()
        .accessibilityElement(children: .combine)
    }
}
