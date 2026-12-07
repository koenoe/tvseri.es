import SwiftUI

/// The Spotlight's geometry per pose. The stage's height and the title
/// art's box are the boards'; the words' gaps and anchors are web
/// production's (owner, 6 Dec: `slideFrame.ts`, `SlideBody`, `HomeView`), its
/// phone classes in portrait (closed, held tall) and its desktop ones open
/// wide, since 951 pt is the web's desktop width.
extension Pose {
    /// Portrait centres the words and puts the dots on their own row under
    /// them, as the web below 768; open wide keeps the words on the left and
    /// the dots at the row's end, as web desktop.
    var spotlightCentred: Bool { self != .wide }

    /// The stage: the web's phone stage (`SPOTLIGHT_STAGE`, 576) closed and
    /// held tall (owner, 7 Dec: production over the boards' 470 and 500);
    /// open wide the board's 560 (the web's desktop 788 is taller than the
    /// screen).
    var spotlightHeight: CGFloat {
        spotlightCentred ? 576 : 560
    }

    /// The words' block above the stage's foot: the web's `bottom-[30px]`
    /// on a phone (off the scale), `md:bottom-6` open wide.
    var spotlightFoot: CGFloat {
        spotlightCentred ? 30 : Spacing.s24
    }

    /// The first section header under the stage: the rows' `pt-7` on a
    /// phone (off the scale), `md:pt-10` open wide.
    var spotlightToSection: CGFloat {
        spotlightCentred ? 28 : Spacing.s40
    }

    /// Rank pill to title art: the stack's 12 plus the rank's `mb-2` on a
    /// phone, `md:mb-6` open wide.
    var spotlightRankGap: CGFloat {
        spotlightCentred ? Spacing.s12 + Spacing.s8 : Spacing.s24
    }

    /// Title art to the meta line: 12 on a phone; open wide `md:mb-6` under
    /// a logo, `md:mb-2` under a written title.
    func spotlightTitleGap(logo: Bool) -> CGFloat {
        spotlightCentred ? Spacing.s12 : (logo ? Spacing.s24 : Spacing.s8)
    }

    /// The meta line to the hook: 12 on a phone, `md:mb-4` open wide.
    var spotlightMetaGap: CGFloat {
        spotlightCentred ? Spacing.s12 : Spacing.s16
    }

    /// Between meta items: `gap-3` on a phone, `md:gap-4` open wide.
    var spotlightMetaItemGap: CGFloat {
        spotlightCentred ? Spacing.s12 : Spacing.metaGap
    }

    /// The words' column open wide (the board's 560); portrait runs between
    /// the page margins (the web's `inset-x-gutter`).
    var spotlightWordsWidth: CGFloat? {
        spotlightCentred ? nil : 560
    }

    /// Title art's cap: the web's phone `LOGO_BOX` (260 × 70) closed and
    /// held tall (owner, 7 Dec); open wide the board's 232 × 104.
    var spotlightLogo: CGSize {
        spotlightCentred ? CGSize(width: 260, height: 70) : CGSize(width: 232, height: 104)
    }
}
