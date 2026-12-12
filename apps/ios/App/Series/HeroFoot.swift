import CoreGraphics

/// Where the series hero hangs: from the tab bar where it floats at the
/// window's foot (held tall, an upright iPhone), from the screen's foot
/// where the bar is at the side (the Duo closed and open wide, where the
/// home indicator's inset counts as screen).
nonisolated enum HeroFoot {
    /// The first screen's height, from the page's scroll geometry: its
    /// container and the bottom content inset (the tab bar's room at the
    /// foot, the home indicator's beside the bar).
    static func firstScreen(container: CGFloat, bottomInset: CGFloat, tabBarAtFoot: Bool) -> CGFloat {
        max(0, container + (tabBarAtFoot ? -bottomInset : bottomInset))
    }

    /// The room under the hero's last block: 24 above a tab bar, 32 above
    /// the screen's foot.
    static func gap(tabBarAtFoot: Bool) -> CGFloat {
        tabBarAtFoot ? Spacing.s24 : Spacing.s32
    }
}
