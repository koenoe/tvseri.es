import Artwork
import Core
import SwiftUI

/// One of a series' pictures at its own size, for a tile and for the opened
/// card: its foot fades into its colour, which goes on under it. Both ask for
/// the same decode, so a tile grows with nothing to load.
struct BingePictureArt: View {
    let show: Home.Tile
    let picture: BingePicture
    let size: CGSize
    var isDrawn = true
    var onLoad: () -> Void = {}
    /// It can't be had: a poster leaves it to the backdrop.
    let onFailure: () -> Void

    var body: some View {
        let url = Self.url(of: picture, show)
        let ink = Color(cgColor: PictureInk.of(show.color))
        Picture(isDrawn ? url : "", .hero, slot: .card, onLoad: { _ in onLoad() }, onFailure: onFailure)
            .frame(width: size.width, height: size.height)
            .overlay(alignment: .bottom) {
                LinearGradient(colors: [ink, ink.opacity(0)], startPoint: .bottom, endPoint: .top)
                    .frame(height: size.height * BingePicture.fade)
                    // Past its edge, which would show as a line of picture.
                    .padding(.bottom, -1)
            }
            .allowsHitTesting(false)
    }

    static func url(of picture: BingePicture, _ show: Home.Tile) -> String {
        picture == .poster ? show.poster : show.backdrop
    }
}

extension Home.Tile {
    /// There's a poster without words, and it isn't one that failed.
    func hasPoster(_ lost: Set<Int>) -> Bool { !poster.isEmpty && !lost.contains(id) }
}
