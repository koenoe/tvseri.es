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

/// The web's keyword chips (`ChipCloud`; Guide · Components, Keyword chips):
/// 32 tall, 12 in, `caption` 500 on white/3.5 with a 1 pt white/5 edge; 8
/// across and 12 down (8 down in a landing's cloud), each a 44 pt target. A chip that opens a page (a
/// series' keyword of a theme's set, a landing's theme or sub-genre) is
/// white; a plain one white/60, so the ones that lead somewhere stand out,
/// as the web's.
struct KeywordChips: View {
    struct Chip: Identifiable {
        let id: String
        let label: String
        var open: (() -> Void)?
        /// The landing it pushes on the stack (a series' keywords).
        var route: DiscoverRoute?
    }

    let chips: [Chip]
    var label: LocalizedStringResource = .keywords
    /// 12 down under a series' keywords; a landing's and an index's chip
    /// cloud wraps 8 down (the web's `ChipCloud`, `gap-2`).
    var lineSpacing = Spacing.s12

    /// A series' keywords: each with a landing pushes it.
    init(keywords: [LandingLink]) {
        chips = keywords.enumerated().map { index, keyword in
            Chip(id: "\(index)", label: keyword.text, route: keyword.target.flatMap(DiscoverRoute.init))
        }
    }

    init(chips: [Chip], label: LocalizedStringResource, lineSpacing: CGFloat = Spacing.s8) {
        self.chips = chips
        self.label = label
        self.lineSpacing = lineSpacing
    }

    var body: some View {
        if !chips.isEmpty {
            FlowLayout(spacing: Spacing.s8, lineSpacing: lineSpacing) {
                ForEach(chips) { chip in
                    if let route = chip.route {
                        NavigationLink(value: route) { face(chip.label, linked: true) }
                            .buttonStyle(Self.linkStyle)
                    } else if let open = chip.open {
                        Button(action: open) { face(chip.label, linked: true) }
                            .buttonStyle(Self.linkStyle)
                    } else {
                        face(chip.label, linked: false)
                    }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(label))
        }
    }

    /// A linked chip dims pressed (the web's hover); its 32 pt face reaches
    /// 6 up and down into the row gap for a 44 pt target.
    private static let linkStyle = InlineLinkStyle(top: 6, bottom: 6, side: 0)

    private func face(_ text: String, linked: Bool) -> some View {
        Text(text)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(linked ? 1 : 0.6))
            .lineLimit(1)
            .padding(.horizontal, Spacing.s12)
            .frame(height: 32)
            .background(.white.opacity(0.035), in: .capsule)
            .overlay { Capsule().strokeBorder(.white.opacity(0.05), lineWidth: 1) }
    }
}
