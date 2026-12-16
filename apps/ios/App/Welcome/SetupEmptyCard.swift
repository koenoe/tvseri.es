import Core
import SwiftUI

/// An empty Home row while setup is open (matching web `SetupEmpty.tsx` on
/// `EmptyState`): icon disc, title, body, and a bordered capsule that opens
/// the welcome at the step that fills the row.
struct SetupEmptyCard: View {
    let empty: AppSetup.Empty
    let glyph: Glyph

    @Environment(\.openWelcome) private var openWelcome
    @Environment(\.redactionReasons) private var redactionReasons

    var body: some View {
        let isGhost = redactionReasons.isGhost
        ProfileEmptyState(
            glyph: glyph,
            title: empty.title,
            subtitle: empty.body
        ) {
            Button(empty.action) { openWelcome(at: empty.part) }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
        }
        .prewarmsWelcome(at: empty.part, isGhost: isGhost)
    }
}
