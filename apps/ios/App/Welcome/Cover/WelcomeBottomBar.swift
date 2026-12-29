import Core
import SwiftUI

/// The cover's floating foot on every step: the grids' search beside the
/// step's white capsule, the history step's own foot (its line and one
/// capsule), the capsule alone elsewhere. It reads the search itself, so typing redraws this bar
/// and the grid, never the cover.
struct WelcomeBottomBar: View {
    let welcome: Welcome
    let run: WelcomeRun
    /// The flow at the step it belongs to.
    let flow: WelcomeFlow
    let onPrimary: () -> Void

    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var barTop: CGFloat?
    @FocusState private var searchFocused: Bool
    /// Continue's width beside the search, held while the search is focused
    /// open wide: the centred group keeps its width, so the field never
    /// moves under the finger when Cancel takes Continue's place.
    @State private var primaryWidth: CGFloat?

    private var session: WelcomeSession { run.session }

    var body: some View {
        Group {
            if flow.part == .history, run.settings.welcomeHistory == nil, run.settings.welcomeHistoryFailure == nil {
                WelcomeSkeletonFoot(leading: .line)
            } else {
                controls
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { barTop = $0 }
        .onChange(of: run.onOpening ? nil : barTop, initial: true) { _, top in run.toast.pinnedBarTop = top }
        .onDisappear { run.toast.pinnedBarTop = nil }
    }

    private var controls: some View {
        let part = flow.part
        let withSearch = part == .watching || part == .watched
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)
        let snappy: Animation? = reduceMotion ? nil : .snappy(duration: 0.2)

        return GlassEffectContainer(spacing: Spacing.s8) {
            HStack(spacing: Spacing.s8) {
                if withSearch {
                    @Bindable var search = run.search
                    ProfileLibraryFindField(
                        title: welcome.grid.search,
                        prompt: welcome.grid.search,
                        query: $search.query,
                        findFocus: $searchFocused,
                        style: .welcome(height: barHeight, floating: true),
                        onSubmitQuery: { _ in }
                    )
                    .frame(maxWidth: WelcomeLayout.searchMaxWidth(kitWide: kitWide))
                    .recordsSnapshotFrame("welcome-foot-search")
                    .transition(reduceMotion ? .opacity : .opacity.combined(with: .move(edge: .leading)))
                } else if part == .history, let line = run.settings.welcomeHistory?.foot.line {
                    Text(verbatim: line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(2)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .transition(.opacity)
                } else {
                    Spacer(minLength: 0)
                }

                if withSearch && searchFocused {
                    Button(String(localized: .cancel), systemImage: "xmark", action: cancelSearch)
                        .labelStyle(.iconOnly)
                        .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                        .foregroundStyle(.primary)
                        .buttonStyle(.glassCircle(barHeight))
                        .recordsSnapshotFrame("welcome-foot-cancel")
                        .frame(width: kitWide ? primaryWidth : nil, alignment: .trailing)
                        .transition(reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.9)))
                } else if part == .history, let foot = run.settings.welcomeHistory?.foot {
                    // The step's own foot: one capsule, white once history
                    // is coming in, glass before
                    WelcomePrimaryCapsule(label: foot.label, minWidth: WelcomeLayout.primaryMinWidth, glass: !foot.primary, action: onPrimary)
                        .recordsSnapshotFrame("welcome-foot-primary")
                        .transition(reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.94)))
                } else {
                    WelcomePrimaryCapsule(
                        label: primaryLabel,
                        minWidth: withSearch ? WelcomeLayout.primaryMinWidthBesideSearch : WelcomeLayout.primaryMinWidth,
                        disabled: part == .username && run.usernameAction.disabled,
                        action: onPrimary
                    )
                    .recordsSnapshotFrame("welcome-foot-primary")
                    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { primaryWidth = $0 }
                    .transition(reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.94)))
                }
            }
        }
        .animation(snappy, value: searchFocused)
        .animation(snappy, value: withSearch)
        .welcomeFootFrame()
        .onChange(of: searchFocused) { _, focused in run.search.isFocused = focused }
    }

    private var primaryLabel: String {
        flow.primaryLabel(picked: pickedCount, actions: welcome.actions)
    }

    private var pickedCount: Int {
        switch flow.part {
        case .services: run.settings.services?.selected.count ?? 0
        case .watching: session.count(.watching)
        case .watched: session.count(.watched)
        case .history: 0
        case .username, .unknown, nil: 0
        }
    }

    private func cancelSearch() {
        searchFocused = false
        run.search.reset()
    }
}

/// The foot's white capsule (a step's Continue, the failed screen's Try
/// again): its words count the picks as they change.
struct WelcomePrimaryCapsule: View {
    let label: String
    let minWidth: CGFloat
    var disabled = false
    /// The history step's foot before anything comes in
    var glass = false
    let action: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Group {
            if glass {
                Button(action: action) { words }.buttonStyle(.glassCapsule(.lg))
            } else {
                Button(action: action) { words }.buttonStyle(.primaryCapsule(.lg, fullWidth: false))
            }
        }
        .disabled(disabled)
        .shadow(color: .black.opacity(0.55), radius: 14, y: 8)
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: label)
    }

    private var words: some View {
        Text(verbatim: label)
            .monospacedDigit()
            .contentTransition(.numericText())
            .frame(minWidth: minWidth)
    }
}
