import Core
import SwiftUI

/// A first sync's How far back (the web's `ServiceScopeRow`): Since a day
/// or Everything, the day's button folding the picker open under the row
/// (inline, as every date picker; tapped again or a day picked, it folds
/// away), and the line saying what the choice reads, all in the server's
/// words. The days are the phone's own, each at its start.
struct ConnectionScopeRow: View {
    let scope: SinceScope
    @Binding var pick: SyncScopeChoice?
    let now: Date

    @State private var picking = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: scope.words.title)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            HStack(spacing: Spacing.s12) {
                Picker(selection: everything) {
                    Text(verbatim: scope.words.since).tag(false)
                    Text(verbatim: scope.words.everything).tag(true)
                } label: {
                    Text(verbatim: scope.words.title)
                }
                .pickerStyle(.segmented)
                .fixedSize()
                // Everything hides the day where it stands, so the switch
                // stays under the finger
                dayButton
                    .opacity(shown == .everything ? 0 : 1)
                    .disabled(shown == .everything)
                    .accessibilityHidden(shown == .everything)
            }
            FoldAway(shown: picking) {
                ConnectionSincePicker(scope: scope, selected: since, now: now) { day in
                    pick = .since(day)
                    picking = false
                }
                .padding(.top, Spacing.s8)
            }
            Text(verbatim: SyncScope.line(shown, scope: scope))
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
                .contentTransition(.opacity)
        }
        .animation(.snappy(duration: 0.2), value: shown)
        // Everything has no day to pick
        .onChange(of: shown == .everything) { _, everything in
            if everything { picking = false }
        }
    }

    /// The choice as it reads: the member's, else the day first shown
    private var shown: SyncScopeChoice {
        pick ?? .since(since)
    }

    private var since: Date {
        if case let .since(day) = pick { return day }
        return SyncScope.defaultSince(scope, now: now)
    }

    private var everything: Binding<Bool> {
        Binding {
            shown == .everything
        } set: { isEverything in
            pick = isEverything ? .everything : .since(since)
        }
    }

    private var dayButton: some View {
        let words = SyncScope.buttonWords(since, now: now)
        return Button {
            picking.toggle()
        } label: {
            // Tighter than the web's MD_BUTTON (its 13 pt calendar 6 before
            // the day, the capsule's own padding): closed, "Sep 17" beside
            // Since and Everything otherwise cuts to "Sep…"
            CapsuleLabel(verbatim: words, glyph: .calendar13, iconSize: 13, gap: Spacing.s6).monospacedDigit()
        }
        .buttonStyle(BorderedCapsule(size: .sm))
        .accessibilityLabel(Text(verbatim: scope.words.change.replacing("{day}", with: words)))
    }
}
