import Core
import SwiftUI

/// What a kind of message is about, small, as the app shows it elsewhere:
/// services flowing into tvseri.es (Finish setting up), a ticket (This
/// week), an episode with its code (Up next), a fan of ticked posters, a
/// member's @name with their match (Circle). Every one fills the same box
/// from side to side, so the checks after them are on one line.
struct NotificationPicture: View {
    static let box = CGSize(width: 112, height: 72)
    /// Set back: nothing ahead, so it only stands in (`SetupServicesGrid`)
    static let standIn = 0.58

    let picture: NotificationsPage.Row.Picture
    let countdown: RelativeDate.Countdown?
    let on: Bool

    var body: some View {
        content
            .frame(width: Self.box.width, height: Self.box.height)
            // A picture: its small words keep their size, the row's own grow
            .dynamicTypeSize(.large)
            .compositingGroup()
            .saturation(on ? 1 : 0)
            .opacity(on ? 1 : 0.4)
            .background {
                if let art = picture.light {
                    NotificationPictureLight(art: art)
                        .opacity(on ? 1 : 0)
                }
            }
            .accessibilityHidden(true)
    }

    @ViewBuilder
    private var content: some View {
        switch picture {
        case let .services(services, state):
            NotificationServices(services: services, state: state)
        case let .season(image, ahead):
            NotificationTicket(poster: image, countdown: ahead ? countdown : nil)
        case let .episode(image, code):
            NotificationEpisode(image: image, code: code)
        case let .finished(next, behind):
            NotificationFinished(next: next, behind: behind)
        case let .member(username, level):
            NotificationMember(username: username, level: level)
        }
    }
}

/// Its outline while the answer loads: the kinds are the page's own.
struct NotificationPictureGhost: View {
    let kind: NotificationKind

    var body: some View {
        content
            .frame(width: NotificationPicture.box.width, height: NotificationPicture.box.height)
    }

    @ViewBuilder
    private var content: some View {
        switch kind {
        case .syncs:
            let tile = NotificationServices.tile
            HStack(spacing: 0) {
                Ghost(shape: .rect(cornerRadius: 8))
                    .frame(width: NotificationServices.width(of: 2), height: tile)
                Spacer(minLength: 0)
                Ghost(shape: .rect(cornerRadius: 8))
                    .frame(width: tile, height: tile)
            }
        case .seasons:
            TicketShape(stub: NotificationTicket.stub)
                .fill(.white.opacity(0.05))
        case .episodes:
            Ghost(shape: .rect(cornerRadius: 8))
                .frame(height: NotificationEpisode.size.height)
        case .finished:
            Ghost(shape: .rect(cornerRadius: 6))
                .frame(width: NotificationFinished.front.width, height: NotificationFinished.front.height)
        case .followers:
            Ghost(shape: .capsule)
                .frame(height: NotificationMember.height)
        }
    }
}

private extension NotificationsPage.Row.Picture {
    /// The artwork that lights its card: only what's ahead has any
    var light: String? {
        switch self {
        case let .season(image, true): image
        case let .episode(image, _?): image
        case let .finished(next?, _): next.image
        case .services, .season, .episode, .finished, .member: nil
        }
    }
}

/// The light a picture throws (`SetupAuraView`'s, at a row's size): faint by
/// the words and the check, gone by the card's edge, so every card keeps the
/// same ground.
private struct NotificationPictureLight: View {
    let art: String

    var body: some View {
        Picture(HeroShade.ambientSource(art), .ambient, radius: 0)
            // Wider than the picture and taller than its card, so the light
            // has no edge of its own
            .frame(width: 272, height: 140)
            .saturation(1.1)
            .opacity(0.46)
            .mask {
                EllipticalGradient(
                    stops: [
                        .init(color: .white, location: 0),
                        .init(color: .white.opacity(0.7), location: 0.4),
                        .init(color: .white.opacity(0.22), location: 0.7),
                        .init(color: .clear, location: 1),
                    ],
                    center: .center,
                    startRadiusFraction: 0,
                    endRadiusFraction: 0.5
                )
            }
            .drawingGroup()
            .allowsHitTesting(false)
    }
}
