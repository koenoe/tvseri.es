import Core
import SwiftUI

/// The full synopsis from Read more (Overlays · Panels): a fitted sheet closed
/// and held tall (16 pt top, 28 pt bottom, sized snugly to its paragraphs up
/// to `.large`), and `SynopsisPanelBody` inside `SeriesWidePanels` open wide.
/// The paragraphs run in the page's readable column, at its left inset and
/// width (owner's call), so the pre-measured height is the sheet's height.
/// A person's Biography is the same sheet with its own title and text.
struct SynopsisSheet: View {
    let text: String
    let title: String
    /// Pre-measured height from the hero (`SynopsisProbe`) so the sheet rises
    /// once to its final detent with no mid-flight re-target.
    var column: SynopsisColumn? = nil
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var measuredHeight: CGFloat = 0
    /// The sheet's own frame in the window: its left edge turns the column's
    /// window inset into the sheet's, and its width keeps the column inside it.
    @State private var sheetFrame: CGRect = .zero

    init(text: String, title: String, column: SynopsisColumn? = nil, onClose: @escaping () -> Void) {
        self.text = text
        self.title = title
        self.column = column
        self.onClose = onClose
    }

    init(series: Series, column: SynopsisColumn? = nil, onClose: @escaping () -> Void) {
        self.init(text: series.description, title: String(localized: .synopsis), column: column, onClose: onClose)
    }

    /// Without a measured column (before the page has laid out), the old side padding.
    private var sidePadding: CGFloat { pose == .tall ? Spacing.s24 : Spacing.s20 }

    /// The column's inset inside the sheet.
    private var leading: CGFloat {
        column.map { max(0, $0.minX - sheetFrame.minX) } ?? sidePadding
    }

    /// The page's column width, never wider than the sheet leaves room for
    /// (a sheet narrower than the page, or one placed further right).
    private var columnWidth: CGFloat? {
        guard let column else { return nil }
        guard sheetFrame.width > 0 else { return column.width }
        return max(0, min(column.width, sheetFrame.width - leading - Spacing.s20))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                SynopsisParagraphs(text: text)
                    .frame(width: columnWidth, alignment: .leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, leading)
                    .padding(.trailing, column == nil ? sidePadding : 0)
                    .padding(.top, Self.top)
                    .padding(.bottom, Self.bottom)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measuredHeight = $0 }
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { sheetFrame = $0 }
            .navigationTitle(Text(verbatim: title))
            .toolbarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents(detents)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }

    static let top = Spacing.s16
    static let bottom = Spacing.s24 + Spacing.s4
    static let barHeight: CGFloat = 66
    /// Above this height a long synopsis overflows and benefits from expanding
    /// to `.large` on scroll; shorter synopses fit completely so they stay
    /// locked to their fitted detent with no empty growth.
    private static let expandableThreshold: CGFloat = 420

    private var detents: Set<PresentationDetent> {
        // A clamped column wraps more than the page measured: its own height counts then.
        let fitted: CGFloat? = if let column, columnWidth == column.width {
            column.height + Self.top + Self.bottom + Self.barHeight
        } else if measuredHeight > 0 {
            measuredHeight + Self.barHeight
        } else {
            nil
        }
        if let fitted {
            if fitted > Self.expandableThreshold {
                return [.height(Self.expandableThreshold), .large]
            }
            return [.height(fitted)]
        }
        return [.medium]
    }
}

/// The synopsis inside the open-wide right-pane inspector (Overlays · Panels:
/// 24 pt top, 28 pt leading, 24 pt trailing).
struct SynopsisPanelBody: View {
    let text: String

    var body: some View {
        ScrollView {
            SynopsisParagraphs(text: text)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, Spacing.s24)
                .padding(.leading, Spacing.s24 + Spacing.s4)
                .padding(.trailing, Spacing.s24)
                .padding(.bottom, Spacing.s32)
        }
        .scrollBounceBehavior(.basedOnSize)
        .scrollIndicators(.hidden)
    }
}

/// The synopsis as paragraphs in `body` white/80, 16 apart: one view for the
/// sheet and the open-wide inspector.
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
