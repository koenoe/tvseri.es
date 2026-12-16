import Core
import SwiftUI

/// Finish setting up's stage beside the card open wide (no inner box border,
/// Variant 2): the next part in miniature, each part's own view drawing its
/// ghost while the row is a placeholder.
struct SetupPreviewStage: View {
    let next: SetupPart
    let posters: [String]
    let handle: String?
    /// The stage's words (`AppSetup.preview`).
    let preview: AppSetup.Preview
    let isGhost: Bool

    var body: some View {
        switch next {
        case .services:
            SetupServicesGrid(services: preview.services, isGhost: isGhost)
        case .watching:
            SetupPosterFan(mode: .watching, posters: posters, code: preview.code, isGhost: isGhost)
        case .watched:
            SetupPosterFan(mode: .watched, posters: posters, code: preview.code, isGhost: isGhost)
        case .username:
            SetupUsernamePreview(handle: handle, preview: preview, isGhost: isGhost)
        case .history, .unknown:
            SetupHistorySync(services: preview.services, isGhost: isGhost)
        }
    }

    /// A tile's snapshot frame: the service it draws, by the server's name
    /// and logo.
    static func frameName(_ service: AppSetup.Preview.Service) -> String {
        "setup-service \(service.name) \(service.logo)"
    }
}
