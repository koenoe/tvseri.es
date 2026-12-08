import Core
import SwiftUI

/// The You tab. Signed out it's the one signed-out screen with nothing up
/// top; signed in the member's page, with a gear for Settings top right (at
/// the top of the vertical bar), as the Menu board approves.
struct YouRoot: View {
    private let externalSection: Binding<YouSection>?
    private let externalPath: Binding<NavigationPath>?
    private let onOpenSettings: () -> Void
    @State private var localSection = YouSection.overview
    @State private var localPath = NavigationPath()

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility

    init(
        section: Binding<YouSection>? = nil,
        path: Binding<NavigationPath>? = nil,
        onOpenSettings: @escaping () -> Void = {}
    ) {
        self.externalSection = section
        self.externalPath = path
        self.onOpenSettings = onOpenSettings
    }

    var body: some View {
        NavigationStack(path: externalPath ?? $localPath) {
            content
                .navigationTitle(Text(.tabYou))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .toolbar {
                    if model.phase == .signedIn {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button(action: onOpenSettings) {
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
            YouScreen(section: externalSection ?? $localSection)
        } else {
            SignedOutScreen(line: .signedOutProfile)
        }
    }
}
