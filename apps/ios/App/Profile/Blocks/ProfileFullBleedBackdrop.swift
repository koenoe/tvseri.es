import Artwork
import SwiftUI

/// Full-bleed edge-to-edge card backdrop that fills any card width/height
/// without expanding narrow phone viewports to `16:9` or leaving dark margins
/// on wide cards, topped with the card's bottom gradient shade.
struct ProfileFullBleedBackdrop: View {
    let url: String
    let inkColor: String
    var brightness: Double = 0
    var overlayOpacity: Double = 0
    var shadeStops: [Gradient.Stop]? = nil

    var body: some View {
        let shadeGround = Color(ink: inkColor)
        let stops = shadeStops ?? [
            .init(color: shadeGround.opacity(0.96), location: 0),
            .init(color: shadeGround.opacity(0.45), location: 0.65),
            .init(color: .clear, location: 0.9),
        ]

        Color(.groundDeep)
            .overlay {
                if !url.isEmpty {
                    Picture(url, .hero, slot: .card)
                        .scaledToFill()
                }
            }
            .overlay {
                if brightness < 0 {
                    Color.black.opacity(-brightness)
                }
            }
            .overlay {
                if overlayOpacity > 0 {
                    shadeGround.opacity(overlayOpacity)
                }
            }
            .overlay {
                LinearGradient(stops: stops, startPoint: .bottom, endPoint: .top)
            }
            .clipped()
    }
}
