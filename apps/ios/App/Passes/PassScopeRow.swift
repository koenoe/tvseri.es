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
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                picking.toggle()
            } label: {
                HStack(spacing: Spacing.s16) {
                    PassPageRow(title: scope.words.title, line: SyncScope.line(shown, scope: scope))
                    GlyphIcon(glyph: .chevronRight16, size: 16)
                        .rotationEffect(.degrees(picking ? 90 : 0))
                        .foregroundStyle(.white.opacity(0.6))
                        .accessibilityHidden(true)
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: scope.words.change.replacing("{day}", with: SyncScope.buttonWords(since, now: now))))
            .accessibilityValue(Text(verbatim: SyncScope.line(shown, scope: scope)))
            FoldAway(shown: picking) {
                ConnectionSincePicker(scope: scope, selected: since, now: now) { day in
                    pick = .since(day)
                }
                .padding(.bottom, Spacing.s12)
            }
        }
        .animation(reduceMotion ? nil : PassMotion.easeOut(0.24), value: picking)
        // A day picked anywhere, or Everything, puts the month away
        .onChange(of: pick) { picking = false }
    }

    private var shown: SyncScopeChoice {
        pick ?? .since(since)
    }

    private var since: Date {
        if case let .since(day) = pick { return day }
        return SyncScope.defaultSince(scope, now: now)
    }
}
