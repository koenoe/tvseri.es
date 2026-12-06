import Core
import SwiftUI

/// The You tab. Signed out it's the one signed-out screen with nothing up
/// top; signed in the member's page, with a gear for Settings top right (at
/// the top of the vertical bar), as the Menu board approves.
struct YouRoot: View {
    @Binding var sheet: ShellSheet?

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var pose = Pose.closed

    var body: some View {
        NavigationStack {
            content
                .onWindowSize { pose = Pose($0) }
                .environment(\.pose, pose)
                .navigationTitle(Text(.tabYou))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .toolbar {
                    if model.phase == .signedIn {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button { sheet = .settings } label: {
                                Label(.settings, glyph: .settings22, bold: legibility == .bold)
                            }
                        }
                    }
                }
                .seriesNavigation()
        }
    }

    @ViewBuilder private var content: some View {
        if model.phase == .signedIn {
            YouScreen()
        } else {
            SignedOutScreen(line: .signedOutProfile)
        }
    }
}
