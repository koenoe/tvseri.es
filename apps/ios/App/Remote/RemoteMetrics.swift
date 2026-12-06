import CoreGraphics

/// The Remote's own sizes at sheet size (Show · Remote, the web's
/// `group-data-[layout=sheet]` steps in `components/remote/styles.ts`). Its
/// gaps and paddings are the spacing scale; the two key tops the board sets
/// off the scale (22 and 14) are built from its steps, inside the key only.
nonisolated enum RemoteMetrics {
    /// A key's corners in the sheet (the web's rounded-12).
    static let keyRadius: CGFloat = 12
    /// The 2 pt edge at a key's foot (`inset 0 -2px` rk-edge); 1 pt pressed.
    static let keyEdge: CGFloat = 2
    /// The big key: 104 tall (it grows with large text), 12 all round.
    static let bigKeyHeight: CGFloat = 104
    /// The big key's still: 144 × 80, corners 6.
    static let stillSize = CGSize(width: 144, height: 80)
    static let stillRadius: CGFloat = 6
    /// A key in a row of two or three: at least 104.
    static let smallKeyHeight: CGFloat = 104
    /// A key alone in its row (the Season section's B): at least 80.
    static let wideKeyHeight: CGFloat = 80
    /// A small key's icon sits 22 from its top (the web's pt-5.5).
    static let smallKeyTop: CGFloat = Spacing.s20 + Spacing.s2
    /// A wide key's icon sits 14 from its top (the web's pt-3.5).
    static let wideKeyTop: CGFloat = Spacing.s12 + Spacing.s2
    /// The keys' icon slot, which the pending spinner takes over.
    static let icon: CGFloat = 20
    /// The sheet's first frame before the keys are measured: an inline bar
    /// (about 56), then the signed-out keys (104 + 8 + 104) and the 16 under
    /// them. The measured height replaces it before the sheet settles.
    static let sheetEstimate: CGFloat = 56 + bigKeyHeight + Spacing.s8 + smallKeyHeight + Spacing.s16
}
