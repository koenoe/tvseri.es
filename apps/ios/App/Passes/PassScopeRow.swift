import Core
import SwiftUI

/// How far back on a first sync's page (spec §1.3): its title over the
/// line, and a chevron that folds the month open under it, in place (the
/// Date panel); a day picked, here or on the pass's chips, folds it away.
/// Since | Everything and the quick days are the pass's own, above.
struct PassScopeRow: View {
    let scope: SinceScope
    @Binding var pick: SyncScopeChoice?
    let now: Date

    @State private var picking = false

    var body: some View {
        PassFoldRow(title: scope.words.title, line: SyncScope.line(shown, scope: scope), spoken: scope.words.change.replacing("{day}", with: SyncScope.buttonWords(since, now: now)), open: $picking) {
            ConnectionSincePicker(scope: scope, selected: since, now: now) { day in
                pick = .since(day)
            }
        }
        // A day picked anywhere, or Everything, puts the month away
        .onChange(of: pick) { picking = false }
    }

    private var shown: SyncScopeChoice {
        SyncScope.shown(pick, scope: scope, now: now)
    }

    private var since: Date {
        if case let .since(day) = pick { return day }
        return SyncScope.defaultSince(scope, now: now)
    }
}
