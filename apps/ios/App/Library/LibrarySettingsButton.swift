import SwiftUI

/// Your Settings, at the top trailing corner of the menu's card, level with
/// the menu button at its leading one (owner, 11 Dec), never with a page's
/// actions and kept out of the Duo's vertical bar. Yours alone: a member's
/// menu has none, and signed out the Library screen has its own
/// (`SignedOutScreen`).
struct LibrarySettingsButton: View {
    @Environment(\.openSettings) private var openSettings
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button { openSettings() } label: {
            Label(.settings, glyph: .settings22, bold: legibility == .bold)
        }
        .accessibilityIdentifier("library-settings")
    }
}

/// Closed, the sliding menu's own bar holds Settings as a bar item.
struct LibrarySettingsItem: ToolbarContent {
    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) { LibrarySettingsButton() }
            .axisBehavior(.horizontalOnly)
    }
}

/// Open wide beside the sidebar and held tall over the page, the menu shares
/// the page's one bar, which lies over the card and takes its taps. So
/// Settings is two parts there: its button, a clear item of that bar after
/// the menu button and a gap, and its circle, drawn on the menu's card
/// (`LibrarySettingsGear`) so it slides with the card: as the bar's own it
/// stood in place while the card came in under it (owner, 19 Dec). The gap
/// puts the button where the menu's own bar puts it closed, level with the
/// menu button at the menu's top trailing corner.
enum LibrarySettingsCorner {
    /// The bar's inset from the window's leading edge to the menu button,
    /// mirrored from the menu's trailing edge to Settings.
    static let inset: CGFloat = 24
    /// A bar item's glass circle.
    static let circle: CGFloat = 40
    /// The bar's own space after the menu button, before an item that
    /// shares no glass with it (measured on iOS 27.1).
    static let itemSpacing: CGFloat = 16

    /// The clear room between the menu button and Settings for a menu
    /// `column` wide: the column less the two circles, their insets and the
    /// bar's spacing.
    static func gap(column: CGFloat) -> CGFloat {
        column - 2 * inset - 2 * circle - itemSpacing
    }

    /// The gap and Settings' button as one item (each item of its own costs
    /// the bar's layout), leading after the menu button; hidden with the
    /// menu, and on a member's Library.
    static func item(column: CGFloat, isHidden: Bool) -> some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            LibrarySettingsTarget()
                .padding(.leading, gap(column: column))
        }
        .sharedBackgroundVisibility(.hidden)
        .axisBehavior(.horizontalOnly)
        .tabHidden(isHidden)
    }
}

/// The bar's part of Settings: its place and taps, with nothing drawn.
private struct LibrarySettingsTarget: View {
    @Environment(\.openSettings) private var openSettings
    @Environment(LibraryNavigation.self) private var navigation

    var body: some View {
        Button { openSettings() } label: {
            Color.clear.frame(width: LibrarySettingsCorner.circle, height: LibrarySettingsCorner.circle)
        }
        .buttonStyle(PressReportingStyle { navigation.settingsPressed = $0 })
        .accessibilityLabel(Text(.settings))
        .accessibilityIdentifier("library-settings")
    }
}

private struct PressReportingStyle: ButtonStyle {
    let onPress: (Bool) -> Void

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(.rect)
            .onChange(of: configuration.isPressed) { _, pressed in onPress(pressed) }
    }
}

/// The card's part: the gear in the bar's glass circle, level with the menu
/// button and as far in from the card's other side.
struct LibrarySettingsGear: View {
    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.verticalSizeClass) private var height

    /// The bar's glass reaches this far past an item (measured on iOS 27.1)
    /// and half as far in the lower bar of an iPhone on its side
    private var reach: CGFloat { height == .compact ? 2 : 4 }
    private var diameter: CGFloat { LibrarySettingsCorner.circle + 2 * reach }
    /// From the menu's top, the bar's foot, up to the circle's centre
    private var rise: CGFloat { height == .compact ? 32 : 34 }

    var body: some View {
        let pressed = navigation.settingsPressed
        GlyphIcon(glyph: .settings22)
            .foregroundStyle(.white)
            .frame(width: diameter, height: diameter)
            .glassEffect(.regular, in: .circle)
            .scaleEffect(pressed && !reduceMotion ? 1.12 : 1)
            .brightness(pressed ? 0.1 : 0)
            .animation(.snappy(duration: 0.2), value: pressed)
            .recordsSnapshotFrame("library-settings-gear")
            .padding(.trailing, LibrarySettingsCorner.inset - reach - Spacing.s8)
            .offset(y: -rise - diameter / 2)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
