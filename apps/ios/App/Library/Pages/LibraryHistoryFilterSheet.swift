import Core
import SwiftUI

/// History's Filter sheet: Came from (Everything and each source, with its
/// count) and Jump to (`ProfileHistoryJumpList`), from the toolbar in every
/// pose (owner, 10 Dec: the sidebar is the menu alone). A pick reads the diary
/// at once and the sheet stays; Reset (the bar's) shows everything from the
/// newest.
struct LibraryHistoryFilterSheet: View {
    @Bindable var session: ProfileSession
    var asSheet = true
    var reset: LibraryFilterReset?
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let history = session.history {
            let choices = history.cameFrom?.choices ?? []
            let shown = session.historyIndexMonth
            LibraryFilterSheet(
                asSheet: asSheet,
                reset: reset,
                onClose: onClose
            ) {
                if choices.count > 1 {
                    LibraryFilterSection(title: "Came from") {
                        ForEach(choices) { choice in
                            LibraryFilterRow(
                                title: choice.label,
                                count: choice.count,
                                glyph: choice.source == nil ? .eye16 : nil,
                                selected: choice.isActive
                            ) {
                                Task { await session.showHistory(from: choice.source, model: model) }
                            }
                        }
                    }
                }

                if !history.jump.years.isEmpty {
                    // The web's `JumpSheet` draws its `JumpList`: This week,
                    // the years folding to months.
                    LibraryFilterSection(title: "Jump to") {
                        ProfileHistoryJumpList(
                            jump: history.jump,
                            activeMonth: shown,
                            isOwner: history.isOwner,
                            onJumpLatest: {
                                Task { await session.loadHistory(model: model, clearMonth: true) }
                            },
                            onSelectMonth: { key in
                                Task { await session.pickHistoryMonth(key, model: model) }
                            }
                        )
                        .recordsSnapshotFrame("history-filter-jump")
                    }
                }

                if let unknownLine = history.cameFrom?.unknownLine, !unknownLine.isEmpty {
                    Text(unknownLine)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.horizontal, Spacing.s12)
                }
            }
        }
    }
}
