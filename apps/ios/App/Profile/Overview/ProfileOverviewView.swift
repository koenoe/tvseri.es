import Core
import SwiftUI

/// Profile Overview coordinator (`OwnerOverview.tsx` + `VisitorOverview.tsx` +
/// `@tail`): preserves a unified view tree across Closed, Held Tall, and Open
/// Wide poses (`FoldPanes` splits Owner 3/3 lanes, Visitor lanes, and `@tail`
/// across the hinge in Open Wide).
struct ProfileOverviewView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onSelectSection: (YouSection) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }
    var onOpenRemoteFromMenu: ((Int, String, String, String, String) -> Void)? = nil
    var onOpenHistory: (Int, String, String, String, String) -> Void = { _, _, _, _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @State private var proofRoute: SeriesRoute?

    var body: some View {
        let sectionGap: CGFloat = kitWide ? Spacing.s48 : Spacing.s32

        Group {
            if let overview = session.overview {
            let isOwner = overview.identity.isOwner
            let isDayZero = overview.identity.isDayZero

            LazyVStack(alignment: .leading, spacing: sectionGap) {
                if let owner = overview.owner {
                    ownerMain(owner: owner, isDayZero: isDayZero, sectionGap: sectionGap)
                } else if let visitor = overview.visitor {
                    visitorMain(visitor: visitor, identity: overview.identity)
                }

                ProfileFavouritesSection(
                    session: session,
                    favourites: overview.favourites,
                    isOwner: isOwner,
                    isDayZero: isDayZero,
                    username: overview.identity.username,
                    toast: toast,
                    onOpenFavourites: {
                        onOpenLibrary(.favourites, isOwner ? nil : .new)
                    },
                    onOpenRemote: onOpenRemote
                )

                ProfileRecentlyWatchedSection(
                    stacks: overview.recentlyWatched,
                    isOwner: isOwner,
                    username: overview.identity.username,
                    onOpenHistory: { onSelectSection(.history) }
                )

                tailRow(overview: overview, isOwner: isOwner)
            }
            .padding(.horizontal, Spacing.page)
        } else if session.overviewError != nil {
            RetryLine(message: "Overview didn’t load.") {
                Task { await session.loadOverview(model: model, force: true) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            ProfileOverviewSkeleton()
                .padding(.horizontal, Spacing.page)
        }
        }
        .navigationDestination(item: $proofRoute) { route in
            SeriesScreen(id: route.id)
        }
    }

    @ViewBuilder
    private func ownerMain(
        owner: ProfileOverview.Owner,
        isDayZero: Bool,
        sectionGap: CGFloat
    ) -> some View {
        let hasUpNext = !owner.upNext.items.isEmpty

        VStack(alignment: .leading, spacing: Spacing.s48) {
            if let getStarted = owner.getStarted {
                ProfileGetStartedCard(session: session, getStarted: getStarted, toast: toast)
            }

            ProfileOwnerUpNextSection(
                upNext: owner.upNext,
                onOpenRemote: onOpenRemote,
                onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                onOpenHistory: onOpenHistory
            )
        }

        FoldPanes(stackSpacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                ProfileAlmostDoneLane(
                    session: session,
                    almostDone: owner.almostDone,
                    hasUpNext: hasUpNext,
                    isDayZero: isDayZero,
                    toast: toast,
                    onAllInProgress: { onOpenLibrary(.watching, nil) }
                )

                ProfileSeasonLedgerLane(
                    session: session,
                    ledger: owner.seasonLedger,
                    isDayZero: isDayZero,
                    toast: toast,
                    onOpenHistory: onOpenHistory
                )

                ProfilePausedLane(
                    session: session,
                    items: owner.paused.items,
                    isDayZero: isDayZero,
                    toast: toast
                )
            }
        } trailing: {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                ProfileOutNowLane(
                    session: session,
                    outNow: owner.outNow,
                    toast: toast,
                    onOpenRemote: onOpenRemote
                )

                ProfileCatchingUpLane(
                    session: session,
                    catchingUp: owner.catchingUp,
                    isDayZero: isDayZero,
                    toast: toast,
                    onOpenRemote: onOpenRemote
                )

                ProfileComingUpLane(comingUp: owner.comingUp) {
                    onSelectSection(.calendar)
                }
            }
        }

        ProfileFromCircleSection(
            circle: owner.circle,
            isDayZero: isDayZero,
            onOpenRemote: onOpenRemote
        )
    }

    @ViewBuilder
    private func visitorMain(
        visitor: ProfileOverview.Visitor,
        identity: ProfileIdentity
    ) -> some View {
        if let match = visitor.match {
            ProfileVisitorMatchCard(
                session: session,
                match: match,
                username: identity.username,
                toast: toast,
                onOpenProofSeries: { proofRoute = $0 }
            )
        }

        ProfileVisitorWatchingNowSection(
            session: session,
            watchingNow: visitor.watchingNow,
            toast: toast
        )

        FoldPanes(stackSpacing: Spacing.s20) {
            ProfileBothWatchLane(
                bothWatch: visitor.bothWatch,
                matchLevel: visitor.match?.level,
                onAllShared: { onOpenLibrary(.all, .shared) }
            )
        } trailing: {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                ProfileAlsoWatchingLane(
                    session: session,
                    alsoWatching: visitor.alsoWatching,
                    username: identity.username,
                    hasWatchingNow: visitor.watchingNow != nil,
                    toast: toast,
                    onAllInProgress: { onOpenLibrary(.watching, nil) }
                )

                ProfileTasteSplitLane(tasteSplit: visitor.tasteSplit)
            }
        }
    }

    @ViewBuilder
    private func tailRow(overview: ProfileOverview, isOwner: Bool) -> some View {
        FoldPanes(stackSpacing: Spacing.s32) {
            if let owner = overview.owner {
                ProfilePickOneSection(
                    pickOne: owner.pickOne,
                    region: session.region,
                    toast: toast,
                    onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
                )
            } else if let visitor = overview.visitor {
                ProfileVisitorWatchlistSection(
                    watchlist: visitor.watchlist,
                    onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
                )
            }
        } trailing: {
            if let yearSoFar = overview.yearSoFar {
                ProfileYearSoFarSection(
                    yearSoFar: yearSoFar,
                    isOwner: isOwner,
                    onOpenStats: { onSelectSection(.stats) }
                )
            }
        }
    }
}
