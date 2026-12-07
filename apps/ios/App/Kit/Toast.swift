import Observation
import SwiftUI

/// One floating toast message (DESIGN.md, Different from the web: Liquid Glass
/// capsule, 6 s auto-dismiss, swipe away, optional Undo action).
struct ToastItem: Identifiable, Equatable {
    let id = UUID()
    let message: String
    let undoLabel: String?
    let undo: (@MainActor () async -> Void)?

    init(message: String, undoLabel: String? = nil, undo: (@MainActor () async -> Void)? = nil) {
        self.message = message
        self.undoLabel = undoLabel
        self.undo = undo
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
    @ObservationIgnored private var dismissTask: Task<Void, Never>?

    func show(_ message: String, undoLabel: String? = nil, undo: (@MainActor () async -> Void)? = nil) {
        dismissTask?.cancel()
        let item = ToastItem(message: message, undoLabel: undoLabel, undo: undo)
        withAnimation(.snappy(duration: 0.25)) {
            current = item
        }
        dismissTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(6))
            guard !Task.isCancelled else { return }
            self?.dismiss(id: item.id)
        }
    }

    func dismiss(id: UUID? = nil) {
        if let id, current?.id != id { return }
        dismissTask?.cancel()
        dismissTask = nil
        withAnimation(.snappy(duration: 0.22)) {
            current = nil
        }
    }
}

/// Floating Liquid Glass toast capsule placed clear of the Duo's vertical bar,
/// fold, and Held Tall tab bar. Swiping down dismisses immediately.
struct ToastOverlay: View {
    let center: ToastCenter

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var dragY: CGFloat = 0

    var body: some View {
        VStack {
            Spacer(minLength: 0)
            if let item = center.current {
                HStack(spacing: Spacing.s12) {
                    Text(item.message)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(.white)
                        .lineLimit(2)
                    if let undo = item.undo {
                        Button {
                            center.dismiss(id: item.id)
                            Task { await undo() }
                        } label: {
                            Text(item.undoLabel ?? "Undo")
                                .kitFont(.bodySm, weight: .semibold)
                                .underline()
                                .foregroundStyle(.white)
                                .padding(.vertical, Spacing.s4)
                                .padding(.horizontal, Spacing.s8)
                                .contentShape(.rect)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s12)
                .glassEffect(.regular, in: .capsule)
                .shadow(color: .black.opacity(0.32), radius: 16, y: 8)
                .offset(y: max(0, dragY))
                .gesture(
                    DragGesture(minimumDistance: 8)
                        .onChanged { value in
                            if value.translation.height > 0 {
                                dragY = value.translation.height
                            }
                        }
                        .onEnded { value in
                            if value.translation.height > 32 {
                                dragY = 0
                                center.dismiss(id: item.id)
                            } else {
                                withAnimation(.snappy(duration: 0.2)) { dragY = 0 }
                            }
                        }
                )
                .frame(maxWidth: kitWide ? leadingPane : nil)
                .frame(maxWidth: .infinity, alignment: kitWide ? .leading : .center)
                .padding(.horizontal, Spacing.page)
                .padding(.bottom, pose == .tall ? Spacing.s24 : Spacing.s16)
                .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
                .accessibilityAction(named: Text("Dismiss")) {
                    center.dismiss(id: item.id)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .allowsHitTesting(center.current != nil)
    }
}
