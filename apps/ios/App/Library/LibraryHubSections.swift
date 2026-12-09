import Core
import SwiftUI

/// The owner's Up next, from the overview's answer, with the existing
/// pieces: Get started, the Up next card (or a borrowed pick, or empty),
/// In progress and Paused. The collapsed root list leads with it (no In
/// progress; Paused only when there's no card, as the prototype's root);
/// the Up next page shows all of it.
struct LibraryHubSections: View {
    enum Placement {
        case root
        case page
    }

    @Bindable var session: ProfileSession
    let placement: Placement

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        if session.overview == nil, session.overviewError != nil {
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
                            backdrop: backdrop, color: color, fromContextMenu: true, model: model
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

            if placement == .page, items.count > 1 {
                InProgressLane(
                    count: items.count,
                    rows: Array(items.dropFirst()),
                    onOpenRemote: { item, frame in openRemote(item, frame: frame) },
                    onOpenRemoteFromMenu: { item in openRemote(item, fromContextMenu: true) },
                    onOpenHistory: { item in
                        presenter.openHistory(
                            seriesID: item.seriesId, title: item.title, poster: item.poster,
                            backdrop: item.backdrop, color: item.backdropColor, model: model
                        )
                    },
                    onAll: { navigation.select(.watching) }
                )
            }

            if let paused = owner?.paused, placement == .page || items.isEmpty {
                ProfilePausedLane(
                    session: session,
                    items: paused.items,
                    isDayZero: isDayZero,
                    toast: presenter.toast
                )
            }
        }
    }

    private func openRemote(_ item: HomeMe.ContinueItem, frame: CGRect = .zero, fromContextMenu: Bool = false) {
        presenter.openRemote(
            seriesID: item.seriesId,
            title: item.title,
            poster: item.poster,
            backdrop: item.backdrop,
            color: item.backdropColor,
            frame: frame,
            fromContextMenu: fromContextMenu,
            model: model
        )
    }
}
