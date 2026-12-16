import Artwork
import Core
import SwiftUI

/// Native Watch History editor matching web (`HistorySheet.tsx` + `SheetTop.tsx`):
/// - A `.sheet` (`asSheet`), its ground the editor surface
///   (`color-mix(97% show ink, white)`) once it's large, or a modal in the
///   page open wide with its own bar
/// - Title is `"Watch history"` with Close only (no `⋯` menu)
/// - Top chrome matches web: live progress track + counts, whole-series bar
///   (`series.title · N of M watched`, calendar date button, `Mark all watched`
///   / `Unmark all` pill), segmented 3-mode picker + `? Legend` button + hint
/// - **Open wide (`pose == .wide`):** two **independent** vertical `VStack`
///   columns split at `leadingPane` with the 40 pt fold gap (even seasons left,
///   odd seasons right) so expanding an inline date picker in one column never
///   stretches or pushes cards in the opposite column.
/// - **Closed & Held tall:** single-column stack.
struct WatchHistorySheet: View {
    struct UpToTarget: Identifiable, Hashable {
        let id = UUID()
        let ref: Episode.Ref
    }

    enum UnmarkScopeTarget: Equatable {
        case all
        case season(number: Int, name: String)

        var seasonNumber: Int? {
            switch self {
            case .all: nil
            case let .season(number, _): number
            }
        }

        var dialogTitle: String {
            switch self {
            case .all: "Unmark all episodes?"
            case let .season(_, name): "Unmark \(name)?"
            }
        }

        var actionTitle: String {
            switch self {
            case .all: "Unmark all"
            case .season: "Unmark season"
            }
        }
    }

    enum InlineDateTarget: Equatable {
        case episode(season: Int, code: String)
        case episodeRun(season: Int, refs: [Episode.Ref], rangeText: String)
        case season(Int)
        case all
    }

    let page: SeriesPage
    let series: Series
    var initialSeason: Int? = nil
    let toast: ToastCenter
    /// True when presented as a native `.sheet` on Open Tall / Portrait
    /// (opens at `.medium` Liquid Glass and fades to the show's backdrop ink
    /// on scroll/expansion to `.large`, matching Cast & crew).
    var asSheet = false
    let onClose: () -> Void

    @Environment(\.pose) var pose
    @Environment(\.leadingPane) var leadingPane
    @Environment(\.closedCardDrag) var closedCardDrag
    @AppStorage("tvseries.historySheet.mode") var mode: HistoryEditMode = .mark
    @State var showLegend = false
    @State private var detent: PresentationDetent = .medium
    @State var failed = false
    @State var busyCodes: Set<String> = []
    @State var selectedBySeason: [Int: String] = [:]
    @State var beforeAskTarget: Episode.Ref?
    @State var inlineDate: InlineDateTarget?
    @State var navUpToTarget: UpToTarget?
    @State var inlineUpToTarget: UpToTarget?
    @State var pendingUnmarkScope: UnmarkScopeTarget?
    @State var confirmingUnmarkScope = false
    @State var isPainting = false
    @State var hapticTick = 0

    var history: SeriesHistory? { page.history }
    var resolvedSeries: Series { page.series ?? series }

    /// The title for a spoken label; an uncached series' is empty until it answers.
    var spokenTitle: String {
        resolvedSeries.title.isEmpty ? "this series" : resolvedSeries.title
    }

    var body: some View {
        let ground = Color.watchHistoryGround(resolvedSeries)

        Group {
            if asSheet {
                NavigationStack {
                    sheetBody(ground: ground)
                        .background {
                            ground
                                .opacity(detent == .large ? 1 : 0)
                                .ignoresSafeArea()
                                .animation(.easeInOut(duration: 0.24), value: detent)
                        }
                        .containerBackground(.clear, for: .navigation)
                        .navigationTitle("Watch history")
                        .toolbarTitleDisplayMode(.inline)
                        .sheetChrome()
                        .toolbar {
                            SheetClose(action: onClose)
                        }
                        .navigationDestination(item: $navUpToTarget) { target in
                            ScrollView {
                                UpToPanelBody(
                                    page: page,
                                    series: resolvedSeries,
                                    initialTarget: target.ref,
                                    defaultWhen: .now,
                                    horizontalPadding: pose == .tall ? Spacing.s24 : Spacing.s20,
                                    toast: toast
                                ) {
                                    navUpToTarget = nil
                                    Task { await loadHistory(force: true) }
                                }
                            }
                            .scrollBounceBehavior(.basedOnSize)
                            .scrollIndicators(.hidden)
                            .containerBackground(AnyShapeStyle(ground), for: .navigation)
                            .navigationTitle("Which episode did you watch last?")
                            .toolbarTitleDisplayMode(.inline)
                            .sheetChrome()
                        }
                }
            } else {
                // Inside `ClosedBottomCard` / Open Wide modal: render the bar
                // directly without a nested `NavigationStack` so overlays never
                // interfere with the enclosing screen's stack. Swap inline to
                // `UpToPanelBody` rather than stacking a `.sheet`.
                VStack(spacing: 0) {
                    modalBar
                    if let target = inlineUpToTarget {
                        ScrollView {
                            UpToPanelBody(
                                page: page,
                                series: resolvedSeries,
                                initialTarget: target.ref,
                                defaultWhen: .now,
                                horizontalPadding: horizontalPadding,
                                toast: toast
                            ) {
                                inlineUpToTarget = nil
                                Task { await loadHistory(force: true) }
                            }
                        }
                        .scrollBounceBehavior(.basedOnSize)
                        .scrollIndicators(.hidden)
                        .onScrollGeometryChange(for: Bool.self) { geometry in
                            geometry.contentOffset.y + geometry.contentInsets.top > 12
                        } action: { _, scrolled in
                            if scrolled {
                                closedCardDrag?.onExpand?()
                            }
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    } else {
                        sheetBody(ground: ground)
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                }
            }
        }
        .preferredColorScheme(.dark)
        .modifier(WatchHistorySheetPresentation(asSheet: asSheet, detent: $detent))
        .overlay {
            ToastOverlay(center: toast)
        }
        .confirmationDialog(
            pendingUnmarkScope?.dialogTitle ?? "",
            isPresented: $confirmingUnmarkScope,
            titleVisibility: .visible
        ) {
            if let target = pendingUnmarkScope {
                Button(target.actionTitle, role: .destructive) {
                    pendingUnmarkScope = nil
                    runUnmarkScope(season: target.seasonNumber)
                }
            }
            Button("Cancel", role: .cancel) {
                pendingUnmarkScope = nil
            }
        }
        .sensoryFeedback(.selection, trigger: hapticTick)
        .sensoryFeedback(.selection, trigger: mode)
        .sensoryFeedback(.selection, trigger: inlineDate != nil) { _, open in open }
        .onChange(of: asSheet) { _, isSheet in
            if isSheet, let target = inlineUpToTarget {
                inlineUpToTarget = nil
                navUpToTarget = target
            } else if !isSheet, let target = navUpToTarget {
                navUpToTarget = nil
                inlineUpToTarget = target
            }
        }
        .task { await loadHistory() }
    }

    private var failedPart: String {
        switch initialSeason {
        case nil: "Watch history"
        case 0: "Specials"
        case let number?: "Season \(number)"
        }
    }

    @ViewBuilder
    private func sheetBody(ground: Color) -> some View {
        if let history {
            editorBody(history, ground: ground)
        } else if failed {
            // Named as the web names a season's failure ("Season 2 didn't
            // load."), the whole history where no season was asked for.
            RetryLine(message: .sectionUnavailable(failedPart), look: .row) {
                await loadHistory()
            }
            .padding(.horizontal, Spacing.s20)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            loadingBody
        }
    }

    private var modalBar: some View {
        let showingUpTo = inlineUpToTarget != nil
        return ZStack {
            // "Watch history" is the web's `SideSheet` title (`text-title-2`);
            // the up-to question keeps the bar's 16 to fit between its buttons.
            Text(showingUpTo ? "Which episode did you watch last?" : "Watch history")
                .kitFont(showingUpTo ? .body : .title2, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(.horizontal, showingUpTo ? 132 : 68)

            HStack {
                if showingUpTo {
                    Button {
                        inlineUpToTarget = nil
                    } label: {
                        HStack(spacing: Spacing.s4) {
                            Image(systemName: "chevron.left")
                                .font(.system(size: 13, weight: .semibold))
                            Text("Watch history")
                                .kitFont(.bodySm, weight: .medium)
                        }
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s12)
                        .frame(minHeight: 36)
                        .glassEffect(.regular.interactive(), in: .capsule)
                        .padding(.vertical, 4)
                        .contentShape(.rect)
                        .padding(.vertical, -4)
                    }
                    .buttonStyle(.plain)
                } else {
                    CloseCircleButton(action: onClose)
                        .foregroundStyle(.white)
                }
                Spacer(minLength: 0)
            }
        }
        .frame(height: 52)
        .padding(.horizontal, pose == .closed ? Spacing.s12 : Spacing.s20)
        .padding(.top, closedCardDrag != nil ? Spacing.s20 : Spacing.s12)
        .padding(.bottom, Spacing.s4)
        .contentShape(.rect)
        .closedCardHeaderDrag(closedCardDrag)
    }

    var horizontalPadding: CGFloat {
        pose == .closed ? Spacing.s12 : Spacing.page
    }

    var cardInnerHorizontalPadding: CGFloat {
        pose == .closed ? Spacing.s12 : Spacing.s16
    }

    /// Compensates for `WideModalOverlay`'s outer `Spacing.s8` margin on Open Wide
    /// so masonry columns align cleanly at the physical hinge.
    var wideLeadingColumnWidth: CGFloat? {
        leadingPane.map { max(0, $0 - (asSheet ? 0 : Spacing.s8)) }
    }
}
