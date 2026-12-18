import Core
import SwiftUI

/// Settings' Connected apps, as the web's page: its header and lede over
/// the list (`ConnectedAppsList`), the last answer kept painting the first
/// frame, the stand-in answer's ghosts until one lands. Back from the
/// background the answer is read again, the kept one on screen meanwhile.
struct ConnectedAppsView: View {
    let data: SettingsData
    /// The card another place asked for (Home's sync note)
    var asked: String?
    /// The idle card's How it works: a page over this one
    let onHowItWorks: () -> Void
    let onOpenPass: (String) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scenePhase
    @State private var wasBackgrounded = false

    private var ghost: ConnectedApps { .placeholder(passes: ConnectedApps.likelyPasses(data.servicesSync)) }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .connectedApps), lede: data.connectedApps?.lede ?? ghost.lede)
                .modifier(PassGivesWay())
            content
        }
        // Settings read it as it opened (its row's line), or joins that read
        .task {
            guard !data.connectedAppsFresh else { return }
            await data.loadConnectedApps(model)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background {
                wasBackgrounded = true
            } else if phase == .active, wasBackgrounded {
                wasBackgrounded = false
                Task { await data.loadConnectedApps(model) }
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let page = data.connectedApps {
            ConnectedAppsList(
                content: ConnectionsContent(page: page),
                data: data,
                asked: asked,
                // Only what it reads: the bar's Sync now holds it
                reload: { [data, model] in await data.loadConnectedApps(model, joining: false) },
                onHowItWorks: onHowItWorks,
                onOpenPass: onOpenPass
            )
        } else if data.connectedAppsFailed {
            RetryLine(message: "\(String(localized: .connectedApps)) didn\u{2019}t load.") {
                await data.loadConnectedApps(model)
            }
        } else {
            ConnectedAppsList(content: ConnectionsContent(page: ghost), data: data, reload: {})
                .connectionsGhost()
        }
    }
}
