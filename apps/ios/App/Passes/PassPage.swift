import Core
import SwiftUI

/// A service pass's page under its pass (spec §1.3, closed `s11`): To
/// review while there are entries, the latest marks (before the first sync,
/// the newest entry the link read), the titles a sync won't match, then the
/// account: the profile it reads, How far back (asked while the first
/// sync is still to start, read only after it), the Sync row, and
/// Disconnect with what it means.
struct PassPage: View {
    let card: ConnectionCard
    /// Its marks or newest entry, Not this show and To review; nil until read
    let detail: ConnectionDetail?
    let now: Date
    /// A Sync now on its way to the server
    let syncing: Bool
    @Binding var pick: SyncScopeChoice?
    let onSyncNow: (SyncScopeChoice?) -> Void
    let onDisconnect: () -> Void
    let onForget: (ConnectionDetail.NotThisShow.Item) -> Void
    /// The review list's fixes and skips
    let review: ConnectionReviewWriter

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            if let list = detail?.review, !list.isEmpty {
                ConnectionReviewSection(review: list, writer: review)
                    .transition(.opacity)
            }
            marks
            if let list = detail?.notThisShow {
                ConnectionNotThisShow(list: list, now: now, onForget: onForget)
                    .transition(.opacity)
            }
            account
            if let disconnect = card.disconnect {
                PassDisconnectRow(label: disconnect.label, message: disconnect.message, action: onDisconnect)
            }
        }
        .animation(.snappy(duration: 0.24), value: card.scope == nil)
        .animation(.snappy(duration: 0.24), value: detail?.activity == nil)
        .animation(.snappy(duration: 0.24), value: detail?.latest == nil)
        .animation(.snappy(duration: 0.24), value: detail?.notThisShow == nil)
        .animation(.snappy(duration: 0.24), value: detail?.review?.isEmpty ?? true)
    }

    /// The first sync turns the link's newest entry into the marks, the
    /// one swapped for the other in place
    @ViewBuilder
    private var marks: some View {
        if let activity = detail?.activity {
            PassMarks(activity: activity, now: now)
                .transition(Swap.transition(reduceMotion: reduceMotion))
        } else if let latest = detail?.latest {
            ConnectionLatestRow(latest: latest, now: now)
                .transition(Swap.transition(reduceMotion: reduceMotion))
        }
    }

    /// The profile, How far back and the Sync row in one card, on hairlines
    @ViewBuilder
    private var account: some View {
        if card.profile != nil || card.scope != nil || card.sync != nil {
            VStack(alignment: .leading, spacing: 0) {
                if let profile = card.profile {
                    PassPageRow(title: profile.title, line: profile.line)
                }
                if let scope = card.scope {
                    PassScopeRow(scope: scope, pick: $pick, now: now)
                        .overlay(alignment: .top) { if card.profile != nil { hairline } }
                        .transition(.opacity.combined(with: .move(edge: .top)))
                } else if card.state == .on, let since = card.sync?.since, let title = since.title {
                    // Once the first sync has read: what it read, no picker
                    PassPageRow(title: title, line: since.written)
                        .overlay(alignment: .top) { if card.profile != nil { hairline } }
                }
                if let sync = card.sync {
                    ConnectionSyncRow(row: sync, now: now, syncNow: card.syncNow, pending: syncing) {
                        // Only a first sync still to start asks how far back
                        guard let scope = card.scope else { return onSyncNow(nil) }
                        onSyncNow(pick ?? .since(SyncScope.defaultSince(scope, now: .now)))
                    }
                    .frame(minHeight: 64 - 20)
                    .padding(.vertical, 10)
                    .overlay(alignment: .top) { if card.profile != nil || card.scope != nil { hairline } }
                }
            }
            .passGroup()
        }
    }

    private var hairline: some View {
        Color.white.opacity(0.07).frame(height: 1).accessibilityHidden(true)
    }
}
