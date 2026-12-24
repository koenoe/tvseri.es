import Core
import Observation
import SwiftUI

/// One floating toast message (`DESIGN.md`: Liquid Glass capsule, 6 s
/// auto-dismiss, swipe away, optional Undo and secondary action like
/// "Mark the N before too").
struct ToastItem: Identifiable, Equatable {
    let id = UUID()
    let message: String
    let isError: Bool
    let undoLabel: String?
    let undo: (@MainActor () async -> Void)?
    let extraLabel: String?
    let extra: (@MainActor () async -> Void)?
    /// Its action asks to sign in, where the toast is drawn
    /// (`SignInActions`), so it goes through that screen's overlay.
    var asksToSignIn = false

    init(
        message: String,
        isError: Bool = false,
        undoLabel: String? = nil,
        undo: (@MainActor () async -> Void)? = nil,
        extraLabel: String? = nil,
        extra: (@MainActor () async -> Void)? = nil
    ) {
        self.message = message
        self.isError = isError
        self.undoLabel = undoLabel
        self.undo = undo
        self.extraLabel = extraLabel
        self.extra = extra
    }

    static func == (lhs: ToastItem, rhs: ToastItem) -> Bool {
        lhs.id == rhs.id
    }
}

/// Holds the active floating toast on a screen (auto-clears after 6 s).
@MainActor
@Observable
final class ToastCenter {
    private(set) var current: ToastItem?
    /// The top of a bar pinned at the page's foot (a shelf's bulk bar,
    /// `libraryBulkBar`), in the window: the toast rises above it rather than
    /// over it. nil when there's none.
    var pinnedBarTop: CGFloat?
    @ObservationIgnored private var dismissTask: Task<Void, Never>?
    /// A toast waiting for the one on screen to leave (`showNext`).
    @ObservationIgnored private var queued: ToastItem?

    func show(
        _ message: String,
        isError: Bool? = nil,
        undoLabel: String? = nil,
        undo: (@MainActor () async -> Void)? = nil,
        extraLabel: String? = nil,
        extra: (@MainActor () async -> Void)? = nil
    ) {
        dismissTask?.cancel()
        let resolvedError = isError ?? (message.hasPrefix("Couldn’t") || message.hasPrefix("Couldn't"))
        let item = ToastItem(
            message: message,
            isError: resolvedError,
            undoLabel: undoLabel,
            undo: undo,
            extraLabel: extraLabel,
            extra: extra
        )
        withAnimation(.snappy(duration: 0.25)) {
            current = item
        }
        AccessibilityNotification.Announcement(message).post()
        scheduleDismiss(for: item.id)
    }

    /// Shows a toast once the one on screen has left, so it never replaces
    /// it (the passkey offer after the Welcome toast); at once when none is.
    /// Only the latest waits.
    func showNext(_ message: String, undoLabel: String? = nil, undo: (@MainActor () async -> Void)? = nil) {
        let item = ToastItem(message: message, undoLabel: undoLabel, undo: undo)
        guard current != nil else {
            show(item.message, isError: false, undoLabel: item.undoLabel, undo: item.undo)
            return
        }
        queued = item
    }

    /// Drops the toast waiting to show (the session it was for ended).
    func dropNext() {
        queued = nil
    }

    /// A write met an ended session (the web's `promptSignIn`): the toast
    /// asks to sign in, its action opening where sign-in starts.
    func showSignIn() {
        show(MarkingCopy.signInMessage, isError: true, undoLabel: MarkingCopy.signInLabel, undo: {})
        current?.asksToSignIn = true
    }

    func pause() {
        dismissTask?.cancel()
        dismissTask = nil
    }

    func resume(id: UUID) {
        guard current?.id == id, dismissTask == nil else { return }
        scheduleDismiss(for: id)
    }

    func dismiss(id: UUID? = nil) {
        if let id, current?.id != id { return }
        dismissTask?.cancel()
        dismissTask = nil
        withAnimation(.snappy(duration: 0.22)) {
            current = nil
        }
        if let next = queued {
            queued = nil
            show(next.message, isError: false, undoLabel: next.undoLabel, undo: next.undo)
        }
    }

    private func scheduleDismiss(for id: UUID) {
        dismissTask?.cancel()
        dismissTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(6))
            guard !Task.isCancelled else { return }
            self?.dismiss(id: id)
        }
    }
}

extension EnvironmentValues {
    @Entry var toastCenter: ToastCenter? = nil
}

/// Floating Liquid Glass toast capsule placed clear of the Duo's vertical bar,
/// fold, and Held Tall tab bar. Swiping down dismisses immediately.
struct ToastOverlay: View {
    let center: ToastCenter
    /// A sheet or modal over this overlay draws the toast itself: this one
    /// draws none, but stays mounted. Taken out instead, it still drew the
    /// next toast for a quarter second beside the modal's (12 Dec: two
    /// toasts mounted after a Settings save, in every pose).
    var isCovered = false
    /// The side margins; nil is the page's (`Spacing.page`). Welcome's cover
    /// passes its own grid's inset.
    var horizontalPadding: CGFloat? = nil
    /// Closed, the capsule runs the content width with its actions at the
    /// trailing end. Off by default (the toast hugs its words); Welcome's
    /// cover turns it on.
    var fillsClosedWidth = false

    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOverEnabled
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.signInActions) private var signInActions
    @State private var dragY: CGFloat = 0
    @GestureState private var isDragging = false
    /// The foot of this overlay in the window, to clear a pinned bar from.
    @State private var hostBottom: CGFloat = 0

    /// Open wide, how far past its side margin the toast starts: just right
    /// of the fold, whatever the margin. A wider margin (the welcome's 96)
    /// isn't added on top, or the right pane's toast wraps its words.
    private var foldClearance: CGFloat {
        guard kitWide else { return 0 }
        let foldEnd = Spacing.page + (leadingPane ?? 0) + Spacing.foldGap
        return max(0, foldEnd - (horizontalPadding ?? Spacing.page))
    }

    /// How far a pinned bar reaches up from this overlay's foot.
    private var barClearance: CGFloat {
        guard let top = center.pinnedBarTop else { return 0 }
        return max(0, hostBottom - top)
    }

    var body: some View {
        VStack {
            Spacer(minLength: 0)
            if !isCovered, let item = center.current {
                let hasMultipleLines = (item.undo != nil && item.extra != nil) || (typeSize.isAccessibilitySize && (item.undo != nil || item.extra != nil))
                let shape = hasMultipleLines ? AnyShape(RoundedRectangle(cornerRadius: 20)) : AnyShape(Capsule())
                let fullWidth = fillsClosedWidth && pose == .closed
                // One line is a 48 pt capsule: the words take 12 above and
                // below, the action its own 44 target, no padding stacked on it.
                let hasAction = item.undo != nil || item.extra != nil
                toastBody(item, stackActions: hasMultipleLines, fullWidth: fullWidth)
                    .padding(.leading, Spacing.s24)
                    .padding(.trailing, !hasMultipleLines && hasAction ? Spacing.s16 : Spacing.s24)
                    .frame(maxWidth: fullWidth ? .infinity : nil, alignment: .leading)
                    .glassEffect(.regular, in: shape)
                    .shadow(color: .black.opacity(0.32), radius: 16, y: 8)
                    .recordsSnapshotFrame("toast")
                    .offset(y: max(0, dragY))
                    .gesture(
                        DragGesture(minimumDistance: 8, coordinateSpace: .global)
                            .updating($isDragging) { _, isDragging, _ in isDragging = true }
                            .onChanged { value in
                                center.pause()
                                if value.translation.height > 0 {
                                    dragY = value.translation.height
                                }
                            }
                            .onEnded { value in
                                if value.translation.height > 32 {
                                    dragY = 0
                                    center.dismiss(id: item.id)
                                } else {
                                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.2)) { dragY = 0 }
                                    if !voiceOverEnabled {
                                        center.resume(id: item.id)
                                    }
                                }
                            }
                    )
                    .padding(.leading, foldClearance)
                    // Open wide, flush with the pane's trailing margin, where the page's actions end
                    .frame(maxWidth: .infinity, alignment: kitWide ? .trailing : .center)
                    .padding(.horizontal, horizontalPadding ?? Spacing.page)
                    .padding(.bottom, (pose.tabBarAtFoot(windowSafeTop: windowSafeTop) ? Spacing.s24 : Spacing.s16) + barClearance)
                    .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
                    .accessibilityElement(children: .contain)
                    .accessibilityAction(named: Text("Dismiss")) {
                        center.dismiss(id: item.id)
                    }
                    .onAppear {
                        if voiceOverEnabled { center.pause() }
                    }
                    .onChange(of: item.id) { _, _ in
                        if voiceOverEnabled { center.pause() }
                    }
                    .onChange(of: voiceOverEnabled) { _, enabled in
                        if enabled {
                            center.pause()
                        } else {
                            center.resume(id: item.id)
                        }
                    }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        // A toast handed over to or back from a modal pops, as when this
        // overlay came and went whole: only a toast's own arrival moves.
        .animation(nil, value: isCovered)
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).maxY } action: { hostBottom = $0 }
        .onChange(of: isDragging) { _, isDragging in
            if !isDragging { dragStopped() }
        }
        .allowsHitTesting(!isCovered && center.current != nil)
        .sensoryFeedback(.error, trigger: center.current?.id) { _, _ in
            !isCovered && center.current?.isError == true
        }
    }

    /// The swipe is over. iOS can take the touch away (a call, a swipe up to
    /// the app switcher) without `onEnded`: the toast goes back and its
    /// seconds run again, or it stayed up for good. After an `onEnded` there
    /// is nothing left to do here.
    private func dragStopped() {
        if dragY != 0 {
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.2)) { dragY = 0 }
        }
        if !voiceOverEnabled, let item = center.current { center.resume(id: item.id) }
    }

    @ViewBuilder
    private func toastBody(_ item: ToastItem, stackActions: Bool, fullWidth: Bool) -> some View {
        let lines: Int? = typeSize.isAccessibilitySize ? nil : 2
        if stackActions {
            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(item.message)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                    .lineLimit(lines)
                    .padding(.top, Spacing.s12)
                HStack(spacing: Spacing.s12) {
                    if let extra = item.extra, let extraLabel = item.extraLabel {
                        actionButton(extraLabel, itemID: item.id, action: extra)
                    }
                    if let undo = item.undo {
                        actionButton(item.undoLabel ?? "Undo", itemID: item.id, action: action(of: item, undo: undo))
                    }
                }
                .padding(.bottom, Spacing.s4)
            }
        } else {
            HStack(spacing: Spacing.s12) {
                Text(item.message)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                    .lineLimit(lines)
                    .padding(.vertical, Spacing.s12)
                if fullWidth, item.extra != nil || item.undo != nil {
                    Spacer(minLength: 0)
                }
                if let extra = item.extra, let extraLabel = item.extraLabel {
                    actionButton(extraLabel, itemID: item.id, action: extra)
                }
                if let undo = item.undo {
                    actionButton(item.undoLabel ?? "Undo", itemID: item.id, action: action(of: item, undo: undo))
                }
            }
        }
    }

    /// A sign-in toast's action asks where this toast is drawn.
    private func action(of item: ToastItem, undo: @escaping @MainActor () async -> Void) -> @MainActor () async -> Void {
        if item.asksToSignIn {
            let signIn = signInActions
            return { signIn.ask() }
        }
        return undo
    }

    private func actionButton(_ label: String, itemID: UUID, action: @escaping @MainActor () async -> Void) -> some View {
        Button {
            center.dismiss(id: itemID)
            Task { await action() }
        } label: {
            Text(label)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s8)
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}
