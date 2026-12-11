import Core
import SwiftUI

/// Whose Library this is, in the page's bar beside the menu button while the
/// menu isn't on screen (owner, 11 Dec, after Slack's top bar: the circle
/// button, then a wide glass pill with a bold title over a smaller line):
/// "@koen" over "5,361 episodes · 190 finished", a member who follows you
/// "@beth" over "Follows you · 2 followers". A tap opens the menu, as the
/// menu button does: one menu, two ways in. The landing has no header of its
/// own; the identity's details are the menu's (`LibraryIdentityDetails`).
///
/// A toolbar item, not `navigationTitle` + `navigationSubtitle`: the
/// system's title is centred, isn't a button and carries the page's own
/// name for VoiceOver and Back, and every Library page removes it.
struct LibraryIdentityPill: View {
    @Bindable var session: ProfileSession

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    /// The pill hugs its text up to this, as Slack's; long handles and
    /// lines truncate at the tail.
    @ScaledMetric(relativeTo: .caption) private var maxTextWidth: CGFloat = 184
    /// Never narrower than the line's ghost, so a short handle's pill
    /// doesn't shrink under it.
    @ScaledMetric(relativeTo: .caption) private var minTextWidth: CGFloat = 132

    var body: some View {
        let subtitle = Self.subtitle(
            identity: session.identity,
            compact: session.compactIdentity,
            owner: session.isOwnProfile(model: model),
            wholeLine: !dynamicTypeSize.isAccessibilitySize
        )
        let handle = "@\(session.username)"
        Button {
            withAnimation(reduceMotion ? nil : .default) {
                navigation.toggleMenu()
            }
        } label: {
            // Leading, stacked: both lines start at the pill's padding.
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: handle)
                    .kitFont(.tileTitle, lineHeight: 18)
                    .foregroundStyle(.white)
                    .recordsSnapshotFrame("identity-pill-title")
                line(subtitle)
            }
            .lineLimit(1)
            .truncationMode(.tail)
            .frame(minWidth: minTextWidth, maxWidth: maxTextWidth, alignment: .leading)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.leading, Self.leadingPadding)
            .padding(.trailing, Spacing.s16)
            .frame(height: Self.height)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .capsule)
        // The line lands by easing the pill out to its words, at its
        // trailing end where nothing sits beside it; nothing else moves.
        .animation(reduceMotion ? nil : .smooth(duration: 0.25), value: subtitle)
        // The bar's own height: larger type truncates rather than growing the
        // bar, which would move the page under it.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .accessibilityLabel(subtitle.map { "\(handle), \($0)" } ?? handle)
        .accessibilityHint("Shows the menu")
        .accessibilityIdentifier("library-identity-pill")
        .recordsSnapshotFrame("identity-pill")
    }

    /// The menu button's glass circle: the pill matches it, so showing or
    /// hiding it never changes the bar.
    static let height: CGFloat = 44
    /// Slack's comfortable leading inset (about 16–18).
    static let leadingPadding: CGFloat = 18

    @ViewBuilder
    private func line(_ subtitle: String?) -> some View {
        if let subtitle {
            Text(subtitle)
                .kitFont(.caption, lineHeight: 16)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .recordsSnapshotFrame("identity-pill-line")
        } else {
            // Still to come: its ghost, still once the profile failed.
            GhostLine(.caption, lineHeight: 16, width: .points(132))
                .ghostPulse(session.overviewError == nil)
                .recordsSnapshotFrame("identity-pill-ghost")
        }
    }

    /// The pill's line: a member's only from their profile's answer (a
    /// shelf knows no followers or whether they follow you); yours from any
    /// shelf too, as the menu's compact identity. Nil while it's to come.
    static func subtitle(identity: ProfileIdentity?, compact: ProfileIdentity?, owner: Bool, wholeLine: Bool) -> String? {
        if let identity { return identity.pillLine(wholeLine: wholeLine) }
        guard owner, let compact else { return nil }
        return compact.compactLine(wholeLine: wholeLine)
    }
}

extension LibraryIdentityPill {
    /// The pill as its toolbar item, beside the menu button and kept with it
    /// in the horizontal bar (the Duo moves the page's actions into its
    /// vertical one). Mounted from the first frame and switched with
    /// `tabHidden`, never created by an `if`: a bar item added late collapsed
    /// the bar and moved the page (11 Dec). Its own glass capsule, apart from
    /// the button's circle.
    static func item(session: ProfileSession, isHidden: Bool) -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { LibraryIdentityPill(session: session) }
            .sharedBackgroundVisibility(.hidden)
            .axisBehavior(.horizontalOnly)
            .tabHidden(isHidden)
    }
}
