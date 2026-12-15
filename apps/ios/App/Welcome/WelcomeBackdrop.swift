import Core
import SwiftUI

/// Full-bleed opening backdrop using `SignedOutScreen`'s exact scrim recipe:
/// full-screen backdrop image with a subtle top scrim, wide leading scrim, and
/// smooth bottom foot scrim melting into `ground` with zero seams.
struct WelcomeIntroBackdrop: View {
    let backdrop: String
    let ground: Color

    @Environment(\.pose) private var pose

    var body: some View {
        ZStack {
            ground
            if !backdrop.isEmpty {
                Picture(backdrop, .hero)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .clipped()
            }
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.5), location: 0),
                    .init(color: .black.opacity(0), location: 0.22),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            LinearGradient(
                stops: [
                    .init(color: ground.opacity(0.95), location: 0),
                    .init(color: ground.opacity(0.86), location: 0.32),
                    .init(color: ground.opacity(0), location: 0.64),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )
            .opacity(pose == .wide ? 1 : 0)
            LinearGradient(
                stops: footScrim,
                startPoint: .bottom,
                endPoint: .top
            )
        }
    }

    private var footScrim: [Gradient.Stop] {
        pose == .wide
            ? [.init(color: ground.opacity(0.92), location: 0), .init(color: ground.opacity(0), location: 0.44)]
            : [.init(color: ground, location: 0), .init(color: ground.opacity(0.92), location: 0.38), .init(color: ground.opacity(0), location: 0.74)]
    }
}

/// Full-screen blurred atmosphere for steps 1–5 matching the prototype's
/// `.atmo` + `.atmo-fade`: pre-blurred `DecodeSlot.ambient` art scaled to fill
/// the entire viewport under a light vertical dark veil so colour breathes top
/// to bottom without double-dimming into flat black, crossfading smoothly when
/// the focused series changes.
struct WelcomeGround: View {
    let backdrop: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private static let veilInk = Color(red: 10 / 255, green: 13 / 255, blue: 14 / 255)

    var body: some View {
        GeometryReader { proxy in
            ZStack {
                Self.veilInk
                if !backdrop.isEmpty {
                    // Prototype `.atmo`: `brightness(.5)` dims bright backdrops
                    // (like yellow Bad Monkey) into a rich cinema glow before
                    // the vertical `.atmo-fade` gradient.
                    Picture(HeroShade.ambientSource(backdrop), .ambient)
                        .id(backdrop)
                        .frame(width: proxy.size.width, height: proxy.size.height)
                        .scaleEffect(1.18)
                        .clipped()
                        .opacity(0.5)
                        .transition(.opacity)
                }
                LinearGradient(
                    stops: [
                        .init(color: Self.veilInk.opacity(0.22), location: 0),
                        .init(color: Self.veilInk.opacity(0.58), location: 0.65),
                        .init(color: Self.veilInk.opacity(0.84), location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.6), value: backdrop)
        }
    }
}
