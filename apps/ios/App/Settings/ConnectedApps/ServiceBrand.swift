import Core
import SwiftUI

/// A service's mark as its tile draws it (the web's `APP_TILES`): the
/// service's app icon, redrawn as a vector in one colour, so it takes the
/// tile's ink. A wordmark is wide and is sized by its width.
enum ServiceMark {
    case netflix, prime, appletv, bbc, disney, hbomax, paramount

    /// The mark this build bundles for a service; none for one the server
    /// added later
    static func of(_ id: String) -> ServiceMark? {
        switch id {
        case "netflix": .netflix
        case "prime": .prime
        case "appletv": .appletv
        case "bbc": .bbc
        case "disney": .disney
        case "hbomax": .hbomax
        case "paramount": .paramount
        default: nil
        }
    }

    /// Disney+'s and Prime Video's icons are wordmarks
    var isWordmark: Bool {
        self == .disney || self == .prime
    }

    var image: Image {
        switch self {
        case .netflix: Image(.serviceMarkNetflix)
        case .prime: Image(.serviceMarkPrime)
        case .appletv: Image(.serviceMarkAppletv)
        case .bbc: Image(.serviceMarkBbc)
        case .disney: Image(.serviceMarkDisney)
        case .hbomax: Image(.serviceMarkHbomax)
        case .paramount: Image(.serviceMarkParamount)
        }
    }
}

/// A service's brand as its card is coloured and tiled: the web's
/// `settings/_lib/services/*.ts`, `_lib/brand.ts` and `components/brand/appTiles.ts`.
struct ServiceBrand {
    /// The brand's colour: the available card's 2 pt edge, the connected
    /// panel's tint
    let color: Color
    /// The tile's ground (the service's app icon), top to bottom
    let tile: [Gradient.Stop]
    /// The tile's mark, and the colour it takes
    let mark: ServiceMark?
    let markInk: Color
    /// The connected panel's ground
    let ground: Color
    /// A near-white brand's (Apple TV+'s silver, HBO Max's white) tint is lighter
    let pale: Bool
    /// The receiving status dot
    let dot: Color
    let pillFill: Color
    let pillInk: Color

    // The web's table, one entry per service.

    private static let netflix = ServiceBrand(
        color: Color(red: 0xE5 / 255, green: 0x09 / 255, blue: 0x14 / 255),
        tile: [.init(color: Color(red: 0x14 / 255, green: 0x14 / 255, blue: 0x14 / 255), location: 0)],
        mark: .netflix,
        markInk: Color(red: 0xE5 / 255, green: 0x09 / 255, blue: 0x14 / 255),
        ground: Color(red: 0x24 / 255, green: 0x16 / 255, blue: 0x18 / 255),
        pale: false,
        dot: Color(red: 0xE5 / 255, green: 0x09 / 255, blue: 0x14 / 255),
        pillFill: Color(red: 0xE5 / 255, green: 0x09 / 255, blue: 0x14 / 255),
        pillInk: Color(red: 1, green: 1, blue: 1)
    )

    /// White on Prime blue is under 4.5:1: dark text, as Plex's gold pill
    private static let prime = ServiceBrand(
        color: Color(red: 0x00 / 255, green: 0xA8 / 255, blue: 0xE1 / 255),
        tile: [.init(color: Color(red: 0x05 / 255, green: 0x78 / 255, blue: 0xFF / 255), location: 0)],
        mark: .prime,
        markInk: Color(red: 1, green: 1, blue: 1),
        ground: Color(red: 0x14 / 255, green: 0x1D / 255, blue: 0x22 / 255),
        pale: false,
        dot: Color(red: 0x00 / 255, green: 0xA8 / 255, blue: 0xE1 / 255),
        pillFill: Color(red: 0x00 / 255, green: 0xA8 / 255, blue: 0xE1 / 255),
        pillInk: Color(red: 0x00 / 255, green: 0x14 / 255, blue: 0x1C / 255)
    )

    /// tv.apple.com's icon: the mark on a grey that darkens downwards
    private static let appletv = ServiceBrand(
        color: Color(red: 0xB0 / 255, green: 0xB0 / 255, blue: 0xB8 / 255),
        tile: [
            .init(color: Color(red: 0x31 / 255, green: 0x31 / 255, blue: 0x31 / 255), location: 0),
            .init(color: Color(red: 0x15 / 255, green: 0x15 / 255, blue: 0x15 / 255), location: 1),
        ],
        mark: .appletv,
        markInk: Color(red: 0xF5 / 255, green: 0xF5 / 255, blue: 0xF7 / 255),
        ground: Color(red: 0x18 / 255, green: 0x18 / 255, blue: 0x1A / 255),
        pale: true,
        dot: Color(red: 0xB0 / 255, green: 0xB0 / 255, blue: 0xB8 / 255),
        pillFill: Color(red: 0xB0 / 255, green: 0xB0 / 255, blue: 0xB8 / 255),
        pillInk: Color(red: 0, green: 0, blue: 0)
    )

    private static let bbc = ServiceBrand(
        color: Color(red: 0xFF / 255, green: 0x4C / 255, blue: 0x98 / 255),
        tile: [.init(color: Color(red: 0, green: 0, blue: 0), location: 0)],
        mark: .bbc,
        markInk: Color(red: 0xFF / 255, green: 0x4C / 255, blue: 0x98 / 255),
        ground: Color(red: 0x24 / 255, green: 0x16 / 255, blue: 0x1D / 255),
        pale: false,
        dot: Color(red: 0xFF / 255, green: 0x4C / 255, blue: 0x98 / 255),
        pillFill: Color(red: 0xFF / 255, green: 0x4C / 255, blue: 0x98 / 255),
        pillInk: Color(red: 0x1F / 255, green: 0x06 / 255, blue: 0x12 / 255)
    )

    /// disneyplus.com's icon: the white wordmark on a navy-to-teal sky. The
    /// deeper blue of the icon's sky fills the pill: white on the brand is
    /// under 4.5:1
    private static let disney = ServiceBrand(
        color: Color(red: 0x0C / 255, green: 0xA7 / 255, blue: 0xB7 / 255),
        tile: [
            .init(color: Color(red: 0x04 / 255, green: 0x24 / 255, blue: 0x37 / 255), location: 0),
            .init(color: Color(red: 0x08 / 255, green: 0x48 / 255, blue: 0x5A / 255), location: 0.5),
            .init(color: Color(red: 0x0A / 255, green: 0x86 / 255, blue: 0x98 / 255), location: 0.85),
            .init(color: Color(red: 0x0C / 255, green: 0xA7 / 255, blue: 0xB7 / 255), location: 1),
        ],
        mark: .disney,
        markInk: Color(red: 1, green: 1, blue: 1),
        ground: Color(red: 0x13 / 255, green: 0x17 / 255, blue: 0x22 / 255),
        pale: false,
        dot: Color(red: 0x0C / 255, green: 0xA7 / 255, blue: 0xB7 / 255),
        pillFill: Color(red: 0x08 / 255, green: 0x80 / 255, blue: 0x92 / 255),
        pillInk: Color(red: 1, green: 1, blue: 1)
    )

    /// White on black, as HBO Max draws itself since the 2025 rename
    private static let hbomax = ServiceBrand(
        color: Color(red: 1, green: 1, blue: 1),
        tile: [.init(color: Color(red: 0, green: 0, blue: 0), location: 0)],
        mark: .hbomax,
        markInk: Color(red: 1, green: 1, blue: 1),
        ground: Color(red: 0x18 / 255, green: 0x18 / 255, blue: 0x1A / 255),
        pale: true,
        dot: Color(red: 1, green: 1, blue: 1),
        pillFill: Color(red: 1, green: 1, blue: 1),
        pillInk: Color(red: 0, green: 0, blue: 0)
    )

    /// paramountplus.com's icon: the white mark on Paramount+ blue
    private static let paramount = ServiceBrand(
        color: Color(red: 0x2A / 255, green: 0x76 / 255, blue: 0xFF / 255),
        tile: [.init(color: Color(red: 0x00 / 255, green: 0x64 / 255, blue: 0xFF / 255), location: 0)],
        mark: .paramount,
        markInk: Color(red: 1, green: 1, blue: 1),
        ground: Color(red: 0x13 / 255, green: 0x1A / 255, blue: 0x26 / 255),
        pale: false,
        dot: Color(red: 0x2A / 255, green: 0x76 / 255, blue: 0xFF / 255),
        pillFill: Color(red: 0x00 / 255, green: 0x64 / 255, blue: 0xFF / 255),
        pillInk: Color(red: 1, green: 1, blue: 1)
    )

    /// A service this build has no colours for (one the server added later):
    /// everything it needs came with its card, so it draws in neutral, its
    /// tile the logo the server sent.
    private static let neutral = ServiceBrand(
        color: .white.opacity(0.5),
        tile: [.init(color: .white.opacity(0.08), location: 0)],
        mark: nil,
        markInk: .white,
        ground: Color(white: 0.1),
        pale: true,
        dot: .white.opacity(0.6),
        pillFill: .white.opacity(0.14),
        pillInk: .white
    )

    /// The service's colours, made once: every card reads them on every pass.
    static func of(_ id: String) -> ServiceBrand {
        switch id {
        case "netflix": .netflix
        case "prime": .prime
        case "appletv": .appletv
        case "bbc": .bbc
        case "disney": .disney
        case "hbomax": .hbomax
        case "paramount": .paramount
        default: .neutral
        }
    }

    /// The connected panel's tint: the brand at 20% at the top, 12% at 28%,
    /// 10% at the foot (a pale brand: 10, 6, 5)
    var tint: [Gradient.Stop] {
        let top = pale ? 0.10 : 0.20
        let middle = pale ? 0.06 : 0.12
        let end = pale ? 0.05 : 0.10
        return [
            .init(color: color.opacity(top), location: 0),
            .init(color: color.opacity(middle), location: 0.28),
            .init(color: color.opacity(end), location: 1),
        ]
    }

    /// The connected panel's rim: the brand at 30% (20% for a pale one)
    var edge: Color {
        color.opacity(pale ? 0.2 : 0.3)
    }
}

extension ConnectionCard {
    /// The service's brand colours.
    var brand: ServiceBrand {
        ServiceBrand.of(id)
    }
}

/// A card's ground (`AppCard`, `brand.ts`): colour means data is flowing. A
/// live card is the brand-tinted panel over its own ground; any other is
/// the neutral card with a 2 pt edge in the brand's colour.
struct ServiceCardSurface: View {
    let brand: ServiceBrand
    let isLive: Bool

    var body: some View {
        ZStack {
            if isLive {
                brand.ground
                LinearGradient(stops: brand.tint, startPoint: .top, endPoint: .bottom)
            } else {
                Color.white.opacity(0.035)
            }
        }
        .overlay(alignment: .top) {
            if !isLive {
                brand.color.frame(height: 2)
            }
        }
        .clipShape(.rect(cornerRadius: 20))
        .overlay {
            RoundedRectangle(cornerRadius: 20)
                .strokeBorder(isLive ? brand.edge : .white.opacity(0.07), lineWidth: 1)
        }
    }
}

/// A service's tile (the web's `AppTile`): its mark on its app icon's own
/// ground, 48 pt round 13 under the icon's shadow. A mark 28 square; a
/// wordmark 36 wide. A service this build has no mark for shows the logo
/// the server sent.
struct ServiceTile: View {
    let card: ConnectionCard
    let brand: ServiceBrand

    /// 48 pt, growing with the name beside it
    @ScaledMetric(relativeTo: .title3) private var side = 48.0
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        ZStack {
            LinearGradient(stops: brand.tile, startPoint: .top, endPoint: .bottom)
            if let mark = brand.mark {
                mark.image
                    .resizable()
                    .renderingMode(.template)
                    .scaledToFit()
                    .foregroundStyle(.ghostless(brand.markInk))
                    // A mark 28 square; a wordmark 36 wide
                    .frame(width: mark.isWordmark ? side * 36 / 48 : nil, height: mark.isWordmark ? nil : side * 28 / 48)
            } else {
                LogoMark(url: card.logo) {
                    Text(verbatim: String(card.name.prefix(1)))
                        .kitFont(.caption, weight: .semibold, size: 10, lineHeight: 10)
                        .foregroundStyle(.ghostless(.white.opacity(0.8)))
                }
            }
        }
        .frame(width: side, height: side)
        .clipShape(.rect(cornerRadius: 13))
        // A ghost has no shadow (DESIGN.md, Loading)
        .shadow(color: .black.opacity(redaction.isGhost ? 0 : 0.7), radius: 12, y: 12)
        .accessibilityHidden(true)
    }
}
