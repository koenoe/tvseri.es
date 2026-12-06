import Core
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

    @Environment(\.seriesGroundHint) private var groundHint
    @State private var sheet: SeriesSheet?
    @Namespace private var episodes
    @Environment(\.pose) private var pose
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var windowWidth: CGFloat = 0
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
            // Open wide, Cast & crew and Synopsis are the page's inspector,
            // starting right of the fold (Overlays · Panels); one at a time,
            // Read more swapping its content.
            .inspector(isPresented: inspectorShown) {
                Group {
                    if let sheet {
                        sheetContent(sheet)
                    }
                }
                .inspectorColumnWidth(ideal: max(320, windowWidth / 2 - Spacing.foldGap / 2))
            }
            .onGeometryChange(for: CGFloat.self) { proxy in
                proxy.size.width + proxy.safeAreaInsets.leading + proxy.safeAreaInsets.trailing
            } action: { windowWidth = $0 }
            #if DEBUG
            // Debug's start: `-TVSOpenEpisode 4:1` or `-TVSOpenSheet credits`
            // opens that sheet once the series is in (UI tests, snapshots).
            .task(id: page.series?.id) {
                if page.series != nil, let start = launchOptions.openSheet, sheet == nil {
                    sheet = start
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
                SeriesBody(page: page, series: .placeholder(ground: groundHint), episodes: episodes, sheet: .constant(nil), loading: true)
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        // A quick crossfade in place from the placeholder to the page.
        .animation(.easeOut(duration: 0.3), value: page.series == nil)
    }

    /// Open wide the panels go to the inspector; every other sheet, and
    /// every sheet closed and held tall, is a sheet.
    private var sheetShown: Binding<SeriesSheet?> {
        Binding {
            guard let sheet else { return nil }
            if sheet.isPanel, panelsInInspector { return nil }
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

    /// The panels are the inspector open wide at regular width (the Duo's
    /// inner display); where the window is compact they stay sheets, which
    /// is what the inspector itself would become there.
    private var panelsInInspector: Bool {
        pose == .wide && sizeClass == .regular
    }

    private var inspectorShown: Binding<Bool> {
        Binding {
            panelsInInspector && sheet?.isPanel == true
        } set: { shown in
            if !shown { sheet = nil }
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
                SynopsisSheet(series: series) { self.sheet = nil }
            case .remote:
                RemoteSheet(series: series)
            }
        }
    }
}
