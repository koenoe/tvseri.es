import SwiftUI

/// The window's layout parameters, measured once at the app's root and
/// handed down through the environment: the pose, the web's 768 type step
/// and, open wide, where the fold splits the page. Pose is a layout input,
/// never a reason to rebuild a screen: every screen reads these values from
/// its first frame (a pushed page or a sheet never starts closed and then
/// jumps), and nothing measures its own position to find the fold, so no
/// view's size can feed back into where the split falls.
nonisolated struct WindowLayout: Equatable {
    var pose = Pose.closed
    /// The web's second column (≥ 768 pt wide): the type tokens' step.
    var wide = false
    /// Open wide, the leading pane's width for content that starts at the
    /// page margin: up to the fold band's leading edge. `nil` when the panes
    /// stack (closed, held tall).
    var leadingPane: CGFloat?
    /// The window's own size, bars and keyboard included.
    var size = CGSize(width: 466, height: 678)
    /// The window's top safe area: the status bar's height where it runs
    /// across the top (held tall), 0 where it sits in the vertical bar.
    var safeTop: CGFloat = 0
    /// The window's width inside its side safe areas: the Duo's vertical
    /// bar (≈ 66, system) left out closed and open wide, the whole width
    /// where the bar is at the foot.
    var safeWidth: CGFloat = 400
    /// Duo closed: the vertical centre of the active outer-camera occlusion
    /// region in window coordinates, when the device reports one
    /// (`reservedRegions(kind: .occlusion)`), for aligning the floating wordmark.
    var cameraLine: CGFloat?

    init() {}

    /// - Parameters:
    ///   - size: the root's size inside the safe area.
    ///   - insets: the root's safe area (status bar, home indicator, the
    ///     sensor housing on its side, the keyboard).
    ///   - foldBand: the fold band's leading edge in the root's space, when
    ///     the device reports one (`reservedRegions(kind: .division)`).
    ///   - cameraLine: the outer camera's vertical centre in window coordinates,
    ///     when reported (`reservedRegions(kind: .occlusion)`).
    init(size: CGSize, insets: EdgeInsets, foldBand: CGFloat?, cameraLine: CGFloat? = nil) {
        let window = CGSize(width: size.width + insets.leading + insets.trailing, height: size.height + insets.top + insets.bottom)
        self.size = window
        safeTop = insets.top
        safeWidth = size.width
        pose = Pose(window)
        wide = window.width >= 768
        if pose == .closed, safeTop == 0 {
            self.cameraLine = cameraLine
        }
        if pose == .wide {
            // No band (a snapshot window, the closed display on its side):
            // the window's middle, as the hinge would be.
            let band = foldBand ?? window.width / 2 - Spacing.foldGap / 2 - insets.leading
            leadingPane = max(0, band - Spacing.page)
        }
    }
}

extension EnvironmentValues {
    /// Open wide, the leading pane's width for content at the page margin
    /// (`WindowLayout.leadingPane`); `nil` when panes stack.
    @Entry var leadingPane: CGFloat?
    /// The window's size (`WindowLayout.size`): shapes, not layout, read it
    /// (the hero shade's side tint).
    @Entry var windowSize = CGSize(width: 466, height: 678)
    /// The window's top safe area (`WindowLayout.safeTop`): where the
    /// navigation bar's row starts, for the floating wordmark.
    @Entry var windowSafeTop: CGFloat = 0
    /// The window's width inside its side safe areas (`WindowLayout.safeWidth`).
    @Entry var windowSafeWidth: CGFloat = 400
    /// Duo closed: the outer camera's vertical centre (`WindowLayout.cameraLine`).
    @Entry var windowCameraLine: CGFloat?
}

extension View {
    /// Measures the window once and hands its layout down: put it on the
    /// app's root (and a snapshot's), never on a screen.
    func windowLayout() -> some View {
        modifier(WindowLayoutReader())
    }
}

private struct WindowLayoutReader: ViewModifier {
    /// Nil until the window is measured: the content mounts with the real
    /// pose, never a guessed closed one corrected a frame later (9 Dec: the
    /// Library's split view mounted collapsed held tall, and its compact to
    /// regular change could leave the menu open over the page).
    @State private var layout: WindowLayout?

    func body(content: Content) -> some View {
        Color.clear
            // Ignore keyboard safe-area changes at the root so raising the
            // software keyboard (e.g. Search on Closed Duo) never shrinks the
            // overlay host or bounces background tabs.
            .ignoresSafeArea(.keyboard)
            // Measure an independent background root so child `.ignoresSafeArea` /
            // environment reads never feed back into `.onGeometryChange`.
            .onGeometryChange(for: WindowLayout.self) { proxy in
                let band = proxy.reservedRegions(kind: .division, options: .includeInactive)
                    .first { $0.frame.height > $0.frame.width && $0.frame.minX > 0 }
                    .map(\.frame.minX)
                let camera = proxy.reservedRegions(kind: .occlusion)
                    .first { $0.isActive && $0.frame.height > 0 && $0.frame.midY < proxy.size.height / 2 }
                    .map { $0.frame.midY + proxy.safeAreaInsets.top }
                return WindowLayout(size: proxy.size, insets: proxy.safeAreaInsets, foldBand: band, cameraLine: camera)
            } action: { layout = $0 }
            .overlay {
                if let layout {
                    measured(content, layout)
                }
            }
    }

    private func measured(_ content: Content, _ layout: WindowLayout) -> some View {
        content
            .environment(\.pose, layout.pose)
            .environment(\.kitWide, layout.wide)
            .environment(\.leadingPane, layout.leadingPane)
            .environment(\.windowSize, layout.size)
            .environment(\.windowSafeTop, layout.safeTop)
            .environment(\.windowSafeWidth, layout.safeWidth)
            .environment(\.windowCameraLine, layout.cameraLine)
    }
}
