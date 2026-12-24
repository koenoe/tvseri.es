import Core
import SwiftUI
import UIKit

/// The episode modal (`episode-modal/EpisodeModal.tsx`), made native: a
/// sheet zoomed out of its tile at the large detent with a grabber, ‹ › as
/// two glass circles and Close in its bar (DESIGN.md, Sheets). Open wide it's
/// one large sheet across the open display. The still fills it under the
/// web's dims (`EpisodeBackdrop`); the words and credits are
/// `EpisodeDetails`. Its first frame is the real layout on a placeholder
/// answer, as every screen's.
struct EpisodeSheet: View {
    let series: Series
    let start: Episode.Ref
    var startWithDatePicker: Bool = false
    var page: SeriesPage? = nil
    var toast: ToastCenter? = nil
    var onStep: ((Episode.Ref) -> Void)? = nil
    var onOpenHistory: ((Int) -> Void)? = nil
    /// Provided when hosted inside our bar-clearing modal (`ClosedBottomCard` on
    /// Closed Duo, full-width bar-clearing card on Open Wide); `nil` when
    /// presented natively via `.sheet` on Held Tall.
    var onClose: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var ref: Episode.Ref?
    @State private var episode: Episode?
    @State private var failed = false
    @State private var savingMark = false
    /// `1` when stepping forward (`›`), `-1` when stepping back (`‹`), driving
    /// the web's directional `PageSlide` (±40 pt) between episodes.
    @State private var stepDirection: CGFloat = 1
    @State private var stepped = false
    /// When the shown episode was read: a write since draws on it.
    @State private var readStamp: SeriesEntry.ReadStamp?

    var body: some View {
        let resolved = resolvedEpisode
        let backdrop = EpisodeBackdrop(still: resolved.episode?.still ?? "", ink: Color(ink: series.art.backdropColor))
        Group {
            if let onClose {
                // Inside `ClosedBottomCard` / Open Wide bar-clearing modal:
                // draw the bar directly instead of nesting a second
                // NavigationStack, so scroll gestures in `CreditsRoll` pass
                // straight through.
                VStack(spacing: 0) {
                    closedBar(onClose: onClose, previous: resolved.episode?.previous, next: resolved.episode?.next)
                    content(resolved: resolved)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .background { backdrop }
            } else {
                NavigationStack {
                    content(resolved: resolved)
                        .containerBackground(.clear, for: .navigation)
                        .toolbar(removing: .title)
                        .sheetChrome()
                        .toolbar {
                            EpisodeSteps(previous: resolved.episode?.previous, next: resolved.episode?.next) { step(to: $0) }
                            SheetClose { dismiss() }
                        }
                }
                .presentationDetents([.large])
                .presentationSizing(.page)
                .presentationDragIndicator(.visible)
                // One detent, so a drag in the credits is always a scroll;
                // swiping down from the top or once at the top of credits
                // dismisses cleanly.
                .presentationContentInteraction(.scrolls)
                .presentationBackground { backdrop }
            }
        }
        .overlay {
            if let toast {
                ToastOverlay(center: toast)
            }
        }
        .task(id: current) { await load(current) }
        // An episode whose season the store doesn't hold is read again
        // once the series' writes are answered; one it holds follows its tile.
        .onChange(of: marks.pendingCommands.isEmpty) { _, settled in
            guard settled, !marks.holdsSeason(of: current) else { return }
            Task { await load(current) }
        }
        .sensoryFeedback(.selection, trigger: current)
    }

    private func handleHorizontalDragEnded(_ translationX: CGFloat, velocityX: CGFloat) {
        let active = resolvedEpisode.episode
        if (translationX < -48 || velocityX < -320), let next = active?.next {
            step(to: next)
        } else if (translationX > 48 || velocityX > 320), let previous = active?.previous {
            step(to: previous)
        }
    }

    private func step(to target: Episode.Ref) {
        let origin = resolvedEpisode.episode?.ref ?? current
        let forward = (target.seasonNumber, target.episodeNumber) >= (origin.seasonNumber, origin.episodeNumber)
        stepDirection = forward ? 1 : -1
        stepped = true
        ref = target
        onStep?(target)
    }

    private func closedBar(onClose: @escaping () -> Void, previous: Episode.Ref?, next: Episode.Ref?) -> some View {
        HStack {
            CloseCircleButton(action: onClose)
                .foregroundStyle(.white)

            Spacer(minLength: 0)

            EpisodeStepCircles(previous: previous, next: next) { step(to: $0) }
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.top, closedCardDrag != nil ? Spacing.s20 : Spacing.s16)
        .padding(.bottom, Spacing.s8)
        .contentShape(.rect)
        .closedCardHeaderDrag(closedCardDrag)
    }

    private var current: Episode.Ref { ref ?? start }

    /// Synchronously resolves the current episode on frame 0:
    /// 1. Full loaded episode matching `current`
    /// 2. Full disk-cached episode from `model.stored(...)`
    /// 3. Partial episode seeded from `page.seasons[current.seasonNumber]` (still,
    ///    title, air date, runtime, mark, record real immediately; only rating +
    ///    guest faces + credits roll ghosted until `/episodes/:ep` lands)
    private var resolvedEpisode: (episode: Episode?, loadingExtras: Bool) {
        if let episode, episode.ref == current {
            return (marks.drawn(episode, since: readStamp), false)
        }
        let screen = Screen.episode(current, of: series.id, signedIn: model.phase == .signedIn)
        if let cached = model.stored(screen) {
            return (marks.drawn(cached, since: .kept), false)
        }
        if let seeded = page?.seededEpisode(for: current) {
            return (seeded, true)
        }
        return (nil, true)
    }

    /// The series in the store: every write to it draws on this episode.
    private var marks: SeriesEntry { model.seriesStore.entry(series.id) }

    @ViewBuilder private func content(resolved: (episode: Episode?, loadingExtras: Bool)) -> some View {
        let slideTransition: AnyTransition = if stepped && !reduceMotion {
            .asymmetric(
                insertion: AnyTransition(EpisodeSlideTransition(offset: stepDirection * 40)),
                removal: AnyTransition(EpisodeSlideTransition(offset: -stepDirection * 40))
            )
        } else {
            .opacity
        }

        ZStack {
            if failed && resolved.episode == nil {
                RetryLine(message: .episodeUnavailable, look: .row) {
                    await load(current)
                }
                .padding(.horizontal, Spacing.s20)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .transition(.opacity)
            } else if let shown = resolved.episode {
                EpisodeDetails(
                    series: series,
                    episode: shown,
                    startWithDatePicker: startWithDatePicker && shown.ref == start && !stepped,
                    loadingExtras: resolved.loadingExtras && !failed,
                    // The season's facts drawn, the episode's own read failed.
                    extrasFailed: failed,
                    busy: savingMark,
                    onToggleWatch: { toggleWatch(shown) },
                    onSetDate: { setDate(shown, pick: $0) },
                    onToggleSkip: { toggleSkip(shown) },
                    onSeeHistory: {
                        if let onOpenHistory {
                            onOpenHistory(shown.seasonNumber)
                        } else if let onClose {
                            onClose()
                        } else {
                            dismiss()
                        }
                    }
                )
                // A step starts the new episode's credits from the top and
                // runs the directional slide transition (web `PageSlide`).
                .id(shown.ref)
                .transition(slideTransition)
            } else {
                EpisodeDetails(series: series, episode: .placeholder)
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(.rect)
        .gesture(
            EpisodeHorizontalSwipe(onEnded: handleHorizontalDragEnded)
        )
        .animation(
            stepped && !reduceMotion
                ? .timingCurve(0.22, 1, 0.36, 1, duration: 0.28)
                : .easeOut(duration: 0.2),
            value: resolved.episode?.ref
        )
    }

    private func load(_ target: Episode.Ref) async {
        failed = false
        let screen = Screen.episode(target, of: series.id, signedIn: model.phase == .signedIn)
        if episode?.ref != target, let cached = model.stored(screen) {
            episode = cached
            readStamp = .kept
        }
        // ‹ and › read their episode in the step's first frame: read in now.
        async let steps: Void = restoreSteps(around: resolvedEpisode.episode)
        do throws(LoadError) {
            // A write made while the read is out may not be in it.
            let stamp = marks.readStamp
            let fresh = try await model.load(screen)
            if current == target {
                episode = fresh
                readStamp = stamp
                failed = false
            }
        } catch {
            if Self.failed(error, reading: target, current: current, shown: episode?.ref) { failed = true }
        }
        await steps
    }

    /// Whether a read that threw leaves the sheet without its episode: not
    /// one called off, nor one for an episode stepped away from since.
    static func failed(_ error: LoadError, reading target: Episode.Ref, current: Episode.Ref, shown: Episode.Ref?) -> Bool {
        !error.isCancellation && target == current && shown != target
    }

    /// The kept copies of the episodes either side, into memory off the
    /// main thread, so a step's first frame finds them there.
    private func restoreSteps(around shown: Episode?) async {
        let signedIn = model.phase == .signedIn
        for ref in [shown?.previous, shown?.next].compactMap(\.self) {
            _ = await model.restore(Screen.episode(ref, of: series.id, signedIn: signedIn))
        }
    }


    /// The record row's eye, through the press gate: a double-tap marks
    /// once, however fast the first write lands.
    private func toggleWatch(_ currentEpisode: Episode) {
        guard let page else { return }
        PressGate.shared.press(.episode(series: series.id, currentEpisode.ref), TouchSpot.info) {
            pressEpisode(MarkPlan.toggle(
                currentEpisode.state(),
                openBefore: page.seasons[currentEpisode.seasonNumber]?.openEpisodes(before: currentEpisode.episodeNumber) ?? [],
                neverAskBefore: page.me?.neverAskBefore == true
            ))
        }
    }

    private func setDate(_ currentEpisode: Episode, pick: DatePick) {
        pressEpisode(MarkPlan.date([currentEpisode.ref], when: pick.when, choice: pick.choice))
    }

    private func toggleSkip(_ currentEpisode: Episode) {
        pressEpisode(MarkPlan.toggleSkip(currentEpisode.state()))
    }

    /// The store draws the press on the open episode at once, and its Undo
    /// or failure the same way.
    @discardableResult
    private func pressEpisode(_ plan: MarkPlan) -> Task<Void, Never>? {
        guard let page, !savingMark else { return nil }
        savingMark = true
        return Task {
            defer { savingMark = false }
            await page.press(plan, toast: toast)
        }
    }
}

/// Directional horizontal slide + opacity fade matching web's `PAGE_SLIDE`
/// (`±40 pt`, `0.28 s` ease-out) when stepping between episodes with `‹ ›`.
private struct EpisodeSlideTransition: Transition {
    let offset: CGFloat

    func body(content: Content, phase: TransitionPhase) -> some View {
        content
            .offset(x: phase.isIdentity ? 0 : offset)
            .opacity(phase.isIdentity ? 1 : 0)
    }
}

/// UIKit horizontal pan gesture (`UIGestureRecognizerRepresentable`) that only
/// begins on predominantly horizontal drags (`|vx| > |vy| * 1.2`), so vertical
/// `CreditsRoll` scrolling and downward sheet dismissal stay untouched while
/// left/right swipes work reliably everywhere across Closed, Held Tall, and
/// Open Wide episode modals.
private struct EpisodeHorizontalSwipe: UIGestureRecognizerRepresentable {
    let onEnded: (CGFloat, CGFloat) -> Void

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let pan = gestureRecognizer as? UIPanGestureRecognizer else { return false }
            let v = pan.velocity(in: pan.view)
            return abs(v.x) > abs(v.y) * 1.2
        }

        func gestureRecognizer(
            _ gestureRecognizer: UIGestureRecognizer,
            shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer
        ) -> Bool {
            // Once horizontal swipe begins, prevent nested vertical scroll views
            // from hijacking the horizontal swipe.
            otherGestureRecognizer is UIPanGestureRecognizer
        }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordinator {
        Coordinator()
    }

    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let pan = UIPanGestureRecognizer()
        pan.delegate = context.coordinator
        pan.cancelsTouchesInView = false
        return pan
    }

    func updateUIGestureRecognizer(_ recognizer: UIPanGestureRecognizer, context: Context) {}

    func handleUIGestureRecognizerAction(_ recognizer: UIPanGestureRecognizer, context: Context) {
        guard recognizer.state == .ended else { return }
        let tx = recognizer.translation(in: recognizer.view).x
        let vx = recognizer.velocity(in: recognizer.view).x
        onEnded(tx, vx)
    }
}
