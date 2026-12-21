import SwiftUI

/// The cover's full-bleed ground: the art's ink, its blurred backdrop and,
/// on the opening, the intro's backdrop over it. A background, so the art
/// never adds to the content's height; the ground stays mounted under the
/// intro, so its blur and gradient are painted before `Start`.
struct WelcomeCoverBackground: View {
    let backdrop: String
    let colorHex: String
    /// The opening is on screen with its art: the intro's backdrop shows.
    let showsIntro: Bool
    let openingPage: WelcomeOpeningPage

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The intro backdrop's snapshot frame.
    static let introFrameName = "welcome-intro-backdrop"

    var body: some View {
        let ink = colorHex.isEmpty ? Color(.ground) : Color(ink: colorHex)
        let ease: Animation? = reduceMotion ? nil : .easeOut(duration: 0.45)
        ZStack {
            ink
                .animation(ease, value: colorHex)
            WelcomeGround(backdrop: backdrop)
            // Unmounted once it has left, so the full-bleed hero isn't
            // composited under the steps for the rest of the run; Back to the
            // opening brings it in again. Its own layer keeps it above the
            // ground while it leaves, and gives it the steps' own spring.
            ZStack {
                if showsIntro {
                    WelcomeIntroBackdrop(backdrop: backdrop, ground: ink)
                        .recordsSnapshotFrame(Self.introFrameName)
                        .transition(WelcomeStepMotion.opening(openingPage, reduceMotion: reduceMotion))
                }
            }
            .animation(WelcomeStepMotion.animation(reduceMotion: reduceMotion), value: showsIntro)
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
