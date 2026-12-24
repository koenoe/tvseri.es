import Core
import SwiftUI

/// The season line: one 4 pt segment per episode, as wide as its runtime
/// (the web's `linePlan`), 2 pt apart, centred in the board's 36 pt row
/// (k-sl). Watched white, watched without a day white/45, skipped white/5,
/// next cyan/55, not aired a pink outline, the rest the track.
/// Tap toggles an aired episode's watched state (when signed in); horizontal
/// drag paints/unmarks a run; long press previews its code, title, and status.
/// A touch that is part of a page scroll does neither (`SeasonLineGesture`).
struct SeasonLine: View {
    let line: [Season.LineEpisode]
    var episodes: [EpisodeTile] = []
    var locked: Bool = false
    let onToggle: MarkEpisode
    let onPaintRun: ([EpisodeTile], Bool) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.signInActions) private var signInActions
    @State private var previewEpisode: EpisodeTile?
    @State private var toggleTick = 0
    @State private var rowWidth: CGFloat = 0
    @State private var tooltipWidth: CGFloat = 0
    @State private var paint = SeasonLineGesture.Paint()
    @State private var dragUnmark = false
    /// Off again when the system cancels the drag, which has no `onEnded`.
    @GestureState private var isDragging = false

    var episodeByNumber: [Int: EpisodeTile] {
        Dictionary(episodes.map { ($0.episodeNumber, $0) }, uniquingKeysWith: { first, _ in first })
    }

    private var dragSpan: ClosedRange<Int>? { paint.span }

    var body: some View {
        let lookup = episodeByNumber
        let signedIn = model.phase == .signedIn
        let span = dragSpan

        WeightedRow(weights: line.map(\.weight), height: 36) {
            ForEach(Array(line.enumerated()), id: \.element.episodeNumber) { index, entry in
                let tile = lookup[entry.episodeNumber]
                let inDrag = span?.contains(index) == true && entry.mark.isAired
                let isPreviewed = previewEpisode?.episodeNumber == entry.episodeNumber || inDrag
                let visualMark: EpisodeMark = if inDrag {
                    dragUnmark ? .open : .watched
                } else {
                    entry.mark
                }
                Color.clear
                    .frame(height: 36)
                    .overlay {
                        segment(visualMark)
                            .frame(height: isPreviewed ? 7 : 4)
                    }
                    .padding(.vertical, Spacing.s4)
                    .contentShape(.rect)
                    .padding(.vertical, -Spacing.s4)
                    .onTapGesture {
                        // A tap that stopped a glide, or that the page moved
                        // under, was the scroll's (owner, 12 Dec).
                        guard SeasonLineGesture.tapMarks(TouchSpot.scroll) else { return }
                        press(entry, tile: tile)
                    }
                    .onLongPressGesture(minimumDuration: 0.3, pressing: { pressing in
                        if pressing, let tile {
                            previewEpisode = tile
                        } else if !pressing, previewEpisode?.episodeNumber == entry.episodeNumber {
                            previewEpisode = nil
                        }
                    }, perform: {})
                    .accessibilityElement()
                    .accessibilityLabel(accessibilityLabel(for: entry, tile: tile))
                    .accessibilityAddTraits(entry.mark == .unaired || locked ? [] : .isButton)
                    .accessibilityAction { press(entry, tile: tile) }
            }
        }
        .frame(height: 36)
        .opacity(locked ? 0.4 : 1)
        .disabled(locked || model.isSigningIn)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { rowWidth = $0 }
        .simultaneousGesture(paintGesture(signedIn: signedIn, lookup: lookup))
        .onChange(of: isDragging) { _, isDragging in
            if !isDragging { paint = .init() }
        }
        .sensoryFeedback(.success, trigger: toggleTick)
        .sensoryFeedback(.impact(flexibility: .soft, intensity: 0.6), trigger: previewEpisode?.episodeNumber) { _, next in next != nil }
        .sensoryFeedback(.selection, trigger: paint.last) { _, next in next != nil }
        .overlay(alignment: .topLeading) {
            if let text = dragPreviewText(lookup: lookup) ?? previewEpisode.map(previewText(for:)) {
                let anchorX = activeAnchorX
                let clampedX = min(
                    max(0, anchorX - tooltipWidth / 2),
                    max(0, rowWidth - tooltipWidth)
                )
                Text(text)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .padding(.horizontal, Spacing.s12)
                    .padding(.vertical, Spacing.s4)
                    .glassEffect(.regular, in: .capsule)
                    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { tooltipWidth = $0 }
                    .offset(x: clampedX, y: -30)
                    .allowsHitTesting(false)
            }
        }
    }

    private func press(_ entry: Season.LineEpisode, tile: EpisodeTile?) {
        guard !locked, entry.mark != .unaired else { return }
        guard model.phase == .signedIn else {
            signInActions.ask()
            return
        }
        guard let tile else { return }
        toggleTick += 1
        onToggle(tile, nil)
    }

    private func paintGesture(signedIn: Bool, lookup: [Int: EpisodeTile]) -> some Gesture {
        DragGesture(minimumDistance: SeasonLineGesture.lockDistance, coordinateSpace: .local)
            .updating($isDragging) { _, isDragging, _ in isDragging = true }
            .onChanged { value in
                guard signedIn, !locked, rowWidth > 0 else { return }
                // The axis is fixed on the first points: a drag steeper than
                // a paint, or begun on a moving page, is the page's scroll
                // for good, however it turns later (owner, 12 Dec).
                guard paint.moved(from: value.startLocation, dx: value.translation.width, dy: value.translation.height, touch: TouchSpot.scroll) else { return }
                if paint.span == nil {
                    guard let startIdx = segmentIndex(at: value.startLocation.x),
                          line[startIdx].mark.isAired else { return }
                    paint.reach(startIdx)
                    dragUnmark = line[startIdx].mark.isWatched
                }
                if let currentIdx = segmentIndex(at: value.location.x) {
                    paint.reach(currentIdx)
                }
            }
            .onEnded { _ in
                defer { paint = .init() }
                guard let span = dragSpan else { return }
                let targets = line.enumerated().compactMap { index, entry -> EpisodeTile? in
                    guard span.contains(index), entry.mark.isAired else { return nil }
                    if dragUnmark ? !entry.mark.isWatched : entry.mark.isWatched { return nil }
                    return lookup[entry.episodeNumber]
                }
                guard !targets.isEmpty else { return }
                toggleTick += 1
                onPaintRun(targets, dragUnmark)
            }
    }

    private var segments: [(x: CGFloat, width: CGFloat)] {
        WeightedRow.frames(weights: line.map(\.weight), width: rowWidth)
    }

    /// The segment under `x`, half a gap past its end included; past the
    /// line's end, the last.
    private func segmentIndex(at x: CGFloat) -> Int? {
        let segments = segments
        return segments.firstIndex { x <= $0.x + $0.width + WeightedRow.gap / 2 } ?? segments.indices.last
    }

    private var activeAnchorX: CGFloat {
        let targetIndex: Int? = if let painted = paint.last {
            painted
        } else if let previewEpisode {
            line.firstIndex { $0.episodeNumber == previewEpisode.episodeNumber }
        } else {
            nil
        }
        let segments = segments
        guard let targetIndex, segments.indices.contains(targetIndex) else { return rowWidth / 2 }
        return segments[targetIndex].x + segments[targetIndex].width / 2
    }

    private func dragPreviewText(lookup: [Int: EpisodeTile]) -> String? {
        guard let span = dragSpan else { return nil }
        let aired = line.enumerated().filter { span.contains($0.offset) && $0.element.mark.isAired }.map(\.element)
        guard let first = aired.first, let last = aired.last else { return nil }
        let firstCode = lookup[first.episodeNumber]?.shortCode ?? "E\(first.episodeNumber)"
        let lastCode = lookup[last.episodeNumber]?.shortCode ?? "E\(last.episodeNumber)"
        let range = first.episodeNumber == last.episodeNumber ? firstCode : "\(firstCode)–\(lastCode)"
        let todoCount = aired.count(where: { dragUnmark ? $0.mark.isWatched : !$0.mark.isWatched })
        if todoCount == 0 {
            return "\(range) · \(dragUnmark ? "nothing to unmark" : "already watched")"
        }
        let verb = dragUnmark ? "Unmark" : "Mark"
        let word = todoCount == 1 ? "episode" : "episodes"
        return "\(verb) \(range) · \(todoCount) \(word)"
    }

    @ViewBuilder private func segment(_ mark: EpisodeMark) -> some View {
        let shape = RoundedRectangle(cornerRadius: 2)
        switch mark {
        case .watched: shape.fill(.white)
        case .undated: shape.fill(.white.opacity(0.45))
        case .skipped: shape.fill(.white.opacity(0.05))
        case .next: shape.fill(Color.cyan.opacity(0.55))
        case .unaired: shape.strokeBorder(Color.pink.opacity(0.45), lineWidth: 1)
        case .open, .unknown: shape.fill(.white.opacity(0.12))
        }
    }

    private func previewText(for tile: EpisodeTile) -> String {
        let status: String = switch tile.mark {
        case .watched: "Watched"
        case .undated: "Watched · no date"
        case .skipped: "Skipped"
        case .next: "Next up"
        case .unaired: "Not aired"
        case .open, .unknown: "Not watched"
        }
        return "\(tile.code) · \(tile.title) · \(status)"
    }

    private func accessibilityLabel(for entry: Season.LineEpisode, tile: EpisodeTile?) -> String {
        if let tile { return previewText(for: tile) }
        return "Episode \(entry.episodeNumber)"
    }
}

/// Children side by side, 2 apart, each as wide as its share of the weights
/// (the season line, and a season's bar in the season list).
struct WeightedRow: Layout {
    nonisolated static let gap = Spacing.s2

    let weights: [Double]
    let height: CGFloat

    /// Where each child stands in `width`; none when the gaps alone fill it.
    nonisolated static func frames(weights: [Double], width: CGFloat) -> [(x: CGFloat, width: CGFloat)] {
        let total = max(1e-6, weights.reduce(0) { $0 + max(0, $1) })
        let free = width - gap * CGFloat(max(0, weights.count - 1))
        guard free > 0 else { return [] }
        var x: CGFloat = 0
        return weights.map { weight in
            let share = free * CGFloat(max(0, weight) / total)
            defer { x += share + gap }
            return (x, share)
        }
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 0, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (subview, frame) in zip(subviews, Self.frames(weights: weights, width: bounds.width)) {
            subview.place(
                at: CGPoint(x: bounds.minX + frame.x, y: bounds.midY),
                anchor: .leading,
                proposal: ProposedViewSize(width: frame.width, height: height)
            )
        }
    }
}
