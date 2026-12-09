import Core
import SwiftUI

/// Owner & visitor Circle view (`CirclePage` + `OwnerCircle` + `VisitorCircle`)
/// with unified `ProfileCirclePersonRow` cards, match-tier legend, and pagination.
struct ProfileCircleView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    /// The Library's Circle pushes a member through its own destinations;
    /// unset, a row pushes `MemberRoute`.
    var onOpenMember: ((String) -> Void)? = nil
    /// The Library's Circle carries its title and counts in the page title.
    var showsHead = true

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var visitorKind = ProfileSocialKind.following

    private var glideAnimation: Animation? {
        reduceMotion ? nil : .spring(duration: 0.28, bounce: 0)
    }

    private var colorAnimation: Animation? {
        reduceMotion ? nil : .easeOut(duration: 0.16)
    }

    var body: some View {
        if session.circle == nil, session.circleError != nil, !session.loadingCircle {
            RetryLine(message: "Circle didn’t load.") {
                Task { await session.loadCircle(model: model, force: true) }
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
            if kitWide && showsHead {
                ProfileSectionHead(
                    title: circle.copy.title,
                    trailing: {
                        if let counts = circle.copy.counts {
                            Text(counts)
                                .kitFont(.meta)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    }
                )
                .ghostPulse(loading)
            }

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
                                isBusy: model.profileStore.isFollowPending(person.username),
                                onOpenProfile: open(person.username)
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
                                isBusy: model.profileStore.isFollowPending(person.username),
                                onOpenProfile: open(person.username)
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

            HStack(spacing: Spacing.s8) {
                visitorSwitchPill(circle.copy.following, kind: .following)
                if let followers = circle.copy.followers {
                    visitorSwitchPill(followers, kind: .followers)
                }
                Spacer(minLength: 0)
            }
            .glidingPillFill(
                selection: visitorKind,
                shape: Capsule(),
                fill: .white,
                animation: glideAnimation
            )
            .animation(colorAnimation, value: visitorKind)
            .sensoryFeedback(.selection, trigger: visitorKind)

            if let page = activePage {
                let list = visitorKind == .following ? circle.copy.following : circle.copy.followers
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
                                isBusy: model.profileStore.isFollowPending(person.username),
                                onOpenProfile: open(person.username)
                            ) {
                                Task { await toggleFollow(username: person.username, currentlyFollowing: liveFollowing) }
                            }
                        }
                    }

                    if page.nextCursor != nil {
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

    private func visitorSwitchPill(_ list: ProfileCircle.ListCopy, kind: ProfileSocialKind) -> some View {
        let title = list.title
        let active = visitorKind == kind
        return Button {
            visitorKind = kind
        } label: {
            HStack(spacing: Spacing.s6) {
                Text(title)
                    .kitFont(.meta, weight: .medium)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                if let count = list.count {
                    Text(count.formatted())
                        .kitFont(.meta, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(active ? Color.ink.opacity(0.6) : .white.opacity(0.6))
                }
            }
            .foregroundStyle(active ? Color.ink : .white.opacity(0.8))
            .padding(.horizontal, Spacing.s12)
            .frame(height: 32)
            .background(.white.opacity(0.06), in: .capsule)
            .glidingPillTarget(id: kind)
            .frame(minHeight: 44)
            .contentShape(.capsule)
            .padding(.vertical, -Spacing.s6)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(active ? .isSelected : [])
    }

    private func open(_ username: String) -> (() -> Void)? {
        onOpenMember.map { handler in { handler(username) } }
    }

    private func toggleFollow(username: String, currentlyFollowing: Bool) async {
        await session.pressFollow(username, currentlyFollowing: currentlyFollowing, model: model, toast: toast)
    }
}
