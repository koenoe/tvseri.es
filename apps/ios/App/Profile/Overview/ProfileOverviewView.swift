import Core
import SwiftUI

/// Profile Overview coordinator (`OwnerOverview.tsx` + `VisitorOverview.tsx` +
/// `@tail`): preserves a unified view tree across Closed, Held Tall, and Open
/// Wide poses. `ProfileLanePair` splits the owner's 3/3 lanes, a member's
/// lanes and `@tail` at the fold when the page has the whole window, and
/// stacks them in a narrower column (the Library's detail beside its panel).
struct ProfileOverviewView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onSelectSection: (LibraryDestination) -> Void = { _ in }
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
            VStack(alignment: .leading, spacing: sectionGap) {
                if let owner = overview.owner {
                    ownerMain(owner: owner, isDayZero: isDayZero, sectionGap: sectionGap)
                } else if let visitor = overview.visitor {
                    visitorMain(visitor: visitor, identity: overview.identity)
                }
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("overview-main")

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
        failed(message: "\(title) didn’t load.", minHeight: 120)
            .recordsSnapshotFrame("failed-\(title)")
    }

    private func failed(message: LocalizedStringResource, minHeight: CGFloat) -> some View {
        RetryLine(message: message, minHeight: minHeight) {
            Task { await session.loadOverview(model: model, force: true) }
        }
    }

    @ViewBuilder
    private func ownerMain(
        owner: ProfileOverview.Owner,
        isDayZero: Bool,
        sectionGap: CGFloat
    ) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s48) {
            if let getStarted = owner.getStarted {
                ProfileGetStartedCard(session: session, getStarted: getStarted, toast: toast)
            }

            if let upNext = owner.upNext {
                VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s20) {
                    ProfileOwnerUpNextSection(
                        upNext: upNext,
                        onOpenRemote: onOpenRemote,
                        onOpenRemoteFromMenu: onOpenRemoteFromMenu,
                        onOpenHistory: onOpenHistory
                    )
                    inProgress(upNext.items)
                }
            } else {
                failed("Up next")
            }
        }

        ProfileOwnerLanes(
            session: session,
            owner: owner,
            isDayZero: isDayZero,
            toast: toast,
            sectionGap: sectionGap,
            onAllInProgress: { onOpenLibrary(.watching, nil) },
            onOpenCalendar: { onSelectSection(.calendar) },
            onOpenRemote: onOpenRemote,
            onOpenHistory: onOpenHistory,
            onRetry: { Task { await session.loadOverview(model: model, force: true) } }
        )
    }

    /// The series in progress after the one Up next holds, as Home's
    /// Continue watching lists them.
    @ViewBuilder
    private func inProgress(_ items: [HomeMe.ContinueItem]) -> some View {
        if items.count > 1 {
            InProgressLane(
                count: items.count,
                rows: Array(items.dropFirst()),
                onOpenRemote: { item, frame in
                    onOpenRemote(item.seriesId, item.title, item.poster, item.backdrop, item.backdropColor, frame)
                },
                onOpenRemoteFromMenu: { item in
                    if let onOpenRemoteFromMenu {
                        onOpenRemoteFromMenu(item.seriesId, item.title, item.poster, item.backdrop, item.backdropColor)
                    } else {
                        onOpenRemote(item.seriesId, item.title, item.poster, item.backdrop, item.backdropColor, .zero)
                    }
                },
                onOpenHistory: { item in
                    onOpenHistory(item.seriesId, item.title, item.poster, item.backdrop, item.backdropColor)
                },
                onAll: { onOpenLibrary(.watching, nil) }
            )
            .recordsSnapshotFrame("overview-in-progress")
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
        } else {
            // The match's read failed (the API sends null only then).
            failed("Your match")
                .recordsSnapshotFrame("overview-match-failed")
        }

        ProfileVisitorWatchingNowSection(
            session: session,
            watchingNow: visitor.watchingNow,
            toast: toast
        )

        ProfileLanePair(stackSpacing: Spacing.s20, name: "lanes") {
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
        ProfileLanePair(stackSpacing: Spacing.s32, name: "tail") {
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
                    onOpenStats: { onSelectSection(.year) }
                )
            } else {
                // An outage (the API's null): the numbers aren't there, which
                // isn't a year with no episodes. The web's words and height.
                failed(message: "\(String(session.currentYear)) so far isn’t available.", minHeight: 160)
                    .recordsSnapshotFrame("overview-year-failed")
            }
        }
    }
}
