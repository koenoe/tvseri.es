import Core
import SwiftUI

/// The full synopsis from Read more (Overlays · Panels): a fitted sheet held
/// tall (16 pt top, 28 pt bottom, sized snugly to its paragraphs up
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
    @Environment(\.self) private var environment
    @State private var measuredHeight: CGFloat = 0
    /// Without a column (a biography), whose page measures nothing for it.
    @State private var estimate = SheetEstimate()
    /// The sheet's left edge in the window turns the column's window inset
    /// into the sheet's.
    @State private var sheetMinX: CGFloat = 0

    /// Without a measured column (before the page has laid out), the old side padding.
    private var sidePadding: CGFloat { pose == .tall ? Spacing.s24 : Spacing.s20 }

    /// The column's inset inside the sheet.
    private var leading: CGFloat {
        column.map { max(0, $0.minX - sheetMinX) } ?? sidePadding
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                paragraphs
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minX } action: { sheetMinX = $0 }
            .measuresFittedSheet($measuredHeight)
            .sheetChrome(Text(verbatim: title), onClose: onClose)
        }
        .fittedSheetDetents(
            measured: min(measuredHeight, Self.expandableThreshold),
            estimate: min(estimatedHeight, Self.expandableThreshold),
            expands: (measuredHeight > 0 ? measuredHeight : estimatedHeight) > Self.expandableThreshold,
            resizing: nil
        )
        .duoSheetPlacement()
    }

    private var paragraphs: some View {
        SynopsisParagraphs(text: text)
            // The page's column, never wider than the sheet leaves room for
            // (one narrower than the page, or placed further right).
            .frame(maxWidth: column?.width ?? .infinity, alignment: .leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.leading, leading)
            .padding(.trailing, column == nil ? sidePadding : Spacing.s20)
            .padding(.top, Self.top)
            .padding(.bottom, Self.bottom)
    }

    static let top = Spacing.s16
    static let bottom = Spacing.s24 + Spacing.s4
    /// Above this height a long synopsis overflows and benefits from expanding
    /// to `.large` on scroll; shorter synopses fit completely so they stay
    /// locked to their fitted detent with no empty growth.
    private static let expandableThreshold: CGFloat = 420

    private var estimatedHeight: CGFloat {
        column.map { $0.height + Self.top + Self.bottom + FittedSheet.barEstimate } ?? estimate.height(of: paragraphs, in: environment)
    }
}

extension SynopsisSheet {
    init(series: Series, column: SynopsisColumn? = nil, onClose: @escaping () -> Void) {
        self.init(text: series.description, title: String(localized: .synopsis), column: column, onClose: onClose)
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

/// A long text in the closed Duo's card (a synopsis, a biography): as tall as
/// it is, scrolling from `maxHeight`.
struct SynopsisCardBody: View {
    let text: String
    let maxHeight: CGFloat

    var body: some View {
        CappedScroll(maxHeight: maxHeight) {
            ClosedCardDragSurface {
                SynopsisParagraphs(text: text)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, Spacing.s20)
                    .padding(.top, Spacing.s16)
                    .padding(.bottom, Spacing.s24 + Spacing.s4)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

/// The synopsis as paragraphs in `body` white/80, 16 apart: one view for the
/// sheet and the open-wide inspector.
struct SynopsisParagraphs: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            ForEach(Array(text.paragraphs.enumerated()), id: \.offset) { _, paragraph in
                Text(paragraph)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}
