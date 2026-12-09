import Core
import SwiftUI

/// Held Tall `.sheet` host for `SeasonPanelBody` (matching `SynopsisSheet` and
/// `UpToSheet`: Liquid Glass surface, content-measured height detent up to
/// `.large`, inline centred title, and 44 pt `SheetClose`).
struct SeasonSheet: View {
    let page: SeriesPage
    let series: Series
    let selected: Int
    let onSelect: (Int) -> Void
    let onClose: () -> Void

    @State private var measuredHeight: CGFloat = 0

    static let barHeight: CGFloat = 66

    var body: some View {
        NavigationStack {
            SeasonPanelBody(
                page: page,
                series: series,
                selected: selected,
                horizontalPadding: Spacing.s24,
                onMeasureHeight: { measuredHeight = $0 },
                onSelect: { number in
                    onSelect(number)
                    onClose()
                }
            )
            .navigationTitle(Text(.seriesSeasonMenu))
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

    private var detents: Set<PresentationDetent> {
        if measuredHeight > 0 {
            return [.height(measuredHeight + Self.barHeight), .large]
        }
        return [.medium, .large]
    }
}

/// Shared body for the Liquid Glass `SeasonPanel` (`SeasonPanel.tsx` +
/// `SeasonRow.tsx`), shared by:
/// - Held Tall (`SeasonSheet`)
/// - Closed Duo (`SeriesInspector` `ClosedBottomCard(.fit)` + `CardLiquidGlassFill()`)
/// - Open Wide (`.popover` anchored right under `Season N ⌃⌄`)
struct SeasonPanelBody: View {
    let page: SeriesPage
    let series: Series
    let selected: Int
    var horizontalPadding: CGFloat = Spacing.s20
    var maxScrollHeight: CGFloat? = nil
    var onMeasureHeight: ((CGFloat) -> Void)? = nil
    let onSelect: (Int) -> Void

    @State private var query = ""

    private var hasSearch: Bool {
        series.seasons.count(where: { $0.number > 0 }) > 12
    }

    private var filteredSeasons: [Series.SeasonOption] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return series.seasons }
        return series.seasons.filter { option in
            option.name.localizedCaseInsensitiveContains(trimmed)
                || String(option.number) == trimmed
        }
    }

    var body: some View {
        let content = VStack(alignment: .leading, spacing: Spacing.s12) {
            if let nextUp = page.me?.nextUp {
                continuePill(nextUp)
            }
            if hasSearch {
                searchField
            }
            LazyVStack(alignment: .leading, spacing: Spacing.s4) {
                ForEach(filteredSeasons) { option in
                    SeasonOptionRow(
                        option: option,
                        memberState: page.me?.seasons.first { $0.number == option.number },
                        isSelected: option.number == selected
                    ) {
                        onSelect(option.number)
                    }
                }
                if filteredSeasons.isEmpty {
                    Text("No matching seasons")
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.vertical, Spacing.s16)
                        .frame(maxWidth: .infinity, alignment: .center)
                }
            }
        }
        .padding(.horizontal, horizontalPadding)
        .padding(.top, Spacing.s12)
        .padding(.bottom, Spacing.s24)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { onMeasureHeight?($0) }

        if let maxScrollHeight {
            // One scroll view, measured once (a `ViewThatFits` built the
            // content twice): hugs it when it fits, scrolls past the cap.
            CappedHeightLayout(maxHeight: maxScrollHeight) {
                ScrollView {
                    content
                }
                .scrollIndicators(.hidden)
                .scrollBounceBehavior(.basedOnSize)
            }
        } else {
            ScrollView {
                content
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
        }
    }

    private func continuePill(_ nextUp: Episode.Ref) -> some View {
        let overline = page.me?.started == true ? "CONTINUE" : "START"
        let next = page.me?.remote.next
        let still = next?.still ?? ""
        // The web's "S02E05 · Title": the title from the season when it's
        // here, else the Remote's next key when it names the same episode.
        let headline: String = if let title = page.seasons[nextUp.seasonNumber]?.episode(numbered: nextUp.episodeNumber)?.title,
                                  !title.isEmpty {
            "\(nextUp.code) · \(title)"
        } else if let meta = next?.meta, next?.episode == nextUp, meta.hasPrefix(nextUp.code) {
            meta
        } else {
            nextUp.code
        }
        let shape = RoundedRectangle(cornerRadius: 12)
        return Button {
            onSelect(nextUp.seasonNumber)
        } label: {
            HStack(spacing: Spacing.s12) {
                // The web's `ContinueRow`: a 64 × 36 still at r6.
                Picture(still, .still)
                    .frame(width: 64, height: 36)
                    .clipShape(RoundedRectangle(cornerRadius: 6))
                    .overlay {
                        RoundedRectangle(cornerRadius: 6)
                            .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                            .allowsHitTesting(false)
                    }

                VStack(alignment: .leading, spacing: Spacing.s2) {
                    Text(verbatim: overline)
                        .kitFont(.overline)
                        .foregroundStyle(Color.cyan)
                    Text(verbatim: headline)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .monospacedDigit()
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                GlyphIcon(systemName: "chevron.right", size: 16, textStyle: .subheadline, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, Spacing.s12)
            .padding(.vertical, 10)
            .frame(minHeight: 60)
            .background(Color.cyan.opacity(0.05), in: shape)
            .overlay {
                shape.strokeBorder(Color.cyan.opacity(0.20), lineWidth: 1)
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(overline.capitalized) \(headline)")
    }

    private var searchField: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(systemName: "magnifyingglass", size: 14, textStyle: .subheadline)
                .foregroundStyle(.white.opacity(0.5))
                .accessibilityHidden(true)
            TextField(
                "",
                text: $query,
                prompt: Text("Find a season").foregroundStyle(.white.opacity(0.45))
            )
            .kitFont(.bodySm)
            .foregroundStyle(.white)
            .autocorrectionDisabled()
            .textInputAutocapitalization(.never)
            if !query.isEmpty {
                Button {
                    query = ""
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 16))
                        .foregroundStyle(.white.opacity(0.5))
                        .frame(width: 44, height: 44)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.leading, Spacing.s12)
        .padding(.trailing, query.isEmpty ? Spacing.s12 : 0)
        .frame(minHeight: 44)
        .background(.white.opacity(0.08), in: .rect(cornerRadius: 12))
    }
}

private struct SeasonOptionRow: View {
    let option: Series.SeasonOption
    let memberState: SeriesMe.SeasonState?
    let isSelected: Bool
    let action: () -> Void

    var body: some View {
        let isDone = memberState?.tone == .done
        let displayState: String = {
            if let memberState, !memberState.state.isEmpty {
                return memberState.state
            }
            return option.state ?? ""
        }()
        let isPink: Bool = {
            if let memberState {
                return memberState.tone == .pink
            }
            return option.tone == "pink"
        }()

        Button(action: action) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(alignment: .center, spacing: Spacing.s12) {
                    VStack(alignment: .leading, spacing: Spacing.s2) {
                        Text(option.name)
                            .kitFont(.bodySm, weight: isSelected ? .semibold : .medium)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        if !option.sub.isEmpty {
                            Text(option.sub)
                                .kitFont(.caption)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                    }
                    Spacer(minLength: Spacing.s8)
                    HStack(spacing: Spacing.s6) {
                        if isDone {
                            HStack(spacing: Spacing.s4) {
                                Image(systemName: "eye.fill")
                                    .font(.system(size: 12, weight: .semibold))
                                Text("Watched")
                                    .kitFont(.caption, weight: .medium)
                            }
                            .foregroundStyle(.white)
                        } else if !displayState.isEmpty {
                            Text(displayState)
                                .kitFont(.caption, weight: isPink ? .semibold : .medium)
                                .monospacedDigit()
                                .foregroundStyle(isPink ? Color.pinkLight : .white.opacity(0.75))
                                .lineLimit(1)
                        }
                    }
                }
                if let segments = memberState?.segments, !segments.isEmpty {
                    SeasonMiniBar(segments: segments)
                }
            }
            .padding(.horizontal, Spacing.s12)
            .padding(.vertical, Spacing.s8 + Spacing.s2)
            .frame(minHeight: 44, alignment: .leading)
            .background(isSelected ? .white.opacity(0.1) : .clear, in: .rect(cornerRadius: 12))
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .accessibilityLabel(memberState?.label ?? option.label ?? option.name)
    }
}

/// 3 pt segmented season progress bar (`SeasonRow.tsx` segments).
private struct SeasonMiniBar: View {
    let segments: [SeriesMe.SeasonSegment]

    var body: some View {
        SeasonMiniBarLayout(weights: segments.map(\.flex), gap: Spacing.s2) {
            ForEach(Array(segments.enumerated()), id: \.offset) { _, segment in
                segmentView(segment.kind)
            }
        }
        .frame(height: 3)
        .accessibilityHidden(true)
    }

    @ViewBuilder
    private func segmentView(_ kind: SeriesMe.SeasonSegment.Kind) -> some View {
        switch kind {
        case .watched:
            Capsule().fill(.white)
        case .noDate:
            Capsule().fill(.white.opacity(0.45))
        case .next:
            Capsule().fill(Color.cyan.opacity(0.6))
        case .unaired:
            Capsule().strokeBorder(Color.pinkLight.opacity(0.75), lineWidth: 1)
        case .skipped:
            Capsule().strokeBorder(.white.opacity(0.3), style: StrokeStyle(lineWidth: 1, dash: [2, 2]))
        case .open, .unknown:
            Capsule().fill(.white.opacity(0.14))
        }
    }
}

private struct SeasonMiniBarLayout: Layout {
    let weights: [Double]
    let gap: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 0
        return CGSize(width: width, height: 3)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        guard !subviews.isEmpty else { return }
        let totalWeight = max(1e-6, weights.reduce(0, +))
        let totalGaps = gap * CGFloat(max(0, subviews.count - 1))
        let availableWidth = max(0, bounds.width - totalGaps)
        var x = bounds.minX
        for (index, subview) in subviews.enumerated() {
            let weight = index < weights.count ? max(0, weights[index]) : 0
            let segmentWidth = availableWidth * (weight / totalWeight)
            subview.place(
                at: CGPoint(x: x, y: bounds.minY),
                anchor: .topLeading,
                proposal: ProposedViewSize(width: segmentWidth, height: bounds.height)
            )
            x += segmentWidth + gap
        }
    }
}
