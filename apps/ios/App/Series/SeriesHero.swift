import Artwork
import Core
import SwiftUI

/// The art owns the first screen and the hero block hangs from its foot:
/// 32 pt above it closed and open wide, 24 pt above the tab bar where it
/// floats at the foot (held tall, other iPhones upright; Show boards, "One
/// rule on every pose"). Open wide the title, meta row and
/// rating keep the left page's width, clear of the fold, while the progress
/// line and Seen-before card (up to 730 pt) and the three-line synopsis (up
/// to 973 pt) match web production across the hero.
struct SeriesHero: View {
    let series: Series
    var me: SeriesMe? = nil
    var meFailed = false
    /// A whole-series press is writing: the eye waits for it.
    var wholeSeriesBusy = false
    let firstScreen: CGFloat
    @Binding var synopsisColumn: SynopsisColumn?
    var loading = false
    var promptHint: PromptHint = .show
    let onReadMore: () -> Void
    var onRetryMe: (() async -> Void)? = nil
    var onOpenCircle: (() -> Void)? = nil
    var onOpenHistory: (() -> Void)? = nil
    var onOpenUpTo: (() -> Void)? = nil
    var onPromptStarting: (() -> Void)? = nil
    var onPromptFinished: (() -> Void)? = nil
    var onPromptNotNow: (() -> Void)? = nil
    var onToggleWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil
    var onMarkWholeUndated: (() -> Void)? = nil

    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @State private var artFrame = CGRect.zero

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Keeps the title off the status bar at the largest text sizes.
            Spacer(minLength: Spacing.s64 + Spacing.s8)
            HeroBlock(
                series: series,
                me: me,
                meFailed: meFailed,
                wholeSeriesBusy: wholeSeriesBusy,
                loading: loading,
                promptHint: promptHint,
                synopsisColumn: $synopsisColumn,
                onReadMore: onReadMore,
                onRetryMe: onRetryMe,
                onOpenCircle: onOpenCircle,
                onOpenHistory: onOpenHistory,
                onOpenUpTo: onOpenUpTo,
                onPromptStarting: onPromptStarting,
                onPromptFinished: onPromptFinished,
                onPromptNotNow: onPromptNotNow,
                onToggleWholeSeries: onToggleWholeSeries,
                onToggleFavourite: onToggleFavourite,
                onToggleWatchlist: onToggleWatchlist,
                onMarkWholeUndated: onMarkWholeUndated
            )
            .placeholderState(loading)
        }
        .padding(.horizontal, Spacing.page)
        .padding(.bottom, HeroFoot.gap(tabBarAtFoot: pose.tabBarAtFoot(windowSafeTop: windowSafeTop)))
        .frame(maxWidth: .infinity, minHeight: firstScreen, alignment: .bottomLeading)
        .background(alignment: .top) {
            HeroArt(backdrop: series.art.backdrop, color: series.art.backdropColor, height: artHeight)
                // Edge to edge under the vertical bar's glass. Not
                // backgroundExtensionEffect (TOKENS.md §2): it clips to the
                // band, cutting the web shade's glow off in a hard line.
                .ignoresSafeArea(.container, edges: .horizontal)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(PanelGlass.heroSpace)) } action: { artFrame = $0 }
        }
        .coordinateSpace(.named(PanelGlass.heroSpace))
        .environment(\.panelGlassBackdrop, glassBackdrop)
        // The Seen-before card's frost, ready before the card shows.
        .prewarmHeroGlass(glassBackdrop, when: series.prompt != nil)
    }

    /// The hero under the content layer's frosted panels (`PanelGlass`).
    private var glassBackdrop: PanelGlass.Backdrop {
        PanelGlass.Backdrop(
            backdrop: series.art.backdrop,
            color: series.art.backdropColor,
            height: artHeight,
            frame: artFrame
        )
    }

    /// Closed the web's 520 pt phone band; held tall 720, so it reaches the
    /// hero; open wide the whole first screen.
    private var artHeight: CGFloat {
        switch pose {
        case .closed: 520
        case .tall: 720
        case .wide: max(firstScreen, 520)
        }
    }
}

/// The hero's words, in the web's order with web's vertical rhythm
/// (`heroLayout.ts` + `frames.ts`): title art, meta row (16/24 below),
/// progress line (16/20 below), then one 20 pt step before
/// each of the optional Circle row & Seen-before prompt, the description,
/// and the IMDb rating beside the circles.
/// Open wide the title, meta line and actions keep the left page; the progress
/// line and Seen-before card span up to 730 pt (so the progress facts sit
/// beside the bar and the prompt sits on one row, matching web production) and
/// the description spans up to 973 pt (`HERO_DESCRIPTION`). Closed and held
/// tall everything spans the column.
private struct HeroBlock: View {
    let series: Series
    let me: SeriesMe?
    let meFailed: Bool
    let wholeSeriesBusy: Bool
    let loading: Bool
    let promptHint: PromptHint
    @Binding var synopsisColumn: SynopsisColumn?
    let onReadMore: () -> Void
    let onRetryMe: (() async -> Void)?
    /// The progress read is being tried again; it has been, once.
    @State private var meRetrying = false
    @State private var meRetried = false
    let onOpenCircle: (() -> Void)?
    let onOpenHistory: (() -> Void)?
    let onOpenUpTo: (() -> Void)?
    let onPromptStarting: (() -> Void)?
    let onPromptFinished: (() -> Void)?
    let onPromptNotNow: (() -> Void)?
    let onToggleWholeSeries: (() -> Void)?
    let onToggleFavourite: (() -> Void)?
    let onToggleWatchlist: (() -> Void)?
    let onMarkWholeUndated: (() -> Void)?

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(AppModel.self) private var model
    @Environment(\.seriesHasAiredHint) private var hasAiredHint
    @AppStorage("promptDismissed") private var visitorDismissed = ""
    @State private var contentWidth: CGFloat = 0
    /// Answered on this page: the card stays away whatever `me` says.
    @State private var promptGone = false
    /// Answered, and still folding away (`FoldAway`, until `onGone`).
    @State private var promptLeaving = false
    /// Its gap is shutting: the card no longer hosts the circle row.
    @State private var promptShutting = false

    private func retryMe() async {
        guard let onRetryMe, !meRetrying else { return }
        meRetrying = true
        await onRetryMe()
        meRetrying = false
        meRetried = true
    }

    var body: some View {
        let signedIn = model.phase == .signedIn
        let isVisitorDismissed = visitorDismissed.split(separator: ",").contains { Int($0) == series.id }
        let promptState = PromptVisibility.presentation(
            signedIn: signedIn,
            seriesLoading: loading,
            hasPrompt: loading ? (promptHint != .hide) : (series.prompt != nil),
            me: me,
            meFailed: meFailed,
            hint: promptHint,
            visitorDismissed: isVisitorDismissed
        )
        let promptShown = promptState == .card && !promptGone
        let showsPromptCard = (promptShown && signedIn && me != nil) || (promptLeaving && !promptShutting)
        let rendersPromptCard = promptShown || promptLeaving
        let compact = pose == .closed
        let metaTop = compact ? Spacing.s16 : Spacing.s24
        let progressTop = compact ? Spacing.s16 : Spacing.s20
        // One step in every pose (owner, 11 Dec: 24 held tall and open wide
        // left loose bands round the circle row and above the rating). Held
        // tall and open wide it is the meta line → progress line step; closed
        // keeps the web phone hero's 20 after the progress line, a notch over
        // its 16 above it (`heroLayout.ts`).
        let blockTop = Spacing.s20

        VStack(alignment: .leading, spacing: 0) {
            Group {
                TitleTreatment(series: series)
                    .recordsSnapshotFrame("hero-title")
                HeroMetaRow(series: series, provider: signedIn ? (me?.provider ?? series.provider) : series.provider)
                    .recordsSnapshotFrame("hero-meta")
                    .padding(.top, metaTop)
            }
            .frame(maxWidth: blockWidth, alignment: .leading)

            if signedIn, meFailed || meRetrying, me == nil {
                // In the line's own box (its ghost's), so the hero above it
                // never moves as the answer fails or the retry lands.
                ProgressLineGhost()
                    .hidden()
                    .overlay(alignment: .leading) {
                        ProgressUnavailable(
                            pending: meRetrying,
                            tried: meRetried,
                            retry: onRetryMe == nil ? nil : { Task { await retryMe() } }
                        )
                    }
                    .recordsSnapshotFrame("hero-progress")
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if signedIn, let progress = me?.progress {
                ProgressLine(signedOut: series.progress, signedIn: progress) {
                    onOpenHistory?()
                }
                .recordsSnapshotFrame("hero-progress")
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if signedIn, me == nil {
                // Never flash the signed-out progress line while a signed-in
                // member's `/series/:id/me` is in flight (`ProgressFallback.tsx`).
                ProgressLineGhost()
                    .ghostPulse(!loading)
                    .recordsSnapshotFrame("hero-progress")
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if let progress = series.progress, !progress.facts.isEmpty {
                ProgressLine(signedOut: progress, signedIn: nil) {
                    if signedIn {
                        onOpenHistory?()
                    }
                }
                .recordsSnapshotFrame("hero-progress")
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            }

            // Standalone Circle row sits under ProgressLine whenever the
            // Seen-before card (or its ghost) is not hosting it.
            CircleLineSlot(
                seriesID: series.id,
                me: me,
                inCard: showsPromptCard || (promptState == .ghost && !promptGone),
                topPadding: blockTop,
                onOpenCircle: onOpenCircle
            )
            .frame(maxWidth: promptWidth, alignment: .leading)

            if rendersPromptCard, let prompt = series.prompt {
                FoldAway(
                    shown: promptShown,
                    onShut: { promptShutting = true },
                    onGone: {
                        promptLeaving = false
                        promptShutting = false
                    }
                ) {
                    SeenBeforePrompt(
                        seriesID: series.id,
                        title: series.title,
                        prompt: prompt,
                        me: me,
                        topPadding: blockTop,
                        forceVisible: !promptShown,
                        onStarting: { collapsePrompt { onPromptStarting?() } },
                        onUpTo: onOpenUpTo,
                        onFinished: { collapsePrompt { onPromptFinished?() } },
                        onNotNow: {
                            if model.phase == .signedIn {
                                collapsePrompt { onPromptNotNow?() }
                            } else {
                                collapsePrompt { dismissVisitorPrompt() }
                            }
                        },
                        onOpenCircle: onOpenCircle
                    )
                }
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if promptState == .ghost, !promptGone {
                PromptGhost(seriesID: series.id, topPadding: blockTop, pulse: !loading)
                    .frame(maxWidth: promptWidth, alignment: .leading)
            }

            if !series.description.isEmpty {
                HeroDescription(text: series.description, onReadMore: onReadMore)
                    .recordsSnapshotFrame("hero-description")
                    .padding(.top, blockTop)
                    .frame(maxWidth: descriptionWidth, alignment: .leading)
            }
            ratingAndCircles
                .recordsSnapshotFrame("hero-actions")
                .padding(.top, blockTop)
                .frame(maxWidth: blockWidth, alignment: .leading)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { contentWidth = $0 }
        .background(alignment: .topLeading) {
            // The synopsis sheet's text, measured in this column before
            // Read more is tapped.
            if !series.description.isEmpty {
                SynopsisProbe(text: series.description, measured: $synopsisColumn)
            }
        }
        .onChange(of: series.id) { _, _ in
            promptGone = false
            promptLeaving = false
            promptShutting = false
        }
        .onChange(of: promptShown) { _, shown in
            // Asked back while it folds: it opens again (`FoldAway`).
            if shown {
                promptLeaving = false
                promptShutting = false
            }
        }
    }

    /// The answer's write runs at once; the card folds away (`FoldAway`).
    private func collapsePrompt(_ action: @escaping () -> Void) {
        guard !promptLeaving, !promptGone else { return }
        promptLeaving = true
        promptGone = true
        action()
    }

    private func dismissVisitorPrompt() {
        let already = visitorDismissed.split(separator: ",").contains { Int($0) == series.id }
        guard !already else { return }
        visitorDismissed = visitorDismissed.isEmpty ? "\(series.id)" : "\(visitorDismissed),\(series.id)"
    }

    /// While loading, `series` is the placeholder: the opening tile's word stands.
    private var hasAired: Bool {
        Series.hasAired(loading ? nil : series, me: me, hint: hasAiredHint)
    }

    private var ratingAndCircles: some View {
        HStack(spacing: kitWide ? Spacing.s48 : Spacing.s16) {
            if let imdb = series.imdb {
                IMDbRating(imdb: imdb)
                if !kitWide { Spacer(minLength: 0) }
            }
            HeroCircles(
                seriesTitle: series.title,
                hasAired: hasAired,
                me: me,
                loading: model.phase == .signedIn && me == nil && !meFailed,
                locked: model.phase == .signedIn && meFailed && me == nil,
                wholeSeriesBusy: wholeSeriesBusy,
                onToggleWholeSeries: onToggleWholeSeries,
                onToggleFavourite: onToggleFavourite,
                onToggleWatchlist: onToggleWatchlist,
                onEditHistory: onOpenHistory,
                onMarkWholeUndated: onMarkWholeUndated
            )
        }
    }

    private var blockWidth: CGFloat {
        leadingPane ?? .infinity
    }

    private var promptWidth: CGFloat {
        kitWide ? (contentWidth > 0 ? min(730, contentWidth) : 730) : .infinity
    }

    private var descriptionWidth: CGFloat {
        pose == .wide && contentWidth > 0 ? min(973, contentWidth) : .infinity
    }
}

/// The progress line when the member's progress didn't load (the web's
/// `ProgressUnavailable`): it tries once by itself when it first appears
/// (a slow first read usually answers the second time), then says it
/// "still" didn't; Try again reads "Loading…" while it runs. The tries are
/// the hero's, so the line coming back after one never tries again alone.
private struct ProgressUnavailable: View {
    let pending: Bool
    let tried: Bool
    let retry: (() -> Void)?

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Text(tried && !pending ? "Your progress still didn’t load" : "Your progress didn’t load")
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
            if let retry {
                TryAgainButton(.capsule(.sm), pending: pending, retry: retry)
            }
        }
        .accessibilityElement(children: .contain)
        .task {
            if !tried { retry?() }
        }
    }
}
