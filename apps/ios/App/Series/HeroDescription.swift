import SwiftUI

/// The description (the web's `ReadMoreText` in the hero): three lines in
/// every pose, five at the accessibility text sizes (`synopsis`, 14/22 at
/// white/85 on phones and 16/28 at white/80 open wide, the web's
/// `HERO_DESCRIPTION_TEXT`), ending in "… more" when cut (`ClampedText`).
///
/// The block is always the clamp's lines tall: the loading hero can't know
/// the synopsis's length, and the hero hangs from its foot, so a shorter
/// block would drop everything above it as the series lands. A short
/// synopsis leaves that room empty under it.
struct HeroDescription: View {
    let text: String
    let onReadMore: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.kitWide) private var wide

    var body: some View {
        ClampedText(
            text: text,
            font: .synopsis,
            opacity: wide ? 0.8 : 0.85,
            lines: typeSize.isAccessibilitySize ? 5 : 3,
            holdsRoom: true,
            textFrame: "hero-synopsis",
            moreFrame: "hero-more",
            onReadMore: onReadMore
        )
    }
}
