import Artwork
import SwiftUI

/// A Home backdrop with its title art at the foot (the web's `TitleArt`,
/// tile variant, `titleArtSpec.ts` + `tileInset.ts`): the picture cropped to
/// fill, web's `from-black/72 to-transparent to-62%` fade rising from the foot,
/// and the logo bottom-left in its held box with generous breathing room from
/// the tile edges.
struct TileArt: View {
    enum Style {
        /// New this week's lead (`tile-l`): 56 tall box, up to 300 or 60% of
        /// the tile wide, 16 in closed/tall, 20 in open wide; written in title2.
        case lead(width: CGFloat)
        /// Premieres & More {genre} backdrop tiles (`tile`): `160 × 44` closed,
        /// `200 × 48` open tall/wide (`h-12 w-50`), 16 from the edges; written in title3.
        case ticket
    }

    let backdrop: String
    let logo: String
    let title: String
    let style: Style

    @Environment(\.pose) private var pose

    var body: some View {
        Picture(backdrop, .hero, slot: slot)
            .background(.white.opacity(0.05))
            .overlay {
                LinearGradient(stops: fade, startPoint: .bottom, endPoint: .top)
            }
            .overlay(alignment: .bottomLeading) {
                TitleArt(logo: logo, title: title, variant: variant, box: logoBox)
                    .padding(.leading, sideInset)
                    .padding(.trailing, sideInset)
                    .padding(.bottom, footInset)
            }
            .clipped()
    }

    private var slot: DecodeSlot {
        switch style {
        case .lead: .card
        case .ticket: .still
        }
    }

    /// Web's `TILE_FADE`: `from-black/72 to-transparent to-62%`.
    private var fade: [Gradient.Stop] {
        [
            .init(color: .black.opacity(0.72), location: 0),
            .init(color: .black.opacity(0), location: 0.62),
        ]
    }

    private var logoBox: CGSize {
        switch style {
        case let .lead(width):
            CGSize(width: min(300, width * 0.6), height: 56)
        case .ticket:
            pose == .closed ? CGSize(width: 170, height: 44) : CGSize(width: 200, height: 48)
        }
    }

    private var sideInset: CGFloat {
        switch style {
        case .lead: pose == .wide ? Spacing.s20 : Spacing.s16
        case .ticket: Spacing.s16
        }
    }

    private var footInset: CGFloat {
        switch style {
        case .lead: pose == .wide ? Spacing.s20 : Spacing.s16
        case .ticket: Spacing.s16
        }
    }

    private var variant: TitleArt.Variant {
        switch style {
        case .lead: .card
        case .ticket: .tile
        }
    }
}
