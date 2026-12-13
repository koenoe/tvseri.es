import Core
import SwiftUI

/// What a Settings page draws: pushed over the list (closed, held tall) or
/// beside it (open wide).
struct SettingsPageView: View {
    let page: SettingsNavigation.Page
    let identity: ProfileIdentity?
    let identityFailed: Bool
    let data: SettingsData
    /// Connected apps' place, kept by the shell across Settings' forms
    var connectedApps: ConnectedAppsPlace?
    let onOpenLicence: (Acknowledgement) -> Void

    var body: some View {
        switch page {
        case .section(.profile):
            ProfileSettingsView(identity: identity, identityFailed: identityFailed, services: data.services?.selected, data: data)
        case .section(.services):
            StreamingServicesView(data: data)
        case .section(.connectedApps):
            if let connectedApps {
                ConnectedAppsView(data: data, place: connectedApps)
            }
        case .section(.yourData):
            YourDataView(episodes: identity?.episodesCount, data: data)
        case .section(.acknowledgements):
            AcknowledgementsView(onOpen: onOpenLicence)
        case let .licence(id):
            if let item = Acknowledgement.all.first(where: { $0.id == id }) {
                LicenceView(item: item)
            }
        }
    }
}
