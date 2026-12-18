import Core
import SwiftUI

/// A pass's colours, as the server sends them on each card, the Plex pass
/// and the Home strip: the brand, its ground, the lit corners' caps (`lit`,
/// `lit2`: fractions, worked out once on the server so every line on the
/// pass keeps 4.5:1), Plex's own light, and what an opened pass and its
/// blocks stand on.
struct PassLook: Equatable {
    struct Glow: Equatable {
        let stops: [Gradient.Stop]
        let radii: CGSize
    }

    struct Opened: Equatable {
        struct Block: Equatable {
            let fill: Color
            let rim: Color
        }

        struct Shares: Equatable {
            let top: Double
            let foot: Double
        }

        struct Halo: Equatable {
            let pass: Double
            let half: Double
        }

        let ground: Color
        let wash: Shares
        let halo: Halo
        let block: Block
    }

    let brand: Color
    let ground: Color
    /// The ground with 7% white mixed in: the base's top
    let top: Color
    let lit: Double
    let lit2: Double
    let glow: Glow?
    let opened: Opened

    init(_ colours: ConnectionCard.Colours) {
        brand = Color(hex: colours.brand, fallback: .white)
        ground = Color(hex: colours.ground, fallback: Color(.ground))
        let base = HexColor(colours.ground) ?? HexColor("#14181c")!
        top = Color(.sRGB, red: Self.whiten(base.red), green: Self.whiten(base.green), blue: Self.whiten(base.blue))
        lit = colours.lit
        lit2 = colours.lit2
        glow = colours.glow.map { glow in
            Glow(
                stops: glow.stops.map { .init(color: Color(hex: $0.colour, fallback: .clear).opacity($0.opacity), location: $0.at) },
                radii: CGSize(width: glow.width, height: glow.height)
            )
        }
        let block = Color(hex: colours.opened.block.colour, fallback: .white)
        opened = Opened(
            ground: Color(hex: colours.opened.ground, fallback: Color(.ground)),
            wash: .init(top: colours.opened.wash.first ?? 0, foot: colours.opened.wash.last ?? 0),
            halo: .init(pass: colours.opened.halo.first ?? 0, half: colours.opened.halo.last ?? 0),
            block: .init(fill: block.opacity(colours.opened.block.fill), rim: block.opacity(colours.opened.block.rim))
        )
    }

    /// `color-mix(in srgb, ground, white 7%)`
    private static func whiten(_ channel: Double) -> Double {
        channel * 0.93 + 0.07
    }
}
