import Core
import SwiftUI
import UIKit

/// Pure geometry & spacing rules for `SearchOverlay` across all Duo poses and
/// keyboard states. Keeping this out of the view body lets unit tests pin the
/// bottom-bezel and keyboard clearances in every pose. `bottom` is the card's
/// foot from the window's bottom edge, the keyboard's overlap included.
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
        keyboardOverlap: CGFloat,
        pose: Pose,
        kitWide: Bool,
        leadingPane: CGFloat?,
        leadingBarInset: CGFloat,
        trailingBarInset: CGFloat,
        tabBarAtFoot: Bool = false
    ) -> SearchOverlayLayout {
        let keyboardVisible = keyboardOverlap > 120
        let top = max(safeArea.top, Spacing.s8)

        let bottom: CGFloat = if keyboardOverlap > 0 {
            keyboardOverlap + Spacing.s8
        } else if pose == .tall || tabBarAtFoot {
            // Clear of the tab bar floating at the foot, so its Search
            // circle can close the card.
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
    var onOpenPerson: (PersonRoute) -> Void = { _ in }
    let onOpenSeries: (Int, String, String, String, Bool) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.windowSize) private var windowSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var fieldFocused: Bool
    @State private var dragOffset: CGFloat = 0
    @State private var fallbackWindowInsets: EdgeInsets = EdgeInsets()

    /// Return opens the first result as drawn (the web's Enter).
    private func open(_ top: SearchSession.Top) {
        fieldFocused = false
        switch top {
        case let .series(first):
            onOpenSeries(first.id, first.title, first.poster, first.year, first.inferredHasAired())
        case let .person(person):
            onOpenPerson(PersonRoute(id: person.id, name: person.name))
        case let .member(member):
            if model.me?.username.caseInsensitiveCompare(member.username) == .orderedSame {
                onOpenYou()
            } else {
                onOpenMember(member.username)
            }
        }
    }

    var body: some View {
        // The keyboard's is the only safe area this reader keeps, so SwiftUI
        // resizes it inside the keyboard's own animation, from the frame the
        // keyboard starts to move. Following the keyboard's notification
        // instead, the card started three frames late on a curve of its
        // own, and the keyboard covered the field on the way up.
        GeometryReader { proxy in
            overlay(keyboardOverlap: max(0, windowSize.height - proxy.size.height))
        }
        .ignoresSafeArea(.container)
        .allowsHitTesting(search.isOpen)
        .accessibilityHidden(!search.isOpen)
        .accessibilityAddTraits(search.isOpen ? .isModal : [])
        .accessibilityAction(.escape) { dismiss() }
        .sensoryFeedback(.impact(flexibility: .soft, intensity: 0.55), trigger: search.isOpen) { _, isOpen in isOpen }
        .onChange(of: search.isOpen, initial: true) { _, open in
            if open {
                didOpen()
            } else {
                fieldFocused = false
                // After the card has left the tree, so it leaves from where
                // a swipe down let go of it.
                dragOffset = 0
                search.session.onEnterAheadMatch = nil
            }
        }
        .onChange(of: model.phase) { _, phase in
            search.syncAuthScope(signedIn: phase == .signedIn)
        }
        .onChange(of: search.session.query) { _, next in
            if search.isOpen {
                search.updateQuery(next, model: model)
            }
        }
    }

    private func didOpen() {
        if let insets = UIApplication.shared.activeKeyWindow?.safeAreaInsets {
            fallbackWindowInsets = EdgeInsets(
                top: insets.top,
                leading: insets.left,
                bottom: insets.bottom,
                trailing: insets.right
            )
        }
        search.syncAuthScope(signedIn: model.phase == .signedIn)
        search.session.onEnterAheadMatch = { open($0) }
        guard search.shouldFocusOnOpen else { return }
        // Back reopens Search as the stack pops: the card shows at once, the
        // keyboard waits for the pop to end.
        StackTransition.afterCurrent(in: UIApplication.shared.activeKeyWindow) {
            if search.isOpen { fieldFocused = true }
        }
    }

    /// Both layers fade in as Search opens, and the card rides the rising
    /// keyboard up. Closing mirrors it: the dim fades, and the card, which
    /// leaves the tree as it closes and so no longer follows the keyboard,
    /// goes down the keyboard's height as it fades, the way it came.
    private var fade: Animation? {
        reduceMotion ? nil : .easeOut(duration: 0.24)
    }

    private func cardTransition(keyboardOverlap: CGFloat) -> AnyTransition {
        .asymmetric(
            insertion: .opacity,
            removal: .opacity.combined(with: .offset(y: reduceMotion ? 0 : keyboardOverlap))
        )
        .animation(fade)
    }

    /// The dim and the card, laid out above the keyboard: the dim reaches
    /// under it, the card's foot sits on its top edge plus `layout.bottom`'s
    /// clearance.
    private func overlay(keyboardOverlap: CGFloat) -> some View {
        let container = CGRect(origin: .zero, size: windowSize)
        let layout = SearchOverlayLayout.resolve(
            container: container,
            safeArea: effectiveSafeArea,
            keyboardOverlap: keyboardOverlap,
            pose: pose,
            kitWide: kitWide,
            leadingPane: leadingPane,
            leadingBarInset: leadingBarInset,
            trailingBarInset: trailingBarInset,
            tabBarAtFoot: pose.tabBarAtFoot(windowSafeTop: windowSafeTop)
        )

        // Each layer is its own `if`, so each runs its own transition: the
        // overlay stays mounted in the shell (`ShellView`).
        return ZStack(alignment: .bottom) {
            if search.isOpen {
                DismissScrim(opacity: 0.7, color: Color(.ground), label: .searchClose, onClose: dismiss)
                    .transition(.opacity.animation(fade))
            }

            if search.isOpen {
                card
                    .frame(maxWidth: maxCardWidth, maxHeight: layout.maxCardHeight, alignment: .bottom)
                    .offset(y: max(0, dragOffset))
                    .gesture(canSwipeDown ? dismissDrag : nil)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: kitWide ? .bottomTrailing : .bottom)
                    .padding(.top, layout.top)
                    // The reader's bottom edge is already the keyboard's top.
                    .padding(.bottom, layout.bottom - keyboardOverlap)
                    .padding(.leading, layout.leading)
                    .padding(.trailing, layout.trailing)
                    .transition(cardTransition(keyboardOverlap: keyboardOverlap))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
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
                    onOpenPerson: { route in
                        fieldFocused = false
                        onOpenPerson(route)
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
                GlyphIcon(glyph: .search16, textStyle: .body)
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
                    if let first = search.topResult {
                        open(first)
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

    private func dismiss() {
        fieldFocused = false
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.close()
        }
    }
}
