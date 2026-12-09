import Core
import SwiftUI

/// History's Filter sheet: Came from (Everything and each source, with its
/// count) and Jump to (the newest, then each month). A pick reads the diary
/// at once and the sheet stays; Reset shows everything from the newest.
struct LibraryHistoryFilterSheet: View {
    @Bindable var session: ProfileSession
    var asSheet = true
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let history = session.history {
            let choices = history.cameFrom?.choices ?? []
            let shown = session.historyIndexMonth
            LibraryFilterSheet(
                asSheet: asSheet,
                canReset: session.historyFrom != nil || session.historyMonth != nil,
                onReset: {
                    Task {
                        await session.loadHistory(model: model, clearSource: true, clearMonth: true)
                    }
                },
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
                    LibraryFilterSection(title: "Jump to") {
                        ForEach(history.jump.years) { year in
                            ForEach(year.months) { month in
                                LibraryFilterRow(title: month.label, count: month.count, selected: month.key == shown) {
                                    Task { await session.pickHistoryMonth(month.key, model: model) }
                                }
                            }
                        }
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
