import Core
import SwiftUI

/// How it works in its sheet, the web's `HowItWorksDialog`. The system's own
/// in every pose: it goes through a fold as it is.
struct HowItWorksSheet: View {
    let words: HowItWorks
    let cards: [ConnectionCard]

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                HowItWorksView(words: words, cards: cards, isTitled: false)
                    // The foot is the sheet's own safe area, as deep as the sides.
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, Spacing.s8)
            }
            .sheetChrome(Text(verbatim: words.title)) { dismiss() }
        }
        .presentationDetents([.large])
        .presentationBackground(Color(.ground))
        .duoSheetPlacement()
    }
}

/// How it works: the drawing, its caption and the link to the code, every
/// word the server's. In full under the services while nothing is
/// connected, in a sheet after (`HowItWorksSheet`).
struct HowItWorksView: View {
    let words: HowItWorks
    /// Its own heading; a sheet's bar has it
    let isTitled: Bool
    /// The services' logos the drawing names, by service
    let logos: [String: String]

    @State private var width: CGFloat = 0

    init(words: HowItWorks, cards: [ConnectionCard], isTitled: Bool = true) {
        self.words = words
        self.isTitled = isTitled
        logos = Dictionary(cards.map { ($0.id, $0.logo) }, uniquingKeysWith: { first, _ in first })
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            if isTitled { SettingsPageHeader(title: words.title) }
            // One column: the words are as wide as the drawing's zones.
            VStack(alignment: .leading, spacing: Spacing.s24) {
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
                        .contentShape(Rectangle().inset(by: -Spacing.s12))
                    }
                    .buttonStyle(.plain)
                }
            }
            .frame(maxWidth: HowItWorksGeometry.isAcross(width: width) ? .infinity : HowItWorksGeometry.downMaxWidth, alignment: .leading)
            .frame(maxWidth: .infinity)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        }
    }
}
