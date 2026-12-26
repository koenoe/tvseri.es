import Core
import SwiftUI

/// Finished series: the next one to finish, its line short of the end, in
/// front of the ones they've ticked off. None in progress: those alone; a
/// new member's popular ones have no tick and are set back.
struct NotificationFinished: View {
    static let front = CGSize(width: 48, height: 72)

    let next: NotificationsPage.Row.Progress?
    /// Up to two, the first on the leading side
    let behind: [NotificationsPage.Row.Poster]

    var body: some View {
        ZStack {
            ForEach(Array(behind.enumerated()), id: \.offset) { index, poster in
                NotificationFinishedPoster(poster: poster, side: index == 0 ? -1 : 1, place: place)
            }
            if let next { front(next) }
        }
        // One leaning out to one side: the two are centred together
        .offset(x: next != nil && behind.count == 1 ? place.reach / 2 : 0)
    }

    /// Alone it stands upright in the middle, a pair leans apart, and behind
    /// another they lean out to its sides
    private var place: NotificationFinishedPoster.Place {
        if next != nil { .behind } else if behind.count > 1 { .pair } else { .alone }
    }

    private func front(_ next: NotificationsPage.Row.Progress) -> some View {
        // Its rim goes over the line's dark foot
        Picture(next.image, .poster, radius: 6, rim: false)
            .frame(width: Self.front.width, height: Self.front.height)
            .overlay(alignment: .bottom) {
                SegmentBarView(done: next.done, total: next.total, height: 3, gap: 2, most: 8, track: 0.35)
                    .padding(.horizontal, 5)
                    .padding(.bottom, 5)
                    .frame(height: 24, alignment: .bottom)
                    .background {
                        // A light poster's foot, dark enough for the line
                        LinearGradient(colors: [.black.opacity(0), .black.opacity(0.6)], startPoint: .top, endPoint: .bottom)
                    }
            }
            .clipShape(.rect(cornerRadius: 6))
            .posterRim(cornerRadius: 6, opacity: 0.12)
            .compositingGroup()
            .shadow(color: .black.opacity(0.75), radius: 9, y: 6)
    }
}

/// A poster leaning out to its side, its tick upright at the corner that
/// stays in sight
private struct NotificationFinishedPoster: View {
    enum Place {
        case alone, behind, pair

        var reach: CGFloat {
            switch self {
            case .alone: 0
            case .behind: 28
            case .pair: 18
            }
        }

        var turn: Angle {
            switch self {
            case .alone: .zero
            case .behind: .degrees(9)
            case .pair: .degrees(6)
            }
        }

        var drop: CGFloat { self == .behind ? 2 : 0 }
    }

    private static let size = CGSize(width: 42, height: 63)
    /// The tick's middle, in from the corner
    private static let inset: CGFloat = 5

    let poster: NotificationsPage.Row.Poster
    /// −1 leading, 1 trailing
    let side: CGFloat
    let place: Place

    var body: some View {
        let turned = place.turn * side
        ZStack {
            Picture(poster.image, .poster, radius: 5)
                .frame(width: Self.size.width, height: Self.size.height)
                .rotationEffect(turned)
                .opacity(0.9)
                .shadow(color: .black.opacity(0.6), radius: 7, y: 5)
            if poster.seen {
                SetupCheckBadge(diameter: 16, glyphSize: 8, fill: .white, glyph: Color(.ink))
                    .offset(corner(turned))
            }
        }
        .compositingGroup()
        .opacity(poster.seen ? 1 : NotificationPicture.standIn)
        .offset(x: place.reach * side, y: place.drop)
    }

    /// Where the turned poster's outer top corner lies, from its middle
    private func corner(_ turned: Angle) -> CGSize {
        let x = side * (Self.size.width / 2 - Self.inset)
        let y = -(Self.size.height / 2 - Self.inset)
        let cosine = CGFloat(cos(turned.radians))
        let sine = CGFloat(sin(turned.radians))
        return CGSize(width: x * cosine - y * sine, height: x * sine + y * cosine)
    }
}
