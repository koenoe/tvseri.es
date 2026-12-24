import SwiftUI

/// The one host every screen presents its overlays through, in the pose's
/// form: held tall and on an upright iPhone the system `.sheet`, the Duo
/// closed the in-page `ClosedBottomCard`, open wide the screen's panels (popover, modal or
/// inspector). It keeps the `OverlayPresenter` in step with the pose and
/// feeds it the sheet's real dismissal, and draws the screen's toast above
/// the page unless a sheet or a full modal carries its own.
struct DuoOverlayHost<Target: DuoOverlay, Sheet: View, CardHeader: View, CardBody: View, CardFill: View, Panels: View>: ViewModifier {
    let presenter: OverlayPresenter<Target>
    var toast: ToastCenter?
    /// For a host outside a tab's content (the shell): the vertical bar's
    /// width, so the card clears it once (`ClosedBottomCard`).
    var trailingBarInset: CGFloat?
    /// The overlay's live state across a pose change (the stepped episode).
    var carry: ((Target) -> Target)?
    @ViewBuilder let sheet: (Target) -> Sheet
    @ViewBuilder let cardHeader: (Target) -> CardHeader
    @ViewBuilder let cardBody: (Target, _ maxContentHeight: CGFloat) -> CardBody
    @ViewBuilder let cardFill: (Target, _ expanded: Bool) -> CardFill
    /// Open wide, the screen's panels for the panel target (nil when none
    /// is up), mounted throughout so their removals animate.
    @ViewBuilder let panels: (Target?) -> Panels

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.signInActions) private var signInActions
    @State private var signIn = SignInHandoff()

    func body(content: Content) -> some View {
        @Bindable var presenter = presenter
        let _ = signIn.track(signInActions, presenter: presenter)
        content
            // Scrolling inside an in-page overlay never pops its page.
            .background {
                NavigationPopLock(locked: presenter.inPageTarget != nil)
                    .frame(width: 0, height: 0)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
            .sheet(item: $presenter.presentedSheet, onDismiss: { presenter.sheetDidDismiss() }) { target in
                sheet(target)
                    .onAppear { presenter.sheetDidAppear() }
            }
            .overlay {
                if !kitWide {
                    ClosedBottomCard(
                        item: presenter.cardTarget,
                        style: \.cardStyle,
                        trailingBarInset: trailingBarInset,
                        onClose: { presenter.close() },
                        header: cardHeader,
                        content: cardBody,
                        background: cardFill
                    )
                }
            }
            .overlay {
                if kitWide {
                    panels(presenter.panelTarget)
                }
            }
            .overlay {
                if let toast {
                    ToastOverlay(center: toast, isCovered: coversToast)
                }
            }
            .onAppear {
                presenter.reduceMotion = reduceMotion
                syncLayout()
            }
            .onChange(of: pose) { syncLayout() }
            .onChange(of: kitWide) { syncLayout() }
            .onChange(of: barAtFoot) { syncLayout() }
            .onChange(of: reduceMotion) { _, reduce in presenter.reduceMotion = reduce }
            .onDisappear { presenter.settle() }
            // Sign-in asked from inside this host's overlay (a mark in the
            // episode card, a key on the Remote) starts once that overlay
            // has gone (`SignInHandoff`).
            .environment(\.signInActions, signIn.actions)
    }

    /// A sheet and a full modal show the toast inside themselves.
    private var coversToast: Bool {
        presenter.sheetTarget != nil || presenter.inPageTarget?.wideForm == .modal
    }

    private var barAtFoot: Bool { pose.tabBarAtFoot(windowSafeTop: windowSafeTop) }

    private func syncLayout() {
        presenter.syncLayout(pose: pose, wide: kitWide, barAtFoot: barAtFoot, carry: carry)
    }
}

extension EnvironmentValues {
    /// Whether the screen draws the Duo's vertical bar (the tab bar beside
    /// the page), whose room the side safe area keeps. A screen that covers
    /// the tabs draws none (the welcome's full-screen cover): its closed
    /// card and wide modal then span the window less their 8 pt margins,
    /// as a system sheet would, instead of leaving the bar's room empty
    /// with the page showing through it (owner, 16 Dec).
    @Entry var drawsSideBar = true
}

extension View {
    /// Presents `presenter`'s overlays in the pose's form (`DuoOverlayHost`).
    func duoOverlays<Target: DuoOverlay, Sheet: View, CardHeader: View, CardBody: View, CardFill: View, Panels: View>(
        _ presenter: OverlayPresenter<Target>,
        toast: ToastCenter? = nil,
        trailingBarInset: CGFloat? = nil,
        carry: ((Target) -> Target)? = nil,
        @ViewBuilder sheet: @escaping (Target) -> Sheet,
        @ViewBuilder cardHeader: @escaping (Target) -> CardHeader,
        @ViewBuilder cardBody: @escaping (Target, _ maxContentHeight: CGFloat) -> CardBody,
        @ViewBuilder cardFill: @escaping (Target, _ expanded: Bool) -> CardFill,
        @ViewBuilder panels: @escaping (Target?) -> Panels
    ) -> some View {
        modifier(DuoOverlayHost(
            presenter: presenter,
            toast: toast,
            trailingBarInset: trailingBarInset,
            carry: carry,
            sheet: sheet,
            cardHeader: cardHeader,
            cardBody: cardBody,
            cardFill: cardFill,
            panels: panels
        ))
    }
}
