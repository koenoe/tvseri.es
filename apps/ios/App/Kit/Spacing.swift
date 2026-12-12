import CoreGraphics

/// The spacing scale and its named steps (DESIGN.md, Spacing and grid;
/// Guide · Spacing). Every padding, gap and margin is one of these: a step
/// named by its value, or the semantic name the boards use for it. 2 and 6
/// only inside components. The pose-dependent ones (section gap, gutter)
/// live on `Pose`.
nonisolated enum Spacing {
    static let s2: CGFloat = 2
    static let s4: CGFloat = 4
    static let s6: CGFloat = 6
    static let s8: CGFloat = 8
    static let s12: CGFloat = 12
    static let s16: CGFloat = 16
    static let s20: CGFloat = 20
    static let s24: CGFloat = 24
    static let s32: CGFloat = 32
    static let s40: CGFloat = 40
    static let s48: CGFloat = 48
    static let s64: CGFloat = 64

    /// The page margin, every pose, inside the safe area.
    static let page: CGFloat = s32
    /// A section header to its content.
    static let headGap: CGFloat = s24
    /// Card padding; `cardPadLarge` for large cards.
    static let cardPad: CGFloat = s16
    static let cardPadLarge: CGFloat = s24
    /// Between meta items in a line.
    static let metaGap: CGFloat = s16
    /// An icon to its text.
    static let iconGap: CGFloat = s6
    /// A single column of reading width: the web's narrow panels.
    static let readingWidth: CGFloat = 440
}
