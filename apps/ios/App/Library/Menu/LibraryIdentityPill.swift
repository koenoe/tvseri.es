import Core
import SwiftUI

/// Whose Library this is, in the page's bar beside the menu button while the
/// menu isn't on screen (owner, 11 Dec, after Slack's top bar: the circle
/// button, then a wide glass pill with a bold title over a smaller line):
/// "@koen" over "5,361 episodes · 190 finished", a member who follows you
/// "@beth" over "Follows you · 2 followers". A tap goes to the profile's
/// landing, as the menu's identity does (owner, 11 Dec: the card it grew
/// into is gone). The menu button keeps its own job (the sliding menu, the
/// sidebar). The landing has no header of its own.
///
/// A toolbar item, not `navigationTitle` + `navigationSubtitle`: the
/// system's title is centred, isn't a button and carries the page's own
/// name for VoiceOver and Back, and every Library page removes it.
struct LibraryIdentityPill: View {
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.pose) private var pose

    var body: some View {
        let subtitle = Self.subtitle(
            identity: session.identity,
            compact: session.compactIdentity,
            owner: session.isOwnProfile(model: model),
            wholeLine: !dynamicTypeSize.isAccessibilitySize
        )
        let handle = "@\(session.username)"
        Button {
            navigation.select(.overview)
        } label: {
            LibraryIdentityPillLabel(
                handle: handle,
                subtitle: subtitle,
                pulses: session.overviewError == nil,
                // Held tall the page's actions share the horizontal bar
                // (closed they go to the vertical one, open wide there's room).
                handleOnly: pose == .tall && navigation.shown.crowdsTheBar
            )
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
        .accessibilityHint("Opens the profile")
        .accessibilityIdentifier("library-identity-pill")
        .recordsSnapshotFrame("identity-pill")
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
