import Core
import SwiftUI

/// A service on the stage: its own TMDB logo with a hairline rim, so a dark
/// logo keeps its edge on the card's glass.
struct SetupServiceTile: View {
    let service: AppSetup.Preview.Service
    let size: CGFloat
    let cornerRadius: CGFloat
    let rimOpacity: Double

    var body: some View {
        ServiceLogo(service: service.streamingService, size: size, cornerRadius: cornerRadius)
            .overlay {
                RoundedRectangle(cornerRadius: cornerRadius)
                    .strokeBorder(.white.opacity(rimOpacity), lineWidth: 1)
            }
    }
}
