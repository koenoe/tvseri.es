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
    let session: ProfileSession
    let onSelectSection: (LibraryDestination) -> Void
    let onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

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

            OverviewPart(title: "Favourites", value: overview.favourites, session: session) {
                ProfileFavouritesSection(
                    favourites: $0,
                    isOwner: isOwner,
                    isDayZero: isDayZero,
                    username: overview.identity.username,
                    onOpenFavourites: { onOpenLibrary(.favourites, isOwner ? nil : .new) }
                )
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("overview-favourites")

            OverviewPart(title: "Recently watched", value: overview.recentlyWatched, session: session) {
                ProfileRecentlyWatchedSection(
                    stacks: $0,
                    isOwner: isOwner,
                    username: overview.identity.username,
                    onOpenHistory: { onSelectSection(.history) }
                )
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("overview-recent")

            tailRow(overview: overview, isOwner: isOwner)
                .ghostPulse(loading)
                .recordsSnapshotFrame("overview-tail")
        }
        .padding(.horizontal, Spacing.page)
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
            OverviewPart(title: "Up next", value: owner.upNext, session: session) {
                ProfileOwnerUpNextSection(upNext: $0)
                    .recordsSnapshotFrame("overview-up-next")
            }
        }

        ProfileOwnerLanes(
            session: session,
            owner: owner,
            isDayZero: isDayZero,
            isKnown: isKnown,
            sectionGap: sectionGap,
            onAllInProgress: { onOpenLibrary(.watching, nil) },
            onOpenCalendar: { onSelectSection(.calendar) }
        )
    }

    @ViewBuilder
    private func visitorMain(
        visitor: ProfileOverview.Visitor,
        identity: ProfileIdentity,
        isKnown: Bool
    ) -> some View {
        // Null only when the match's read failed.
        OverviewPart(title: "Your match", value: visitor.match, session: session) {
            ProfileVisitorMatchCard(match: $0, username: identity.username)
        }
        .recordsSnapshotFrame(visitor.match == nil ? "overview-match-failed" : "overview-match")

        ProfileVisitorWatchingNowSection(watchingNow: visitor.watchingNow)
            .recordsSnapshotFrame("overview-watching-now")

        ProfileLaneColumns(rule: .visitor, isKnown: isKnown) {
            OverviewPart(title: "You both watch", value: visitor.bothWatch, session: session) {
                ProfileBothWatchLane(
                    bothWatch: $0,
                    matchLevel: visitor.match?.level,
                    onAllShared: { onOpenLibrary(.all, .shared) }
                )
            }
            .profileLane("visitor-lane-bothWatch", isEmpty: visitor.bothWatch?.items.isEmpty)

            OverviewPart(title: "Also watching", value: visitor.alsoWatching, session: session) {
                ProfileAlsoWatchingLane(
                    alsoWatching: $0,
                    username: identity.username,
                    hasWatchingNow: visitor.watchingNow != nil,
                    onAllInProgress: { onOpenLibrary(.watching, nil) }
                )
            }
            .profileLane("visitor-lane-alsoWatching", isEmpty: visitor.alsoWatching?.items.isEmpty)

            OverviewPart(title: "Where your tastes split", value: visitor.tasteSplit, session: session) {
                ProfileTasteSplitLane(tasteSplit: $0)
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
                OverviewPart(title: "Pick one", value: owner.pickOne, session: session) {
                    ProfilePickOneSection(
                        pickOne: $0,
                        region: session.region,
                        onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
                    )
                }
            } else if let visitor = overview.visitor {
                OverviewPart(title: "Watchlist", value: visitor.watchlist, session: session) {
                    ProfileVisitorWatchlistSection(
                        watchlist: $0,
                        onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
                    )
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
                RetryLine(message: "\(String(session.currentYear)) so far isn’t available.", minHeight: 160) {
                    await session.retry(.overview, model: model)
                }
                .recordsSnapshotFrame("overview-year-failed")
            }
        }
    }
}
