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

    /// The stage (`SPOTLIGHT_STAGE`): the web's phone 576 closed and held
    /// tall; open wide the screen's height between 400 and 788
    /// (`clamp(400px, 100svh, 788px)`), so the words and dots stay on the
    /// first screen, as Safari in landscape (owner, 7 Dec).
    func spotlightHeight(screen: CGFloat) -> CGFloat {
        spotlightCentred ? 576 : min(max(400, screen), 788)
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

    /// The words' column open wide (`md:max-w-[720px]`); portrait runs
    /// between the page margins (the web's `inset-x-gutter`).
    var spotlightWordsWidth: CGFloat? {
        spotlightCentred ? nil : 720
    }

    /// Title art's cap: the web's `LOGO_BOX`, 260 × 70 on a phone (closed,
    /// held tall), 460 × 150 open wide (owner, 7 Dec).
    var spotlightLogo: CGSize {
        spotlightCentred ? CGSize(width: 260, height: 70) : CGSize(width: 460, height: 150)
    }
}

extension EnvironmentValues {
    /// The screen's height, which the Spotlight's stage follows open wide
    /// (the web's `100svh`); set by the page that hosts it.
    @Entry var spotlightScreenHeight: CGFloat = 0
}
