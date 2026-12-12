import AuthenticationServices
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
    var onToggle: MarkEpisode? = nil
    var onPaintRun: (([EpisodeTile], Bool) -> Void)? = nil
    var onOpen: ((Episode.Ref) -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var previewEpisode: EpisodeTile?
    @State private var toggleTick = 0
    @State private var rowWidth: CGFloat = 0
    @State private var tooltipWidth: CGFloat = 0
    @State private var dragStartIndex: Int?
    @State private var dragCurrentIndex: Int?
    @State private var dragUnmark = false
    @State private var paintAxis = SeasonLineGesture.Axis.undecided
    /// Where the drag deciding `paintAxis` began: a new one starts undecided,
    /// even after a drag the system cancelled without an end.
    @State private var paintStart: CGPoint?

    private var episodeByNumber: [Int: EpisodeTile] {
        Dictionary(uniqueKeysWithValues: episodes.map { ($0.episodeNumber, $0) })
    }

    private var dragSpan: ClosedRange<Int>? {
        guard let start = dragStartIndex, let end = dragCurrentIndex else { return nil }
        return min(start, end)...max(start, end)
    }

    var body: some View {
        let lookup = episodeByNumber
        let signedIn = model.phase == .signedIn
        let span = dragSpan

        WeightedRow(weights: line.map(\.weight), spacing: Spacing.s2) {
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
                        guard !locked, entry.mark != .unaired else { return }
                        if !signedIn {
                            Task { await model.signIn(with: webAuthenticationSession) }
                            return
                        }
                        guard let tile else { return }
                        if let onToggle {
                            toggleTick += 1
                            onToggle(tile, nil)
                        } else {
                            onOpen?(tile.ref)
                        }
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
                    .accessibilityAction {
                        guard !locked, entry.mark != .unaired else { return }
                        if !signedIn {
                            Task { await model.signIn(with: webAuthenticationSession) }
                            return
                        }
                        guard let tile else { return }
                        if let onToggle {
                            toggleTick += 1
                            onToggle(tile, nil)
                        } else {
                            onOpen?(tile.ref)
                        }
                    }
            }
        }
        .frame(height: 36)
        .opacity(locked ? 0.4 : 1)
        .disabled(locked || model.isSigningIn)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { rowWidth = $0 }
        .simultaneousGesture(paintGesture(signedIn: signedIn, lookup: lookup))
        .sensoryFeedback(.success, trigger: toggleTick)
        .sensoryFeedback(.impact(flexibility: .soft, intensity: 0.6), trigger: previewEpisode?.episodeNumber) { _, next in next != nil }
        .sensoryFeedback(.selection, trigger: dragCurrentIndex) { _, next in next != nil }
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

    private func paintGesture(signedIn: Bool, lookup: [Int: EpisodeTile]) -> some Gesture {
        DragGesture(minimumDistance: SeasonLineGesture.lockDistance, coordinateSpace: .local)
            .onChanged { value in
                guard signedIn, !locked, onPaintRun != nil, rowWidth > 0 else { return }
                // The axis is fixed on the first points: a drag steeper than
                // a paint, or begun on a moving page, is the page's scroll
                // for good, however it turns later (owner, 12 Dec).
                if paintStart != value.startLocation {
                    paintStart = value.startLocation
                    paintAxis = .undecided
                }
                paintAxis = SeasonLineGesture.axis(paintAxis, dx: value.translation.width, dy: value.translation.height, touch: TouchSpot.scroll)
                guard paintAxis == .paint else { return }
                if dragStartIndex == nil {
                    guard let startIdx = segmentIndex(at: value.startLocation.x),
                          line[startIdx].mark.isAired else { return }
                    dragStartIndex = startIdx
                    dragUnmark = line[startIdx].mark.isWatched
                }
                if let currentIdx = segmentIndex(at: value.location.x) {
                    dragCurrentIndex = currentIdx
                }
            }
            .onEnded { _ in
                defer {
                    dragStartIndex = nil
                    dragCurrentIndex = nil
                    paintAxis = .undecided
                    paintStart = nil
                }
                guard let span = dragSpan, let onPaintRun else { return }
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

    private func segmentIndex(at x: CGFloat) -> Int? {
        guard !line.isEmpty, rowWidth > 0 else { return nil }
        let clampedX = min(max(0, x), rowWidth)
        let total = line.reduce(0.0) { $0 + $1.weight }
        let free = rowWidth - Spacing.s2 * CGFloat(max(0, line.count - 1))
        guard total > 0, free > 0 else { return nil }
        var cursor: CGFloat = 0
        for (index, entry) in line.enumerated() {
            let width = free * CGFloat(entry.weight / total)
            if clampedX <= cursor + width + Spacing.s2 / 2 || index == line.count - 1 {
                return index
            }
            cursor += width + Spacing.s2
        }
        return line.count - 1
    }

    private var activeAnchorX: CGFloat {
        let targetIndex: Int? = if let dragCurrentIndex {
            dragCurrentIndex
        } else if let previewEpisode {
            line.firstIndex { $0.episodeNumber == previewEpisode.episodeNumber }
        } else {
            nil
        }
        guard let targetIndex, !line.isEmpty, rowWidth > 0 else { return rowWidth / 2 }
        let total = line.reduce(0.0) { $0 + $1.weight }
        let free = rowWidth - Spacing.s2 * CGFloat(max(0, line.count - 1))
        guard total > 0, free > 0 else { return rowWidth / 2 }
        var cursor: CGFloat = 0
        for (index, entry) in line.enumerated() {
            let width = free * CGFloat(entry.weight / total)
            if index == targetIndex {
                return cursor + width / 2
            }
            cursor += width + Spacing.s2
        }
        return rowWidth / 2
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

/// Children side by side, each as wide as its share of the weights.
private struct WeightedRow: Layout {
    let weights: [Double]
    let spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        CGSize(width: proposal.width ?? 0, height: proposal.height ?? 36)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let total = weights.prefix(subviews.count).reduce(0, +)
        let free = bounds.width - spacing * CGFloat(max(0, subviews.count - 1))
        guard total > 0, free > 0 else { return }
        var x = bounds.minX
        for (index, subview) in subviews.enumerated() {
            let width = free * CGFloat(weights[index] / total)
            subview.place(at: CGPoint(x: x, y: bounds.midY), anchor: .leading, proposal: ProposedViewSize(width: width, height: 36))
            x += width + spacing
        }
    }
}
