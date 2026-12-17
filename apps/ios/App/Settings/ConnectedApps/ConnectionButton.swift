import SwiftUI

/// The web's two button classes on Settings' pages (`appButtons.ts`), drawn
/// on the shared capsule: `MD_BUTTON` (Sync now, How it works, Disconnect,
/// New URL, the first sync's day) is the 44 pt capsule with a 14 pt icon
/// and 16 on both sides; `SM_BUTTON` (the URL's Show and Copy, the review's
/// buttons) the 32 pt one with a 13 pt icon 6 before `body-sm` words.
enum ConnectionButton {
    enum Kind {
        case md, sm

        var iconSize: CGFloat { self == .md ? 14 : 13 }
        var gap: CGFloat { self == .md ? Spacing.s8 : Spacing.s6 }
        var capsule: CapsuleSize { self == .md ? .sm : .xs }
    }

    static func label(_ words: String, glyph: Glyph, _ kind: Kind) -> CapsuleLabel {
        CapsuleLabel(verbatim: words, glyph: glyph, size: kind.capsule, iconSize: kind.iconSize, gap: kind.gap)
    }

    /// MD_BUTTON's `pl-4` keeps the text side's 16 beside the icon too
    static func style(_ kind: Kind, icon: Bool = true) -> BorderedCapsule {
        kind == .md
            ? BorderedCapsule(size: .sm, leadingIcon: false)
            : BorderedCapsule(size: .xs, leadingIcon: icon, label: .bodySm)
    }
}
