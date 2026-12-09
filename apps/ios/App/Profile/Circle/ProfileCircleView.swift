import Core
import SwiftUI

/// Owner & visitor Circle view (`CirclePage` + `OwnerCircle` + `VisitorCircle`)
/// with unified `ProfileCirclePersonRow` cards, match-tier legend, and pagination.
struct ProfileCircleView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var visitorKind = ProfileSocialKind.following
    @State private var busyUsernames: Set<String> = []

    private var glideAnimation: Animation? {
        reduceMotion ? nil : .spring(duration: 0.28, bounce: 0)
    }

    private var colorAnimation: Animation? {
        reduceMotion ? nil : .easeOut(duration: 0.16)
    }

    var body: some View {
        if let circle = session.circle {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                if kitWide {
                    ProfileSectionHead(
                        title: "Circle",
                        trailing: {
                            let followersWord = circle.followerCount == 1 ? "follower" : "followers"
                            Text("\(circle.followingCount.formatted()) following · \(circle.followerCount.formatted()) \(followersWord)")
                                .kitFont(.meta)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    )
                }

                if circle.isOwner {
                    ownerBody(circle)
                } else {
                    visitorBody(circle)
                }
            }
            .padding(.horizontal, Spacing.page)
        } else if session.circleError != nil {
            RetryLine(message: "Circle didn’t load.") {
                Task { await session.loadCircle(model: model, force: true) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            circleSkeleton
                .padding(.horizontal, Spacing.page)
        }
    }

    private func ownerBody(_ circle: ProfileCircle) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s32) {
            if !circle.ownerFollowing.isEmpty {
                Text("The people you follow, closest taste first. A row opens their profile.")
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, -Spacing.s8)
            }

            if circle.capped {
                Text("Showing your 100 most recent follows")
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }

            if circle.ownerFollowing.isEmpty {
                ProfileEmptyState(
                    glyph: .users16,
                    title: "You don’t follow anyone yet",
                    subtitle: followNobodyLine(followers: circle.followerCount)
                )
            } else {
                VStack(alignment: .leading, spacing: kitWide ? Spacing.s20 : Spacing.s16) {
                    ProfileSectionHead(
                        title: "You follow",
                        size: .side,
                        trailing: {
                            Text(circle.followingCount.formatted())
                                .kitFont(.bodySm)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    )

                    LazyVStack(spacing: Spacing.s12) {
                        ForEach(circle.ownerFollowing) { person in
                            let liveFollowing = model.profileStore.followState(for: person.username)?.following ?? person.following
                            ProfileCirclePersonRow(
                                ownerRow: person,
                                isFollowing: liveFollowing,
                                isBusy: busyUsernames.contains(person.username),
                                showFollowsYouBadge: true
                            ) {
                                Task { await toggleFollow(username: person.username, currentlyFollowing: liveFollowing) }
                            }
                        }
                    }
                }
            }

            if !circle.ownerFollowers.isEmpty {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    ProfileSectionHead(
                        title: "Follows you",
                        size: .side,
                        trailing: {
                            Text(circle.followerCount.formatted())
                                .kitFont(.bodySm)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                    )

                    LazyVStack(spacing: Spacing.s12) {
                        ForEach(circle.ownerFollowers) { person in
                            let liveFollowing = model.profileStore.followState(for: person.username)?.following ?? person.following
                            ProfileCirclePersonRow(
                                ownerRow: person,
                                isFollowing: liveFollowing,
                                isBusy: busyUsernames.contains(person.username),
                                showFollowsYouBadge: false
                            ) {
                                Task { await toggleFollow(username: person.username, currentlyFollowing: liveFollowing) }
                            }
                        }
                    }
                }
            }

            if !circle.ownerFollowing.isEmpty {
                ProfileCircleMatchKey()
            }
        }
    }

    private func visitorBody(_ circle: ProfileCircle) -> some View {
        let activePage: ProfileSocialPage? = switch visitorKind {
        case .following: session.socialPages[.following] ?? circle.visitorFollowing
        case .followers: session.socialPages[.followers] ?? circle.visitorFollowers
        }

        return VStack(alignment: .leading, spacing: Spacing.s20) {
            Text("Who @\(circle.username) follows, and who follows them. Your own match with each person is on their profile.")
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))

            HStack(spacing: Spacing.s8) {
                visitorSwitchPill(
                    title: "@\(circle.username) follows",
                    count: circle.followingCount,
                    kind: .following
                )
                visitorSwitchPill(
                    title: "Followers",
                    count: circle.followerCount,
                    kind: .followers
                )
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
                if page.items.isEmpty {
                    ProfileEmptyState(
                        glyph: .users16,
                        title: visitorKind == .following ? "Not following anyone" : "No followers yet",
                        subtitle: visitorKind == .following
                            ? "@\(circle.username) doesn’t follow anyone yet."
                            : "Nobody follows @\(circle.username) yet."
                    )
                } else {
                    LazyVStack(spacing: Spacing.s12) {
                        ForEach(page.items) { person in
                            let liveFollowing = model.profileStore.followState(for: person.username)?.following ?? person.isFollowing
                            ProfileCirclePersonRow(
                                person: person,
                                isFollowing: liveFollowing,
                                isBusy: busyUsernames.contains(person.username)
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
                            Task { await session.loadSocialPage(kind: visitorKind, model: model, more: true) }
                        }
                    }
                }
            }
        }
    }

    private func visitorSwitchPill(title: String, count: Int, kind: ProfileSocialKind) -> some View {
        let active = visitorKind == kind
        return Button {
            visitorKind = kind
        } label: {
            HStack(spacing: Spacing.s6) {
                Text(title)
                    .kitFont(.meta, weight: .medium)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                Text(count.formatted())
                    .kitFont(.meta, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(active ? Color.ink.opacity(0.6) : .white.opacity(0.6))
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

    private func toggleFollow(username: String, currentlyFollowing: Bool) async {
        guard !busyUsernames.contains(username) else { return }
        busyUsernames.insert(username)
        defer { busyUsernames.remove(username) }
        do {
            let result = if currentlyFollowing {
                try await model.unfollow(username: username)
            } else {
                try await model.follow(username: username)
            }
            model.profileStore.recordFollow(result, username: username)
        } catch {
            toast.show("Couldn’t update follow.", isError: true)
        }
    }

    private func followNobodyLine(followers: Int) -> String {
        let how = "Follow someone from their profile"
        if followers == 0 { return "\(how)." }
        if followers == 1 { return "\(how); the person below already follows you." }
        return "\(how); the \(followers) people below already follow you."
    }

    private var circleSkeleton: some View {
        VStack(spacing: Spacing.s12) {
            Ghost(shape: .rect(cornerRadius: 16)).frame(height: 100)
            Ghost(shape: .rect(cornerRadius: 16)).frame(height: 100)
            Ghost(shape: .rect(cornerRadius: 16)).frame(height: 100)
        }
        .placeholderState()
    }
}
