import CoreGraphics

/// The web's 4/8 spacing steps (TOKENS.md §2).
nonisolated enum Spacing {
    static let s4: CGFloat = 4
    static let s6: CGFloat = 6
    static let s8: CGFloat = 8
    static let s12: CGFloat = 12
    static let s16: CGFloat = 16
    static let s24: CGFloat = 24
    static let s32: CGFloat = 32
    static let s48: CGFloat = 48

    /// The page margin, every pose.
    static let page: CGFloat = 32
    /// A single column of reading width: the web's narrow panels.
    static let readingWidth: CGFloat = 440
}
