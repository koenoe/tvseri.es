import Core
import SwiftUI
@testable import tvseries

/// Settings as the shell hosts it (`ShellView`): `SettingsForms` in
/// `DuoOverlayHost` with the shell's toast, opened at `navigation` once the
/// host has read the window's pose. `toast` and `presenter` are the
/// test's to read.
struct SettingsHost: View {
    @State var navigation: SettingsNavigation
    /// Connected apps' place, as the shell keeps it
    var connectedApps: ConnectedAppsPlace?
    let bar: CGFloat
    let presenter: OverlayPresenter<ShellSheet>
    let toast: ToastCenter

    init(
        navigation: SettingsNavigation,
        bar: CGFloat,
        presenter: OverlayPresenter<ShellSheet> = OverlayPresenter(),
        toast: ToastCenter = ToastCenter(),
        connectedApps: ConnectedAppsPlace? = nil
    ) {
        _navigation = State(initialValue: navigation)
        self.connectedApps = connectedApps
        self.bar = bar
        self.presenter = presenter
        self.toast = toast
    }

    var body: some View {
        let forms = SettingsForms(navigation: $navigation, connectedApps: connectedApps, trailingBarInset: bar, toast: toast, onClose: { presenter.close() })
        Color(.ground)
            .ignoresSafeArea()
            .duoOverlays(presenter, toast: toast, trailingBarInset: bar) { _ in
                forms.sheet()
            } cardHeader: { _ in
                EmptyView()
            } cardBody: { _, _ in
                forms.cardBody()
            } cardFill: { _, _ in
                forms.cardFill()
            } panels: { target in
                forms.panel(isOpen: target == .settings)
            }
            .task {
                // After the host has read the window's pose.
                await Task.yield()
                presenter.open(.settings)
            }
    }
}
