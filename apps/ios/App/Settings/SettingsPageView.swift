import Core
import SwiftUI

/// What a Settings page draws: pushed over the list (closed, held tall) or
/// beside it (open wide).
///
/// Equal while its answers are: the modal's body runs again for every
/// change to the navigation (putting the sidebar away open wide), and a
/// page that compared unequal re-evaluated every card under it in the
/// sidebar's first frame, a dropped frame on the Duo. Its actions are left
/// out of `==`: they only write the shell's navigation through its binding,
/// and the motion is read here when they run.
struct SettingsPageView: View, Equatable {
    let page: SettingsNavigation.Page
    let identity: ProfileIdentity?
    let identityFailed: Bool
    let data: SettingsData
    let onOpenLicence: (Acknowledgement) -> Void
    /// The card Connected apps opens on, asked from elsewhere
    var askedApp: String? = nil
    let onOpen: (SettingsSection) -> Void
    /// Connected apps with a card open: a Your services row's ↗
    let onOpenConnectedApp: (String) -> Void
    let onHowItWorks: () -> Void
    /// A pass's page over Connected apps
    let onOpenPass: (String) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    nonisolated static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.page == rhs.page && lhs.identity == rhs.identity && lhs.identityFailed == rhs.identityFailed
            && lhs.data === rhs.data && lhs.askedApp == rhs.askedApp
    }

    var body: some View {
        switch page {
        case .section(.profile):
            ProfileSettingsView(identity: identity, identityFailed: identityFailed, services: data.services?.selected, data: data)
        case .section(.passkeys):
            PasskeysSettingsView(data: data)
        case .section(.services):
            StreamingServicesView(
                data: data,
                onOpenCard: { card in move { onOpenConnectedApp(card) } },
                onOpenConnectedApps: { move { onOpen(.connectedApps) } }
            )
        case .section(.connectedApps):
            ConnectedAppsView(
                data: data,
                asked: askedApp,
                onHowItWorks: { move(onHowItWorks) },
                onOpenPass: { service in move { onOpenPass(service) } }
            )
        case let .pass(service):
            ConnectedAppsView(
                data: data,
                lifted: service,
                onHowItWorks: { move(onHowItWorks) },
                onOpenPass: { _ in }
            )
        case .section(.yourData):
            YourDataView(episodes: identity?.episodesCount, data: data)
        case .section(.acknowledgements):
            AcknowledgementsView(onOpen: { item in move { onOpenLicence(item) } })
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

    private func move(_ change: () -> Void) {
        SettingsMotion.move(reduceMotion: reduceMotion, change)
    }
}
