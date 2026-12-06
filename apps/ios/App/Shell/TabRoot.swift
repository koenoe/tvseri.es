import SwiftUI

/// A tab's root: its page name in the content (the web's display title), and
/// the Search and Account pair in the bar. Each tab fills its root in a
/// later slice.
struct TabRoot: View {
    let title: LocalizedStringResource
    @Binding var sheet: ShellSheet?
    let transitions: Namespace.ID

    var body: some View {
        NavigationStack {
            ScrollView {
                Text(title)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, Spacing.s24)
            }
            .background(Color(.ground))
            // For VoiceOver and the app switcher; the page draws its own.
            .navigationTitle(title)
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            .toolbar { RootToolbar(sheet: $sheet, transitions: transitions) }
        }
    }
}
