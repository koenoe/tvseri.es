import Core
import SwiftUI

/// A grid step's search, as it goes: searching (the ghost grid), the
/// results with their count, none, offline or failed. Every retry asks again
/// for the query the state carries, so nothing here reads the field.
struct WelcomeGridSearchResults<Grid: View>: View {
    let part: SetupPart
    let welcome: Welcome
    let session: WelcomeSession
    @ViewBuilder let grid: ([WelcomeTile]) -> Grid

    @Environment(AppModel.self) private var model

    var body: some View {
        switch session.searchState(part) {
        case .idle, .searching:
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(verbatim: welcome.search.searching)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                WelcomePosterGhostGrid(subline: WelcomeLayout.posterSubline(part))
            }
        case let .results(query, items):
            if items.isEmpty {
                WelcomeGridMessage(
                    title: Welcome.fill(welcome.grid.noResults, ["q": query]),
                    detail: welcome.grid.noResultsBody
                )
            } else {
                let count = items.count == 1
                    ? welcome.search.result
                    : Welcome.fill(welcome.search.results, ["n": String(items.count)])
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: count)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                    grid(items)
                }
            }
        case let .offline(query):
            VStack(spacing: Spacing.s12) {
                WelcomeGridMessage(title: welcome.search.offline, detail: welcome.search.offlineBody)
                Button {
                    Task { await session.search(query, for: part, model: model) }
                } label: {
                    Text(verbatim: welcome.search.retry)
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            }
        case let .failed(query):
            RetryLine(message: "\(welcome.search.error)", detail: "\(welcome.search.errorBody)") {
                await session.search(query, for: part, model: model)
            }
        }
    }
}
