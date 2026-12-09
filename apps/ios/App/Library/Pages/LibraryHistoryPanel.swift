import Core
import SwiftUI

/// History's side panel: a clean year → month index, the month shown
/// marked. A pick reads the diary from that month back and closes the panel
/// where it slid in.
struct LibraryHistoryPanel: View {
    @Bindable var session: ProfileSession
    var onPicked: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let jump = session.history?.jump, !jump.years.isEmpty {
            let shown = session.historyIndexMonth
            VStack(alignment: .leading, spacing: LibraryPanelRow.spacing) {
                ForEach(jump.years) { year in
                    LibraryPanelHeading(title: String(year.year), count: year.count)
                    ForEach(year.months) { month in
                        LibraryPanelRow(title: year.name(of: month), count: month.count, selected: month.key == shown) {
                            onPicked()
                            Task { await session.pickHistoryMonth(month.key, model: model) }
                        }
                    }
                }
            }
            .recordsSnapshotFrame("history-panel")
        }
    }
}
