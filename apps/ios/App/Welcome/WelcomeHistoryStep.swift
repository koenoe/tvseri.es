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
    @State private var howItWorks = false

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeStepHead(title: welcome.history.title, bodyText: welcome.history.body)
                content
                    // Closed, the passes' column is 402 (spec §2), 8 in
                    // from the steps' 24
                    .padding(.horizontal, pose == .closed && !kitWide ? Spacing.s8 : 0)
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .defaultScrollAnchor(.center, for: .alignment)
        .task { await data.loadWelcomeHistory(model) }
        .sheet(isPresented: $howItWorks) {
            if let history = data.welcomeHistory {
                ScrollView {
                    HowItWorksView(words: history.howItWorks, cards: history.cards)
                        .padding(Spacing.s24)
                }
                .presentationDragIndicator(.visible)
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let history = data.welcomeHistory {
            ConnectedAppsList(
                content: ConnectionsContent(history: history),
                data: data,
                reload: { await data.loadWelcomeHistory(model, joining: false) },
                onHowItWorks: { howItWorks = true }
            )
        } else if data.welcomeHistoryFailed {
            RetryLine(message: "\(welcome.history.title) didn\u{2019}t load.") {
                await data.loadWelcomeHistory(model)
            }
        } else {
            ConnectedAppsList(content: .welcomeGhost, data: data, reload: {}, onHowItWorks: {})
                .placeholderState()
                .allowsHitTesting(false)
        }
    }
}
