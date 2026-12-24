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
    case paint(refs: [Episode.Ref], direction: ChipPaintDirection)
    case dateRun(refs: [Episode.Ref], rangeText: String)
}

nonisolated private let chipGridSpace = "tvseries.chipPaintGrid"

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

    var body: some View {
        let tight = pose == .closed
        let columns = Array(repeating: GridItem(.flexible(), spacing: tight ? Spacing.s6 : Spacing.s8), count: 5)
        let activePlan = run.flatMap {
            season.paintPlan(mode: mode, from: $0.from, to: $0.to, direction: $0.direction)
        }
        let activeSpan = activePlan?.span
        let unmarking = activePlan?.direction == .unmark

        VStack(alignment: .leading, spacing: Spacing.s8) {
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
                        proxy.frame(in: .named(chipGridSpace))
                    } action: { rect in
                        frames[index] = rect
                    }
                    .accessibilityLabel("\(episode.code) \(episode.title)")
                }
            }
            .coordinateSpace(.named(chipGridSpace))
            .contentShape(.rect)
            .gesture(paintGesture { UIPanGestureRecognizer() })
            .gesture(paintGesture {
                let press = UILongPressGestureRecognizer()
                press.minimumPressDuration = 0.20
                press.allowableMovement = 14
                return press
            })

            if let activePlan {
                Text(activePlan.previewText)
                    .kitFont(.caption, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(Color(.ink))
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

    private func paintGesture<Recognizer: UIGestureRecognizer>(
        _ make: @escaping () -> Recognizer
    ) -> ChipPaintGesture<Recognizer> {
        ChipPaintGesture(
            make: make,
            canStartAt: { point in
                guard let index = hitChip(at: point) else { return false }
                return season.episodes[index].isAired
            },
            onStart: startRun,
            onMove: moveRun,
            onEnd: finishRun
        )
    }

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
        onCommit(.paint(refs: plan.todo, direction: plan.direction))
    }
}

// MARK: - UIKit gesture recognizers (never fight vertical ScrollView)

/// One of the grid's two ways to start painting: a sideways pan, or a short
/// press-and-hold (0.20 s) and then a drag in any direction, so a run over
/// several rows doesn't scroll the page. Uses `CoordinateSpaceConverter` so
/// hit-testing always runs in the grid's own space.
private struct ChipPaintGesture<Recognizer: UIGestureRecognizer>: UIGestureRecognizerRepresentable {
    let make: () -> Recognizer
    let canStartAt: (CGPoint) -> Bool
    let onStart: (CGPoint) -> Void
    let onMove: (CGPoint) -> Void
    let onEnd: (_ commit: Bool) -> Void

    func makeCoordinator(converter: CoordinateSpaceConverter) -> ChipPaintCoordinator {
        ChipPaintCoordinator(converter: converter, canStartAt: canStartAt)
    }

    func makeUIGestureRecognizer(context: Context) -> Recognizer {
        let recognizer = make()
        recognizer.cancelsTouchesInView = true
        recognizer.delegate = context.coordinator
        return recognizer
    }

    func updateUIGestureRecognizer(_ recognizer: Recognizer, context: Context) {
        context.coordinator.canStartAt = canStartAt
    }

    func handleUIGestureRecognizerAction(_ recognizer: Recognizer, context: Context) {
        let point = context.converter.location(in: .named(chipGridSpace))
        switch recognizer.state {
        case .began:
            onStart(point)
        case .changed:
            onMove(point)
        case .ended:
            onEnd(true)
        case .cancelled, .failed:
            onEnd(false)
        default:
            break
        }
    }
}

/// Lets a gesture begin only on an aired chip, and the pan only sideways
/// (`|vx| > |vy| * 0.85`), so a vertical drag stays the page's.
private final class ChipPaintCoordinator: NSObject, UIGestureRecognizerDelegate {
    private let converter: UIGestureRecognizerRepresentableCoordinateSpaceConverter
    var canStartAt: (CGPoint) -> Bool

    init(converter: UIGestureRecognizerRepresentableCoordinateSpaceConverter, canStartAt: @escaping (CGPoint) -> Bool) {
        self.converter = converter
        self.canStartAt = canStartAt
    }

    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        if let pan = gestureRecognizer as? UIPanGestureRecognizer {
            let v = pan.velocity(in: pan.view)
            guard abs(v.x) > abs(v.y) * 0.85 else { return false }
        }
        return canStartAt(converter.location(in: .named(chipGridSpace)))
    }

    /// The page's scrolling waits for the sideways pan to fail.
    func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer,
        shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer
    ) -> Bool {
        gestureRecognizer is UIPanGestureRecognizer && otherGestureRecognizer is UIPanGestureRecognizer
    }

    func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer,
        shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
    ) -> Bool {
        gestureRecognizer is UIPanGestureRecognizer && otherGestureRecognizer is UILongPressGestureRecognizer
    }
}
