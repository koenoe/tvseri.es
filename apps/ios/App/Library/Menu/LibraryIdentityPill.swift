import Core
import SwiftUI

/// Whose Library this is, in the page's bar beside the menu button while the
/// menu isn't on screen (owner, 11 Dec, after Slack's top bar: the circle
/// button, then a wide glass pill with a bold title over a smaller line):
/// "@koen" over "5,361 episodes · 190 finished", a member who follows you
/// "@beth" over "Follows you · 2 followers". A tap grows the pill into the
/// quick switcher, Slack's channel card (`LibraryIdentityCard`): the pages
/// and the identity's details in a glass card over the page, the pill's
/// lines staying where they are. The menu button keeps its own job (the
/// sliding menu, the sidebar). The landing has no header of its own.
///
/// A toolbar item, not `navigationTitle` + `navigationSubtitle`: the
/// system's title is centred, isn't a button and carries the page's own
/// name for VoiceOver and Back, and every Library page removes it.
struct LibraryIdentityPill: View {
    @Bindable var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    /// The card over the page, presented without the system's slide: it
    /// grows out of the pill itself.
    @State private var cardShown = false
    /// Where the pill is in the window, for the card to grow from. Written
    /// only when it moves (a pose change), never per frame.
    @State private var frame: CGRect = .zero
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let subtitle = Self.subtitle(
            identity: session.identity,
            compact: session.compactIdentity,
            owner: session.isOwnProfile(model: model),
            wholeLine: !dynamicTypeSize.isAccessibilitySize
        )
        let handle = "@\(session.username)"
        Button {
            var instant = Transaction()
            instant.disablesAnimations = true
            withTransaction(instant) { cardShown = true }
        } label: {
            LibraryIdentityPillLabel(handle: handle, subtitle: subtitle, pulses: session.overviewError == nil)
                .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .capsule)
        // The card is the pill grown: one of them shows at a time.
        .opacity(cardShown ? 0 : 1)
        // The line lands by easing the pill out to its words, at its
        // trailing end where nothing sits beside it; nothing else moves.
        .animation(reduceMotion ? nil : .smooth(duration: 0.25), value: subtitle)
        // The bar's own height: larger type truncates rather than growing the
        // bar, which would move the page under it.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .accessibilityLabel(subtitle.map { "\(handle), \($0)" } ?? handle)
        .accessibilityHint("Shows your pages")
        .accessibilityIdentifier("library-identity-pill")
        .recordsSnapshotFrame("identity-pill")
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { next in
            // A hidden item keeps a frame off the window: not where it is.
            if next.width > 0, next.minX >= 0, !next.equalTo(frame) { frame = next }
        }
        .fullScreenCover(isPresented: $cardShown) {
            LibraryIdentityCard(session: session, pill: frame) {
                var instant = Transaction()
                instant.disablesAnimations = true
                withTransaction(instant) { cardShown = false }
            }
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
