import SwiftUI

/// The cover's full-bleed ground: the art's ink, its blurred backdrop and,
/// on the opening, the intro's backdrop over it. A background, so the art
/// never adds to the content's height; the ground stays mounted under the
/// intro, so its blur and gradient are painted before `Start`.
struct WelcomeCoverBackground: View {
    let backdrop: String
    let colorHex: String
    let showsIntro: Bool
    let isOpening: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let ink = colorHex.isEmpty ? Color(.ground) : Color(ink: colorHex)
        let ease: Animation? = reduceMotion ? nil : .easeOut(duration: 0.45)
        ZStack {
            ink
                .animation(ease, value: colorHex)
            WelcomeGround(backdrop: backdrop)
            if showsIntro {
                WelcomeIntroBackdrop(backdrop: backdrop, ground: ink)
                    .opacity(isOpening ? 1 : 0)
                    .animation(ease, value: isOpening)
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
