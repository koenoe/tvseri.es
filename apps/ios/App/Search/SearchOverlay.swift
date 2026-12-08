import Core
import SwiftUI
import UIKit

/// The Search overlay card (`Search-redesign.dc.html`):
/// - Ground at 70% dims the live screen underneath; tapping it closes.
/// - White card (`r22`, light scheme inside, Remote's `rk-*` palette) sits
///   above the keyboard with the search pill and 44 pt Close circle at its
///   foot so both stay under the thumb.
/// - Closed: full width above the keyboard while typing (the keyboard covers
///   the vertical bar); once the keyboard lowers, stops 8 pt left of the
///   vertical bar without double-applying horizontal safe area insets.
/// - Open wide: right display only, starting right of the fold band beside the
///   vertical bar; left display stays visible under the dim.
/// - Held tall: full width (up to 653 pt), 4-across posters and desktop people
///   cells with known-for.
struct SearchOverlay: View {
    @Bindable var search: SearchState
    /// Measured leading/trailing insets of the Duo's vertical tab bar (0 held tall),
    /// applied once with container horizontal safe areas ignored so they are
    /// never double-counted.
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let onOpenSeries: (Int, String, String, String) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var fieldFocused: Bool
    @State private var dragOffset: CGFloat = 0
    @State private var keyboardVisible = false

    var body: some View {
        ZStack(alignment: .bottom) {
            Color(.ground)
                .opacity(0.7)
                .ignoresSafeArea()
                .contentShape(.rect)
                .onTapGesture { dismiss() }
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel(Text(.searchClose))

            card
                .frame(maxWidth: maxCardWidth)
                .offset(y: max(0, dragOffset))
                .gesture(canSwipeDown ? dismissDrag : nil)
                .frame(maxWidth: .infinity, alignment: kitWide ? .trailing : .center)
                .padding(.top, Spacing.s8)
                .padding(.bottom, Spacing.s8)
                .padding(.leading, leadingMargin)
                .padding(.trailing, trailingMargin)
                .ignoresSafeArea(.container, edges: .horizontal)
        }
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape) { dismiss() }
        .onAppear {
            search.syncAuthScope(signedIn: model.phase == .signedIn)
            search.session.onEnterAheadMatch = { first in
                fieldFocused = false
                onOpenSeries(first.id, first.title, first.poster, first.year)
            }
            if search.shouldFocusOnOpen {
                fieldFocused = true
            }
        }
        .onDisappear {
            search.session.onEnterAheadMatch = nil
        }
        .onChange(of: model.phase) { _, phase in
            search.syncAuthScope(signedIn: phase == .signedIn)
        }
        .onChange(of: search.isOpen) { _, open in
            if open && search.shouldFocusOnOpen {
                fieldFocused = true
            } else if !open {
                fieldFocused = false
                dragOffset = 0
            }
        }
        .onChange(of: search.session.query) { _, next in
            if search.isOpen {
                search.updateQuery(next, model: model)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { note in
            let height = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect)?.height ?? 0
            let isOnscreen = height > 120
            withAnimation(reduceMotion ? .none : .easeOut(duration: 0.22)) {
                keyboardVisible = isOnscreen
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            withAnimation(reduceMotion ? .none : .easeOut(duration: 0.22)) {
                keyboardVisible = false
            }
        }
    }

    /// Open wide starts right of the fold (`leadingPane + page + foldGap + 8`)
    /// so the card owns the right display cleanly and never crosses the fold.
    private var leadingMargin: CGFloat {
        if kitWide, let leadingPane {
            return Spacing.page + leadingPane + Spacing.foldGap + Spacing.s8
        }
        if pose == .closed && keyboardVisible {
            return Spacing.s8
        }
        if pose == .tall {
            return Spacing.s8
        }
        return max(Spacing.s8, leadingBarInset + Spacing.s8)
    }

    /// Closed with keyboard up: the keyboard spans the full screen over the
    /// vertical bar, so the card matches the keyboard width (8 pt inset).
    /// Closed with keyboard down, or Open wide: stops cleanly 8 pt left of the
    /// vertical bar (`trailingBarInset + 8`). Held tall: 8 pt full width.
    private var trailingMargin: CGFloat {
        if pose == .closed && keyboardVisible {
            return Spacing.s8
        }
        if pose == .tall {
            return Spacing.s8
        }
        return max(Spacing.s8, trailingBarInset + Spacing.s8)
    }

    private var maxCardWidth: CGFloat {
        switch pose {
        case .closed: .infinity
        case .wide: kitWide ? .infinity : 653
        case .tall: 653
        }
    }

    private var canSwipeDown: Bool {
        !kitWide
    }

    private var card: some View {
        let shape = RoundedRectangle(cornerRadius: 22)
        return VStack(spacing: 0) {
            if hasBody {
                SearchResultsBody(
                    search: search,
                    desktopLayout: pose == .tall,
                    onOpenSeries: { id, title, poster, year in
                        fieldFocused = false
                        onOpenSeries(id, title, poster, year)
                    },
                    onRetry: { search.retry(model: model) }
                )
            }
            fieldBar
        }
        .frame(maxWidth: .infinity)
        .background(.white, in: shape)
        .overlay(alignment: .top) {
            // Only draw the grabber when results/recent sit above the field so
            // it never collides with the single-row search pill.
            if canSwipeDown && hasBody {
                Capsule()
                    .fill(.black.opacity(0.2))
                    .frame(width: 36, height: 5)
                    .padding(.top, Spacing.s6)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
        }
        .clipShape(shape)
        .shadow(color: .black.opacity(0.32), radius: 24, y: 12)
        .environment(\.colorScheme, .light)
    }

    /// First time with no recent searches and empty query: the field sits alone.
    /// While typing over Recent chips before ghosts or results appear, keep
    /// Recent visible so the card never collapses and pops back open.
    private var hasBody: Bool {
        if search.showsRecents {
            return !search.recent.isEmpty
        }
        return search.isShowingGhosts || search.results != nil || !search.members.isEmpty || search.failedQuery != nil
    }

    /// Bottom bar (64 pt): 44 pt pill search field + 44 pt Close circle.
    private var fieldBar: some View {
        @Bindable var session = search.session
        return HStack(spacing: Spacing.s8) {
            HStack(spacing: Spacing.s6) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 16, weight: .medium))
                    .foregroundStyle(Color.rkW64)
                    .accessibilityHidden(true)

                TextField(
                    "",
                    text: $session.query,
                    prompt: Text(.searchPlaceholder).foregroundStyle(Color.rkW64)
                )
                .kitFont(.body)
                .foregroundStyle(Color.rkText)
                .tint(Color.rkText)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.search)
                .focused($fieldFocused)
                .onSubmit {
                    if let first = search.topSeriesResult {
                        fieldFocused = false
                        onOpenSeries(first.id, first.title, first.poster, first.year)
                    } else {
                        search.submitImmediately(model: model, openTopOnArrive: true)
                        fieldFocused = false
                    }
                }
                .accessibilityLabel(Text(.searchFieldLabel))
                .accessibilitySortPriority(3)

                if !search.query.isEmpty {
                    Button {
                        search.clear()
                        fieldFocused = true
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 17))
                            .foregroundStyle(Color.rkW64)
                            .frame(width: 44, height: 44)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(.searchClear))
                }
            }
            .padding(.leading, Spacing.s12)
            .padding(.trailing, search.query.isEmpty ? Spacing.s12 : Spacing.s2)
            .frame(minHeight: 44)
            .background(Color(.sRGB, red: 118 / 255, green: 118 / 255, blue: 128 / 255, opacity: 0.12), in: .capsule)

            CloseCircleButton(surface: .lightCard, accessibilityLabel: .searchClose) {
                dismiss()
            }
            .accessibilitySortPriority(2)
        }
        .padding(.horizontal, Spacing.s12 - Spacing.s2)
        .frame(height: 64)
        .overlay(alignment: .top) {
            if hasBody {
                Rectangle()
                    .fill(.black.opacity(0.1))
                    .frame(height: 0.5)
            }
        }
    }

    private var dismissDrag: some Gesture {
        DragGesture(minimumDistance: 12)
            .onChanged { value in
                guard value.translation.height > 0 else { return }
                dragOffset = value.translation.height
            }
            .onEnded { value in
                if value.translation.height > 90 || value.predictedEndTranslation.height > 180 {
                    dismiss()
                } else {
                    withAnimation(.snappy(duration: 0.25)) {
                        dragOffset = 0
                    }
                }
            }
    }

    private func dismiss() {
        fieldFocused = false
        dragOffset = 0
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.close()
        }
    }
}
