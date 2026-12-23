import Core
import SwiftUI

/// An overview's lanes (the owner's six, a visitor's three), direct children
/// in the page's order: stacked in that order, and side by side at the fold
/// where the page has the room (`FoldPanesLayout`'s split). Side by side,
/// `ProfileLanes` places them so the two lanes end near each other; three
/// and three left half a page blank beside three empty blocks (owner, 23 Dec).
struct ProfileLaneColumns<Blocks: View>: View {
    let rule: ProfileLanes.Rule
    /// The placeholder has the blocks this profile had last (`ProfileLanesHint`).
    var isKnown = false
    @ViewBuilder let blocks: Blocks

    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        ProfileLanesLayout(
            split: dynamicTypeSize.isAccessibilitySize ? nil : leadingPane,
            rule: rule,
            isGhost: redaction.isGhost,
            isKnown: isKnown
        ) {
            blocks
        }
    }
}

extension View {
    /// A lane of `ProfileLaneColumns`, as wide as its column; `isEmpty`: it
    /// has only its empty line to show (`nil`: it failed, so it keeps its
    /// place). `name` names its frame for the tests.
    func profileLane(_ name: String, isEmpty: Bool?) -> some View {
        frame(maxWidth: .infinity, alignment: .leading)
            // Read whole: side by side, VoiceOver took a line of each lane in turn.
            .accessibilityElement(children: .contain)
            .recordsSnapshotFrame(name)
            .layoutValue(key: IsEmptyLane.self, value: isEmpty ?? false)
    }
}

private nonisolated struct IsEmptyLane: LayoutValueKey {
    static let defaultValue = false
}

/// Measures the blocks and places them in one pass, so the first frame is the
/// right one. The lanes are chosen once: a block that empties, fills or
/// unfolds later never sends another to the other lane.
struct ProfileLanesLayout: Layout {
    /// The fold's leading pane, `nil` to stack.
    var split: CGFloat?
    let rule: ProfileLanes.Rule
    /// The answer chooses again: a placeholder's lanes are never held.
    let isGhost: Bool
    /// A placeholder shaped by the last answer is placed as one is; without
    /// that it stands as a busy profile.
    let isKnown: Bool

    struct Cache {
        fileprivate(set) var held: ProfileLanes?
    }

    func makeCache(subviews _: Subviews) -> Cache { Cache() }

    /// Kept: the default would choose again whenever a block changes.
    func updateCache(_: inout Cache, subviews _: Subviews) {}

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Cache) -> CGSize {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
        guard let columns = columns(in: width, subviews, &cache) else {
            let sizes = subviews.map { $0.sizeThatFits(ProposedViewSize(width: width, height: nil)) }
            return CGSize(width: width ?? sizes.map(\.width).max() ?? 0, height: Self.height(sizes.map(\.height)))
        }
        let heights = columns.map { column in
            Self.height(column.blocks.map { subviews[$0].sizeThatFits(column.proposal).height })
        }
        return CGSize(width: width ?? columns.last?.maxX ?? 0, height: heights.max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache: inout Cache) {
        let columns = columns(in: bounds.width, subviews, &cache)
            ?? [Column(blocks: Array(subviews.indices), x: 0, width: bounds.width)]
        for column in columns {
            var y = bounds.minY
            for block in column.blocks {
                subviews[block].place(at: CGPoint(x: bounds.minX + column.x, y: y), anchor: .topLeading, proposal: column.proposal)
                y += subviews[block].sizeThatFits(column.proposal).height + ProfileLanes.gap
            }
        }
    }

    private struct Column {
        let blocks: [Int]
        let x: CGFloat
        let width: CGFloat

        var maxX: CGFloat { x + width }
        var proposal: ProposedViewSize { ProposedViewSize(width: width, height: nil) }
    }

    private static func height(_ blocks: [CGFloat]) -> CGFloat {
        blocks.reduce(0, +) + ProfileLanes.gap * CGFloat(max(0, blocks.count - 1))
    }

    /// The two columns in `width`, or `nil` where the blocks stack.
    private func columns(in width: CGFloat?, _ subviews: Subviews, _ cache: inout Cache) -> [Column]? {
        // Folded: opened again, the lanes are chosen by what is there then.
        if split == nil { cache.held = nil }
        let panes = FoldPanesLayout(split: split, stackSpacing: ProfileLanes.gap, minimumPaneWidth: ProfileLane.minimumWidth)
        guard let first = panes.resolvedSplit(in: width) else { return nil }
        let second = width.map { panes.trailingWidth(in: $0, split: first) } ?? ProfileLane.minimumWidth
        let lanes = lanes(first, second, subviews, &cache, holds: width != nil)
        return [
            Column(blocks: lanes.first, x: 0, width: first),
            Column(blocks: lanes.second, x: first + Spacing.foldGap, width: second),
        ]
    }

    private func lanes(_ first: CGFloat, _ second: CGFloat, _ subviews: Subviews, _ cache: inout Cache, holds: Bool) -> ProfileLanes {
        if isGhost, !isKnown { return rule.busy }
        if !isGhost, let held = cache.held { return held }
        let blocks = subviews.map { block in
            ProfileLanes.Block(
                isEmpty: block[IsEmptyLane.self],
                first: block.sizeThatFits(ProposedViewSize(width: first, height: nil)).height,
                second: block.sizeThatFits(ProposedViewSize(width: second, height: nil)).height
            )
        }
        let lanes = ProfileLanes(blocks, by: rule)
        // A probe without a width isn't the page's.
        if holds, !isGhost { cache.held = lanes }
        return lanes
    }
}
