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
            maxCardHeight: maxCardHeight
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
    /// The tab's insets on show, applied once with container horizontal safe
    /// areas ignored so they are never double-counted.
    var insets = ShellTabInsets()
    let onOpen: (SearchTarget) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.windowSize) private var windowSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var fieldFocused: Bool
    @State private var drag = OverlayDrag()
    @State private var fallbackWindowInsets: EdgeInsets = EdgeInsets()

    private var session: SearchSession { search.session }

    private func open(_ target: SearchTarget) {
        fieldFocused = false
        onOpen(target)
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
                session.onEnterAheadMatch = nil
            }
        }
        .onChange(of: session.query) { _, next in
            if search.isOpen {
                session.updateQuery(next, model: model)
            }
        }
        .onChange(of: session.asksSignIn) { _, asks in
            if asks {
                AccessibilityNotification.Announcement(String(localized: .searchMembersSignIn)).post()
            }
        }
    }

    private func didOpen() {
        // Not as it closes: the card leaves from where a swipe down let go.
        // Unanimated: opening's own animation would slide the next one up.
        var still = Transaction()
        still.disablesAnimations = true
        withTransaction(still) { drag.putBack() }
        if let window = UIApplication.shared.activeKeyWindow?.safeAreaInsets {
            fallbackWindowInsets = EdgeInsets(
                top: window.top,
                leading: window.left,
                bottom: window.bottom,
                trailing: window.right
            )
        }
        session.syncAuthScope(signedIn: model.phase == .signedIn)
        session.onEnterAheadMatch = { open(SearchTarget($0)) }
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
            leadingBarInset: insets.leading,
            trailingBarInset: insets.trailing,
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
                    .modifier(FollowsDrag(drag: drag, axis: .vertical))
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
                    session: session,
                    desktopLayout: pose == .tall,
                    onOpen: open,
                    onRetry: { session.retry(model: model) }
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
        if session.showsRecents {
            return !session.recent.isEmpty
        }
        return session.asksSignIn || session.isShowingGhosts || session.results != nil || !session.members.isEmpty || session.failedQuery != nil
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
                    // Return opens the first result as drawn (the web's Enter).
                    if let first = session.topResult {
                        open(SearchTarget(first))
                    } else {
                        session.submitImmediately(model: model, openTopOnArrive: true)
                        fieldFocused = false
                    }
                }
                .accessibilityLabel(Text(.searchFieldLabel))
                .accessibilitySortPriority(3)

                if !session.query.isEmpty {
                    Button {
                        session.clear()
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
            .padding(.trailing, session.query.isEmpty ? Spacing.s12 : Spacing.s2)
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
                drag.pull(to: max(0, value.translation.height))
            }
            .onEnded { value in
                drag.release()
                let end = ClosedCardDragMath.outcome(
                    dy: value.translation.height,
                    predicted: value.predictedEndTranslation.height,
                    sizing: .fit,
                    expanded: false
                )
                if end == .dismiss {
                    dismiss()
                } else {
                    withAnimation(.snappy(duration: 0.25)) { drag.putBack() }
                }
            }
    }

    private var effectiveSafeArea: EdgeInsets {
        EdgeInsets(
            top: insets.top > 0 ? insets.top : fallbackWindowInsets.top,
            leading: 0,
            bottom: insets.bottom > 0 ? insets.bottom : fallbackWindowInsets.bottom,
            trailing: 0
        )
    }

    private func dismiss() {
        fieldFocused = false
        withAnimation(SearchState.motion(reduceMotion: reduceMotion)) {
            search.close()
        }
    }
}
