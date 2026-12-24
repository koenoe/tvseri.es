import Core
import SwiftUI

/// What a pass has only once it's open. On its page it's there; the stack's
/// own copy hangs it over what follows, laid out once and taking no room:
/// on the way up what's under it moves down (`PassMovesDown`) and the pass's
/// foot with it (`PassGroundGrows`), so the page's copy takes over without a
/// jump and no frame lays the pass out.
struct PassOpenedOnly<Content: View>: View {
    @ViewBuilder let content: () -> Content

    @Environment(\.passPlace) private var place
    @Environment(\.passFlight) private var flight

    var body: some View {
        if place?.isOpened == true {
            content()
        } else if let place, flight != nil {
            Color.clear
                .frame(height: 0)
                .overlay(alignment: .topLeading) {
                    content()
                        .fixedSize(horizontal: false, vertical: true)
                        .background { GeometryReader { Color.clear.preference(key: PassExtra.self, value: $0.size.height) } }
                        .modifier(ComesIn(id: place.id))
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }
}

/// What an opened pass alone has: in once its room is there
private struct ComesIn: ViewModifier {
    let id: String

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.opacity(flight?.filled(id) ?? 0)
    }
}

/// How tall it is, for `PassHeights`: none where the pass has none, so one
/// connected again has nothing left over
struct PassExtra: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value += nextValue() }
}

/// What stands under a `PassOpenedOnly`
struct PassMovesDown: ViewModifier {
    @Environment(\.passPlace) private var place
    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.offset(y: place.map { $0.isOpened ? 0 : flight?.growth($0.id) ?? 0 } ?? 0)
    }
}

/// The opened pass's whole ground over the resting one, drawn once and cut
/// at the foot as it comes down. The two differ by their glows' spread
/// alone: it fades in over the first quarter of the way
struct PassGroundGrows: View {
    let id: PassFace.ID
    let look: PassLook

    @Environment(\.passFlight) private var flight

    var body: some View {
        if let height = flight?.heights[id], height.extra > 0 {
            PassGround(look: look)
                .frame(height: height.opened)
                .modifier(Cut(id: id, resting: height.atRest))
                .allowsHitTesting(false)
        }
    }

    private struct Cut: ViewModifier {
        let id: PassFace.ID
        let resting: Double

        @Environment(\.passFlight) private var flight

        func body(content: Content) -> some View {
            content
                .clipShape(Foot(height: resting + (flight?.growth(id) ?? 0)))
                .opacity(min(1, (flight?.grown(id) ?? 0) * 4))
        }
    }

    private struct Foot: Shape {
        let height: Double

        nonisolated func path(in rect: CGRect) -> Path {
            RoundedRectangle(cornerRadius: PassGround.radius, style: .continuous).path(in: CGRect(x: rect.minX, y: rect.minY, width: rect.width, height: height))
        }
    }
}
