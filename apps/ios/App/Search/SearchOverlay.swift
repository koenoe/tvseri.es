import Core
import SwiftUI
import UIKit

/// Pure geometry & spacing rules for `SearchOverlay` across all Duo poses and
/// keyboard states. Keeping this out of the view body lets unit tests pin the
/// bottom-bezel and keyboard clearances in every pose.
nonisolated struct SearchOverlayLayout: Equatable {
    let leading: CGFloat
    let trailing: CGFloat
    let top: CGFloat
    let bottom: CGFloat
    let maxCardHeight: CGFloat
    let keyboardVisible: Bool

    static func resolve(
        container: CGRect,
        safeArea: EdgeInsets,
        keyboardEndFrame: CGRect,
        pose: Pose,
        kitWide: Bool,
        leadingPane: CGFloat?,
        leadingBarInset: CGFloat,
        trailingBarInset: CGFloat
    ) -> SearchOverlayLayout {
        let keyboardOverlap = keyboardEndFrame.isEmpty
            ? 0
            : max(0, container.maxY - keyboardEndFrame.minY)
        let keyboardVisible = keyboardOverlap > 120
        let top = max(safeArea.top, Spacing.s8)

        let bottom: CGFloat = if keyboardOverlap > 0 {
            keyboardOverlap + Spacing.s8
        } else if pose == .tall {
            max(safeArea.bottom, Spacing.s8)
        } else {
            Spacing.s8
        }

        let maxCardHeight = max(140, container.height - top - bottom)

        let leading: CGFloat = if kitWide, let leadingPane {
            leadingBarInset + Spacing.page + leadingPane + Spacing.foldGap + Spacing.s8
        } else if (pose == .closed && keyboardVisible) || pose == .tall {
            Spacing.s8
        } else {
            max(Spacing.s8, leadingBarInset + Spacing.s8)
        }

        let trailing: CGFloat = if (pose == .closed && keyboardVisible) || pose == .tall {
            Spacing.s8
        } else {
            max(Spacing.s8, trailingBarInset + Spacing.s8)
        }

        return SearchOverlayLayout(
            leading: leading,
            trailing: trailing,
            top: top,
            bottom: bottom,
            maxCardHeight: maxCardHeight,
            keyboardVisible: keyboardVisible
        )
    }
}

/// The Search overlay card (`Search-redesign.dc.html`):
/// - Ground at 70% dims the live screen underneath; tapping it closes.
/// - White card (`r22`, light scheme inside, Remote's `rk-*` palette) sits
///   above the keyboard (or 8 pt above the bottom bezel when the keyboard is
///   down in Closed/Wide Duo) with the search pill and 44 pt Close circle at
///   its foot so both stay under the thumb.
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
    var topSafeInset: CGFloat = 0
    var bottomSafeInset: CGFloat = 0
    var onOpenYou: () -> Void = {}
    var onOpenMember: (String) -> Void = { _ in }
    let onOpenSeries: (Int, String, String, String, Bool) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.windowSize) private var windowSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var fieldFocused: Bool
    @State private var dragOffset: CGFloat = 0
    @State private var keyboardEndFrame: CGRect = .zero
    @State private var fallbackWindowInsets: EdgeInsets = EdgeInsets()

    var body: some View {
        let container = CGRect(origin: .zero, size: windowSize)
        let layout = SearchOverlayLayout.resolve(
            container: container,
            safeArea: effectiveSafeArea,
            keyboardEndFrame: keyboardEndFrame,
            pose: pose,
            kitWide: kitWide,
            leadingPane: leadingPane,
            leadingBarInset: leadingBarInset,
            trailingBarInset: trailingBarInset
        )

        ZStack(alignment: .bottom) {
            Color(.ground)
                .opacity(0.7)
                .contentShape(.rect)
                .onTapGesture { dismiss() }
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel(Text(.searchClose))

            card
                .frame(maxWidth: maxCardWidth, maxHeight: layout.maxCardHeight, alignment: .bottom)
                .offset(y: max(0, dragOffset))
                .gesture(canSwipeDown ? dismissDrag : nil)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: kitWide ? .bottomTrailing : .bottom)
                .padding(.top, layout.top)
                .padding(.bottom, layout.bottom)
                .padding(.leading, layout.leading)
                .padding(.trailing, layout.trailing)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        .ignoresSafeArea(.all)
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape) { dismiss() }
        // Hardware keyboard ⌘K / ⌘F closes Search while the overlay window is key.
        .background {
            Group {
                Button("") { dismiss() }.keyboardShortcut("k", modifiers: .command)
                Button("") { dismiss() }.keyboardShortcut("f", modifiers: .command)
            }
            .opacity(0)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .onAppear {
            if let insets = activeKeyWindow?.safeAreaInsets {
                fallbackWindowInsets = EdgeInsets(
                    top: insets.top,
                    leading: insets.left,
                    bottom: insets.bottom,
                    trailing: insets.right
                )
            }
            search.syncAuthScope(signedIn: model.phase == .signedIn)
            search.session.onEnterAheadMatch = { first in
                fieldFocused = false
                onOpenSeries(first.id, first.title, first.poster, first.year, first.inferredHasAired())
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
                keyboardEndFrame = .zero
            }
        }
        .onChange(of: search.session.query) { _, next in
            if search.isOpen {
                search.updateQuery(next, model: model)
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)) { note in
            let endFrame = Self.keyboardFrame(from: note.userInfo, in: activeKeyWindow)
            guard keyboardEndFrame != endFrame else { return }
            let duration = (note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
            let animation: Animation? = (reduceMotion || duration <= 0) ? nil : .easeOut(duration: duration)
            withAnimation(animation) {
                keyboardEndFrame = endFrame
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { note in
            guard keyboardEndFrame != .zero else { return }
            let duration = (note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
            let animation: Animation? = (reduceMotion || duration <= 0) ? nil : .easeOut(duration: duration)
            withAnimation(animation) {
                keyboardEndFrame = .zero
            }
        }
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
                    onOpenYou: {
                        fieldFocused = false
                        onOpenYou()
                    },
                    onOpenMember: { username in
                        fieldFocused = false
                        onOpenMember(username)
                    },
                    onOpenSeries: { id, title, poster, year, hasAired in
                        fieldFocused = false
                        onOpenSeries(id, title, poster, year, hasAired)
                    },
                    onRetry: { search.retry(model: model) }
                )
            }
            fieldBar
        }
        .frame(maxWidth: .infinity)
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
        .background {
            shape
                .fill(.white)
                .shadow(color: .black.opacity(0.32), radius: 24, y: 12)
        }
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
                        onOpenSeries(first.id, first.title, first.poster, first.year, first.inferredHasAired())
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
        .padding(.vertical, Spacing.s8 + Spacing.s2)
        .frame(minHeight: 64)
        .overlay(alignment: .top) {
            if hasBody {
                Rectangle()
                    .fill(.black.opacity(0.1))
                    .frame(height: 0.5)
            }
        }
    }

    private var dismissDrag: some Gesture {
        DragGesture(minimumDistance: 12, coordinateSpace: .global)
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

    private var effectiveSafeArea: EdgeInsets {
        EdgeInsets(
            top: topSafeInset > 0 ? topSafeInset : fallbackWindowInsets.top,
            leading: leadingBarInset,
            bottom: bottomSafeInset > 0 ? bottomSafeInset : fallbackWindowInsets.bottom,
            trailing: trailingBarInset
        )
    }

    private var activeKeyWindow: UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first(where: { $0.keyWindow != nil })?
            .keyWindow
    }

    static func keyboardFrame(from userInfo: [AnyHashable: Any]?, in window: UIWindow?) -> CGRect {
        let rawValue = userInfo?[UIResponder.keyboardFrameEndUserInfoKey]
        let rawFrame: CGRect = (rawValue as? NSValue)?.cgRectValue
            ?? (rawValue as? CGRect)
            ?? .zero
        guard !rawFrame.isEmpty, let window else { return rawFrame }
        return window.convert(rawFrame, from: window.screen.coordinateSpace)
    }

    private func dismiss() {
        fieldFocused = false
        dragOffset = 0
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.close()
        }
    }
}
