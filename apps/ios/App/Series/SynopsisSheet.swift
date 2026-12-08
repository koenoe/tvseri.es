import Core
import SwiftUI

/// The full synopsis from Read more (Overlays · Panels): a fitted sheet closed
/// and held tall (20/24 pt side padding, 16 pt top, 28 pt bottom, sized snugly
/// to its paragraphs up to `.large`), and `SynopsisPanelBody` inside
/// `SeriesInspector` open wide.
struct SynopsisSheet: View {
    let series: Series
    /// Pre-measured height from the hero (`SynopsisProbe`) so the sheet rises
    /// once to its final detent with no mid-flight re-target.
    var column: SynopsisColumn? = nil
    let onClose: () -> Void

    @Environment(\.pose) private var pose
    @State private var measuredHeight: CGFloat = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                SynopsisParagraphs(text: series.description)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, pose == .tall ? Spacing.s24 : Spacing.s20)
                    .padding(.top, Self.top)
                    .padding(.bottom, Self.bottom)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { measuredHeight = $0 }
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .navigationTitle(Text(.synopsis))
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
        let fitted: CGFloat? = if let column {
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
    let series: Series

    var body: some View {
        ScrollView {
            SynopsisParagraphs(text: series.description)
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
