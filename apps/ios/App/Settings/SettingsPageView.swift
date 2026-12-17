import Core
import SwiftUI

/// What a Settings page draws: pushed over the list (closed, held tall) or
/// beside it (open wide).
struct SettingsPageView: View {
    let page: SettingsNavigation.Page
    let identity: ProfileIdentity?
    let identityFailed: Bool
    let data: SettingsData
    let onOpenLicence: (Acknowledgement) -> Void
    let onOpen: (SettingsSection) -> Void
    let onHowItWorks: () -> Void

    var body: some View {
        switch page {
        case .section(.profile):
            ProfileSettingsView(identity: identity, identityFailed: identityFailed, services: data.services?.selected, data: data)
        case .section(.passkeys):
            PasskeysSettingsView(data: data)
        case .section(.services):
            StreamingServicesView(data: data)
        case .section(.connectedApps):
            ConnectedAppsView(data: data, onOpenServices: { onOpen(.services) }, onHowItWorks: onHowItWorks)
        case .section(.yourData):
            YourDataView(episodes: identity?.episodesCount, data: data)
        case .section(.acknowledgements):
            AcknowledgementsView(onOpen: onOpenLicence)
        case .howItWorks:
            HowItWorksView(data: data)
        case let .licence(id):
            if let item = Acknowledgement.all.first(where: { $0.id == id }) {
                LicenceView(item: item)
            }
        }
    }
}
