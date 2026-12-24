import Core
import SwiftUI

/// An empty Home row while setup is open (matching web `SetupEmpty.tsx` on
/// `EmptyState`): icon disc, title, body, and a bordered capsule that opens
/// the welcome at the step that fills the row.
struct SetupEmptyCard: View {
    let empty: AppSetup.Empty
    let glyph: Glyph

    @Environment(\.askShell) private var askShell

    var body: some View {
        ProfileEmptyState(
            glyph: glyph,
            title: empty.title,
            subtitle: empty.body
        ) {
            Button(empty.action) { askShell(.welcome(empty.part)) }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
        }
        .prewarmsWelcome(at: empty.part)
    }
}
