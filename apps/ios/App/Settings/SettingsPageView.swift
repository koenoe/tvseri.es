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
    /// The card Connected apps opens on, asked from elsewhere
    var askedApp: String? = nil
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
            ConnectedAppsView(data: data, asked: askedApp, onOpenServices: { onOpen(.services) }, onHowItWorks: onHowItWorks)
        case .section(.yourData):
            YourDataView(episodes: identity?.episodesCount, data: data)
        case .section(.acknowledgements):
            AcknowledgementsView(onOpen: onOpenLicence)
        case .howItWorks:
            if let page = data.connectedApps {
                HowItWorksView(words: page.howItWorks, cards: page.cards)
            }
        case let .licence(id):
            if let item = Acknowledgement.all.first(where: { $0.id == id }) {
                LicenceView(item: item)
            }
        }
    }
}
