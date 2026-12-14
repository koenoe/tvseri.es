import Core
import SwiftUI

/// An empty Home row while setup is open (matching web `SetupEmpty.tsx` on
/// `EmptyState`): icon disc, title, body, and a bordered capsule that opens
/// the welcome at the step that fills the row.
struct SetupEmptyCard: View {
    let empty: AppSetup.Empty
    let glyph: Glyph

    @Environment(AppModel.self) private var model
    @Environment(\.openWelcome) private var openWelcome

    var body: some View {
        ProfileEmptyState(
            glyph: glyph,
            title: empty.title,
            subtitle: empty.body
        ) {
            Button(empty.action) { openWelcome(at: empty.part) }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
        }
        .task(id: empty.part) {
            await WelcomeSession.prewarm(model: model, target: empty.part)
        }
    }
}
