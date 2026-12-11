import Core
import SwiftUI

/// Owner & visitor Circle view (`CirclePage` + `OwnerCircle` + `VisitorCircle`)
/// with unified `ProfileCirclePersonRow` cards, match-tier legend, and pagination.
struct ProfileCircleView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    /// A member's list: Following or Followers, from the page's Filter sheet.
    private var visitorKind: ProfileSocialKind { session.circleVisitorKind }

    var body: some View {
        if session.circle == nil, session.circleError != nil {
            RetryLine(message: "Circle didn’t load.") {
                await session.retry(.circle, model: model)
            }
            .padding(.horizontal, Spacing.page)
        } else {
            // One tree: the real rows on a placeholder answer until the
            // circle lands. Each block pulses itself.
            let loading = session.circle == nil
            content(session.circle ?? .placeholder(owner: session.isOwnProfile(model: model)), loading: loading)
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    private func content(_ circle: ProfileCircle, loading: Bool) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {

            Group {
                if circle.isOwner {
                    ownerBody(circle)
                } else {
                    visitorBody(circle)
                }
            }
            .ghostPulse(loading)
            .recordsSnapshotFrame("circle-body")
        }
        .padding(.horizontal, Spacing.page)
    }

    private func ownerBody(_ circle: ProfileCircle) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s32) {
            let copy = circle.copy
            if let description = copy.description {
                Text(description)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, -Spacing.s8)
            }

            if let capped = copy.capped {
                Text(capped)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }

            if circle.ownerFollowing.isEmpty {
                if let empty = copy.following.empty {
                    ProfileEmptyState(glyph: .users16, title: empty.title, subtitle: empty.line ?? "")
                }
            } else {
                VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s16) {
                    listHead(copy.following)

                    LazyVStack(spacing: Spacing.s12) {
                        ForEach(circle.ownerFollowing) { person in
                            let liveFollowing = model.profileStore.isFollowing(person.username, fallback: person.following)
                            ProfileCirclePersonRow(
                                ownerRow: person,
                                isFollowing: liveFollowing,
                                isBusy: model.profileStore.isFollowPending(person.username)
                            ) {
                                Task { await toggleFollow(username: person.username, currentlyFollowing: liveFollowing) }
                            }
                            .recordsSnapshotFrame(person.id == circle.ownerFollowing.first?.id ? "circle-row" : "")
                        }
                    }
                }
            }

            if let followers = copy.followers, !circle.ownerFollowers.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    listHead(followers)

                    LazyVStack(spacing: Spacing.s12) {
                        ForEach(circle.ownerFollowers) { person in
                            let liveFollowing = model.profileStore.isFollowing(person.username, fallback: person.following)
                            ProfileCirclePersonRow(
                                ownerRow: person,
                                isFollowing: liveFollowing,
                                isBusy: model.profileStore.isFollowPending(person.username)
                            ) {
                                Task { await toggleFollow(username: person.username, currentlyFollowing: liveFollowing) }
                            }
                        }
                    }
                }
            }

            if let matchKey = copy.matchKey {
                ProfileCircleMatchKey(title: matchKey.title, text: matchKey.text)
            }
        }
    }

    private func visitorBody(_ circle: ProfileCircle) -> some View {
        let activePage: ProfileSocialPage? = switch visitorKind {
        case .following: session.socialPages[.following] ?? circle.visitorFollowing
        case .followers: session.socialPages[.followers] ?? circle.visitorFollowers
        }

        return VStack(alignment: .leading, spacing: Spacing.s20) {
            if let description = circle.copy.description {
                Text(description)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }

            if let page = activePage {
                let list = visitorKind == .following ? circle.copy.following : circle.copy.followers
                // The list shown, headed as yours are (its switch is the
                // page's Filter).
                if let list {
                    listHead(list)
                }
                if page.items.isEmpty {
                    if let empty = list?.empty {
                        ProfileEmptyState(glyph: .users16, title: empty.title, subtitle: empty.line ?? "")
                    }
                } else {
                    LazyVStack(spacing: Spacing.s12) {
                        ForEach(page.items) { person in
                            let liveFollowing = model.profileStore.isFollowing(person.username, fallback: person.isFollowing)
                            ProfileCirclePersonRow(
                                person: person,
                                isFollowing: liveFollowing,
                                isBusy: model.profileStore.isFollowPending(person.username)
                            ) {
                                Task { await toggleFollow(username: person.username, currentlyFollowing: liveFollowing) }
                            }
                        }
                    }

                    if page.nextCursor != nil {
                        if session.socialMoreFailed == visitorKind {
                            PageFailedNotice { await session.loadMoreSocial(kind: visitorKind, model: model) }
                        } else {
                            DashedFoldPill(
                                title: "Load more",
                                isLoading: session.loadingSocialKind == visitorKind
                            ) {
                                Task { await session.loadMoreSocial(kind: visitorKind, model: model) }
                            }
                        }
                    }
                }
            }
        }
    }

    private func listHead(_ list: ProfileCircle.ListCopy) -> some View {
        ProfileSectionHead(
            title: list.title,
            size: .side,
            trailing: {
                if let count = list.count {
                    Text(count.formatted())
                        .kitFont(.bodySm)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
        )
    }

    private func toggleFollow(username: String, currentlyFollowing: Bool) async {
        await session.pressFollow(username, currentlyFollowing: currentlyFollowing, model: model, toast: toast)
    }
}
