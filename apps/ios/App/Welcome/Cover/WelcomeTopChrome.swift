import Core
import SwiftUI

/// The cover's top row, on the hardware's line in each pose (the status
/// clock open wide and held tall, the outer camera closed): Back and the
/// step dots on a step, `Later` everywhere but the last step. It stands in
/// from a camera that reaches it, wherever the system reports one, and held
/// tall from the clock.
///
/// On a step the row is the cover's top `safeAreaBar` itself, as the foot's
/// controls are the bottom one's, so the step's scroll fades under it with
/// the same soft edge. A bar holding only an empty spacer, with the row
/// floating over it, showed no edge on the device (owner, 16 Dec). The
/// opening reserves no room, so its `Later` floats over the full-bleed art.
///
/// Both start at the window's top, not the safe one: held tall the row sits
/// wholly in the status bar, and drawn above a bar that began under it, it
/// was outside that bar and no tap reached Back (owner, 27 Dec).
struct WelcomeTopChrome: View {
    /// Where the row sits: over the cover on the opening, in the top bar on
    /// a step. Both put it on the same line in the window.
    enum Placement {
        case floating
        case bar
    }

    /// Nil on the opening, which has only `Later`.
    let step: Step?
    let laterLabel: String
    let showsLater: Bool
    let placement: Placement
    let onBack: () -> Void
    let onLater: () -> Void

    struct Step: Equatable {
        let index: Int
        let total: Int
        let label: String
        let canGoBack: Bool
        let backLabel: String
        /// False while the answer loads: Back and the dots stand in for the
        /// step's, touching nothing and silent to VoiceOver.
        var isLive = true
    }

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.isSceneCaptured) private var captured
    @Environment(\.windowSize) private var windowSize
    @State private var barTrailing: CGFloat = 0
    @State private var dotsWidth: CGFloat = 0
    @State private var laterWidth: CGFloat = 0
    @State private var camera = WelcomeCameraClearance()

    var body: some View {
        row
            .padding(.top, Self.top(pose: pose, windowSafeTop: windowSafeTop, cameraLine: windowCameraLine))
            // The bar's foot is never above the safe top, where the step starts
            .frame(minHeight: placement == .bar ? windowSafeTop : nil, alignment: .top)
    }

    @ViewBuilder
    private var row: some View {
        let insets = clearance.insets(base: baseInset)
        ZStack {
            if let step, !dotsBesideBack {
                indicator(step)
            }
            HStack(spacing: Spacing.s12) {
                if let step, step.canGoBack {
                    Button(step.backLabel, systemImage: "chevron.left", action: onBack)
                        .labelStyle(.iconOnly)
                        .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                        .foregroundStyle(.primary)
                        .buttonStyle(.glassCircle(SheetClose.diameter))
                        .allowsHitTesting(step.isLive)
                        .accessibilityHidden(!step.isLive)
                }
                if let step, dotsBesideBack {
                    indicator(step)
                }
                Spacer(minLength: 0)
                if showsLater {
                    WelcomeLaterPill(label: laterLabel, action: onLater)
                        .recordsSnapshotFrame("welcome-top-later")
                        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { laterWidth = $0 }
                }
            }
            .padding(.leading, insets.leading)
            .padding(.trailing, insets.trailing)
        }
        // Grows down from its line with the text size, never clipping
        // `Later`: 44 at the default sizes, as Back.
        .frame(minHeight: Self.rowHeight(typeSize))
        .frame(maxWidth: .infinity)
        .background {
            if pose == .tall {
                TopBarTrailingInset(inset: $barTrailing)
            }
            Color.clear.onGeometryChange(for: WelcomeCameraClearance.self) { proxy in
                let cameras = proxy.reservedRegions(kind: .occlusion).filter(\.isActive).map(\.frame)
                return WelcomeCameraClearance(cameras: cameras, row: CGRect(origin: .zero, size: proxy.size))
            } action: { camera = $0 }
        }
    }

    /// Closed upright the row is too narrow for the dots centred between
    /// Back and the server's `Later` beside the camera, so they follow Back;
    /// held tall too when the clock widens or the text grows.
    private var dotsBesideBack: Bool {
        guard pose == .tall else { return pose == .closed }
        guard showsLater else { return typeSize.isAccessibilitySize }
        let room = (windowSize.width - dotsWidth) / 2 - clearance.trailing
        return room < laterWidth + Spacing.s12
    }

    private func indicator(_ step: Step) -> some View {
        WelcomeStepIndicator(index: step.index, total: step.total, label: step.label)
            .allowsHitTesting(false)
            .accessibilityHidden(!step.isLive)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { dotsWidth = $0 }
    }

    /// The measured clearance; closed upright with no region reported at
    /// all (the window's own read found none either), the outer camera's
    /// usual reach, so `Later` never sits where touches are suppressed.
    private var clearance: WelcomeCameraClearance {
        // The open display's row sits on the status line, clear of its
        // camera (device-checked); held tall the clock is on that line, open
        // wide in the vertical bar.
        if pose == .tall {
            return WelcomeCameraClearance(trailing: TopBarTrailingInset.clearance(bar: barTrailing, captured: captured))
        }
        guard !kitWide else { return WelcomeCameraClearance() }
        guard camera == WelcomeCameraClearance(), pose == .closed, windowSafeTop == 0, windowCameraLine == nil else {
            return camera
        }
        return WelcomeCameraClearance(trailing: WelcomeCameraClearance.unreportedClosedTrailing)
    }

    /// The opening's inset over the art, the steps' in the bar: a failed
    /// or loading step's row (no step yet) keeps the step's.
    private var baseInset: CGFloat {
        switch placement {
        case .floating: WelcomeLayout.introHorizontalInset(for: pose)
        case .bar: WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide)
        }
    }

    /// The row's height: Back's 44, or `Later`'s line and its padding when
    /// the reader's text size makes that taller, so it never clips at the
    /// accessibility sizes. The wider of the two widths' lines, so the room
    /// a step keeps is never short of the row.
    static func rowHeight(_ typeSize: DynamicTypeSize) -> CGFloat {
        let line = max(KitFont.bodySm.lineBox(wide: false, typeSize: typeSize), KitFont.bodySm.lineBox(wide: true, typeSize: typeSize))
        return max(SheetClose.diameter, line + WelcomeLaterPill.verticalPadding * 2)
    }

    /// The row's top in the window: centred on the wordmark's line, the
    /// status clock's open wide and held tall and the outer camera's closed;
    /// under the status bar on an upright iPhone. A taller row (larger
    /// text) keeps this top and grows down.
    static func top(pose: Pose, windowSafeTop: CGFloat, cameraLine: CGFloat?) -> CGFloat {
        switch pose {
        case .wide, .tall:
            FloatingWordmark.top(pose: pose, windowSafeTop: windowSafeTop, height: SheetClose.diameter)
        case .closed:
            if windowSafeTop > 0 {
                windowSafeTop + Spacing.s6
            } else {
                max(Spacing.s16, (cameraLine ?? FloatingWordmark.closedCameraLine) - SheetClose.diameter / 2)
            }
        }
    }
}

/// `Later`: the cover's way out, a glass capsule as tall as Back, taller
/// with the text.
private struct WelcomeLaterPill: View {
    static let verticalPadding = Spacing.s6

    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(verbatim: label)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.9))
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Self.verticalPadding)
                .frame(minHeight: SheetClose.diameter)
                .glassEffect(.regular.interactive(), in: .capsule)
        }
        .buttonStyle(.plain)
    }
}
