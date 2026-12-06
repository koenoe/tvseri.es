import Core
import SwiftUI

/// A series page, pushed with a zoom out of the tile that opened it. It
/// works signed out, as the website: nothing here needs a session, and the
/// viewer's parts (progress, marking) come in later slices.
struct SeriesScreen: View {
    let id: Int

    @Environment(AppModel.self) private var model
    @State private var page: SeriesPage?

    var body: some View {
        Group {
            if let page {
                SeriesContent(page: page)
            } else {
                Color(.ground).ignoresSafeArea()
            }
        }
        .task(id: id) {
            let page = page ?? SeriesPage(id: id, model: model)
            self.page = page
            await page.load()
        }
    }
}

/// The page once its model exists: the series, its loading ghost, or why
/// there's nothing to show.
private struct SeriesContent: View {
    let page: SeriesPage

    @State private var sheet: SeriesSheet?
    @State private var pose = Pose.closed
    @State private var foldX: CGFloat = 0
    @Namespace private var episodes
    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        content
            .onWindowSize { size in
                pose = Pose(size)
                // The window's middle: the fold open wide.
                foldX = size.width / 2
            }
            .environment(\.pose, pose)
            .environment(\.foldX, foldX)
            .navigationTitle(page.series?.title ?? "")
            .toolbarTitleDisplayMode(.inline)
            // The page draws its own title over the art; the bar keeps Back
            // (and the title for VoiceOver and the back menu), then the
            // page's own capsule [Share · ⋯].
            .toolbar(removing: .title)
            .toolbar {
                if let series = page.series {
                    SeriesToolbar(series: series) { sheet = .remote }
                }
            }
            .sheet(item: $sheet) { sheet in
                sheetContent(sheet)
            }
            #if DEBUG
            // Debug's start: `-TVSOpenEpisode 4:1` opens that episode's sheet
            // once the series is in (UI tests and screenshots).
            .task(id: page.series?.id) {
                if page.series != nil, let ref = launchOptions.openEpisode, sheet == nil {
                    sheet = .episode(ref)
                }
            }
            #endif
    }

    @ViewBuilder private var content: some View {
        Group {
            if let series = page.series {
                SeriesBody(page: page, series: series, episodes: episodes, sheet: $sheet)
                    .transition(.opacity)
            } else if let failure = page.failure {
                SeriesFailure(failure: failure) {
                    Task { await page.load() }
                }
            } else {
                // The real page on a placeholder answer (no seasons, so it
                // asks for nothing): the loaded page's boxes from frame one.
                SeriesBody(page: page, series: .placeholder, episodes: episodes, sheet: .constant(nil))
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        // A quick crossfade in place from the placeholder to the page.
        .animation(.easeOut(duration: 0.3), value: page.series == nil)
    }

    @ViewBuilder private func sheetContent(_ sheet: SeriesSheet) -> some View {
        if let series = page.series {
            switch sheet {
            case let .episode(ref):
                EpisodeSheet(series: series, start: ref)
                    .navigationTransition(.zoom(sourceID: SeriesSheet.episode(ref), in: episodes))
            case .credits:
                CreditsSheet(series: series)
            case .storyline:
                StorylineSheet(series: series)
            case .remote:
                RemoteSheet(series: series)
            }
        }
    }
}
