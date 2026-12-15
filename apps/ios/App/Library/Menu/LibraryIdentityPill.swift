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

    var body: some View {
        let isOwner = session.isOwnProfile(model: model)
        let subtitle = Self.subtitle(
            identity: session.identity,
            compact: session.compactIdentity,
            owner: isOwner,
            wholeLine: !dynamicTypeSize.isAccessibilitySize
        )
        let hasOpenSetup = isOwner && (
            session.overview?.owner?.setup != nil
                || model.cached(.homeMe(region: model.me?.region ?? Locale.appRegion))?.setup != nil
        )
        let handle = "@\(session.username)"
        Button {
            navigation.select(.overview)
        } label: {
            LibraryIdentityPillLabel(
                handle: handle,
                subtitle: subtitle,
                pulses: session.overviewError == nil,
                hasOpenSetup: hasOpenSetup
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

/// Open wide, the pill's way in and out of the page's bar as the sidebar
/// comes and goes (owner, 11 Dec: it popped in whole while the sidebar was
/// still leaving, and vanished in one frame as it came). Out: gone in the
/// tap's own frame, and only after `leaveDuration` does its item leave the
/// bar. A fade can't ride the sidebar here: the split view lays the page's
/// bar out at its new place at once, so a fading pill jumped to mid-bar
/// before it faded (owner's recording, 11 Dec); the sidebar's own handle
/// takes over from it as it slides in. In:
/// its item joins the bar with the column change, unseen, and once the
/// sidebar has nearly cleared its place the pill fades up from 0.96 in
/// 0.25 s, easing out. Reduce Motion: the fades alone. Held tall and closed
/// the menu covers it, so it simply follows the menu.
enum LibraryPillStep {
    case still, leaving, arriving

    static let leaveDuration: Double = 0.15
    /// The sidebar's slide (the split view's own, about 0.35 s) all but done.
    static let arrivalDelay: Double = 0.25
    static let arrivalDuration: Double = 0.25
}

private struct LibraryPillStepEffect: ViewModifier {
    let shown: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        let away = !shown && !reduceMotion
        content
            .opacity(shown ? 1 : 0)
            .scaleEffect(away ? 0.96 : 1)
            .blur(radius: away ? 2 : 0)
            // Only the way in animates; out is instant (see above).
            .animation(shown ? .easeOut(duration: LibraryPillStep.arrivalDuration) : nil, value: shown)
    }
}

extension LibraryIdentityPill {
    /// The pill as its toolbar item, beside the menu button and kept with it
    /// in the horizontal bar (the Duo moves the page's actions into its
    /// vertical one). Mounted from the first frame and switched with
    /// `tabHidden`, never created by an `if`: a bar item added late collapsed
    /// the bar and moved the page (11 Dec). Its own glass capsule, apart from
    /// the button's circle.
    /// `shown`: the pill's step in or out (`LibraryPillStep`), apart from
    /// whether its item is in the bar.
    static func item(session: ProfileSession, isHidden: Bool, shown: Bool = true) -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            LibraryIdentityPill(session: session)
                .modifier(LibraryPillStepEffect(shown: shown))
                // Out of reach and unread while it's faded.
                .allowsHitTesting(shown)
                .accessibilityHidden(!shown)
        }
            .sharedBackgroundVisibility(.hidden)
            .axisBehavior(.horizontalOnly)
            .tabHidden(isHidden)
    }
}
