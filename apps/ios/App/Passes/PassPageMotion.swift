import Core
import SwiftUI

/// What takes its place
struct PassComesIn: ViewModifier {
    let id: String
    let from: Double

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.opacity(min(1, max(0, (flight?.progress(id) ?? 0) - from) / from))
    }
}

/// The opened page's own copy of its pass, shown once it stands there
struct PassStandsIn: ViewModifier {
    let id: String

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.opacity(flight?.isOnPage(id) ?? true ? 1 : 0)
    }
}

/// A block under an opened pass: it rises 48 and fades in, each over 0.38 of
/// the way from 0.35, 0.06 after the one before, five at most
struct PassBlockArrives: ViewModifier {
    let id: String
    let index: Int

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        let on = arrived
        if flight?.parts.isBlockMade(index, of: id) ?? true {
            content
                .opacity(on)
                .offset(y: 48 * (1 - on))
        }
    }

    private var arrived: Double {
        guard let flight, !flight.still else { return 1 }
        let way = min(1, max(0, (flight.progress(id) - 0.35 - 0.06 * Double(min(index, 4))) / 0.38))
        return way * way * (3 - 2 * way)
    }
}

/// A block's pictures, the first block's words there a frame before them
/// (`PassPart.pictures`), both before any of it shows
struct PassBlockPictures<Content: View>: View {
    let id: String
    @ViewBuilder let content: () -> Content

    @Environment(\.passFlight) private var flight

    var body: some View {
        if flight?.parts.isMade(.pictures, of: id) ?? true { content() } else { Color.clear }
    }
}

/// An opened page under the stack, following its pass
struct PassPageTravels: ViewModifier {
    let id: String

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content
            .offset(flight?.pageOffset(id) ?? .zero)
            .opacity(flight.map { $0.still ? $0.fade : 1 } ?? 1)
    }
}

/// A page takes a finger, a scroll and VoiceOver only at rest
struct PassPageRests: ViewModifier {
    let id: String

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        let rests = flight?.settled == id
        content
            .scrollDisabled(!rests)
            .allowsHitTesting(rests)
            .accessibilityHidden(!rests)
    }
}

/// `action` once the pass has come to rest, open
struct PassComesToRest: ViewModifier {
    let id: String
    let action: () -> Void

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        content.onChange(of: flight?.settled == id, initial: true) { _, rests in
            if rests { action() }
        }
    }
}
