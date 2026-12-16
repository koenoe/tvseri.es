import Core
import SwiftUI

/// A grid step's suggestions page by page: the ghost grid while the first
/// page loads (and under the grid while the next one does), its retry, then
/// Show more or the end's words.
struct WelcomeSuggestionsGrid<Grid: View>: View {
    let part: SetupPart
    let list: WelcomeList
    let welcome: Welcome
    let session: WelcomeSession
    /// The tiles, and whether they are the whole set (no page to come).
    @ViewBuilder let grid: ([WelcomeTile], Bool) -> Grid

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    var body: some View {
        let page = session.grid(list)
        if page.loading && page.tiles.isEmpty {
            WelcomePosterGhostGrid(subline: WelcomeLayout.posterSubline(part))
        } else if page.failed && page.tiles.isEmpty {
            RetryLine(message: "\(welcome.search.suggestionsFailed)") {
                await session.loadPage(list, model: model)
            }
        } else {
            VStack(spacing: Spacing.s24) {
                VStack(spacing: WelcomeLayout.posterRowSpacing(for: pose)) {
                    grid(session.suggestions(page.tiles, for: part), page.nextPage == nil && !page.loading)
                    if page.loading && !page.tiles.isEmpty {
                        WelcomePosterGhostGrid(subline: WelcomeLayout.posterSubline(part))
                    }
                }
                foot(page)
            }
        }
    }

    @ViewBuilder
    private func foot(_ page: WelcomeSession.Grid) -> some View {
        if page.failed && !page.tiles.isEmpty {
            RetryLine(message: "\(welcome.search.moreFailed)") {
                await session.loadPage(list, model: model)
            }
        } else if page.nextPage != nil {
            Button {
                Task { await session.loadPage(list, model: model) }
            } label: {
                HStack(spacing: Spacing.s8) {
                    if page.loading {
                        ProgressView()
                            .tint(.white)
                            .controlSize(.small)
                    }
                    Text(verbatim: welcome.grid.showMore)
                }
            }
            .buttonStyle(.borderedCapsule(.md, leadingIcon: false))
            .disabled(page.loading)
        } else if !page.tiles.isEmpty {
            Text(verbatim: welcome.grid.end)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
                .multilineTextAlignment(.center)
        }
    }
}
