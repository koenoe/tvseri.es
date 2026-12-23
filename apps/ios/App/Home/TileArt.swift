import Artwork
import SwiftUI

/// Premieres' and More {genre}'s backdrop with its title art at the foot (the
/// web's `TitleArt`, tile variant, `titleArtSpec.ts` + `tileInset.ts`): the
/// picture cropped to fill, web's `from-black/72 to-transparent to-62%` fade
/// rising from the foot, and the logo bottom-left in its held box, 16 from the
/// tile's edges.
struct TileArt: View {
    let backdrop: String
    let logo: String
    let title: String

    @Environment(\.pose) private var pose

    var body: some View {
        Picture(backdrop, .hero, slot: .still)
            .background(.white.opacity(0.05))
            .overlay {
                LinearGradient(stops: Self.fade, startPoint: .bottom, endPoint: .top)
            }
            .overlay(alignment: .bottomLeading) {
                TitleArt(logo: logo, title: title, variant: .tile, box: logoBox)
                    .padding([.horizontal, .bottom], Spacing.s16)
            }
            .clipped()
    }

    /// Web's `TILE_FADE`: `from-black/72 to-transparent to-62%`.
    private static let fade: [Gradient.Stop] = [
        .init(color: .black.opacity(0.72), location: 0),
        .init(color: .black.opacity(0), location: 0.62),
    ]

    /// The web's tile box: 144 × 36 closed (`h-9 w-36`), 168 × 42 open (`h-10.5 w-42`).
    private var logoBox: CGSize {
        pose == .closed ? CGSize(width: 144, height: 36) : CGSize(width: 168, height: 42)
    }
}
