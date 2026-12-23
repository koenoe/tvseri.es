import Core
import SwiftUI

/// A Home series' title art in the web's held logo box (`LOGO_HELD`): the
/// place's cap at the logo's own ratio, so what stands above or beside it
/// keeps its gap to the art itself, and a centred logo is centred: the
/// server's `logoRatio`, else the decoded logo's, else 920:300 until it
/// decodes (the web's fallback). A logo that fails has its title written in
/// the same box; with none the title takes the whole cap.
struct HeldTitleArt: View {
    let tile: Home.Tile
    let variant: TitleArt.Variant
    /// The widest and tallest the logo may be.
    let cap: CGSize
    var lines: Int?
    var centred = false
    var lineHeight: CGFloat?

    /// The decoded logo's width / height, by its URL.
    @State private var ratio: (logo: String, value: CGFloat)?

    var body: some View {
        TitleArt(logo: tile.logo, title: tile.title, variant: variant, box: box, lines: lines, centred: centred, lineHeight: lineHeight) { size in
            guard size.height > 0 else { return }
            ratio = (tile.logo, size.width / size.height)
        }
    }

    private var box: CGSize {
        // A hero's written title spans its column by itself (`TitleArt`):
        // its box is only the loading page's.
        if tile.logo.isEmpty, variant != .hero { return cap }
        let served = tile.logoRatio.flatMap { $0 > 0 ? CGFloat($0) : nil }
        let decoded = ratio.flatMap { $0.logo == tile.logo ? $0.value : nil }
        let value = tile.logo.isEmpty ? Self.intrinsicRatio : served ?? decoded ?? Self.intrinsicRatio
        let width = min(cap.width, cap.height * value)
        return CGSize(width: width, height: width / value)
    }

    /// The web's `INTRINSIC_RATIO`: a w500 logo's box before its ratio is known.
    private static let intrinsicRatio: CGFloat = 920 / 300
}
