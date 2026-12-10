import Core
import SwiftUI

/// The lower band (the web's `Storyline` in `LOWER_BAND`; Show · lower page):
/// the page colour under black at 10% (`after:bg-black/10`), edge to edge
/// under the vertical bar and on past the page's foot, holding Storyline
/// with its keywords and then Information.
struct LowerBand: View {
    let series: Series

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s40) {
            if !series.description.isEmpty {
                StorylineSection(series: series)
            }
            InformationSection(series: series)
        }
        .padding(.horizontal, Spacing.page)
        .padding(.top, pose == .wide ? Spacing.s48 : Spacing.s40)
        .padding(.bottom, pose.sectionGap)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(alignment: .top) {
            // Runs past the foot so an overscroll or the home indicator's
            // inset never shows a stripe of page colour under the band.
            Color.black.opacity(0.1)
                .padding(.bottom, -Spacing.s64 * 8)
                .ignoresSafeArea(.container, edges: .horizontal)
                .accessibilityHidden(true)
        }
    }
}

/// The band's section header to its content: 16 closed and held tall
/// (Closed · Information), 24 open wide (Open wide · Information and
/// Storyline).
extension Pose {
    var bandHeadGap: CGFloat { self == .wide ? Spacing.headGap : Spacing.s16 }
}

/// Storyline: the whole description in its box, as tall as its own text
/// (`STORYLINE_BOX`, `self-start`), the keywords beside it open wide (the
/// right display, level with the box) and under it otherwise, 24 apart.
struct StorylineSection: View {
    let series: Series

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: pose.bandHeadGap) {
            SectionHeader(title: .seriesStoryline)
            FoldPanes(stackSpacing: Spacing.s24) {
                box
            } trailing: {
                KeywordChips(keywords: series.keywords)
            }
        }
    }

    private var box: some View {
        Text(series.description)
            .kitFont(.body)
            .foregroundStyle(.white.opacity(0.8))
            .fixedSize(horizontal: false, vertical: true)
            .padding(Spacing.cardPad)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white.opacity(0.035), in: .rect(cornerRadius: 12))
    }
}

/// The web's keyword chips (Guide · Components, Keyword chips): 32 tall,
/// 12 in, `caption` 500 white on white/3.5 with a 1 pt white/5 edge; 8
/// across and 12 down, each a 44 pt target. A series' keywords are words
/// only; a landing's chips (a theme, a sub-genre) open their page, the same
/// chip as a button (Discover, 9 Dec).
struct KeywordChips: View {
    struct Chip: Identifiable {
        let id: String
        let label: String
        var open: (() -> Void)?
    }

    let chips: [Chip]
    var label: LocalizedStringResource = .keywords

    init(keywords: [String]) {
        chips = keywords.enumerated().map { Chip(id: "\($0.offset)", label: $0.element) }
    }

    init(chips: [Chip], label: LocalizedStringResource) {
        self.chips = chips
        self.label = label
    }

    var body: some View {
        if !chips.isEmpty {
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s12) {
                ForEach(chips) { chip in
                    if let open = chip.open {
                        Button(action: open) { face(chip.label) }
                            .buttonStyle(.plain)
                            .contentShape(.capsule)
                    } else {
                        face(chip.label)
                    }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(label))
        }
    }

    private func face(_ text: String) -> some View {
        Text(text)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white)
            .lineLimit(1)
            .padding(.horizontal, Spacing.s12)
            .frame(height: 32)
            .background(.white.opacity(0.035), in: .capsule)
            .overlay { Capsule().strokeBorder(.white.opacity(0.05), lineWidth: 1) }
    }
}
