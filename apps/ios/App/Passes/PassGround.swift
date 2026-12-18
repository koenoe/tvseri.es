import SwiftUI

/// A pass's ground (spec §1.1), top to bottom: the lit corner (a radial
/// glow at the top left, 130% × 75%, the brand at `lit` fading out at 62%),
/// a second glow at the bottom right (90% × 60%, `lit2`, out at 70%), and
/// the base, the ground with 7% white at the top down to the ground. Its
/// top edge catches the light (inset 0 1 white). Plex has one light more,
/// its gold behind the logo (`look.glow`). Brand from the moment the pass
/// is issued, in every state. Drawn once per size: nothing in it moves.
struct PassGround: View {
    let look: PassLook
    /// The rim's light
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
                        if let glow = look.glow {
                            Self.glow(glow.stops, radii: glow.radii, corner: .topLeading, in: size)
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
        glow([.init(color: brand.opacity(amount), location: 0), .init(color: brand.opacity(0), location: end)], radii: radii, corner: corner, in: size)
    }

    private static func glow(_ stops: [Gradient.Stop], radii: CGSize, corner: UnitPoint, in size: CGSize) -> some View {
        let squash = radii.height / max(1, radii.width)
        let gradient = RadialGradient(
            stops: stops,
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

/// A pass's depth: the shadow it casts up on the pass before it, and the
/// deep one under a whole pass, which a covered one gains as it comes out
/// (`PassShadowGrows`). CSS spreads are the caster's inset; each blur is
/// the CSS blur halved.
struct PassDepth: View {
    let id: String
    let covered: Bool
    /// The stack's own copy, whose foot may come down on the way
    var grows = true

    var body: some View {
        ZStack {
            caster(.black.opacity(0.6), blur: 20, y: -8, spread: -12)
            caster(.black.opacity(0.85), blur: 44, y: 22, spread: -18)
                .modifier(PassShadowGrows(id: id, covered: covered, grows: grows))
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

/// What an opened pass stands on, over the whole screen: its ground, washed
/// with the brand from top to foot, and the brand's light behind the pass.
/// Drawn once: only its opacity moves.
struct PassOpenGround: View {
    let look: PassLook
    /// Where its pass stands
    let room: PassRoom

    var body: some View {
        GeometryReader { proxy in
            let leading = room.isBeside ? PassRoom.besideLeft : room.bleed.leading + room.side
            let width = room.isBeside ? PassRoom.besideWidth : proxy.size.width - room.bleed.trailing - room.side - leading
            ground(centre: CGPoint(x: leading + width / 2, y: room.isBeside ? room.height / 2 : room.openTop + 154), passWidth: width)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func ground(centre: CGPoint, passWidth: CGFloat) -> some View {
        let opened = look.opened
        let brand = look.brand
        let radii = passWidth > 400 ? CGSize(width: passWidth * 0.72 + 160, height: 330) : CGSize(width: 400, height: 330)
        return opened.ground
            .overlay { LinearGradient(colors: [brand.opacity(opened.wash.top), brand.opacity(opened.wash.foot)], startPoint: .top, endPoint: .bottom) }
            .overlay(alignment: .topLeading) {
                EllipticalGradient(
                    stops: [
                        .init(color: brand.opacity(opened.halo.pass), location: 0),
                        .init(color: brand.opacity(opened.halo.half), location: 0.45),
                        .init(color: brand.opacity(0), location: 1),
                    ],
                    center: .center,
                    startRadiusFraction: 0,
                    endRadiusFraction: 0.5
                )
                .frame(width: radii.width * 2, height: radii.height * 2)
                .offset(x: centre.x - radii.width, y: centre.y - radii.height)
            }
            .clipped()
    }
}
