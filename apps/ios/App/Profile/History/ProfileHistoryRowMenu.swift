import Core
import SwiftUI

/// The owner's long-press on a History row: the row's episodes unmarked, or
/// moved to another day, each write with its Undo toast (`SeriesMarks`), and
/// the Remote and watch history the ⋯ and the series page offer.
struct ProfileHistoryRowMenu: ViewModifier {
    let row: ProfileHistory.Row
    let isOwner: Bool
    var onOpenRemote: () -> Void
    var onOpenHistory: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast

    func body(content: Content) -> some View {
        if isOwner {
            content
                .contentShape(.contextMenuPreview, .rect(cornerRadius: 16))
                .contextMenu { menu }
        } else {
            content
        }
    }

    private var refs: [Episode.Ref] {
        row.episodes.map { Episode.Ref(seasonNumber: $0.season, episodeNumber: $0.episode) }
    }

    @ViewBuilder
    private var menu: some View {
        Section {
            Button {
                onOpenRemote()
            } label: {
                Label("Open Remote", systemImage: "ellipsis.circle")
            }
            Button {
                onOpenHistory()
            } label: {
                Label("Edit watch history", systemImage: "clock.arrow.circlepath")
            }
        }

        Section {
            Menu {
                dateButton("Just now", pick: .now)
                dateButton("Yesterday", pick: .yesterday())
                dateButton("Last weekend", pick: .lastWeekend())
                dateButton("I don’t remember", pick: .unknown)
            } label: {
                Label("Change date", systemImage: "calendar")
            }

            Button(role: .destructive) {
                press(MarkPlan(commands: [.unmarkEpisodes(refs)]))
            } label: {
                // The range is the second line: the title stays one line.
                Label("Unmark", systemImage: "eye.slash")
                Text(verbatim: refs.count == 1 ? row.range : "\(row.range) · \(refs.count) episodes")
            }
        }
    }

    private func dateButton(_ title: String, pick: DatePick) -> some View {
        Button(title) {
            press(.date(refs, when: pick.when, choice: pick.choice))
        }
    }

    private func press(_ plan: MarkPlan) {
        guard !refs.isEmpty else { return }
        let marks = model.marks(row.seriesId)
        Task { await marks.press(plan, toast: toast) }
    }
}
