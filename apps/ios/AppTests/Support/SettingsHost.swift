import Core
import SwiftUI
@testable import tvseries

/// Settings as the shell hosts it (`ShellView`): `SettingsForms` in
/// `DuoOverlayHost` with the shell's toast, opened at `navigation` once the
/// host has read the window's pose. `toast` and `presenter` are the
/// test's to read.
struct SettingsHost: View {
    @State var navigation: SettingsNavigation
    @State private var place = SettingsPlace()
    let bar: CGFloat
    let presenter: OverlayPresenter<ShellSheet>
    let toast: ToastCenter
    /// A bright stand-in for Home's art behind Settings, in place of the
    /// plain ground: what the card's surface must not let through.
    let overArt: Bool

    init(navigation: SettingsNavigation, bar: CGFloat, presenter: OverlayPresenter<ShellSheet> = OverlayPresenter(), toast: ToastCenter = ToastCenter(), overArt: Bool = false) {
        _navigation = State(initialValue: navigation)
        self.bar = bar
        self.presenter = presenter
        self.toast = toast
        self.overArt = overArt
    }

    private var behind: AnyShapeStyle {
        overArt ? AnyShapeStyle(Self.art) : AnyShapeStyle(Color(.ground))
    }

    /// Bright art, yellow to cyan, as Home's brightest hero
    static let art = LinearGradient(colors: [Color.yellow, Color.orange, Color(red: 0.2, green: 0.8, blue: 0.9)], startPoint: .topLeading, endPoint: .bottomTrailing)

    var body: some View {
        let forms = SettingsForms(navigation: $navigation, place: place, trailingBarInset: bar, toast: toast, onClose: { presenter.close() })
        Rectangle()
            .fill(behind)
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
