import Core
import SwiftUI

/// Finish setting up's stage beside the card open wide: the next part in
/// miniature, each part's own view drawing its ghost while the row is a
/// placeholder.
struct SetupPreviewStage: View {
    let setup: AppSetup

    var body: some View {
        switch setup.next {
        case .services:
            SetupServicesGrid(services: setup.preview.services)
        case .watching:
            SetupPosterFan(mode: .watching, posters: setup.posters, code: setup.preview.code)
        case .watched:
            SetupPosterFan(mode: .watched, posters: setup.posters, code: setup.preview.code)
        case .username:
            SetupUsernamePreview(handle: setup.handle, preview: setup.preview)
        case .history, .unknown:
            SetupHistorySync(services: setup.preview.services)
        }
    }

    /// A tile's snapshot frame: the service it draws, by the server's name
    /// and logo.
    static func frameName(_ service: AppSetup.Preview.Service) -> String {
        "setup-service \(service.name) \(service.logo)"
    }
}
