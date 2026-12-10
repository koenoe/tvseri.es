import SwiftUI
import UIKit

/// The keyboard as a window sees it. Its notifications give the end frame in
/// screen coordinates, which aren't a window's on a Duo open wide or in a
/// scene that doesn't fill the screen, and its height isn't how much of the
/// window it covers (a floating or undocked keyboard covers less, or nothing).
nonisolated enum KeyboardFrame {
    /// The keyboard's end frame from one of its notifications, in `window`'s
    /// coordinates.
    @MainActor
    static func end(from userInfo: [AnyHashable: Any]?, in window: UIWindow?) -> CGRect {
        let rawValue = userInfo?[UIResponder.keyboardFrameEndUserInfoKey]
        let rawFrame: CGRect = (rawValue as? NSValue)?.cgRectValue
            ?? (rawValue as? CGRect)
            ?? .zero
        guard !rawFrame.isEmpty, let window else { return rawFrame }
        return window.convert(rawFrame, from: window.screen.coordinateSpace)
    }

    /// How much of `bounds` the keyboard covers, from its top edge down:
    /// 0 while it's hidden or below them.
    static func overlap(_ frame: CGRect, in bounds: CGRect) -> CGFloat {
        frame.isEmpty ? 0 : max(0, bounds.maxY - frame.minY)
    }

    /// The active scene's key window, where the keyboard's frame is read.
    @MainActor
    static var keyWindow: UIWindow? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.keyWindow != nil }?
            .keyWindow
    }
}

extension View {
    /// Follows the keyboard's end frame in the key window as it shows, moves
    /// and hides (`.zero` once hidden), on an ease-out of the keyboard's
    /// duration: about three frames behind the keyboard, on another curve.
    /// A view that must ride the keyboard keeps the keyboard's safe area
    /// instead, as Search's card does (10 Dec).
    func onKeyboardFrameChange(_ action: @escaping (CGRect) -> Void) -> some View {
        modifier(KeyboardFrameObserver(action: action))
    }
}

private struct KeyboardFrameObserver: ViewModifier {
    let action: (CGRect) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)) { note in
                deliver(KeyboardFrame.end(from: note.userInfo, in: KeyboardFrame.keyWindow), note)
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { note in
                deliver(.zero, note)
            }
    }

    private func deliver(_ frame: CGRect, _ note: Notification) {
        let duration = (note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double) ?? 0.25
        let animation: Animation? = (reduceMotion || duration <= 0) ? nil : .easeOut(duration: duration)
        withAnimation(animation) {
            action(frame)
        }
    }
}
