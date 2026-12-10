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
    /// The Library's Your profile is the public page: the owner's lanes live
    /// on the Library hub, so only the shared parts show here.
    var showsOwnerLanes = true

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @State private var proofRoute: SeriesRoute?

    var body: some View {
        let sectionGap: CGFloat = kitWide ? Spacing.s48 : Spacing.s32

        Group {
            if session.overview == nil, session.overviewError != nil, !session.loadingOverview {
                RetryLine(message: "Overview didn’t load.") {
                    Task { await session.loadOverview(model: model, force: true) }
                }
                .padding(.horizontal, Spacing.page)
            } else {
                // One tree: the real lanes on a placeholder answer until the
                // overview lands, then on the answer. Each block pulses itself.
                let loading = session.overview == nil
                let overview = session.overview ?? .placeholder(owner: session.isOwnProfile(model: model))
                page(overview, loading: loading, sectionGap: sectionGap)
                    .placeholderPage(loading)
                    .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
        .navigationDestination(item: $proofRoute) { route in
            SeriesScreen(id: route.id)
        }
    }

    private func page(_ overview: ProfileOverview, loading: Bool, sectionGap: CGFloat) -> some View {
        let isOwner = overview.identity.isOwner
        let isDayZero = overview.identity.isDayZero

        return LazyVStack(alignment: .leading, spacing: sectionGap) {
            // One block in the lazy stack (its parts `sectionGap` apart, as
            // the stack would set them), so it pulses and measures as one.
            if overview.owner == nil || showsOwnerLanes {
                VStack(alignment: .leading, spacing: sectionGap) {
                    if let owner = overview.owner {
                        ownerMain(owner: owner, isDayZero: isDayZero, sectionGap: sectionGap)
                    } else if let visitor = overview.visitor {
                        visitorMain(visitor: visitor, identity: overview.identity)
                    }
                }
                .ghostPulse(loading)
                .recordsSnapshotFrame("overview-main")
            }

            Group {
                if let favourites = overview.favourites {
                    ProfileFavouritesSection(
                        session: session,
                        favourites: favourites,
                        isOwner: isOwner,
                        isDayZero: isDayZero,
                        username: overview.identity.username,
                        toast: toast,
                        onOpenFavourites: {
                            onOpenLibrary(.favourites, isOwner ? nil : .new)
                        },
                        onOpenRemote: onOpenRemote
                    )
                } else {
                    failed("Favourites")
                }
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("overview-favourites")

            Group {
                if let recentlyWatched = overview.recentlyWatched {
                    ProfileRecentlyWatchedSection(
                        stacks: recentlyWatched,
                        isOwner: isOwner,
                        username: overview.identity.username,
                        onOpenHistory: { onSelectSection(.history) }
                    )
                } else {
                    failed("Recently watched")
                }
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("overview-recent")

            tailRow(overview: overview, isOwner: isOwner)
                .ghostPulse(loading)
                .recordsSnapshotFrame("overview-tail")
        }
        .padding(.horizontal, Spacing.page)
    }

    /// A part of the answer this build couldn't read: the web's failed block
    /// in its place (`ProfileOverview`'s sections decode one by one).
    private func failed(_ title: String) -> some View {
        RetryLine(message: "\(title) didn’t load.", minHeight: 120) {
            Task { await session.loadOverview(model: model, force: true) }
        }
    }

    @ViewBuilder
    private func ownerMain(
        owner: ProfileOverview.Owner,
        isDayZero: Bool,
        sectionGap: CGFloat
    ) -> some View {
        let hasUpNext = !(owner.upNext?.items.isEmpty ?? true)

        VStack(alignment: .leading, spacing: Spacing.s48) {
            if let getStarted = owner.getStarted {
                ProfileGetStartedCard(session: session, getStarted: getStarted, toast: toast)
            }

            if let upNext = owner.upNext {
                ProfileOwnerUpNextSection(
                    upNext: upNext,
                    onOpenRemote: onOpenRemote,
                    onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                    onOpenHistory: onOpenHistory
                )
            } else {
                failed("Up next")
            }
        }

        FoldPanes(stackSpacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                if let almostDone = owner.almostDone {
                    ProfileAlmostDoneLane(
                        session: session,
                        almostDone: almostDone,
                        hasUpNext: hasUpNext,
                        isDayZero: isDayZero,
                        toast: toast,
                        onAllInProgress: { onOpenLibrary(.watching, nil) }
                    )
                } else {
                    failed("Almost done")
                }

                if let ledger = owner.seasonLedger {
                    ProfileSeasonLedgerLane(
                        session: session,
                        ledger: ledger,
                        isDayZero: isDayZero,
                        toast: toast,
                        onOpenHistory: onOpenHistory
                    )
                } else {
                    failed("Season ledger")
                }

                if let paused = owner.paused {
                    ProfilePausedLane(
                        session: session,
                        items: paused.items,
                        isDayZero: isDayZero,
                        toast: toast
                    )
                } else {
                    failed("Paused")
                }
            }
        } trailing: {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                if let outNow = owner.outNow {
                    ProfileOutNowLane(
                        session: session,
                        outNow: outNow,
                        toast: toast,
                        onOpenRemote: onOpenRemote
                    )
                } else {
                    failed("Out now")
                }

                if let catchingUp = owner.catchingUp {
                    ProfileCatchingUpLane(
                        session: session,
                        catchingUp: catchingUp,
                        isDayZero: isDayZero,
                        toast: toast,
                        onOpenRemote: onOpenRemote
                    )
                } else {
                    failed("Catching up")
                }

                if let comingUp = owner.comingUp {
                    ProfileComingUpLane(comingUp: comingUp) {
                        onSelectSection(.calendar)
                    }
                } else {
                    failed("Coming up")
                }
            }
        }

        if let circle = owner.circle {
            ProfileFromCircleSection(
                circle: circle,
                isDayZero: isDayZero,
                onOpenRemote: onOpenRemote
            )
        } else {
            failed("From your circle")
        }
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
            if let bothWatch = visitor.bothWatch {
                ProfileBothWatchLane(
                    bothWatch: bothWatch,
                    matchLevel: visitor.match?.level,
                    onAllShared: { onOpenLibrary(.all, .shared) }
                )
            } else {
                failed("You both watch")
            }
        } trailing: {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                if let alsoWatching = visitor.alsoWatching {
                    ProfileAlsoWatchingLane(
                        session: session,
                        alsoWatching: alsoWatching,
                        username: identity.username,
                        hasWatchingNow: visitor.watchingNow != nil,
                        toast: toast,
                        onAllInProgress: { onOpenLibrary(.watching, nil) }
                    )
                } else {
                    failed("Also watching")
                }

                if let tasteSplit = visitor.tasteSplit {
                    ProfileTasteSplitLane(tasteSplit: tasteSplit)
                } else {
                    failed("Where your tastes split")
                }
            }
        }
    }

    @ViewBuilder
    private func tailRow(overview: ProfileOverview, isOwner: Bool) -> some View {
        FoldPanes(stackSpacing: Spacing.s32) {
            if let owner = overview.owner {
                if let pickOne = owner.pickOne {
                    ProfilePickOneSection(
                        pickOne: pickOne,
                        region: session.region,
                        toast: toast,
                        onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
                    )
                } else {
                    failed("Pick one")
                }
            } else if let visitor = overview.visitor {
                if let watchlist = visitor.watchlist {
                    ProfileVisitorWatchlistSection(
                        watchlist: watchlist,
                        onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
                    )
                } else {
                    failed("Watchlist")
                }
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
