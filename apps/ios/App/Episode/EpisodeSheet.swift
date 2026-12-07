import Core
import SwiftUI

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
    var page: SeriesPage? = nil
    var toast: ToastCenter? = nil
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
    /// Subtle live horizontal drag feedback when swiping between episodes.
    @State private var swipeX: CGFloat = 0
    @State private var swipingHorizontal = false

    var body: some View {
        let backdrop = EpisodeBackdrop(still: episode?.still ?? "", ink: Color(ink: series.art.backdropColor))
        Group {
            if let onClose {
                // Inside `ClosedBottomCard` / Open Wide bar-clearing modal:
                // draw the bar directly instead of nesting a second
                // NavigationStack, so scroll gestures in `CreditsRoll` pass
                // straight through.
                VStack(spacing: 0) {
                    closedBar(onClose: onClose)
                    content
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .background { backdrop }
            } else {
                NavigationStack {
                    content
                        .containerBackground(.clear, for: .navigation)
                        .toolbar(removing: .title)
                        .sheetChrome()
                        .toolbar {
                            EpisodeSteps(previous: episode?.previous, next: episode?.next) { step(to: $0) }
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
        .task(id: current) { await load(current) }
        .onChange(of: page?.revision ?? 0) { _, _ in
            Task { await load(current) }
        }
        .sensoryFeedback(.selection, trigger: current)
    }

    /// Horizontal-only swipe left/right to step to the next or previous episode
    /// without interfering with vertical `CreditsRoll` scrolling or downward
    /// sheet dismissal.
    private var horizontalStepGesture: some Gesture {
        DragGesture(minimumDistance: 20)
            .onChanged { value in
                let dx = value.translation.width
                let dy = abs(value.translation.height)
                if !swipingHorizontal {
                    guard abs(dx) > 24, abs(dx) > dy * 1.6 else { return }
                    swipingHorizontal = true
                }
                let hasTarget = dx < 0 ? episode?.next != nil : episode?.previous != nil
                let resistance: CGFloat = hasTarget ? 0.35 : 0.12
                swipeX = dx * resistance
            }
            .onEnded { value in
                guard swipingHorizontal else { return }
                swipingHorizontal = false
                let dx = value.translation.width
                let predicted = value.predictedEndTranslation.width
                if (dx < -55 || predicted < -140), let next = episode?.next {
                    withAnimation(.snappy(duration: 0.22)) { swipeX = 0 }
                    step(to: next)
                } else if (dx > 55 || predicted > 140), let previous = episode?.previous {
                    withAnimation(.snappy(duration: 0.22)) { swipeX = 0 }
                    step(to: previous)
                } else {
                    withAnimation(.snappy(duration: 0.22)) {
                        swipeX = 0
                    }
                }
            }
    }

    private func step(to target: Episode.Ref) {
        let origin = episode?.ref ?? current
        let forward = (target.seasonNumber, target.episodeNumber) >= (origin.seasonNumber, origin.episodeNumber)
        stepDirection = forward ? 1 : -1
        stepped = true
        ref = target
    }

    private func closedBar(onClose: @escaping () -> Void) -> some View {
        HStack {
            Button(action: onClose) {
                Image(systemName: "xmark")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 30, height: 30)
                    .glassEffect(.regular.interactive(), in: .circle)
                    .frame(width: 44, height: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(.close))
            .keyboardShortcut(.cancelAction)

            Spacer(minLength: 0)

            EpisodeStepCircles(previous: episode?.previous, next: episode?.next) { step(to: $0) }
        }
        .padding(.horizontal, Spacing.s12)
        .padding(.top, closedCardDrag != nil ? Spacing.s16 : 0)
        .frame(height: closedCardDrag != nil ? 68 : 52)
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

    @ViewBuilder private var content: some View {
        let slideTransition: AnyTransition = if stepped && !reduceMotion {
            .asymmetric(
                insertion: AnyTransition(EpisodeSlideTransition(offset: stepDirection * 40)),
                removal: AnyTransition(EpisodeSlideTransition(offset: -stepDirection * 40))
            )
        } else {
            .opacity
        }

        ZStack {
            if let episode {
                EpisodeDetails(
                    series: series,
                    episode: episode,
                    busy: savingMark,
                    onToggleWatch: { toggleWatch(episode) },
                    onSetDate: { setDate(episode, when: $0) },
                    onSeeHistory: {
                        if let onClose { onClose() } else { dismiss() }
                        onOpenHistory?(episode.seasonNumber)
                    }
                )
                // A step starts the new episode's credits from the top and
                // runs the directional slide transition (web `PageSlide`).
                .id(episode.ref)
                .transition(slideTransition)
            } else if failed {
                RetryLine(message: .episodeUnavailable) {
                    Task { await load(current) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .transition(.opacity)
            } else {
                EpisodeDetails(series: series, episode: .placeholder)
                    .placeholderState()
                    .transition(.opacity)
            }
        }
        .offset(x: swipeX)
        .simultaneousGesture(horizontalStepGesture)
        .animation(
            stepped && !reduceMotion
                ? .timingCurve(0.22, 1, 0.36, 1, duration: 0.28)
                : .easeOut(duration: 0.2),
            value: episode?.ref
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

    private func toggleWatch(_ episode: Episode) {
        guard let page, !savingMark else { return }
        let watched = episode.mark == .watched || episode.mark == .undated
        savingMark = true
        Task {
            defer { savingMark = false }
            do {
                if watched {
                    _ = try await page.apply(.unmarkEpisodes([episode.ref]))
                    toast?.show("Unmarked \(episode.code)", undoLabel: "Undo") {
                        _ = try? await page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                    }
                } else {
                    _ = try await page.apply(.markEpisodes([.init(ref: episode.ref, when: .now)]))
                    toast?.show("Marked \(episode.code) watched", undoLabel: "Undo") {
                        _ = try? await page.apply(.unmarkEpisodes([episode.ref]))
                    }
                }
                await load(episode.ref)
            } catch {
                toast?.show("Couldn't save watch status")
            }
        }
    }

    private func setDate(_ episode: Episode, when: MarkWhen) {
        guard let page, !savingMark else { return }
        savingMark = true
        Task {
            defer { savingMark = false }
            do {
                _ = try await page.apply(.markEpisodes([.init(ref: episode.ref, when: when)]))
                await load(episode.ref)
                toast?.show("Updated watch date for \(episode.code)")
            } catch {
                toast?.show("Couldn't save watch date")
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
