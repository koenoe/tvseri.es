import SwiftUI

/// A Library page's large title, drawn in the page as Discover draws its own
/// (the navigation title stays for VoiceOver and the Back button), with the
/// page's summary or active filter under it.
struct LibraryPageTitle: View {
    let title: String
    var summary: String = ""
    /// An active filter's summary reopens its Filter sheet.
    var onTapSummary: (() -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            if !summary.isEmpty {
                if let onTapSummary {
                    Button(action: onTapSummary) {
                        summaryText
                            .frame(minHeight: 44, alignment: .leading)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint("Opens the filter")
                    .padding(.vertical, -Spacing.s12)
                } else {
                    summaryText
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.page)
        .padding(.top, Spacing.s16)
    }

    /// The web's sub-page count: `text-[14px] leading-5 text-white/60`.
    private var summaryText: some View {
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
