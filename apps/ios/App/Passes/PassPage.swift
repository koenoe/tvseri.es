import Core
import SwiftUI

/// What's under an opened service pass: the ask to hear about its syncs until
/// iOS has asked, To review while there is something,
/// the episodes before the pass's own, what the last sync brought and how
/// far back, then the account with the titles a sync won't match and
/// Disconnect. A block with nothing to show isn't there.
struct PassPage: View {
    let card: ConnectionCard
    /// Its marks or newest entry, Not this show and To review; nil until
    /// read: ghosts of what the card tells of it, at their place
    let detail: ConnectionDetail?
    /// It didn't load and none is kept
    var failed = false
    var onRetry: () async -> Void = {}
    let now: Date
    @Binding var pick: SyncScopeChoice?
    let onDisconnect: () -> Void
    let onForget: (ConnectionDetail.NotThisShow.Item) -> Void
    /// The review list's fixes and skips
    let review: ConnectionReviewWriter

    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.passFlight) private var flight
    @State private var wrongOpen = false
    /// Tell me pressed on this pass
    @State private var asked = false

    var body: some View {
        let isGhost = detail == nil
        let expected = detail ?? .placeholder(of: card)
        let shown = failed ? nil : expected
        // Settled here to the last, it ends in words; a read without one has no block
        let reviews = shown?.review != nil
        let marks = shown?.activity != nil || shown?.latest != nil
        let listsMarks = shown?.activity.map { !PassEarlier.marks($0, shown: card.lastWatched, day: flight?.day(card.id)).isEmpty } ?? false
        let ask = PushAsk(model.pushPermission, asked: asked)
        let about = ask == .gone ? nil : PushAskRow.About(card)
        let first = about == nil ? 0 : 1
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if failed, let part = Self.part(expected) {
                PassPageFailed(id: card.id, part: part, onRetry: onRetry)
            }
            if let about {
                PushAskRow(about: about, ask: ask) {
                    asked = true
                    Task { await model.askForNotifications() }
                }
                .passBlock(card.id, 0, rows: true)
                .transition(.opacity)
            }
            if let list = shown?.review {
                ConnectionReviewSection(review: list, writer: review, isLoading: isGhost)
                    .passBlock(card.id, first, rows: true)
                    .transition(.opacity)
            }
            if let activity = shown?.activity {
                if listsMarks {
                    PassEarlier(id: card.id, activity: activity, shown: card.lastWatched, now: now)
                        .passGhost(isGhost)
                        .passBlock(card.id, first + (reviews ? 1 : 0))
                        .transition(Swap.transition(reduceMotion: reduceMotion))
                }
            } else if let latest = shown?.latest {
                ConnectionLatestRow(latest: latest, now: now)
                    .passBlock(card.id, first)
                    .transition(Swap.transition(reduceMotion: reduceMotion))
            }
            sync(at: first + (reviews ? 1 : 0) + (marks ? 1 : 0))
            account(shown?.notThisShow, isGhost: isGhost)
                .passBlock(card.id, first + (reviews ? 1 : 0) + (marks ? 1 : 0) + 1, rows: true)
        }
        .animation(reduceMotion ? nil : PassMotion.block, value: card.scope == nil)
        .animation(reduceMotion ? nil : PassMotion.block, value: shown?.activity == nil)
        .animation(reduceMotion ? nil : PassMotion.block, value: listsMarks)
        .animation(reduceMotion ? nil : PassMotion.block, value: shown?.latest == nil)
        .animation(reduceMotion ? nil : PassMotion.block, value: detail?.notThisShow?.items.count)
        .animation(reduceMotion ? nil : PassMotion.block, value: about == nil)
        .animation(reduceMotion ? nil : PassMotion.block, value: reviews)
        .animation(reduceMotion ? nil : PassMotion.block, value: isGhost)
    }

    /// What didn't load, by its first block; nil where the card tells of none
    private static func part(_ expected: ConnectionDetail) -> String? {
        expected.review?.title ?? (expected.activity == nil ? expected.notThisShow?.title : PassEarlier.title)
    }

    /// A first sync still to start: the month, for a day the pass's chips
    /// don't have. After it, what came and how far back it read.
    @ViewBuilder
    private func sync(at index: Int) -> some View {
        if let scope = card.scope {
            PassScopeRow(scope: scope, pick: $pick, now: now)
                .padding(.vertical, Spacing.s4 - Spacing.s16)
                .passBlock(card.id, index)
        } else if let row = card.sync, card.note != nil || row.since != nil || !row.counts.isEmpty || !(row.lead ?? "").isEmpty {
            ConnectionSyncRow(row: row, note: card.note)
                .passBlock(card.id, index)
        }
    }

    private func account(_ wrong: ConnectionDetail.NotThisShow?, isGhost: Bool) -> some View {
        PassBlockRows {
            if let profile = card.profile {
                PassPageRow(title: profile.title, line: profile.line)
            }
            if let wrong {
                PassFoldRow(title: wrong.title, line: wrong.lede, open: $wrongOpen) {
                    ConnectionNotThisShow(list: wrong, now: now, onForget: onForget)
                }
                .passGhost(isGhost)
            }
            if let disconnect = card.disconnect {
                PassDisconnectRow(label: disconnect.label, message: disconnect.message, action: onDisconnect)
            }
        }
    }
}
