import Core
import SwiftUI

/// The landing's overview (`OwnerOverview.tsx` + `VisitorOverview.tsx` +
/// `@tail`): one view tree across the poses, the web's blocks in the web's
/// order. Home holds some of the same series (Up next, Pick one); that's
/// fine, the landing is the profile's own page (owner, 11 Dec). What must
/// not happen is a block twice inside the Library: the menu has no
/// Overview row (its identity opens this page), and the API keeps a series
/// out of two decks (`overviewAnswer.ts`: borrowed picks stay out of Pick
/// one and Seen any of these). The owner's lanes, a member's
/// (`ProfileLaneColumns`) and `@tail` (`ProfileLanePair`) split at the fold
/// when the page has the whole window, and stack in a narrower column.
struct ProfileOverviewView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onSelectSection: (LibraryDestination) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }
    var onOpenRemote: (SeriesMenuTile, CGRect) -> Void = { _, _ in }
    var onOpenHistory: (SeriesMenuTile) -> Void = { _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The stack's one push (`DiscoverNavigator.open`): a series pushed by
    /// state sat outside the path, and the next link's append (its cast's
    /// person) rebuilt the stack with it back on top.
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?

    var body: some View {
        let sectionGap: CGFloat = kitWide ? Spacing.s48 : Spacing.s32

        Group {
            if session.overview == nil, session.overviewError != nil {
                RetryLine(message: "Overview didn’t load.") {
                    await session.retry(.overview, model: model)
                }
                .padding(.horizontal, Spacing.page)
            } else {
                // One tree: the real lanes on a placeholder answer until the
                // overview lands, then on the answer. Each block pulses itself.
                let loading = session.overview == nil
                let last = loading ? model.lastLanes(of: session.username) : nil
                let overview = session.overview ?? .placeholder(owner: session.isOwnProfile(model: model), last: last)
                page(overview, loading: loading, isKnown: last != nil, sectionGap: sectionGap)
                    .placeholderPage(loading)
                    .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
    }

    private func page(_ overview: ProfileOverview, loading: Bool, isKnown: Bool, sectionGap: CGFloat) -> some View {
        let isOwner = overview.identity.isOwner
        let isDayZero = overview.identity.isDayZero

        return LazyVStack(alignment: .leading, spacing: sectionGap) {
            // One block in the lazy stack (its parts `sectionGap` apart, as
            // the stack would set them), so it pulses and measures as one.
            VStack(alignment: .leading, spacing: sectionGap) {
                if let owner = overview.owner {
                    ownerMain(owner: owner, isDayZero: isDayZero, isKnown: isKnown, sectionGap: sectionGap)
                } else if let visitor = overview.visitor {
                    visitorMain(visitor: visitor, identity: overview.identity, isKnown: isKnown)
                }
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("overview-main")

            Group {
                if let favourites = overview.favourites {
                    ProfileFavouritesSection(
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
            await session.retry(.overview, model: model)
        }
    }

    @ViewBuilder
    private func ownerMain(
        owner: ProfileOverview.Owner,
        isDayZero: Bool,
        isKnown: Bool,
        sectionGap: CGFloat
    ) -> some View {
        // One block, as the web's one hole: Finish setting up arrives with
        // Up next, so it never pushes the page down later.
        VStack(alignment: .leading, spacing: Spacing.s48) {
            if let setup = owner.setup, !model.setupClosed {
                FinishSettingUpRow(setup: setup)
                    .recordsSnapshotFrame("overview-setup")
                    .transition(.setupCard(reduceMotion: reduceMotion))
            }

            // The hero alone, as the web's `UpNext` (`LiveOwnerHero`): the
            // rest in progress is the Watching shelf's, and Almost done,
            // Catching up and Out now already list them here.
            if let upNext = owner.upNext {
                ProfileOwnerUpNextSection(
                    upNext: upNext,
                    onOpenRemote: onOpenRemote
                )
                .recordsSnapshotFrame("overview-up-next")
            } else {
                failed("Up next")
            }
        }

        ProfileOwnerLanes(
            session: session,
            owner: owner,
            isDayZero: isDayZero,
            isKnown: isKnown,
            toast: toast,
            sectionGap: sectionGap,
            onAllInProgress: { onOpenLibrary(.watching, nil) },
            onOpenCalendar: { onSelectSection(.calendar) },
            onOpenRemote: onOpenRemote,
            onOpenHistory: onOpenHistory,
            onRetry: { await session.retry(.overview, model: model) }
        )
    }

    @ViewBuilder
    private func visitorMain(
        visitor: ProfileOverview.Visitor,
        identity: ProfileIdentity,
        isKnown: Bool
    ) -> some View {
        if let match = visitor.match {
            ProfileVisitorMatchCard(
                match: match,
                username: identity.username,
                toast: toast,
                onOpenProofSeries: { navigator?.open($0) }
            )
            .recordsSnapshotFrame("overview-match")
        } else {
            // The match's read failed (the API sends null only then).
            failed("Your match")
                .recordsSnapshotFrame("overview-match-failed")
        }

        ProfileVisitorWatchingNowSection(
            watchingNow: visitor.watchingNow,
            toast: toast
        )
        .recordsSnapshotFrame("overview-watching-now")

        ProfileLaneColumns(rule: .visitor, isKnown: isKnown) {
            Group {
                if let bothWatch = visitor.bothWatch {
                    ProfileBothWatchLane(
                        bothWatch: bothWatch,
                        matchLevel: visitor.match?.level,
                        onAllShared: { onOpenLibrary(.all, .shared) }
                    )
                } else {
                    failed("You both watch")
                }
            }
            .profileLane("visitor-lane-bothWatch", isEmpty: visitor.bothWatch?.items.isEmpty)

            Group {
                if let alsoWatching = visitor.alsoWatching {
                    ProfileAlsoWatchingLane(
                        alsoWatching: alsoWatching,
                        username: identity.username,
                        hasWatchingNow: visitor.watchingNow != nil,
                        toast: toast,
                        onAllInProgress: { onOpenLibrary(.watching, nil) }
                    )
                } else {
                    failed("Also watching")
                }
            }
            .profileLane("visitor-lane-alsoWatching", isEmpty: visitor.alsoWatching?.items.isEmpty)

            Group {
                if let tasteSplit = visitor.tasteSplit {
                    ProfileTasteSplitLane(tasteSplit: tasteSplit)
                } else {
                    failed("Where your tastes split")
                }
            }
            .profileLane("visitor-lane-tasteSplit", isEmpty: visitor.tasteSplit?.items.isEmpty)
        }
    }

    /// The web's `@tail` (`SidebarTail`): Pick one for the owner, their
    /// watchlist for a member, then the year so far.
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
