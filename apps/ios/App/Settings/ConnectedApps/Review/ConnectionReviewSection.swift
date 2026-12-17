import Core
import SwiftUI

/// "To review" (the web's `ServiceReview`): what the syncs couldn't
/// settle, in the server's three groups and words, each item fixed or
/// skipped in place; Show more while the server holds more than the list.
struct ConnectionReviewSection: View {
    let review: ConnectionReview
    let writer: ConnectionReviewWriter

    @State private var loadingMore = false
    /// Skip all's confirm, for this group
    @State private var skippingAll: ConnectionReview.Group?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: review.title)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                if review.count > 0 {
                    Text(verbatim: review.countLine)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .contentTransition(.numericText())
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let overflow = review.overflow {
                    Text(verbatim: overflow)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            ForEach(review.groups.filter { !$0.items.isEmpty }) { group in
                ReviewGroupView(group: group, review: review, writer: writer) {
                    skippingAll = group
                }
                .transition(.opacity.combined(with: .move(edge: .top)))
            }
            if review.count > 0, review.hasMore {
                Button {
                    loadingMore = true
                    Task {
                        await writer.more()
                        loadingMore = false
                    }
                } label: { Text(verbatim: review.words.showMore) }
                    .buttonStyle(BorderedCapsule(size: .xs, leadingIcon: false))
                    .disabled(loadingMore)
            }
        }
        .animation(.snappy(duration: 0.24), value: review.groups)
        .animation(.snappy(duration: 0.24), value: review.count)
        .confirmationDialog(
            Text(verbatim: skippingAll?.skipAll.question ?? ""),
            isPresented: Binding { skippingAll != nil } set: { if !$0 { skippingAll = nil } },
            titleVisibility: .visible,
            presenting: skippingAll
        ) { group in
            Button(role: .destructive) { writer.skipAll(group.id) } label: { Text(verbatim: group.skipAll.confirm) }
        }
    }
}

/// One group (the web's `ProblemGroup`): its disclosure (chevron, name,
/// count, what it asks), Skip all with two or more, then its items
private struct ReviewGroupView: View {
    let group: ConnectionReview.Group
    let review: ConnectionReview
    let writer: ConnectionReviewWriter
    let onSkipAll: () -> Void

    @State private var open = true
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) { open.toggle() }
            } label: {
                header
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(.isHeader)
            .accessibilityValue(Text(verbatim: open ? "Expanded" : "Collapsed"))
            if group.items.count > 1 {
                Button(action: onSkipAll) { Text(verbatim: review.words.skipAll) }
                    .buttonStyle(BorderedCapsule(size: .xs, leadingIcon: false))
                    .accessibilityLabel(Text(verbatim: group.skipAll.label))
                    .padding(.horizontal, Spacing.s16)
                    .padding(.bottom, Spacing.s12)
            }
            if open {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(group.items) { item in
                        ReviewItemView(item: item, review: review, writer: writer)
                            .transition(.opacity.combined(with: .move(edge: .top)))
                    }
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s8)
                .transition(.opacity)
            }
        }
        .clipped()
        .background(.white.opacity(0.035), in: .rect(cornerRadius: 16))
        .overlay { RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.07), lineWidth: 1) }
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
            GlyphIcon(glyph: .chevronRight16, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .rotationEffect(.degrees(open ? 90 : 0))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Spacing.s4) {
                HStack(spacing: Spacing.s12) {
                    Text(verbatim: group.name)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    Spacer(minLength: 0)
                    Text(verbatim: "\(group.items.reduce(0) { $0 + $1.entries.count })")
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .contentTransition(.numericText())
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s8)
                        .frame(height: 22)
                        .background(.white.opacity(0.1), in: .capsule)
                }
                Text(verbatim: group.what)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
        .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
        .contentShape(.rect)
    }
}

/// One item (the web's `ProblemItemFrame` and its kind's controls): its
/// title and count, why, then what it asks and Skip
private struct ReviewItemView: View {
    let item: ConnectionReview.Item
    let review: ConnectionReview
    let writer: ConnectionReviewWriter

    /// Search manually opened: the series' episodes, or the search box
    @State private var searching = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s16) {
                    Text(verbatim: item.title)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(verbatim: review.itemCount(item))
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize()
                }
                Text(verbatim: item.why)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .accessibilityElement(children: .combine)
            controls
        }
        .padding(.vertical, Spacing.s16)
        .overlay(alignment: .top) { Color.white.opacity(0.06).frame(height: 1) }
        .animation(reduceMotion ? nil : .snappy(duration: 0.24), value: searching)
    }

    @ViewBuilder
    private var controls: some View {
        switch item.ask {
        case let .series(prompt, candidates):
            FlowLayout {
                Text(verbatim: prompt)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(minHeight: 34)
                ForEach(candidates) { candidate in
                    Button { writer.fix(item, pick: .series(id: candidate.id), label: candidate.toast) } label: {
                        Text(verbatim: candidate.label)
                    }
                    .buttonStyle(FilledCapsule(wide: true))
                }
                skip
            }
        case let .episode(prompt, seriesId, episodes):
            if searching {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    Text(verbatim: prompt)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                    FlowLayout {
                        ForEach(episodes) { episode in
                            Button {
                                writer.fix(item, pick: .episode(seriesId: seriesId, season: episode.seasonNumber, episode: episode.episodeNumber), label: episode.toast)
                            } label: { Text(verbatim: episode.label) }
                                .buttonStyle(FilledCapsule(wide: true))
                        }
                        skip
                    }
                }
                .transition(.opacity.combined(with: .move(edge: .top)))
            } else {
                searchOrSkip
            }
        case .search:
            if searching {
                ReviewSeriesSearch(query: item.query, words: review.words.search, skipLabel: review.words.skip) { series in
                    writer.fix(item, pick: .series(id: series.id), label: nil)
                } onSkip: {
                    writer.skip(item)
                }
                .transition(.opacity.combined(with: .move(edge: .top)))
            } else {
                searchOrSkip
            }
        case let .mark(markLabel, skipLabel, toast, pick):
            HStack(spacing: Spacing.s8) {
                Button { writer.fix(item, pick: pick, label: toast) } label: {
                    HStack(spacing: Spacing.s6) {
                        GlyphIcon(glyph: .check16, size: 14).accessibilityHidden(true)
                        Text(verbatim: review.words.markWatched)
                    }
                }
                .buttonStyle(BorderedCapsule(size: .xs))
                .accessibilityLabel(Text(verbatim: markLabel))
                skip.accessibilityLabel(Text(verbatim: skipLabel))
            }
        case .unknown:
            skip
        }
    }

    private var searchOrSkip: some View {
        HStack(spacing: Spacing.s8) {
            Button { searching = true } label: {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .search16, size: 14).accessibilityHidden(true)
                    Text(verbatim: review.words.searchManually)
                }
            }
            .buttonStyle(BorderedCapsule(size: .xs))
            skip
        }
    }

    private var skip: some View {
        Button { writer.skip(item) } label: { Text(verbatim: review.words.skip) }
            .buttonStyle(BorderedCapsule(size: .xs, leadingIcon: false))
    }
}
