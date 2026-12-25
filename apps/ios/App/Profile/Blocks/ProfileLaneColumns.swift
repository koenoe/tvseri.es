import Core
import SwiftUI

/// An overview's lanes (the owner's six, a visitor's three), direct children
/// in the page's order: one stack, and side by side at the fold where the page
/// has the room (`FoldPanesLayout`'s split), where `ProfileLanes` places them
/// so the two lanes end near each other. In both the empty blocks go under the
/// others: three and three left half a page blank beside three empty ones
/// (owner, 23 Dec), and stacked they stood over what there was to see (25 Dec).
struct ProfileLaneColumns<Blocks: View>: View {
    let rule: ProfileLanes.Rule
    /// The placeholder has the blocks this profile had last (`ProfileLanesHint`).
    var isKnown = false
    /// The page's openings (`ProfileSession.overviewOpenings`).
    var openings = 0
    @ViewBuilder let blocks: Blocks

    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        ProfileLanesLayout(
            split: dynamicTypeSize.isAccessibilitySize ? nil : leadingPane,
            rule: rule,
            isGhost: redaction.isGhost,
            isKnown: isKnown,
            visit: openings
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
/// right one. The places are held through a visit: a block that empties, fills
/// or unfolds under a finger moves no other. The next visit chooses again if
/// other blocks are empty by then.
struct ProfileLanesLayout: Layout {
    /// The fold's leading pane, `nil` to stack.
    var split: CGFloat?
    let rule: ProfileLanes.Rule
    /// The answer chooses again: a placeholder's lanes are never held.
    let isGhost: Bool
    /// A placeholder shaped by the last answer is placed as one is; without
    /// that it stands as a busy profile.
    let isKnown: Bool
    let visit: Int

    struct Cache {
        fileprivate var lanes: Held<ProfileLanes>?
        fileprivate var stack: Held<[Int]>?
    }

    fileprivate struct Held<Place> {
        let place: Place
        /// Which blocks were empty when it was chosen.
        let isEmpty: [Bool]
        var visit: Int
    }

    func makeCache(subviews _: Subviews) -> Cache { Cache() }

    /// Kept: the default would choose again whenever a block changes.
    func updateCache(_: inout Cache, subviews _: Subviews) {}

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Cache) -> CGSize {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
        guard let columns = sideBySide(in: width, subviews, &cache) else {
            let sizes = subviews.map { $0.sizeThatFits(ProposedViewSize(width: width, height: nil)) }
            return CGSize(width: width ?? sizes.map(\.width).max() ?? 0, height: Self.height(sizes.map(\.height)))
        }
        let heights = columns.map { column in
            Self.height(column.blocks.map { subviews[$0].sizeThatFits(column.proposal).height })
        }
        return CGSize(width: width ?? columns.last?.maxX ?? 0, height: heights.max() ?? 0)
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache: inout Cache) {
        let columns = sideBySide(in: bounds.width, subviews, &cache)
            ?? [Column(blocks: stack(subviews, &cache), x: 0, width: bounds.width)]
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
    private func sideBySide(in width: CGFloat?, _ subviews: Subviews, _ cache: inout Cache) -> [Column]? {
        // Folded: opened again, the lanes are chosen by what is there then.
        if split == nil { cache.lanes = nil }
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
        // A probe without a width isn't the page's.
        if holds { cache.stack = nil }
        return place(&cache.lanes, subviews, holds: holds) { isEmpty in
            let blocks = zip(subviews, isEmpty).map { block, isEmpty in
                ProfileLanes.Block(
                    isEmpty: isEmpty,
                    first: block.sizeThatFits(ProposedViewSize(width: first, height: nil)).height,
                    second: block.sizeThatFits(ProposedViewSize(width: second, height: nil)).height
                )
            }
            return ProfileLanes(blocks, by: rule)
        }
    }

    private func stack(_ subviews: Subviews, _ cache: inout Cache) -> [Int] {
        place(&cache.stack, subviews, holds: true) { ProfileLanes.stack(isEmpty: $0) }
    }

    /// The place this visit holds, or the one its blocks ask for now.
    private func place<Place>(_ held: inout Held<Place>?, _ subviews: Subviews, holds: Bool, choose: ([Bool]) -> Place) -> Place {
        let isEmpty = subviews.map { $0[IsEmptyLane.self] }
        guard !isGhost else { return choose(isEmpty) }
        if var kept = held, kept.visit == visit || kept.isEmpty == isEmpty {
            kept.visit = visit
            held = kept
            return kept.place
        }
        let chosen = choose(isEmpty)
        if holds { held = Held(place: chosen, isEmpty: isEmpty, visit: visit) }
        return chosen
    }
}
