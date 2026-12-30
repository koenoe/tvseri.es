import Artwork
import Core
import SwiftUI

/// A scene's still, a remote TMDB `w1280` one or the bundled asset that stands
/// in for it, cropped to a CSS `object-position` focal point without distortion.
struct FocalStillImage: View {
    var backdrop: String?
    /// Drawn while `backdrop` loads, and instead of it when there's none.
    var bundled: ImageResource?
    let focalPoint: UnitPoint

    @State private var pixelSize: CGSize?
    @State private var remoteFailed = false

    private static let defaultAspectRatio: CGSize = CGSize(width: 16, height: 9)

    var body: some View {
        GeometryReader { proxy in
            let container = proxy.size
            let natural = pixelSize ?? Self.defaultAspectRatio
            let scale = max(
                container.width / max(1, natural.width),
                container.height / max(1, natural.height)
            )
            let drawn = CGSize(width: natural.width * scale, height: natural.height * scale)
            let offsetX = (container.width - drawn.width) * focalPoint.x
            let offsetY = (container.height - drawn.height) * focalPoint.y

            Group {
                if let backdrop, !backdrop.isEmpty, !remoteFailed, let url = URL(string: backdrop) {
                    RemoteImage(
                        url,
                        slot: .hero,
                        contentMode: .fill,
                        alignment: .center,
                        onLoad: { _, loaded in
                            if loaded.width > 0, loaded.height > 0 {
                                pixelSize = loaded
                            }
                        },
                        onFailure: {
                            remoteFailed = true
                        },
                        loading: { picture(bundled) }
                    )
                    .id(url)
                } else {
                    // A picture that failed, in a scene with none of its own
                    picture(bundled ?? (remoteFailed ? .stillSeverance : nil))
                }
            }
            .frame(width: drawn.width, height: drawn.height)
            .offset(x: offsetX, y: offsetY)
            .frame(width: container.width, height: container.height, alignment: .topLeading)
            .clipped()
        }
        .onChange(of: backdrop) { _, _ in
            pixelSize = nil
            remoteFailed = false
        }
    }

    @ViewBuilder private func picture(_ resource: ImageResource?) -> some View {
        if let resource {
            Image(resource).resizable().scaledToFill()
        } else {
            Color.clear
        }
    }
}
