import SwiftUI

/// A Library page's large title, drawn in the page as Discover draws its own
/// (the navigation title stays for VoiceOver and the Back button), with the
/// page's summary or active filter under it: a read-out, never a second way
/// into the filter (owner, 10 Dec: the toolbar's Filter is the one).
struct LibraryPageTitle: View {
    let title: String
    /// Nil until the page's answer lands: a ghost line holds its place, so
    /// the page below never moves down when it comes.
    var summary: String? = ""

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("library-page-title")
            if let summary {
                if !summary.isEmpty { summaryText(summary) }
            } else {
                GhostLine(.bodySm, lineHeight: 20, width: .points(120))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.page)
        .padding(.top, Spacing.s16)
    }

    /// The web's sub-page count: `text-[14px] leading-5 text-white/60`.
    private func summaryText(_ summary: String) -> some View {
        Text(summary)
            .kitFont(.bodySm, lineHeight: 20)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(0.6))
            .fixedSize(horizontal: false, vertical: true)
    }
}

extension View {
    /// The navigation title a Library page keeps for VoiceOver, the app
    /// switcher and the Back button, while the page draws its own.
    func libraryNavigationTitle(_ title: String) -> some View {
        navigationTitle(title)
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
    }
}
