import Core
import SwiftUI

/// A tab's root: its page name in the content (the web's display title), and
/// the Search and Account pair in the bar. A tab that needs an account
/// invites a signed-out viewer to sign in. Each tab fills its root in a
/// later slice.
struct TabRoot: View {
    let title: LocalizedStringResource
    /// What signing in gives on this tab; `nil` for a tab open to everyone.
    var invitation: LocalizedStringResource?
    @Binding var sheet: ShellSheet?
    let transitions: Namespace.ID

    @Environment(AppModel.self) private var model
    /// Open wide, where the fold band starts: the invitation stops short of
    /// it instead of straddling the fold.
    @State private var foldStart: CGFloat?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    Text(title)
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                    if let invitation, model.phase == .signedOut {
                        SignInInvitation(line: invitation)
                            .frame(maxWidth: paneWidth, alignment: .leading)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Spacing.page)
                .padding(.top, Spacing.s24)
            }
            .onFoldStart { foldStart = $0 }
            .background(Color(.ground))
            // For VoiceOver and the app switcher; the page draws its own.
            .navigationTitle(title)
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .toolbar { RootToolbar(sheet: $sheet, transitions: transitions) }
        }
    }

    /// The left pane's width inside the page margin, open wide.
    private var paneWidth: CGFloat {
        foldStart.map { max(0, $0 - Spacing.page) } ?? .infinity
    }
}
