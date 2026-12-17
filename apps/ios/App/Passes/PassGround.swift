import SwiftUI

/// A pass's ground (spec §1.1), top to bottom: the lit corner (a radial
/// glow at the top left, 130% × 75%, the brand at `lit` fading out at 62%),
/// a second glow at the bottom right (90% × 60%, `lit2`, out at 70%), and
/// the base, the ground with 7% white at the top down to the ground. Its
/// top edge catches the light (inset 0 1 white). Brand from the moment the
/// pass is issued, in every state. Drawn once per size: nothing in it moves.
struct PassGround: View {
    let look: PassLook
    /// The rim's light: 0.14 in front, 0.12 behind, 0.18 lifted
    var rim: Double = 0.14
    /// Home's strip: radius 16, the lit corner 130% × 120%, no second glow
    var strip = false

    static let radius: CGFloat = 22
    static var shape: RoundedRectangle { RoundedRectangle(cornerRadius: radius, style: .continuous) }

    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: strip ? 16 : Self.radius, style: .continuous) }

    var body: some View {
        shape
            .fill(LinearGradient(colors: [look.top, look.ground], startPoint: .top, endPoint: .bottom))
            .overlay {
                GeometryReader { proxy in
                    let size = proxy.size
                    ZStack(alignment: .topLeading) {
                        Self.glow(look.brand, at: look.lit, fadesAt: 0.62, radii: CGSize(width: size.width * 1.3, height: size.height * (strip ? 1.2 : 0.75)), corner: .topLeading, in: size)
                        if !strip {
                            Self.glow(look.brand, at: look.lit2, fadesAt: 0.70, radii: CGSize(width: size.width * 0.9, height: size.height * 0.6), corner: .bottomTrailing, in: size)
                        }
                    }
                }
            }
            .overlay {
                // inset 0 1 white: the top edge's light, thinning into the corners
                shape
                    .strokeBorder(.white.opacity(rim), lineWidth: 1)
                    .mask {
                        LinearGradient(stops: [.init(color: .white, location: 0), .init(color: .clear, location: 0.06)], startPoint: .top, endPoint: .bottom)
                    }
            }
            .clipShape(shape)
            .accessibilityHidden(true)
    }

    /// An elliptical glow from a corner: a circle of the ellipse's width,
    /// squashed to its height from that corner
    private static func glow(_ brand: Color, at amount: Double, fadesAt end: Double, radii: CGSize, corner: UnitPoint, in size: CGSize) -> some View {
        let squash = radii.height / radii.width
        let gradient = RadialGradient(
            stops: [.init(color: brand.opacity(amount), location: 0), .init(color: brand.opacity(0), location: end)],
            center: corner,
            startRadius: 0,
            endRadius: radii.width
        )
        return Rectangle()
            .fill(gradient)
            .frame(width: size.width, height: size.height / squash)
            .scaleEffect(x: 1, y: squash, anchor: corner)
            .frame(width: size.width, height: size.height, alignment: corner == .topLeading ? .topLeading : .bottomTrailing)
    }
}

/// A pass's depth (spec §1.1): the shadows under it, drawn as their own
/// layer so a pass that lifts or steps back fades between two of them
/// (opacity only). CSS spreads are the caster's inset; each blur is the
/// CSS blur halved.
struct PassDepth: View {
    enum Kind {
        /// In front: lifted off the wallet
        case front
        /// Behind: only its head shows
        case behind
        /// Lifted out (open wide's right pane), the brand under it
        case lifted
    }

    let kind: Kind
    let brand: Color

    var body: some View {
        ZStack {
            switch kind {
            case .front:
                caster(.black.opacity(0.35), blur: 4, y: 2)
                caster(.black.opacity(0.85), blur: 44, y: 22, spread: -18)
                caster(.black.opacity(0.55), blur: 24, y: -10, spread: -14)
            case .behind:
                caster(.black.opacity(0.35), blur: 2, y: 1)
                caster(.black.opacity(0.55), blur: 24, y: -10, spread: -14)
            case .lifted:
                caster(.black.opacity(0.95), blur: 60, y: 30, spread: -18)
                caster(brand.opacity(0.55), blur: 48, y: 18, spread: -20)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func caster(_ colour: Color, blur: CGFloat, y: CGFloat, spread: CGFloat = 0) -> some View {
        PassGround.shape
            .fill(.black)
            .padding(-spread)
            .shadow(color: colour, radius: blur / 2, x: 0, y: y)
    }
}
