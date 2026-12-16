import Core
import SwiftUI

/// Variant 2 Poster Colour Aura: deeply blurred copy of the center preview
/// poster blooming softly across the right half of the `BAR_GLASS` card, or a
/// restrained step-tinted radial aura on non-poster steps.
struct SetupAuraView: View {
    let next: SetupPart
    let heroPoster: String?

    var body: some View {
        GeometryReader { proxy in
            if (next == .watching || next == .watched), let heroPoster, !heroPoster.isEmpty {
                Picture(HeroShade.ambientSource(heroPoster), .ambient, radius: 0, title: "")
                    .frame(width: proxy.size.width * 0.72, height: proxy.size.height * 1.65)
                    .saturation(1.5)
                    .brightness(-0.18)
                    .opacity(0.72)
                    .position(x: proxy.size.width * 0.76, y: proxy.size.height * 0.5)
                    .mask {
                        RadialGradient(
                            stops: [
                                .init(color: .white, location: 0.12),
                                .init(color: .clear, location: 0.78),
                            ],
                            center: UnitPoint(x: 0.76, y: 0.5),
                            startRadius: 0,
                            endRadius: max(proxy.size.width * 0.55, 180)
                        )
                    }
            } else {
                RadialGradient(
                    stops: [
                        .init(color: primaryAuraColor, location: 0),
                        .init(color: .clear, location: 0.7),
                    ],
                    center: UnitPoint(x: 0.78, y: 0.48),
                    startRadius: 0,
                    endRadius: max(proxy.size.width * 0.5, 180)
                )
            }
        }
        .drawingGroup()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private var primaryAuraColor: Color {
        switch next {
        case .services: Color(red: 0.05, green: 0.48, blue: 0.95).opacity(0.24)
        case .watching: Color.cyan.opacity(0.22)
        case .watched: Color(.pink).opacity(0.2)
        case .username: Color.cyan.opacity(0.24)
        case .history, .unknown: Color(red: 0.0, green: 0.58, blue: 1.0).opacity(0.24)
        }
    }
}
