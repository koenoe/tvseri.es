import Core
import SwiftUI

/// Settings' Connected apps, as the web's page: its header and lede over
/// the list (`ConnectedAppsList`), the last answer kept painting the first
/// frame, the stand-in answer's ghosts until one lands.
struct ConnectedAppsView: View {
    let data: SettingsData
    /// The card another place asked for (Home's sync note)
    var asked: String?
    /// The pass whose page this is (closed: the pass lifts and pushes it)
    var lifted: String?
    /// The idle card's How it works: a page over this one
    let onHowItWorks: () -> Void
    let onOpenPass: (String) -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            if lifted == nil {
                SettingsPageHeader(title: String(localized: .connectedApps), lede: data.connectedApps?.lede)
            }
            content
        }
        // Settings read it as it opened (its row's line), or joins that read
        .task {
            guard !data.connectedAppsFresh else { return }
            await data.loadConnectedApps(model)
        }
    }

    @ViewBuilder
    private var content: some View {
        if let page = data.connectedApps {
            ConnectedAppsList(
                content: ConnectionsContent(page: page),
                data: data,
                asked: asked,
                lifted: lifted,
                reload: { await data.loadConnectedApps(model, joining: false) },
                onHowItWorks: onHowItWorks,
                onOpenPass: onOpenPass
            )
        } else if data.connectedAppsFailed {
            RetryLine(message: "\(String(localized: .connectedApps)) didn\u{2019}t load.") {
                await data.loadConnectedApps(model)
            }
        } else {
            ConnectedAppsList(content: ConnectionsContent(page: .placeholder), data: data, reload: {}, onHowItWorks: {})
                .placeholderState()
                .allowsHitTesting(false)
        }
    }
}
