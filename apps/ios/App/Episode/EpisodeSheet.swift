import Core
import SwiftUI

/// The episode modal (`episode-modal/EpisodeModal.tsx`), made native: a
/// sheet zoomed out of its tile at the large detent with a grabber, ‹ › as
/// two glass circles and Close in its bar (DESIGN.md, Sheets). Open wide it's
/// one large sheet across the open display. The still fills it under the
/// web's dims (`EpisodeBackdrop`); the words and credits are
/// `EpisodeDetails`. Its first frame is the real layout on a placeholder
/// answer, as every screen's.
struct EpisodeSheet: View {
    let series: Series
    let start: Episode.Ref

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var ref: Episode.Ref?
    @State private var episode: Episode?
    @State private var failed = false

    var body: some View {
        NavigationStack {
            content
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(episode?.code ?? "")
                .toolbarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    EpisodeSteps(previous: episode?.previous, next: episode?.next) { ref = $0 }
                    SheetClose { dismiss() }
                }
        }
        .presentationDetents([.large])
        // Open wide the one sheet spans the open display (the board); on the
        // closed display and held tall it's the system's full-width sheet.
        .presentationSizing(.page)
        .presentationDragIndicator(.visible)
        // One detent, so a drag in the credits is always a scroll; at their
        // top a drag down still takes the sheet away.
        .presentationContentInteraction(.scrolls)
        .presentationBackground {
            EpisodeBackdrop(still: episode?.still ?? "", ink: Color(ink: series.art.backdropColor))
        }
        .task(id: current) { await load(current) }
    }

    private var current: Episode.Ref { ref ?? start }

    @ViewBuilder private var content: some View {
        Group {
            if let episode {
                EpisodeDetails(series: series, episode: episode)
                    // A step starts the new episode's credits from the top.
                    .id(episode.ref)
            } else if failed {
                RetryLine(message: .episodeUnavailable) {
                    Task { await load(current) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                EpisodeDetails(series: series, episode: .placeholder)
                    .placeholderState()
            }
        }
        // A step crossfades the words, as the web's still does; Reduce
        // Motion keeps fades.
        .animation(.easeOut(duration: 0.2), value: episode?.ref)
    }

    private func load(_ target: Episode.Ref) async {
        failed = false
        let screen = Screen<Episode>.episode(target, of: series.id)
        if episode?.ref != target {
            episode = model.stored(screen)
        }
        do {
            let fresh = try await model.load(screen)
            guard current == target else { return }
            episode = fresh
        } catch {
            if episode?.ref != target { failed = true }
        }
    }
}
