import SwiftUI
import UIKit

/// A Library page's large title, drawn in the page as Discover draws its own
/// (the navigation title stays for VoiceOver and the Back button), with the
/// page's summary or active filter under it: a read-out, never a second way
/// into the filter (owner, 10 Dec: the toolbar's Filter is the one).
struct LibraryPageTitle<Details: View>: View {
    let title: String
    /// Nil until the page's answer lands: a ghost line holds its place, so
    /// the page below never moves down when it comes.
    let summary: String?
    /// The ghost line's, near the words that take its place.
    var ghostWidth: CGFloat = 120
    /// The lines under the summary: a shelf's own.
    @ViewBuilder let details: Details

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("library-page-title")
                .recordsSnapshotFrame("library-page-title")
            if let summary {
                if !summary.isEmpty { summaryText(summary) }
            } else {
                GhostLine(.bodySm, lineHeight: 20, width: .points(ghostWidth))
            }
            details
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.page)
        .libraryPageTop(.title)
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

extension LibraryPageTitle where Details == EmptyView {
    init(title: String, summary: String?) {
        self.init(title: title, summary: summary, details: { EmptyView() })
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

/// Where a Library page's first line starts (owner, 11 Dec). Under a bar
/// (closed, held tall, open wide with the sidebar away) the page starts
/// below it: the landing's first head with room under the identity pill, a
/// page's title at its own. Open wide beside the sidebar the page reaches
/// up into its bar (`libraryPageLevelWithBar`), which holds only the menu
/// button over the sidebar and the page's own actions: the landing's first
/// head is centred on the bar's circles and a
/// page's title starts where that head does, so the first line reads level
/// with the bar. The page moves once as the sidebar comes and goes, with the
/// column (alignment wins over holding still).
struct LibraryPageTop: ViewModifier {
    enum First { case head, title }

    let first: First
    @Environment(\.libraryPageLevelWithBar) private var levelWithBar
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    /// The sidebar bar's circles' centre from the page's top, under its
    /// held empty bar: the circles at 14–54, the page from 68
    /// (`openWideTheFirstLineIsLevelWithTheSidebarsBar`).
    static let barCentre: CGFloat = -34

    func body(content: Content) -> some View {
        content.padding(.top, top)
    }

    private var top: CGFloat {
        guard levelWithBar else { return first == .head ? Spacing.s32 : Spacing.s16 }
        // The first head's line box (`ProfileSectionHead`, title2), scaled
        // as its text is, centred on the circles.
        let spec = KitFont.title2.spec(wide: kitWide)
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let line = UIFontMetrics(forTextStyle: spec.textStyle.uiKit).scaledValue(for: spec.lineHeight, compatibleWith: traits)
        return Self.barCentre - line / 2
    }
}

extension View {
    /// The page's top room before its first line (`LibraryPageTop`): the
    /// landing's first head, or a page's title.
    func libraryPageTop(_ first: LibraryPageTop.First) -> some View {
        modifier(LibraryPageTop(first: first))
    }
}
