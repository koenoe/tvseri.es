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
        .onChange(of: model.lastMutation) { _, mutation in
            guard let mutation, mutation.seriesID == series.id,
                  case .optimistic = mutation.stage,
                  let active = resolvedEpisode.episode,
                  !savingMark else { return }
            applyEpisodeCommand(mutation.command, to: active)
        }
        .onChange(of: page?.revision ?? 0) { _, _ in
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
        .simultaneousGesture(
            DragGesture(minimumDistance: 8)
                .onChanged { value in
                    closedCardDrag?.onChanged(value.translation.height)
                }
                .onEnded { value in
                    closedCardDrag?.onEnded(value.translation.height, value.predictedEndTranslation.height)
                }
        )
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
            return (episode, false)
        }
        let screen: Screen<Episode> = model.phase == .signedIn
            ? .memberEpisode(current, of: series.id)
            : .episode(current, of: series.id)
        if let cached = model.stored(screen) {
            return (cached, false)
        }
        if let seeded = page?.seededEpisode(for: current) {
            return (seeded, true)
        }
        return (nil, true)
    }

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
                RetryLine(message: .episodeUnavailable) {
                    Task { await load(current) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .transition(.opacity)
            } else if let shown = resolved.episode {
                EpisodeDetails(
                    series: series,
                    episode: shown,
                    startWithDatePicker: startWithDatePicker && shown.ref == start && !stepped,
                    loadingExtras: resolved.loadingExtras && !failed,
                    busy: savingMark,
                    onToggleWatch: { toggleWatch(shown) },
                    onSetDate: { setDate(shown, when: $0) },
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
        let screen: Screen<Episode> = model.phase == .signedIn
            ? .memberEpisode(target, of: series.id)
            : .episode(target, of: series.id)
        if episode?.ref != target, let cached = model.stored(screen) {
            episode = cached
        }
        do {
            let fresh = try await model.load(screen)
            guard current == target else { return }
            episode = fresh
        } catch {
            if episode?.ref != target { failed = true }
        }
    }

    private func openEarlierEpisodes(before target: Episode.Ref, in page: SeriesPage) -> [Episode.Ref] {
        guard page.me?.neverAskBefore != true else { return [] }
        return page.seasons[target.seasonNumber]?.openEpisodes(before: target.episodeNumber) ?? []
    }

    private func applyEpisodeCommand(_ command: SeriesMarkCommand, to currentEpisode: Episode) {
        var copy = currentEpisode
        SeriesMutations.apply(command, to: &copy)
        self.episode = copy
    }

    private func toggleWatch(_ currentEpisode: Episode) {
        guard let page, !savingMark else { return }
        let watched = currentEpisode.mark.isWatched
        let wasSkipped = currentEpisode.mark == .skipped
        let priorWhen: MarkWhen = if currentEpisode.mark == .undated {
            .unknown
        } else {
            currentEpisode.record?.previousWhen ?? .now
        }
        let earlier = (watched || wasSkipped) ? [] : openEarlierEpisodes(before: currentEpisode.ref, in: page)
        let command: SeriesMarkCommand = watched
            ? .unmarkEpisodes([currentEpisode.ref])
            : .markEpisodes([.init(ref: currentEpisode.ref, when: .now)])
        let undoCommands: [SeriesMarkCommand] = if watched {
            [.markEpisodes([.init(ref: currentEpisode.ref, when: priorWhen)])]
        } else if wasSkipped {
            [.unmarkEpisodes([currentEpisode.ref]), .prefs(.init(skip: [currentEpisode.code]))]
        } else {
            [.unmarkEpisodes([currentEpisode.ref])]
        }
        let prior = self.episode
        applyEpisodeCommand(command, to: currentEpisode)
        savingMark = true
        Task {
            defer { savingMark = false }
            do {
                _ = try await page.apply(command)
                let undoBlock: @MainActor () async -> Void = {
                    if var active = self.episode, active.ref == currentEpisode.ref {
                        for undoCmd in undoCommands {
                            SeriesMutations.apply(undoCmd, to: &active)
                        }
                        self.episode = active
                    }
                    _ = try? await page.applyAll(undoCommands)
                    await load(currentEpisode.ref)
                }
                if !watched, !earlier.isEmpty {
                    let count = earlier.count
                    let what = MarkingCopy.episodeLabel(currentEpisode.ref, title: currentEpisode.title)
                    toast?.show(
                        MarkingCopy.markedMessage(what: what, when: "Just now"),
                        undoLabel: "Undo",
                        undo: undoBlock,
                        extraLabel: MarkingCopy.beforeTooLabel(count: count),
                        extra: {
                            let items = earlier.map { SeriesMarkCommand.EpisodeMarkItem(ref: $0, when: .now) }
                            do {
                                _ = try await page.apply(.markEpisodes(items))
                                toast?.show(
                                    MarkingCopy.markedMessage(what: MarkingCopy.beforeWhat(count: count), when: "Just now"),
                                    undoLabel: "Undo"
                                ) {
                                    _ = try? await page.apply(.unmarkEpisodes(earlier))
                                    await load(currentEpisode.ref)
                                }
                            } catch {
                                toast?.show(MarkingCopy.errorMessage, isError: true)
                            }
                        }
                    )
                } else {
                    let what = MarkingCopy.episodeLabel(currentEpisode.ref, title: currentEpisode.title)
                    let msg = watched
                        ? MarkingCopy.unmarkedMessage(what)
                        : MarkingCopy.markedMessage(what: what, when: "Just now")
                    toast?.show(msg, undoLabel: "Undo", undo: undoBlock)
                }
            } catch {
                self.episode = prior
                toast?.show(MarkingCopy.errorMessage, isError: true)
            }
        }
    }

    private func setDate(_ currentEpisode: Episode, when: MarkWhen) {
        guard let page, !savingMark else { return }
        let wasSkipped = currentEpisode.mark == .skipped
        let previousWhen: MarkWhen? = if currentEpisode.mark.isWatched {
            currentEpisode.record?.at.map { .date(Int64($0)) } ?? .unknown
        } else {
            nil
        }
        let command: SeriesMarkCommand = .markEpisodes([.init(ref: currentEpisode.ref, when: when)])
        let undoCommands: [SeriesMarkCommand] = if let previousWhen {
            [.markEpisodes([.init(ref: currentEpisode.ref, when: previousWhen)])]
        } else if wasSkipped {
            [.unmarkEpisodes([currentEpisode.ref]), .prefs(.init(skip: [currentEpisode.code]))]
        } else {
            [.unmarkEpisodes([currentEpisode.ref])]
        }
        let prior = self.episode
        let what = MarkingCopy.episodeLabel(currentEpisode.ref, title: currentEpisode.title)
        let whenText = switch when {
        case .now: "Just now"
        case .unknown: "Don’t remember"
        case .release: "Release dates"
        case let .date(ms): RelativeDate.when(Date(timeIntervalSince1970: Double(ms) / 1000), now: .now, capital: true)
        }
        applyEpisodeCommand(command, to: currentEpisode)
        savingMark = true
        Task {
            defer { savingMark = false }
            do {
                _ = try await page.apply(command)
                toast?.show(MarkingCopy.markedMessage(what: what, when: whenText), undoLabel: "Undo") {
                    if var active = self.episode, active.ref == currentEpisode.ref {
                        for undoCmd in undoCommands {
                            SeriesMutations.apply(undoCmd, to: &active)
                        }
                        self.episode = active
                    }
                    _ = try? await page.applyAll(undoCommands)
                    await load(currentEpisode.ref)
                }
            } catch {
                self.episode = prior
                toast?.show(MarkingCopy.errorMessage, isError: true)
            }
        }
    }

    private func toggleSkip(_ currentEpisode: Episode) {
        guard let page, !savingMark else { return }
        let wasSkipped = currentEpisode.mark == .skipped
        let wasWatched = currentEpisode.mark.isWatched
        let priorWhen: MarkWhen? = if wasWatched {
            currentEpisode.mark == .undated ? .unknown : (currentEpisode.record?.previousWhen ?? .now)
        } else {
            nil
        }
        var commands: [SeriesMarkCommand] = []
        var undoCommands: [SeriesMarkCommand] = []
        if wasSkipped {
            commands.append(.prefs(.init(unskip: [currentEpisode.code])))
            undoCommands.append(.prefs(.init(skip: [currentEpisode.code])))
        } else {
            if wasWatched {
                commands.append(.unmarkEpisodes([currentEpisode.ref]))
            }
            commands.append(.prefs(.init(skip: [currentEpisode.code])))
            undoCommands.append(.prefs(.init(unskip: [currentEpisode.code])))
            if let priorWhen {
                undoCommands.append(.markEpisodes([.init(ref: currentEpisode.ref, when: priorWhen)]))
            }
        }
        let prior = self.episode
        var updated = currentEpisode
        for cmd in commands {
            SeriesMutations.apply(cmd, to: &updated)
        }
        self.episode = updated
        savingMark = true
        let what = MarkingCopy.episodeLabel(currentEpisode.ref, title: currentEpisode.title)
        Task {
            defer { savingMark = false }
            do {
                _ = try await page.applyAll(commands)
                let msg = wasSkipped ? MarkingCopy.unskippedMessage(what) : MarkingCopy.skippedMessage(what)
                toast?.show(msg, undoLabel: "Undo") {
                    if let active = self.episode, active.ref == currentEpisode.ref {
                        var restored = active
                        for undoCmd in undoCommands {
                            SeriesMutations.apply(undoCmd, to: &restored)
                        }
                        self.episode = restored
                    }
                    _ = try? await page.applyAll(undoCommands)
                    await load(currentEpisode.ref)
                }
            } catch {
                self.episode = prior
                toast?.show(MarkingCopy.errorMessage, isError: true)
            }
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
