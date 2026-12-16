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
    @Environment(\.redactionReasons) private var redactionReasons

    private struct PrewarmKey: Equatable {
        let part: SetupPart
        let isGhost: Bool
    }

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
        .task(id: PrewarmKey(part: empty.part, isGhost: isGhost)) {
            guard !isGhost else { return }
            await WelcomeSession.prewarm(model: model, target: empty.part)
        }
    }
}
