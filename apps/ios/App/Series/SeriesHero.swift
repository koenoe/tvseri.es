import Artwork
import Core
import SwiftUI

/// The art owns the first screen and the hero block hangs from its foot:
/// 32 pt above it closed and open wide, 24 pt above the tab bar held tall
/// (Show boards, "One rule on every pose"). Open wide the title, meta row and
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
    var onRetryMe: (() -> Void)? = nil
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
        .padding(.bottom, pose == .tall ? Spacing.s24 : Spacing.s32)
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
/// progress line (16/20 below), optional Circle row & Seen-before prompt
/// (20/24), description (20/24), and IMDb rating beside the circles (20/24).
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
    let onRetryMe: (() -> Void)?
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
    @AppStorage("promptDismissed") private var visitorDismissed = ""
    @State private var contentWidth: CGFloat = 0
    @State private var promptMeasuredHeight: CGFloat = 0
    @State private var promptCollapsing = false
    @State private var promptShut = false
    @State private var promptGone = false
    @State private var collapseTask: Task<Void, Never>?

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
        let showsPromptCard = ((promptState == .card && signedIn && me != nil) || promptCollapsing) && !promptGone
        let rendersPromptCard = (promptState == .card || promptCollapsing) && !promptGone
        let compact = pose == .closed
        let metaTop = compact ? Spacing.s16 : Spacing.s24
        let progressTop = compact ? Spacing.s16 : Spacing.s20
        let blockTop = compact ? Spacing.s20 : Spacing.s24

        VStack(alignment: .leading, spacing: 0) {
            Group {
                TitleTreatment(series: series)
                HeroMetaRow(series: series, provider: signedIn ? (me?.provider ?? series.provider) : series.provider)
                    .padding(.top, metaTop)
            }
            .frame(maxWidth: blockWidth, alignment: .leading)

            if signedIn, meFailed, me == nil {
                HStack(spacing: Spacing.s12) {
                    Text("Your progress didn’t load")
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                    if let onRetryMe {
                        Button("Try again", action: onRetryMe)
                            .buttonStyle(BorderedCapsule(size: .sm))
                    }
                }
                .frame(minHeight: 44, alignment: .leading)
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if signedIn, let progress = me?.progress {
                ProgressLine(signedOut: series.progress, signedIn: progress) {
                    onOpenHistory?()
                }
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if signedIn, me == nil {
                // Never flash the signed-out progress line while a signed-in
                // member's `/series/:id/me` is in flight (`ProgressFallback.tsx`).
                ProgressLineLayout {
                    Ghost(shape: Capsule()).frame(height: 4)
                    Ghost(shape: Capsule()).frame(width: 170, height: 14)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .ghostPulse(!loading)
                .accessibilityHidden(true)
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if let progress = series.progress, !progress.facts.isEmpty {
                ProgressLine(signedOut: progress, signedIn: nil) {
                    if signedIn {
                        onOpenHistory?()
                    }
                }
                .padding(.top, progressTop)
                .frame(maxWidth: promptWidth, alignment: .leading)
            }

            // Standalone Circle row sits under ProgressLine whenever the
            // Seen-before card is not hosting it.
            if signedIn, let me, !showsPromptCard, !me.knownCircle.isEmpty, let onOpenCircle {
                CircleRow(me: me, variant: .line, onOpenCircle: onOpenCircle)
                    .padding(.top, blockTop)
                    .frame(maxWidth: promptWidth, alignment: .leading)
                    .transition(.opacity)
                    .animation(reduceMotion ? nil : .easeOut(duration: 0.24), value: showsPromptCard)
            }

            if rendersPromptCard, let prompt = series.prompt {
                SeenBeforePrompt(
                    seriesID: series.id,
                    title: series.title,
                    prompt: prompt,
                    me: me,
                    topPadding: blockTop,
                    forceVisible: promptCollapsing,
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
                .frame(maxWidth: promptWidth, alignment: .leading)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: {
                    if !promptCollapsing, $0 > 0 {
                        promptMeasuredHeight = $0
                    }
                }
                .opacity(promptShut ? 0 : 1)
                .animation(reduceMotion ? nil : .easeOut(duration: 0.12), value: promptShut)
                .modifier(
                    PromptCollapseFrame(
                        collapsing: promptCollapsing,
                        shut: promptShut,
                        measuredHeight: promptMeasuredHeight
                    )
                )
                .animation(
                    reduceMotion ? nil : .timingCurve(0.32, 0.72, 0, 1, duration: 0.24),
                    value: promptShut
                )
            } else if promptState == .ghost, !promptGone {
                PromptGhost(topPadding: blockTop, pulse: !loading)
                    .frame(maxWidth: promptWidth, alignment: .leading)
            }

            if !series.description.isEmpty {
                HeroDescription(text: series.description, onReadMore: onReadMore)
                    .padding(.top, blockTop)
                    .frame(maxWidth: descriptionWidth, alignment: .leading)
            }
            ratingAndCircles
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
            collapseTask?.cancel()
            collapseTask = nil
            promptCollapsing = false
            promptShut = false
            promptGone = false
            promptMeasuredHeight = 0
        }
        .onDisappear {
            collapseTask?.cancel()
            collapseTask = nil
        }
    }

    private func collapsePrompt(_ action: @escaping () -> Void) {
        guard !promptCollapsing, !promptGone else { return }
        if reduceMotion {
            promptGone = true
            action()
            return
        }
        promptCollapsing = true
        action()
        collapseTask?.cancel()
        collapseTask = Task {
            await Task.yield()
            guard !Task.isCancelled else { return }
            promptShut = true
            try? await Task.sleep(for: .milliseconds(260))
            guard !Task.isCancelled else { return }
            promptGone = true
            promptCollapsing = false
            promptShut = false
        }
    }

    private func dismissVisitorPrompt() {
        let already = visitorDismissed.split(separator: ",").contains { Int($0) == series.id }
        guard !already else { return }
        visitorDismissed = visitorDismissed.isEmpty ? "\(series.id)" : "\(visitorDismissed),\(series.id)"
    }

    private var ratingAndCircles: some View {
        HStack(spacing: kitWide ? Spacing.s48 : Spacing.s16) {
            if let imdb = series.imdb {
                IMDbRating(imdb: imdb)
                if !kitWide { Spacer(minLength: 0) }
            }
            HeroCircles(
                seriesTitle: series.title,
                hasAired: series.prompt != nil,
                me: me,
                loading: model.phase == .signedIn && me == nil && !meFailed,
                pulseLoading: !loading && model.phase == .signedIn && me == nil && !meFailed,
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

private struct PromptCollapseFrame: ViewModifier {
    let collapsing: Bool
    let shut: Bool
    let measuredHeight: CGFloat

    func body(content: Content) -> some View {
        if collapsing {
            content
                .frame(height: shut ? 0 : (measuredHeight > 0 ? measuredHeight : nil), alignment: .top)
                .clipped()
        } else {
            content
        }
    }
}
