import Core
import SwiftUI
import UIKit

/// Live drag-to-paint state for one season's chip grid (`paint.ts` +
/// `usePaintGesture.ts` + `Show-history-episode.dc.html`).
struct ChipPaintRun: Equatable {
    let from: Int
    var to: Int
    let direction: ChipPaintDirection

    /// The run as a gesture lands on chip `index`. The drag and the hold
    /// recognise together: the second to start joins the run the first began,
    /// or a hold in mid-drag would start it again from the chip under it.
    static func started(_ current: Self?, at index: Int, in season: SeriesHistory.SeasonGroup, mode: HistoryEditMode) -> Self? {
        if let current { return current }
        guard season.episodes.indices.contains(index), season.episodes[index].isAired else { return nil }
        let direction: ChipPaintDirection = (mode != .upTo && season.episodes[index].isWatched) ? .unmark : .mark
        return Self(from: index, to: index, direction: direction)
    }

    /// The run dragged on to chip `index`; a chip not aired yet doesn't take it.
    func moved(to index: Int, in season: SeriesHistory.SeasonGroup) -> Self {
        guard season.episodes.indices.contains(index), season.episodes[index].isAired else { return self }
        return Self(from: from, to: index, direction: direction)
    }
}

/// The result of releasing a drag-to-paint run (`RunCommit` in `paint.ts`).
enum ChipPaintCommit {
    case paint(refs: [Episode.Ref], direction: ChipPaintDirection, rangeText: String)
    case dateRun(refs: [Episode.Ref], rangeText: String)
}

/// 5-column equal-width `MarkChip` grid with native drag-to-paint runs:
/// - **Horizontal drag** across chips (`|vx| > |vy| * 0.85`) OR **press-and-hold
///   (0.20 s) + drag** in any direction paints a consecutive run without fighting
///   the enclosing vertical `ScrollView`.
/// - **Plain vertical drag** yields straight to the `ScrollView`.
/// - **Single tap** invokes `onTap`.
/// - While painting, draws the board's white primary floating run pill
///   (`"Mark E02–E05 · 4 episodes"`) clear of the thumb.
struct ChipPaintGrid: View {
    let season: SeriesHistory.SeasonGroup
    let mode: HistoryEditMode
    let nextUp: Episode.Ref?
    let busyCodes: Set<String>
    let highlightedCodes: Set<String>
    let groundColor: Color
    let onTap: (SeriesHistory.EpisodeItem) -> Void
    let onCommit: (ChipPaintCommit) -> Void
    var onPaintingChange: ((Bool) -> Void)? = nil

    @Environment(\.pose) private var pose
    @State private var frames: [Int: CGRect] = [:]
    @State private var run: ChipPaintRun?
    @State private var hapticStep = 0

    nonisolated private static let gridSpace = "tvseries.chipPaintGrid"

    var body: some View {
        let tight = pose == .closed
        let columns = Array(repeating: GridItem(.flexible(), spacing: tight ? Spacing.s6 : Spacing.s8), count: 5)
        let activePlan = run.flatMap {
            season.paintPlan(mode: mode, from: $0.from, to: $0.to, direction: $0.direction)
        }
        let activeSpan = activePlan?.span
        let unmarking = activePlan?.direction == .unmark

        VStack(alignment: .leading, spacing: Spacing.s8) {
            ZStack(alignment: .top) {
                LazyVGrid(columns: columns, spacing: tight ? 10 : 14) {
                    ForEach(Array(season.episodes.enumerated()), id: \.element.id) { index, episode in
                        let isNext = nextUp?.seasonNumber == season.seasonNumber
                            && nextUp?.episodeNumber == episode.episodeNumber
                        let chipState = MarkChip.State.from(episode, isNextUp: isNext)
                        let busy = busyCodes.contains(episode.code)
                        let painted = activeSpan?.contains(index) == true && episode.isAired
                        let overlay: MarkChip.Overlay? = if painted {
                            unmarking ? .unrun : .run
                        } else if highlightedCodes.contains(episode.code) {
                            .run
                        } else {
                            nil
                        }

                        Button {
                            guard run == nil else { return }
                            onTap(episode)
                        } label: {
                            MarkChip(
                                label: MarkChip.episodeLabel(episode.episodeNumber),
                                state: chipState,
                                overlay: overlay,
                                groundColor: groundColor,
                                busy: busy,
                                tight: tight
                            )
                        }
                        .buttonStyle(.plain)
                        .disabled(!episode.isAired || busy)
                        .onGeometryChange(for: CGRect.self) { proxy in
                            proxy.frame(in: .named(Self.gridSpace))
                        } action: { rect in
                            frames[index] = rect
                        }
                        .accessibilityLabel("\(episode.code) \(episode.title)")
                    }
                }
                .coordinateSpace(.named(Self.gridSpace))
                .contentShape(.rect)
                .gesture(
                    ChipPaintPanGesture(
                        gridSpace: Self.gridSpace,
                        canStartAt: { point in
                            guard let idx = hitChip(at: point) else { return false }
                            return season.episodes[idx].isAired
                        },
                        onStart: { point in startRun(at: point) },
                        onMove: { point in moveRun(to: point) },
                        onEnd: { finishRun(commit: true) },
                        onCancel: { finishRun(commit: false) }
                    )
                )
                .gesture(
                    ChipPaintLongPressGesture(
                        gridSpace: Self.gridSpace,
                        canStartAt: { point in
                            guard let idx = hitChip(at: point) else { return false }
                            return season.episodes[idx].isAired
                        },
                        onStart: { point in startRun(at: point) },
                        onMove: { point in moveRun(to: point) },
                        onEnd: { finishRun(commit: true) },
                        onCancel: { finishRun(commit: false) }
                    )
                )
            }

            if let activePlan {
                HStack(spacing: Spacing.s6) {
                    Text(activePlan.previewText)
                        .kitFont(.caption, weight: .semibold)
                        .monospacedDigit()
                        .foregroundStyle(Color(.ink))
                }
                .padding(.horizontal, Spacing.s12 + Spacing.s2)
                .frame(height: 32)
                .background(.white, in: .capsule)
                .shadow(color: .black.opacity(0.4), radius: 12, y: 4)
                .transition(.opacity.combined(with: .scale(scale: 0.96)))
            }
        }
        .sensoryFeedback(.selection, trigger: hapticStep)
        .onChange(of: run != nil) { _, painting in
            onPaintingChange?(painting)
        }
        .onDisappear {
            onPaintingChange?(false)
        }
    }

    // MARK: - Paint logic (`paint.ts`)

    private func hitChip(at point: CGPoint) -> Int? {
        // Exact frame match first, then slight gap tolerance (6 pt) so dragging
        // across gutters never flickers.
        for (index, rect) in frames where rect.contains(point) {
            return index
        }
        for (index, rect) in frames where rect.insetBy(dx: -5, dy: -8).contains(point) {
            return index
        }
        return nil
    }

    private func startRun(at point: CGPoint) {
        guard let index = hitChip(at: point) else { return }
        follow(ChipPaintRun.started(run, at: index, in: season, mode: mode))
    }

    private func moveRun(to point: CGPoint) {
        guard let run, let index = hitChip(at: point) else { return }
        follow(run.moved(to: index, in: season))
    }

    private func follow(_ next: ChipPaintRun?) {
        guard next != run else { return }
        run = next
        hapticStep += 1
    }

    private func finishRun(commit: Bool) {
        guard let finished = run else { return }
        run = nil
        guard commit,
              let plan = season.paintPlan(mode: mode, from: finished.from, to: finished.to, direction: finished.direction)
        else { return }

        if mode == .date {
            guard !plan.dateRefs.isEmpty else { return }
            onCommit(.dateRun(refs: plan.dateRefs, rangeText: plan.rangeText))
            return
        }

        guard !plan.todo.isEmpty else { return }
        onCommit(.paint(refs: plan.todo, direction: plan.direction, rangeText: plan.rangeText))
    }
}

// MARK: - UIKit gesture recognizers (never fight vertical ScrollView)

/// Horizontal-start pan gesture (`|vx| > |vy| * 0.85`) that starts painting
/// immediately when swiping sideways across chips, while yielding vertical
/// drags cleanly to the enclosing `ScrollView`. Uses `CoordinateSpaceConverter`
/// so hit-testing always runs in `ChipPaintGrid`'s named coordinate space.
private struct ChipPaintPanGesture: UIGestureRecognizerRepresentable {
    let gridSpace: String
    let canStartAt: (CGPoint) -> Bool
    let onStart: (CGPoint) -> Void
    let onMove: (CGPoint) -> Void
    let onEnd: () -> Void
    let onCancel: () -> Void

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        let converter: CoordinateSpaceConverter
        var gridSpace: String
        var canStartAt: (CGPoint) -> Bool = { _ in false }

        init(converter: CoordinateSpaceConverter, gridSpace: String) {
            self.converter = converter
            self.gridSpace = gridSpace
        }

        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let pan = gestureRecognizer as? UIPanGestureRecognizer,
                  let view = pan.view
            else { return false }
            let v = pan.velocity(in: view)
            guard abs(v.x) > abs(v.y) * 0.85 else { return false }
            let startPoint = converter.location(in: .named(gridSpace))
            return canStartAt(startPoint)
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            otherGestureRecognizer is UIPanGestureRecognizer
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            otherGestureRecognizer is UILongPressGestureRecognizer
        }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        let coordinator = Coordinator(converter: converter, gridSpace: gridSpace)
        coordinator.canStartAt = canStartAt
        return coordinator
    }

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let pan = UIPanGestureRecognizer()
        pan.cancelsTouchesInView = true
        pan.delegate = context.coordinator
        return pan
    }

    func updateUIGestureRecognizer(_ recognizer: UIPanGestureRecognizer, context: Context) {
        context.coordinator.gridSpace = gridSpace
        context.coordinator.canStartAt = canStartAt
    }

    func handleUIGestureRecognizerAction(_ recognizer: UIPanGestureRecognizer, context: Context) {
        let point = context.converter.location(in: .named(gridSpace))
        switch recognizer.state {
        case .began:
            onStart(point)
        case .changed:
            onMove(point)
        case .ended:
            onEnd()
        case .cancelled, .failed:
            onCancel()
        default:
            break
        }
    }
}

/// Short press-and-hold (0.20 s) + drag in ANY direction (including across
/// multiple rows of a season) so users can paint multi-row runs without the
/// enclosing `ScrollView` stealing vertical drags.
private struct ChipPaintLongPressGesture: UIGestureRecognizerRepresentable {
    let gridSpace: String
    let canStartAt: (CGPoint) -> Bool
    let onStart: (CGPoint) -> Void
    let onMove: (CGPoint) -> Void
    let onEnd: () -> Void
    let onCancel: () -> Void

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        let converter: CoordinateSpaceConverter
        var gridSpace: String
        var canStartAt: (CGPoint) -> Bool = { _ in false }

        init(converter: CoordinateSpaceConverter, gridSpace: String) {
            self.converter = converter
            self.gridSpace = gridSpace
        }

        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            let startPoint = converter.location(in: .named(gridSpace))
            return canStartAt(startPoint)
        }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        let coordinator = Coordinator(converter: converter, gridSpace: gridSpace)
        coordinator.canStartAt = canStartAt
        return coordinator
    }

    func makeUIGestureRecognizer(context: Context) -> UILongPressGestureRecognizer {
        let press = UILongPressGestureRecognizer()
        press.minimumPressDuration = 0.20
        press.allowableMovement = 14
        press.cancelsTouchesInView = true
        press.delegate = context.coordinator
        return press
    }

    func updateUIGestureRecognizer(_ recognizer: UILongPressGestureRecognizer, context: Context) {
        context.coordinator.gridSpace = gridSpace
        context.coordinator.canStartAt = canStartAt
    }

    func handleUIGestureRecognizerAction(_ recognizer: UILongPressGestureRecognizer, context: Context) {
        let point = context.converter.location(in: .named(gridSpace))
        switch recognizer.state {
        case .began:
            onStart(point)
        case .changed:
            onMove(point)
        case .ended:
            onEnd()
        case .cancelled, .failed:
            onCancel()
        default:
            break
        }
    }
}
