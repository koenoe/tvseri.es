import Core
import SwiftUI

/// The cover's floating foot on every step: the grids' search beside the
/// step's white capsule, `Skip & finish` on the last step, the capsule
/// alone elsewhere. It reads the search itself, so typing redraws this bar
/// and the grid, never the cover.
struct WelcomeBottomBar: View {
    let welcome: Welcome
    let run: WelcomeRun
    let onPrimary: () -> Void
    let onFinished: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var searchFocused: Bool
    @State private var dismissing = false
    /// Continue's width beside the search, held while the search is focused
    /// open wide: the centred group keeps its width, so the field never
    /// moves under the finger when Cancel takes Continue's place.
    @State private var primaryWidth: CGFloat?

    private var session: WelcomeSession { run.session }

    var body: some View {
        let part = session.flow.part
        let withSearch = part == .watching || part == .watched
        let barHeight = CapsuleSize.lg.scaledHeight(at: typeSize)
        let snappy: Animation? = reduceMotion ? nil : .snappy(duration: 0.2)

        GlassEffectContainer(spacing: Spacing.s8) {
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
                } else if part == .history, run.settings.welcomeHistory?.done != true {
                    // Done takes its place once the step needs nothing more
                    finishButton
                    Spacer(minLength: 0)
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
        .onChange(of: run.search.blurRequests) { searchFocused = false }
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).minY } action: { run.toast.pinnedBarTop = $0 }
        .onDisappear { run.toast.pinnedBarTop = nil }
    }

    private var primaryLabel: String {
        session.flow.primaryLabel(picked: pickedCount, actions: welcome.actions)
    }

    private var pickedCount: Int {
        switch session.flow.part {
        case .services: run.settings.services?.selected.count ?? 0
        case .watching: session.count(.watching)
        case .watched: session.count(.watched)
        // The server's: a sync or Plex connected now or once, or setup
        // closed for good, makes the last step's primary Done
        case .history: run.settings.welcomeHistory?.done == true ? 1 : 0
        case .username, .unknown, nil: 0
        }
    }

    private var finishButton: some View {
        Button(action: finish) {
            HStack(spacing: Spacing.s6) {
                GlyphIcon(glyph: .check16, size: 14)
                    .foregroundStyle(.white.opacity(0.65))
                Text(verbatim: welcome.actions.finishWithoutConnecting)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.66))
            }
            .padding(.horizontal, Spacing.s6)
            .frame(minHeight: 44, alignment: .leading)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(dismissing)
        .transition(.opacity)
    }

    private func cancelSearch() {
        run.search.reset()
    }

    /// Finishes the welcome on the server (`dismissed`), so Finish setting
    /// up goes; a write that fails keeps the cover and says so.
    private func finish() {
        dismissing = true
        Task {
            let ok = await model.dismissWelcome()
            dismissing = false
            if ok {
                onFinished()
            } else {
                run.toast.show(String(localized: .saveFailed), isError: true)
            }
        }
    }
}

/// The foot's white capsule (a step's Continue, the failed screen's Try
/// again): its words count the picks as they change.
struct WelcomePrimaryCapsule: View {
    let label: String
    let minWidth: CGFloat
    var disabled = false
    let action: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Button(action: action) {
            Text(verbatim: label)
                .monospacedDigit()
                .contentTransition(.numericText())
                .frame(minWidth: minWidth)
        }
        .buttonStyle(.primaryCapsule(.lg, fullWidth: false))
        .disabled(disabled)
        .shadow(color: .black.opacity(0.55), radius: 14, y: 8)
        .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: label)
    }
}
