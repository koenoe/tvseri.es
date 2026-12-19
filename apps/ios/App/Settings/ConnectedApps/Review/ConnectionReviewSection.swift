import Core
import SwiftUI

/// To review on an opened pass: one row, its count and a chevron, that opens
/// in place. What the syncs couldn't settle, in the server's groups and
/// words, one line an entry with its reason, ten at a time. A press opens
/// an entry's own fix (its series, its episodes or the search) under it;
/// one open at a time.
struct ConnectionReviewSection: View {
    let review: ConnectionReview
    let writer: ConnectionReviewWriter
    /// The list isn't in yet: its row, with the count the card tells
    var isLoading = false

    @Environment(\.passFlight) private var flight
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var open = false
    @State private var shown = 10
    @State private var loadingMore = false
    /// The entry whose fix is open
    @State private var picked: String?
    /// Skip all's confirm, for this group
    @State private var skippingAll: ConnectionReview.Group?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if review.isEmpty {
                IconLine(.check16, size: 16, gap: 10) {
                    Text(.reviewDone).kitFont(.bodySm)
                }
                .foregroundStyle(.white.opacity(0.85))
                .frame(minHeight: 56)
                .transition(.opacity)
                .onAppear { AccessibilityNotification.Announcement(String(localized: .reviewDone)).post() }
            } else {
                Button { open.toggle() } label: { header }
                    .buttonStyle(.plain)
                    .allowsHitTesting(!isLoading)
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityValue(Text(verbatim: open ? "Expanded" : "Collapsed"))
                    .transition(.opacity)
            }
            FoldAway(shown: open && !review.isEmpty) {
                entries.padding(.bottom, Spacing.s20)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        // 56 is the whole row: the block's own 4 above and below in it
        .padding(.vertical, -Spacing.s4)
        .animation(reduceMotion ? nil : PassMotion.block, value: open)
        .animation(reduceMotion ? nil : PassMotion.block, value: picked)
        .animation(reduceMotion ? nil : PassMotion.block, value: shown)
        .animation(reduceMotion ? nil : PassMotion.block, value: review.groups)
        .confirmationDialog(
            Text(verbatim: skippingAll?.skipAll.question ?? ""),
            isPresented: Binding { skippingAll != nil } set: { if !$0 { skippingAll = nil } },
            titleVisibility: .visible,
            presenting: skippingAll
        ) { group in
            Button(role: .destructive) { writer.skipAll(group) } label: { Text(verbatim: group.skipAll.confirm) }
        }
        // Come from a pass's Review: open already
        .onChange(of: isLoading, initial: true) { _, loading in
            if !loading, flight?.takeReview(writer.service) ?? false { open = true }
        }
    }

    private var header: some View {
        HStack(spacing: 10) {
            Image(systemName: "checklist")
                .font(.system(size: 15, weight: .semibold))
                .frame(width: 18)
                .accessibilityHidden(true)
            Text(verbatim: review.title)
                .kitFont(.body, weight: .semibold)
            Spacer(minLength: 0)
            if review.shownCount > 0 {
                Text(verbatim: SyncScope.grouped(review.shownCount))
                    .kitFont(.bodySm, weight: .semibold, size: 15, lineHeight: 22)
                    .monospacedDigit()
                    .contentTransition(reduceMotion ? .identity : .numericText(value: Double(review.shownCount)))
                    .foregroundStyle(.white.opacity(0.85))
            }
            PassFoldChevron(open: open)
        }
        .foregroundStyle(.white)
        .frame(minHeight: 56)
        .contentShape(.rect)
    }

    private var entries: some View {
        let groups = review.groups(first: shown)
        let total = review.groups.reduce(0) { $0 + $1.items.count }
        return VStack(alignment: .leading, spacing: 28) {
            if let overflow = review.overflow {
                Text(verbatim: overflow)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
            }
            ForEach(groups) { group in
                // The whole group, past the entries on show
                let whole = review.groups.first { $0.id == group.id } ?? group
                ReviewGroupView(group: group, review: review, writer: writer, picked: $picked, canSkipAll: whole.items.count > 1) {
                    skippingAll = whole
                }
                .transition(.opacity)
            }
            if total > shown {
                PassShowMore(label: review.words.showNext.replacing("{n}", with: "\(min(10, total - shown))")) { shown += 10 }
            } else if review.count > 0, review.hasMore {
                PassShowMore(label: review.words.showMore, waiting: loadingMore) {
                    loadingMore = true
                    Task {
                        await writer.more()
                        shown += 10
                        loadingMore = false
                    }
                }
            }
        }
        .padding(.top, Spacing.s4)
    }
}

/// One group: its name and what it asks, Skip all with two or more, then
/// its entries on hairlines
private struct ReviewGroupView: View {
    let group: ConnectionReview.Group
    let review: ConnectionReview
    let writer: ConnectionReviewWriter
    @Binding var picked: String?
    let canSkipAll: Bool
    let onSkipAll: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(alignment: .top, spacing: Spacing.s12) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: group.name)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    Text(verbatim: group.what)
                        .kitFont(.meta, lineHeight: 18)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                if canSkipAll {
                    ReviewSkip(label: review.words.skipAll, spoken: group.skipAll.label, action: onSkipAll)
                        .padding(.vertical, -Spacing.s12)
                }
            }
            PassBlockRows {
                ForEach(group.items) { item in
                    ReviewItemView(item: item, review: review, writer: writer, picked: $picked)
                        .transition(.opacity)
                }
            }
        }
    }
}
