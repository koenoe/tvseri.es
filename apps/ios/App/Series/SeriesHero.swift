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
    let firstScreen: CGFloat
    @Binding var synopsisColumn: SynopsisColumn?
    var loading = false
    let onReadMore: () -> Void
    var onOpenCircle: (() -> Void)? = nil
    var onOpenHistory: (() -> Void)? = nil
    var onOpenUpTo: (() -> Void)? = nil
    var onPromptStarting: (() -> Void)? = nil
    var onPromptFinished: ((ScopeMarkWhen) -> Void)? = nil
    var onPromptNotNow: (() -> Void)? = nil
    var onMarkWholeSeries: ((ScopeMarkWhen) -> Void)? = nil
    var onUnmarkWholeSeries: (() -> Void)? = nil
    var onToggleFavourite: (() -> Void)? = nil
    var onToggleWatchlist: (() -> Void)? = nil

    @Environment(\.pose) private var pose
    @State private var artFrame = CGRect.zero

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Keeps the title off the status bar at the largest text sizes.
            Spacer(minLength: Spacing.s64 + Spacing.s8)
            HeroBlock(
                series: series,
                me: me,
                synopsisColumn: $synopsisColumn,
                onReadMore: onReadMore,
                onOpenCircle: onOpenCircle,
                onOpenHistory: onOpenHistory,
                onOpenUpTo: onOpenUpTo,
                onPromptStarting: onPromptStarting,
                onPromptFinished: onPromptFinished,
                onPromptNotNow: onPromptNotNow,
                onMarkWholeSeries: onMarkWholeSeries,
                onUnmarkWholeSeries: onUnmarkWholeSeries,
                onToggleFavourite: onToggleFavourite,
                onToggleWatchlist: onToggleWatchlist
            )
            .modifier(ConditionalPlaceholder(active: loading))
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
        .coordinateSpace(name: PanelGlass.heroSpace)
        .environment(
            \.panelGlassBackdrop,
            PanelGlass.Backdrop(
                backdrop: series.art.backdrop,
                color: series.art.backdropColor,
                height: artHeight,
                frame: artFrame
            )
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

/// The hero's words, in the web's order, 12 apart (the boards' hero block):
/// title art, the meta line, the progress line, the Seen-before prompt, the
/// description, the IMDb rating beside the circles. Open wide the title, meta
/// line and actions keep the left page; the progress line and Seen-before card
/// span up to 730 pt (so the progress facts sit beside the bar and the prompt
/// sits on one row, matching web production) and the description spans up to
/// 973 pt (`HERO_DESCRIPTION`). Closed and held tall everything spans the
/// column.
private struct HeroBlock: View {
    let series: Series
    let me: SeriesMe?
    @Binding var synopsisColumn: SynopsisColumn?
    let onReadMore: () -> Void
    let onOpenCircle: (() -> Void)?
    let onOpenHistory: (() -> Void)?
    let onOpenUpTo: (() -> Void)?
    let onPromptStarting: (() -> Void)?
    let onPromptFinished: ((ScopeMarkWhen) -> Void)?
    let onPromptNotNow: (() -> Void)?
    let onMarkWholeSeries: ((ScopeMarkWhen) -> Void)?
    let onUnmarkWholeSeries: (() -> Void)?
    let onToggleFavourite: (() -> Void)?
    let onToggleWatchlist: (() -> Void)?

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.kitWide) private var kitWide
    @Environment(AppModel.self) private var model
    @State private var contentWidth: CGFloat = 0

    var body: some View {
        let signedIn = model.phase == .signedIn
        let showsPromptCard = signedIn && (me?.askFirstTracking == true) && series.prompt != nil

        VStack(alignment: .leading, spacing: Spacing.s12) {
            Group {
                TitleTreatment(series: series)
                HeroMetaRow(series: series)
            }
            .frame(maxWidth: blockWidth, alignment: .leading)

            if signedIn, let progress = me?.progress {
                ProgressLine(signedOut: series.progress, signedIn: progress) {
                    onOpenHistory?()
                }
                .frame(maxWidth: promptWidth, alignment: .leading)
            } else if let progress = series.progress, !progress.facts.isEmpty {
                ProgressLine(signedOut: progress, signedIn: nil) {
                    if signedIn {
                        onOpenHistory?()
                    }
                }
                .frame(maxWidth: promptWidth, alignment: .leading)
            }

            // Standalone Circle row sits under ProgressLine whenever the
            // Seen-before card is not hosting it.
            if signedIn, let me, !showsPromptCard, !me.knownCircle.isEmpty, let onOpenCircle {
                CircleRow(me: me, variant: .line, onOpenCircle: onOpenCircle)
                    .frame(maxWidth: promptWidth, alignment: .leading)
            }

            if let prompt = series.prompt {
                SeenBeforePrompt(
                    seriesID: series.id,
                    title: series.title,
                    prompt: prompt,
                    me: me,
                    onStarting: onPromptStarting,
                    onUpTo: onOpenUpTo,
                    onFinished: onPromptFinished,
                    onNotNow: onPromptNotNow,
                    onOpenCircle: onOpenCircle
                )
                .frame(maxWidth: promptWidth, alignment: .leading)
            }

            if !series.description.isEmpty {
                HeroDescription(text: series.description, onReadMore: onReadMore)
                    .frame(maxWidth: descriptionWidth, alignment: .leading)
            }
            ratingAndCircles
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
    }

    private var ratingAndCircles: some View {
        HStack(spacing: kitWide ? Spacing.s48 : Spacing.s16) {
            if let imdb = series.imdb {
                IMDbRating(imdb: imdb)
                if !kitWide { Spacer(minLength: 0) }
            }
            HeroCircles(
                seriesTitle: series.title,
                me: me,
                onMarkWholeSeries: onMarkWholeSeries,
                onUnmarkWholeSeries: onUnmarkWholeSeries,
                onToggleFavourite: onToggleFavourite,
                onToggleWatchlist: onToggleWatchlist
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
