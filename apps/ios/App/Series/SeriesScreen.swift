import Core
import Foundation
import SwiftUI

/// A series page, pushed with a zoom out of the tile that opened it. It
/// works signed out, as the website: nothing here needs a session, and the
/// viewer's parts (progress, marking) come in later slices.
struct SeriesScreen: View {
    let id: Int

    @Environment(AppModel.self) private var model
    @Environment(\.seriesGroundHint) private var groundHint
    @State private var page: SeriesPage?

    var body: some View {
        Group {
            if let page {
                SeriesContent(page: page)
            } else {
                // The opening tile's colour until the page exists.
                Color(ink: groundHint).ignoresSafeArea()
            }
        }
        .task(id: id) {
            let page = page ?? SeriesPage(id: id, region: Locale.current.region?.identifier ?? "US", model: model)
            self.page = page
            await page.load()
        }
    }
}

/// The page once its model exists: the series, its loading ghost, or why
/// there's nothing to show.
private struct SeriesContent: View {
    let page: SeriesPage

    @Environment(\.seriesGroundHint) private var groundHint
    @State private var sheet: SeriesSheet?
    @State private var synopsisColumn: SynopsisColumn?
    @Namespace private var episodes
    @Environment(\.pose) private var pose
    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        content
            .navigationTitle(page.series?.title ?? "")
            .toolbarTitleDisplayMode(.inline)
            // The page draws its own title over the art; the bar keeps Back
            // (and the title for VoiceOver and the back menu), then the
            // page's own capsule [Share · ⋯].
            .toolbar(removing: .title)
            .toolbar {
                if let series = page.series {
                    SeriesToolbar(series: series, remotePopover: remotePopover) { sheet = .remote }
                }
            }
            .sheet(item: sheetShown) { sheet in
                sheetContent(sheet)
            }
            // Cast & crew and Synopsis stay sheets open wide too for now: an
            // `.inspector` on this zoom-pushed page is a suspect in the P0
            // where Read more popped back to a dead Home (6 Dec). Overlays ·
            // Panels' inspector returns once it's hosted where it can't
            // disturb the stack (shell).
            #if DEBUG
            // Debug's start: `-TVSOpenEpisode 4:1` or `-TVSOpenSheet credits`
            // opens that sheet once the series is in (UI tests, snapshots).
            .task(id: page.series?.id) {
                if page.series != nil, let start = launchOptions.openSheet, sheet == nil {
                    // After the hero's first layout, as a tap would be: the
                    // synopsis sheet presents at the page's measure.
                    try? await Task.sleep(for: .milliseconds(500))
                    sheet = start
                }
            }
            #endif
    }

    @ViewBuilder private var content: some View {
        Group {
            if let series = page.series {
                SeriesBody(page: page, series: series, episodes: episodes, sheet: $sheet, synopsisColumn: $synopsisColumn)
                    .transition(.opacity)
            } else if let failure = page.failure {
                SeriesFailure(failure: failure) {
                    Task { await page.load() }
                }
            } else {
                // The real page on a placeholder answer (no seasons, so it
                // asks for nothing): the loaded page's boxes from frame one.
                SeriesBody(page: page, series: .placeholder(ground: groundHint), episodes: episodes, sheet: .constant(nil), synopsisColumn: .constant(nil), loading: true)
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        // A quick crossfade in place from the placeholder to the page.
        .animation(.easeOut(duration: 0.3), value: page.series == nil)
    }

    /// Every sheet but the Remote open wide (its popover there).
    private var sheetShown: Binding<SeriesSheet?> {
        Binding {
            guard let sheet else { return nil }
            return pose == .wide && sheet == .remote ? nil : sheet
        } set: { sheet = $0 }
    }

    private var remotePopover: Binding<Bool> {
        Binding {
            pose == .wide && sheet == .remote
        } set: { shown in
            if !shown, sheet == .remote { sheet = nil }
        }
    }

    @ViewBuilder private func sheetContent(_ sheet: SeriesSheet) -> some View {
        if let series = page.series {
            switch sheet {
            case let .episode(ref):
                EpisodeSheet(series: series, start: ref)
                    .navigationTransition(.zoom(sourceID: SeriesSheet.episode(ref), in: episodes))
            case .credits:
                CreditsSheet(series: series) { self.sheet = nil }
            case .storyline:
                SynopsisSheet(series: series, column: synopsisColumn) { self.sheet = nil }
            case .remote:
                RemoteSheet(series: series)
            }
        }
    }
}
