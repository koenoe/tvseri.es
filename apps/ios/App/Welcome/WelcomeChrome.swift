import Core
import SwiftUI

/// Shared horizontal grid geometry across Welcome's top chrome, step content,
/// floating bottom bar, and toast overlay.
enum WelcomeLayout {
    /// The gap between the top row's room (the steps' top bar,
    /// `WelcomeTopChrome`) and a step's first line.
    static let stepTopPadding: CGFloat = Spacing.s16

    /// The foot's search field: open wide it stops at 400, so it and
    /// Continue centre as one group under the content about as wide as the
    /// web's search (560), never the window's width (owner, 16 Dec); closed
    /// and held tall it fills the row beside Continue.
    static func searchMaxWidth(kitWide: Bool) -> CGFloat {
        kitWide ? 400 : .infinity
    }

    /// The foot's white capsule at its narrowest: beside the grids' search,
    /// and alone (Continue, Try again, and their ghost).
    static let primaryMinWidthBesideSearch: CGFloat = 124
    static let primaryMinWidth: CGFloat = 136

    /// The capsule's whole box at its least (its words' room and the `lg`
    /// padding): the ghost's width, so a centred foot open wide doesn't
    /// shift as the capsule lands.
    static func primaryLeastWidth(besideSearch: Bool) -> CGFloat {
        (besideSearch ? primaryMinWidthBesideSearch : primaryMinWidth) + 2 * CapsuleSize.lg.padding
    }

    static func horizontalInset(for pose: Pose, kitWide: Bool) -> CGFloat {
        if kitWide { return Spacing.s64 + Spacing.s32 }
        return switch pose {
        case .closed: Spacing.s24
        case .tall, .wide: Spacing.page
        }
    }

    static func introHorizontalInset(for pose: Pose) -> CGFloat {
        pose == .closed ? Spacing.s24 : Spacing.page
    }

    static func serviceColumnCount(for pose: Pose, kitWide: Bool) -> Int {
        if kitWide { return 6 }
        return switch pose {
        case .closed: 3
        case .tall, .wide: 4
        }
    }

    /// The services grid's `count` columns, 12 apart.
    static func serviceColumns(_ count: Int) -> [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: Spacing.s12), count: count)
    }

    /// Even column counts on unfolded/wide displays so posters split cleanly
    /// across the Duo centre fold.
    static func posterColumnCount(for pose: Pose, kitWide: Bool) -> Int {
        if kitWide { return 6 }
        return switch pose {
        case .closed: 3
        case .tall, .wide: 4
        }
    }

    /// The poster grid's `count` columns, the pose's gutter apart, tiles top-aligned.
    static func posterColumns(_ count: Int, pose: Pose) -> [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: pose.gutter, alignment: .top), count: count)
    }

    /// Whether a list's poster tiles carry a subline: the service a
    /// suggestion is on, where the list reads the member's services
    /// (Watching, On your services); Top rated and Trending have none. Its
    /// ghosts draw the line only there. A search's tiles always carry their
    /// year (`searchSubline`).
    static func posterSubline(_ list: WelcomeList) -> Bool {
        list.readsServices
    }

    /// A search's tiles carry their first air year under the title.
    static let searchSubline = true

    /// The poster grid's row gap: the gutter, never under 20.
    static func posterRowSpacing(for pose: Pose) -> CGFloat {
        max(pose.gutter, Spacing.s20)
    }

    static func stepSpacing(for pose: Pose) -> CGFloat {
        pose == .closed ? Spacing.s24 : Spacing.s32
    }

    static func cardPadding(for pose: Pose) -> CGFloat {
        pose == .closed ? Spacing.s20 : Spacing.cardPadLarge
    }
}

/// Glass pill step indicator matching prototype `.stepind.dots`: `16 × 6` white
/// pill for the active step, `6 × 6` dots for completed (`white/60`) and open
/// (`white/20`), inside a `24 pt` Liquid Glass capsule.
struct WelcomeStepIndicator: View {
    let index: Int
    let total: Int
    let label: String

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(spacing: Spacing.s6) {
            ForEach(0..<max(total, 1), id: \.self) { step in
                let isCurrent = step == index
                let isDone = step < index
                Capsule()
                    .fill(
                        isCurrent
                            ? Color.white
                            : Color.white.opacity(isDone ? 0.6 : 0.2)
                    )
                    .frame(width: isCurrent ? 16 : 6, height: 6)
            }
        }
        .animation(
            reduceMotion ? nil : .timingCurve(0.32, 0.72, 0, 1, duration: 0.32),
            value: index
        )
        .padding(.horizontal, 10)
        .frame(height: 24)
        .background(.ultraThinMaterial, in: .capsule)
        .background(.white.opacity(0.05), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .accessibilityElement()
        .accessibilityLabel(Text(verbatim: label))
    }
}

/// Centred step heading (display title + body line) shared by all five steps.
struct WelcomeStepHead: View {
    let title: String
    let bodyText: String

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(spacing: Spacing.s12) {
            Text(verbatim: title)
                .kitFont(.display)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
                .minimumScaleFactor(0.8)
                .frame(maxWidth: pose == .closed ? 320 : .infinity)
                .accessibilityAddTraits(.isHeader)
            Text(verbatim: bodyText)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.78))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: pose == .closed ? 320 : 520)
        }
        .frame(maxWidth: .infinity)
    }
}

extension View {
    /// The floating foot's room: one line on the steps' grid, the same for
    /// a step's controls, the skeleton's ghosts and the failed screen's Try
    /// again, so each lands where the one before stood.
    func welcomeFootFrame() -> some View {
        modifier(WelcomeFootFrame())
    }
}

private struct WelcomeFootFrame: ViewModifier {
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    func body(content: Content) -> some View {
        content
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .frame(maxWidth: .infinity)
            .padding(.top, Spacing.s8)
            .padding(.bottom, Spacing.s12)
    }
}
