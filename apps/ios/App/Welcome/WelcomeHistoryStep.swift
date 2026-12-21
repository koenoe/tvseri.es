import Core
import SwiftUI

/// Step 5 (Bring in the rest): Settings' Connected apps in the welcome
/// (`ConnectedAppsList`, `.welcome`): passes for what's connected (what each
/// brings in shows on its pass), rows for the member's own services in Your
/// services' order, folded past the server's `shown`; Plex under Media
/// server. Read as the step shows and after each of its writes.
struct WelcomeHistoryStep: View {
    let welcome: Welcome
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                // As wide as the passes: a line less, and a first sync's Sync
                // now stands clear of the foot's fade (18 Dec: half under it)
                WelcomeStepHead(title: welcome.history.title, bodyText: welcome.history.body, closedBodyWidth: 402)
                content
                    // Closed, the passes' column is 402 (spec §2), 8 in
                    // from the steps' 24
                    .padding(.horizontal, pose == .closed && !kitWide ? Spacing.s8 : 0)
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, WelcomeLayout.footFadeRoom)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.center, for: .alignment)
        .welcomeFootClear()
        .task { await data.loadWelcomeHistory(model) }
    }

    @ViewBuilder
    private var content: some View {
        if let history = data.welcomeHistory {
            ConnectedAppsList(
                content: ConnectionsContent(history: history),
                data: data,
                reload: { await data.loadWelcomeHistory(model, joining: false) }
            )
        } else if data.welcomeHistoryFailed {
            RetryLine(message: "\(welcome.history.title) didn\u{2019}t load.") {
                await data.loadWelcomeHistory(model)
            }
        } else {
            ConnectedAppsList(content: .welcomeGhost, data: data, reload: {})
                .connectionsGhost()
        }
    }
}
