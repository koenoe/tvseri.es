import Artwork
import SwiftUI

/// More {genre}'s backdrop with its title art at the foot (the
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
                Self.fade(to: 0.62)
            }
            .overlay(alignment: .bottomLeading) {
                TitleArt(logo: logo, title: title, variant: .tile, box: logoBox)
                    .padding([.horizontal, .bottom], Spacing.s16)
            }
            .clipped()
    }

    /// The web's tile shade, `from-black/72 to-transparent`, clear at `height`
    /// of the picture (62%; the premieres' lead 56%).
    static func fade(to height: CGFloat) -> LinearGradient {
        LinearGradient(
            stops: [.init(color: .black.opacity(0.72), location: 0), .init(color: .black.opacity(0), location: height)],
            startPoint: .bottom,
            endPoint: .top
        )
    }

    /// The web's tile box: 144 × 36 closed (`h-9 w-36`), 168 × 42 open (`h-10.5 w-42`).
    private var logoBox: CGSize {
        pose == .closed ? CGSize(width: 144, height: 36) : CGSize(width: 168, height: 42)
    }
}
