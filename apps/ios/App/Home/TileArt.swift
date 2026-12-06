import Artwork
import SwiftUI

/// A Home backdrop with its title art at the foot (the web's `TitleArt`,
/// tile variant): the picture cropped to fill, a fade from the foot, and the
/// logo bottom-left in its box (`TitleArt`, which writes the title when the
/// logo is missing or fails). New this week's lead (size L) and the
/// Premieres ticket draw it; their boards set the fade, box and insets.
struct TileArt: View {
    enum Style {
        /// New this week's lead: a 56 tall box, up to 300 or 60% of the
        /// tile wide, 16 from the foot and the side; written in title2.
        case lead(width: CGFloat)
        /// A Premieres ticket: a 160 × 44 box, 16 from the side, 12 from the
        /// foot; written in title3.
        case ticket
    }

    let backdrop: String
    let logo: String
    let title: String
    let style: Style

    var body: some View {
        // Filling its frame (a lead narrower than 16:9 on a small display
        // crops rather than letterboxes); white/5 while it loads and without
        // art, as `k-backdrop`.
        Picture(backdrop, .hero, slot: slot)
            .background(.white.opacity(0.05))
            .overlay {
                LinearGradient(stops: fade, startPoint: .bottom, endPoint: .top)
            }
            .overlay(alignment: .bottomLeading) {
                TitleArt(logo: logo, title: title, variant: variant, box: logoBox)
                    .padding(.leading, Spacing.s16)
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

    /// The boards' shades: `linear-gradient(0deg, rgb(0 0 0 / 0.55), …0 45%)`
    /// on the lead, `0.6 … 55%` on the ticket.
    private var fade: [Gradient.Stop] {
        switch style {
        case .lead: [.init(color: .black.opacity(0.55), location: 0), .init(color: .black.opacity(0), location: 0.45)]
        case .ticket: [.init(color: .black.opacity(0.6), location: 0), .init(color: .black.opacity(0), location: 0.55)]
        }
    }

    /// The web's `tile-l` box (h-14, min(300, 60%)) and the ticket's board
    /// box (its two logos drawn at 94 × 44 and 160 × 30: fitted in 160 × 44).
    private var logoBox: CGSize {
        switch style {
        case let .lead(width): CGSize(width: min(300, width * 0.6), height: 56)
        case .ticket: CGSize(width: 160, height: 44)
        }
    }

    private var footInset: CGFloat {
        switch style {
        case .lead: Spacing.s16
        case .ticket: Spacing.s12
        }
    }

    /// The written title: title2 on the lead (`tile-l`), title3 on a ticket
    /// (the board's 诸神黄昏).
    private var variant: TitleArt.Variant {
        switch style {
        case .lead: .card
        case .ticket: .tile
        }
    }
}
