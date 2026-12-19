import Core
import SwiftUI

/// The offline page as drawn: one of four stills that take turns, the line
/// that fits it, what needs the connection, and Try again.
struct OfflineScreen: View {
    let scene: AppScenes.OfflineScene
    let still: AppScenes.HeadlineStill
    /// What needs the connection: "Home", "This series".
    let page: LocalizedStringResource
    /// A try is running.
    let busy: Bool
    let retry: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.backOnline) private var backOnline
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let picture = OfflineStill(rawValue: still.id) ?? .severance
        let focal = CSSObjectPosition.parse(pose == .wide ? still.position : still.phonePosition)
        SceneStage(
            ground: Color(ink: still.ground),
            quote: still.quote,
            credit: still.credit,
            stillHeight: picture.height(pose)
        ) {
            FocalStillImage(bundled: picture.image, focalPoint: UnitPoint(x: focal.x, y: focal.y))
                .modifier(FairyLights(dimmed: picture.waitsDimmed && (reduceMotion || !backOnline)))
        } words: {
            VStack(alignment: .leading, spacing: 0) {
                SceneHeading(
                    code: scene.code,
                    kicker: scene.kicker,
                    title: still.headline,
                    line: scene.body(for: String(localized: page))
                )
                TryAgainButton(.capsule(.md), pending: busy, retry: retry)
                    .padding(.top, 22)
                if pose != .wide {
                    StillCredit(quote: still.quote, credit: still.credit)
                        .padding(.top, Spacing.s20)
                }
            }
            .opacity(backOnline && !reduceMotion ? 0 : 1)
            .recordsSnapshotFrame("offline-words")
        }
    }
}

/// The bundled pictures, by the server's ids: they have to be in the app.
enum OfflineStill: String {
    case dark, severance, stranger, xfiles

    var image: ImageResource {
        switch self {
        case .dark: .stillDark
        case .severance: .stillSeverance
        case .stranger: .stillStranger
        case .xfiles: .stillXfiles
        }
    }

    /// The share of the page's height that keeps the subject clear of the
    /// words: the raincoat, Mulder and Scully, the lights.
    func height(_ pose: Pose) -> CGFloat {
        switch self {
        case .dark: pose == .wide ? 1 : 0.75
        case .severance: 1
        case .stranger: pose == .wide ? 0.85 : 0.65
        case .xfiles: pose == .wide ? 1 : 0.91
        }
    }

    /// Joyce's fairy lights are low until the connection answers.
    var waitsDimmed: Bool { self == .stranger }
}

private struct FairyLights: ViewModifier {
    let dimmed: Bool

    func body(content: Content) -> some View {
        content
            .saturation(dimmed ? 0.8 : 1)
            .colorMultiply(Color(white: dimmed ? 0.74 : 1))
    }
}
