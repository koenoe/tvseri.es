import Core
import SwiftUI

/// An empty Home row while the setup is open (the prototype's `emptyCard`):
/// nothing on Watching yet, nothing coming up yet. Its button opens the
/// welcome at the step that fills the row. The words are the server's.
struct SetupEmptyCard: View {
    let empty: AppSetup.Empty
    let glyph: Glyph

    @Environment(\.openWelcome) private var openWelcome

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            GlyphIcon(glyph: glyph, size: 20)
                .foregroundStyle(.white.opacity(0.6))
                .padding(.bottom, Spacing.s4)
                .accessibilityHidden(true)
            Text(empty.title)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            Text(empty.body)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
            Button {
                openWelcome(at: empty.part)
            } label: {
                HStack(spacing: Spacing.s4) {
                    Text(empty.action)
                    GlyphIcon(glyph: .chevronRight13, size: 13)
                        .accessibilityHidden(true)
                }
            }
            .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            .padding(.top, Spacing.s12)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s24)
        .cardSurface()
    }
}
