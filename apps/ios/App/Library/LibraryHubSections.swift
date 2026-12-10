import Core
import SwiftUI

/// The closed root list's head, from the overview's answer: Get started,
/// the Up next card (or a borrowed pick, or empty), and Paused while there's
/// no card, as the prototype's root. Overview, a row below, draws them all
/// with In progress and the lanes.
struct LibraryHubSections: View {
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        if session.overview == nil, session.overviewError != nil, !session.loadingOverview {
            RetryLine(message: "Up next didn’t load.") {
                Task { await session.loadOverview(model: model, force: true) }
            }
        } else {
            // One tree: the real sections on a placeholder answer until the
            // overview lands (DESIGN.md, Loading).
            let loading = session.overview == nil
            let overview = session.overview ?? .placeholder(owner: true)
            sections(overview.owner, isDayZero: overview.identity.isDayZero)
                .ghostPulse(loading)
                .placeholderPage(loading)
        }
    }

    @ViewBuilder
    private func sections(_ owner: ProfileOverview.Owner?, isDayZero: Bool) -> some View {
        let items = owner?.upNext?.items ?? []
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s20) {
            if let getStarted = owner?.getStarted {
                ProfileGetStartedCard(session: session, getStarted: getStarted, toast: presenter.toast)
            }

            if let upNext = owner?.upNext {
                ProfileOwnerUpNextSection(
                    upNext: upNext,
                    onOpenRemote: { seriesID, title, poster, backdrop, color, frame in
                        presenter.openRemote(
                            seriesID: seriesID, title: title, poster: poster,
                            backdrop: backdrop, color: color, frame: frame, model: model
                        )
                    },
                    onOpenRemoteFromMenu: { seriesID, title, poster, backdrop, color in
                        presenter.openRemote(
                            seriesID: seriesID, title: title, poster: poster,
                            backdrop: backdrop, color: color, model: model
                        )
                    },
                    onOpenHistory: { seriesID, title, poster, backdrop, color in
                        presenter.openHistory(
                            seriesID: seriesID, title: title, poster: poster,
                            backdrop: backdrop, color: color, model: model
                        )
                    }
                )
            }

            if let paused = owner?.paused, items.isEmpty {
                ProfilePausedLane(
                    session: session,
                    items: paused.items,
                    isDayZero: isDayZero,
                    toast: presenter.toast
                )
            }
        }
    }
}
