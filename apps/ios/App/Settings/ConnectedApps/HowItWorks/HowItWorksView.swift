import Core
import SwiftUI

/// How it works, a page over Connected apps (the web's `HowItWorksDialog`):
/// the drawing, its caption and the link to the code, every word the
/// server's. Pushed inside Settings, as a licence is over Acknowledgements.
struct HowItWorksView: View {
    let data: SettingsData

    var body: some View {
        if let page = data.connectedApps {
            content(page.howItWorks, logos: Dictionary(page.cards.map { ($0.id, $0.logo) }, uniquingKeysWith: { first, _ in first }))
        }
    }

    private func content(_ words: HowItWorks, logos: [String: String]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: words.title)
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HowItWorksDrawing(words: words, logos: logos)
                Text(verbatim: words.caption)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                if let url = URL(string: words.repo.url) {
                    Link(destination: url) {
                        HStack(spacing: Spacing.s6) {
                            Image(systemName: "chevron.left.forwardslash.chevron.right")
                                .imageScale(.small)
                                .accessibilityHidden(true)
                            Text(verbatim: words.repo.label)
                                .underline(true, color: .white.opacity(0.3))
                            GlyphIcon(glyph: .external13, size: 13)
                                .accessibilityHidden(true)
                        }
                        .kitFont(.meta, weight: .medium)
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.vertical, Spacing.s12)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}
