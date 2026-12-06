import Artwork
import SwiftUI

/// The app's one picture view: a poster, still, backdrop, logo or face from
/// the API's URL ('' for none), drawn by the image package (downsampled to
/// its frame, cached, faded in). Callers give it a frame and a shape.
struct Picture: View {
    enum Kind {
        /// 2:3, the web's poster tile.
        case poster
        /// 16:9, a still or backdrop tile.
        case still
        /// Fills whatever frame it gets (the hero's art).
        case backdrop
        /// Title art: fits, never cropped, no ghost behind it.
        case logo
        /// A face in a circle.
        case face
    }

    let url: String
    let kind: Kind
    /// A poster's corners: 10, 12 over 160 wide (TOKENS.md).
    var radius: CGFloat = 10

    init(_ url: String, _ kind: Kind, radius: CGFloat = 10) {
        self.url = url
        self.kind = kind
        self.radius = radius
    }

    var body: some View {
        switch kind {
        case .poster:
            image.aspectRatio(2 / 3, contentMode: .fit)
                .clipShape(.rect(cornerRadius: radius))
                .overlay(rim(RoundedRectangle(cornerRadius: radius)))
        case .still:
            image.aspectRatio(16 / 9, contentMode: .fit)
                .clipShape(.rect(cornerRadius: 12))
        case .backdrop:
            image
        case .logo:
            RemoteImage(URL(string: url), contentMode: .fit, alignment: .bottomLeading)
        case .face:
            image.clipShape(.circle)
        }
    }

    private var image: some View {
        RemoteImage(URL(string: url)) {
            // The ghost while it loads, and for a series without art.
            Color.white.opacity(0.05)
        }
        .accessibilityHidden(true)
    }

    /// The web's 1 pt white/10 picture rim.
    private func rim(_ shape: some InsettableShape) -> some View {
        shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
    }
}
