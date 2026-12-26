import Core
import SwiftUI

/// New seasons: the ticket one gets on Home (`ScheduleTicketView`) at three
/// quarters: the days to go on its stub, its poster beside them. Nothing
/// ahead: an undated ticket, its stub without a count or colour.
struct NotificationTicket: View {
    static let stub: CGFloat = 58

    let poster: String
    /// Nil with nothing ahead
    let countdown: RelativeDate.Countdown?

    var body: some View {
        HStack(spacing: 0) {
            TicketStub(countdown: countdown, kind: countdown == nil ? .episode : .premiere, look: .upright)
                .overlay {
                    if countdown == nil {
                        GlyphIcon(glyph: .calendarDays18)
                            .foregroundStyle(.white.opacity(0.6))
                            .padding(.trailing, 2)
                    }
                }
                .frame(width: Self.stub)
            Picture(poster, .poster, radius: 5)
                .frame(width: 36, height: 54)
                .opacity(countdown == nil ? NotificationPicture.standIn : 1)
                .frame(maxWidth: .infinity)
        }
        .background {
            // The card and the ticket's white/5 on it, opaque: the light
            // behind would turn the pink brown
            Color(.ground)
            Color.white.opacity(0.083)
        }
        .clipShape(TicketShape(stub: Self.stub))
    }
}
