import Core
import SwiftUI

/// The landing's overview (`OwnerOverview.tsx` + `VisitorOverview.tsx`):
/// one view tree across the poses. Only what no other page holds (owner,
/// 11 Dec, ACTION-AUDIT rule 3): Up next and In progress are Home's, Coming
/// up is This week's and the Calendar's, Favourites, Recently watched and
/// the year their pages', Pick one Home's. `ProfileLanePair` splits the
/// owner's lanes and a member's at the fold when the page has the whole
/// window, and stacks them in a narrower column.
struct ProfileOverviewView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onSelectSection: (LibraryDestination) -> Void = { _ in }
    var onOpenLibrary: (ProfileLibrary.Shelf, ProfileLibrary.WithFilter?) -> Void = { _, _ in }
    var onOpenRemote: (Int, String, String, String, String, CGRect) -> Void = { _, _, _, _, _, _ in }
    var onOpenHistory: (Int, String, String, String, String) -> Void = { _, _, _, _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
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
                let overview = session.overview ?? .placeholder(owner: session.isOwnProfile(model: model))
                page(overview, loading: loading, sectionGap: sectionGap)
                    .placeholderPage(loading)
                    .snapshotFramePrefix(loading ? "placeholder-" : "")
            }
        }
    }

    private func page(_ overview: ProfileOverview, loading: Bool, sectionGap: CGFloat) -> some View {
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

            if let visitor = overview.visitor {
                visitorTail(visitor)
                    .ghostPulse(loading)
                    .recordsSnapshotFrame("overview-tail")
            }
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
        sectionGap: CGFloat
    ) -> some View {
        // Get started stays: Home's steps open it here (the services
        // picker and Already seen live only in it).
        if let getStarted = owner.getStarted {
            ProfileGetStartedCard(session: session, getStarted: getStarted, toast: toast)
        }

        ProfileOwnerLanes(
            session: session,
            owner: owner,
            isDayZero: isDayZero,
            toast: toast,
            sectionGap: sectionGap,
            onAllInProgress: { onOpenLibrary(.watching, nil) },
            onOpenRemote: onOpenRemote,
            onOpenHistory: onOpenHistory,
            onRetry: { await session.retry(.overview, model: model) }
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
                onOpenProofSeries: { navigator?.open($0) }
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

    /// Their watchlist, the visitor overview's own (the owner's landing
    /// has no tail: Pick one is Home's, the year Your year's).
    @ViewBuilder
    private func visitorTail(_ visitor: ProfileOverview.Visitor) -> some View {
        if let watchlist = visitor.watchlist {
            ProfileVisitorWatchlistSection(
                watchlist: watchlist,
                onOpenWatchlist: { onOpenLibrary(.watchlist, nil) }
            )
        } else {
            failed("Watchlist")
        }
    }
}
