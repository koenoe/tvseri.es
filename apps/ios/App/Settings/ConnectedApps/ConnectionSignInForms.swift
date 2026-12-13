import Core
import SwiftUI

/// Asks the shell to open a service's sign-in page over everything, as
/// Settings' Connect does.
struct OpenConnectionSignInAction {
    let open: @MainActor (ConnectionSignInTarget) -> Void

    @MainActor func callAsFunction(_ target: ConnectionSignInTarget) {
        open(target)
    }
}

extension EnvironmentValues {
    /// A no-op outside the shell (previews, isolated snapshot hosts).
    @Entry var openConnectionSignIn = OpenConnectionSignInAction { _ in }
}

/// The sign-in's three forms, for the shell's one host (as `SettingsForms`).
@MainActor
struct ConnectionSignInForms {
    let model: AppModel
    var leadingBarInset: CGFloat = 0
    var trailingBarInset: CGFloat = 0
    let onClose: () -> Void
    let onFinished: @MainActor (ConnectionSignInTarget, ConnectionSignIn.Outcome) -> Void

    @ViewBuilder
    func sheet(_ target: ConnectionSignInTarget) -> some View {
        page(target, whole: true)
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
    }

    @ViewBuilder
    func cardHeader(_ target: ConnectionSignInTarget) -> some View {
        ConnectionSignInHeader(target: target, onClose: onClose)
    }

    @ViewBuilder
    func cardBody(_ target: ConnectionSignInTarget) -> some View {
        page(target, whole: false)
    }

    /// Open wide: the full-width card over the page.
    @ViewBuilder
    func panel(_ target: ConnectionSignInTarget?) -> some View {
        WideModalOverlay(
            item: target,
            leadingBarInset: leadingBarInset,
            trailingBarInset: trailingBarInset,
            onClose: onClose
        ) { target in
            page(target, whole: true)
        } background: { _ in
            PanelMaterialFill()
        }
    }

    private func page(_ target: ConnectionSignInTarget, whole: Bool) -> some View {
        ConnectionSignInPage(
            target: target,
            model: model,
            whole: whole,
            onClose: onClose,
            onFinished: { onFinished(target, $0) }
        )
    }
}
