import Core
import SwiftUI

/// History's panel, wherever the sidebar holds it (open wide beside the page,
/// held tall slid over it), as the web's desktop sidebar: Came from (the
/// source filter), then Jump to (This week, then the years folding open to
/// their months, the newest five before Show all). The page drops its Filter
/// button meanwhile, so nothing shows twice. A pick reads the diary and,
/// held tall, slides the panel away.
struct LibraryHistoryPanel: View {
    @Bindable var session: ProfileSession
    var onPicked: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let history = session.history {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                if let cameFrom = history.cameFrom, cameFrom.choices.count > 1 {
                    LibraryHistoryCameFrom(cameFrom: cameFrom) { source in
                        onPicked()
                        Task { await session.showHistory(from: source, model: model) }
                    }
                }

                if !history.jump.years.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.s12) {
                        LibraryHistoryPanelHeading(title: "Jump to")
                        ProfileHistoryJumpList(
                            jump: history.jump,
                            activeMonth: session.historyIndexMonth,
                            isOwner: history.isOwner,
                            foldAfter: 5,
                            onJumpLatest: {
                                onPicked()
                                Task { await session.loadHistory(model: model, clearMonth: true) }
                            },
                            onSelectMonth: { key in
                                onPicked()
                                Task { await session.pickHistoryMonth(key, model: model) }
                            }
                        )
                    }
                }
            }
            .recordsSnapshotFrame("history-panel")
        }
    }
}

/// The web's `JumpHeadingText`: the section's name at 15/24 semibold with
/// "episodes" (caption, white/60) at its end, over what the counts count.
struct LibraryHistoryPanelHeading: View {
    let title: String

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title)
                .kitFont(.body, weight: .semibold, size: 15, lineHeight: 24)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: Spacing.s8)
            Text("episodes")
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
        }
        .padding(.horizontal, Spacing.s12)
    }
}
