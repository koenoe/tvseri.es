import Core
import SwiftUI

/// The whole description, from Read more (the web's `TextSheet`; Overlays ·
/// Panels): titled Synopsis (with the series' name under it open wide),
/// Close only, its paragraphs in `body` white/80, 16 apart, 16 under the
/// bar's rule (the web's `PanelSheet`); the web's 32 pt foot is the sheet's
/// own bottom inset (the home indicator's 34), which the system adds below
/// a detent's height. The text runs
/// in the page's own column, from the page margin to where the page's text
/// ends, never wider than the system's readable width (`SynopsisColumn`),
/// and the sheet is as tall as that text from its first frame, up to
/// .large: the page measured it before Read more was tapped, so the sheet
/// rises once from the bottom edge, with no second height.
struct SynopsisSheet: View {
    let series: Series
    /// The page's measure of the text; `nil` until the hero has drawn.
    let column: SynopsisColumn?
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    /// Where the sheet's content starts in the window, to put the text on
    /// the page margin.
    @State private var sheetMinX: CGFloat?
    /// The text's own height, when the page had no measure for it.
    @State private var measured: CGFloat = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                SynopsisParagraphs(text: series.description)
                    .frame(maxWidth: column?.width ?? .infinity, alignment: .leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, leading)
                    .padding(.trailing, Spacing.s20)
                    .padding(.top, Self.top)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measured = $0 }
            }
            .scrollBounceBehavior(.basedOnSize)
            .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minX } action: { sheetMinX = $0 }
            .overlay(alignment: .top) {
                Rectangle().fill(.white.opacity(0.08)).frame(height: 0.5)
            }
            .navigationTitle(Text(.synopsis))
            .navigationSubtitle(pose == .wide ? series.title : "")
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents(height > 0 ? [.height(height)] : [.medium])
        .presentationDragIndicator(.visible)
    }

    /// The web's `PanelSheet`: 16 under the header's rule.
    static let top = Spacing.s16
    /// The grabber and the inline bar above the text (the board's k-navbar
    /// at 56 under the grabber's 10).
    static let barHeight: CGFloat = 66

    /// The page's measure when it has one, so the first frame is the last;
    /// else the sheet's own (one more height once it's laid out).
    private var height: CGFloat {
        if let column { return column.height + Self.top + Self.barHeight }
        return measured > 0 ? measured + Self.barHeight : 0
    }

    /// The page margin in the sheet's space; 20 until the sheet is placed or
    /// without the page's measure.
    private var leading: CGFloat {
        guard let column, let sheetMinX else { return Spacing.s20 }
        return max(Spacing.s16, column.minX - sheetMinX)
    }
}

/// The synopsis as paragraphs in `body` white/80, 16 apart: one view for
/// the sheet and the page's measure, so the two can't disagree.
struct SynopsisParagraphs: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            ForEach(Array(paragraphs.enumerated()), id: \.offset) { _, paragraph in
                Text(paragraph)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    /// TMDB's prose as paragraphs (the web's `paragraphs`): blank lines and
    /// single breaks both start one.
    private var paragraphs: [String] {
        text.split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }
}
