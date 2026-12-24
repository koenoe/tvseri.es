import Artwork
import Core
import SwiftUI

/// Duo 3-pose calendar day cell:
/// - Closed (`466×678`, `CellDots.tsx`): bare `60 pt` cell with centred `24×24`
///   date numeral and up to 3 episode/premiere/finale/waiting dots (`+N` overflow).
/// - Held Tall (`669×951`) & Open Wide (`951×669`, `CellPosters.tsx`): rounded card
///   with stacked miniature posters (`40×60` Tall, `46×69` Wide), marks, and `×N`.
struct ProfileCalendarDayCell: View, Equatable {
    /// Today's number, and the ground of a premiere or finale ring.
    static let deepInk = Color(.sRGB, red: 18 / 255, green: 22 / 255, blue: 22 / 255)
    /// The ×N and held badges' ground, here and in the month's key.
    static let badgeGround = Color(.sRGB, red: 14 / 255, green: 17 / 255, blue: 18 / 255)

    nonisolated enum DotMark: Equatable, Sendable {
        case premiere
        case finale
        case held
        case episode
    }

    nonisolated struct MiniPoster: Equatable, Sendable {
        let poster: String
        let title: String
    }

    nonisolated struct Model: Equatable, Sendable {
        let iso: String
        let dayNumber: Int
        let inMonth: Bool
        let isPast: Bool
        let isToday: Bool
        let isOpen: Bool
        let pose: Pose
        let hasTickets: Bool
        let accessibilityLabel: String
        let dotMarks: [DotMark]
        let posters: [MiniPoster]
        let allHeld: Bool
        let hasPremiere: Bool
        let hasFinale: Bool
        let episodeCount: Int
    }

    let model: Model
    var onSelect: (CGRect) -> Void

    /// Its frame in the window, read at the tap (open wide, for the day's
    /// popover), never tracked while the calendar scrolls.
    @State private var anchor = WindowFrameReader()
    @Environment(\.redactionReasons) private var redactionReasons

    nonisolated static func == (lhs: Self, rhs: Self) -> Bool {
        lhs.model == rhs.model
    }

    /// Maps a day's tickets to one dot per unique series (preserving ticket order).
    static func dotMarks(for day: ProfileCalendar.Day) -> [DotMark] {
        var seenSeries: Set<Int> = []
        var marks: [DotMark] = []
        marks.reserveCapacity(day.tickets.count)

        for ticket in day.tickets {
            guard seenSeries.insert(ticket.seriesId).inserted else { continue }
            if ticket.held {
                marks.append(.held)
            } else {
                switch ticket.kind {
                case .premiere: marks.append(.premiere)
                case .finale: marks.append(.finale)
                case .episode, .unknown: marks.append(.episode)
                }
            }
        }
        return marks
    }

    var body: some View {
        let radius: CGFloat = model.pose == .wide ? 12 : 10
        let cellHeight: CGFloat = switch model.pose {
        case .closed: 60
        case .tall: 96
        case .wide: 112
        }
        let shape = RoundedRectangle(cornerRadius: radius)

        if model.hasTickets {
            Button {
                onSelect(anchor.frame)
            } label: {
                cellContent(
                    radius: radius,
                    cellHeight: cellHeight,
                    shape: shape,
                    showPosters: true
                )
            }
            .buttonStyle(TileButton())
            .windowFrame(anchor, enabled: model.pose == .wide)
            .accessibilityLabel(model.isToday ? "Today, \(model.accessibilityLabel)" : model.accessibilityLabel)
            .accessibilityAddTraits(model.isOpen ? .isSelected : [])
            .accessibilityIdentifier("calendar-day-\(model.iso)")
        } else {
            cellContent(
                radius: radius,
                cellHeight: cellHeight,
                shape: shape,
                showPosters: false
            )
            .accessibilityHidden(!model.inMonth)
        }
    }

    @ViewBuilder
    private func cellContent(
        radius: CGFloat,
        cellHeight: CGFloat,
        shape: RoundedRectangle,
        showPosters: Bool
    ) -> some View {
        Group {
            if model.pose == .closed {
                closedDotsCell(cellHeight: cellHeight)
            } else {
                posterCardCell(
                    radius: radius,
                    cellHeight: cellHeight,
                    shape: shape,
                    showPosters: showPosters
                )
            }
        }
        .recordsSnapshotFrame("calendar-day-cell")
    }

    /// Closed phone cell matching web `CellDots.tsx`: centred `24×24` date disc
    /// above up to 3 `6–8 pt` dots + optional `+N` count, zero card fill.
    private func closedDotsCell(cellHeight: CGFloat) -> some View {
        let gone = model.isPast && model.inMonth
        let faded = !model.inMonth || gone
        let shownMarks = Array(model.dotMarks.prefix(3))
        let overflowCount = model.dotMarks.count - shownMarks.count

        let numberColor: Color = if model.isToday {
            Self.deepInk
        } else if model.isOpen {
            .white
        } else if !model.inMonth {
            .white.opacity(0.50)
        } else if gone {
            .white.opacity(0.60)
        } else {
            .white.opacity(0.90)
        }

        return ZStack(alignment: .top) {
            Text("\(model.dayNumber)")
                .kitFont(.meta, weight: model.isToday ? .bold : .semibold)
                .monospacedDigit()
                .foregroundStyle(numberColor)
                .frame(width: 24, height: 24)
                .recordsSnapshotFrame("calendar-day-number")
                .background {
                    if model.isToday {
                        Circle().fill(.white)
                    }
                }
                .overlay {
                    if model.isToday && model.isOpen {
                        Circle()
                            .strokeBorder(.white.opacity(0.85), lineWidth: 2)
                            .padding(-3)
                    } else if model.isOpen {
                        Circle()
                            .strokeBorder(.white.opacity(0.85), lineWidth: 2)
                    }
                }
                .padding(.top, 6)

            if !shownMarks.isEmpty {
                HStack(spacing: 4) {
                    ForEach(Array(shownMarks.enumerated()), id: \.offset) { _, mark in
                        dotView(mark)
                            .opacity(faded ? 0.40 : 1.0)
                    }

                    if overflowCount > 0 {
                        Text("+\(overflowCount)")
                            .kitFont(.caption, weight: .semibold, size: 10, lineHeight: 10)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(faded ? 0.60 : 0.70))
                            .lineLimit(1)
                    }
                }
                .frame(height: 10)
                .padding(.top, 38)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: cellHeight, alignment: .top)
        .contentShape(.rect)
    }

    @ViewBuilder
    private func dotView(_ mark: DotMark) -> some View {
        switch mark {
        case .premiere:
            Circle()
                .fill(Color.pink)
                .frame(width: 8, height: 8)
        case .finale:
            Circle()
                .strokeBorder(Color.cyan, lineWidth: 2.5)
                .frame(width: 8, height: 8)
        case .held:
            Circle()
                .strokeBorder(.white.opacity(0.60), lineWidth: 1.5)
                .frame(width: 8, height: 8)
        case .episode:
            Circle()
                .fill(.white.opacity(0.50))
                .frame(width: 6, height: 6)
        }
    }

    private func posterCardCell(
        radius _: CGFloat,
        cellHeight: CGFloat,
        shape: RoundedRectangle,
        showPosters: Bool
    ) -> some View {
        let fillOpacity: Double = if model.isOpen {
            0.10
        } else if !model.inMonth {
            0.015
        } else if model.isPast {
            0.02
        } else {
            0.04
        }

        let numeralOpacity: Double = if !model.inMonth {
            0.5
        } else if model.isPast {
            0.60
        } else {
            0.88
        }

        return ZStack(alignment: .topLeading) {
            Text("\(model.dayNumber)")
                .kitFont(.meta, weight: model.isToday ? .bold : .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(numeralOpacity))
                .recordsSnapshotFrame("calendar-day-number")
                .padding(.top, Spacing.s8)
                .padding(.leading, 10)

            if showPosters, !model.posters.isEmpty {
                posterStack
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                    .padding(.bottom, Spacing.s8)
            }
        }
        // Top-leading, or a day with no posters (the number alone) sat
        // centred in its card (12 Dec; the web's number is top-left on
        // every day).
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .frame(height: cellHeight)
        .background(.white.opacity(fillOpacity), in: shape)
        .overlay {
            if model.isToday {
                shape.strokeBorder(.white.opacity(0.85), lineWidth: 2)
            } else if model.isOpen {
                shape.strokeBorder(.white.opacity(0.30), lineWidth: 1)
            }
        }
    }

    @ViewBuilder
    private var posterStack: some View {
        let posterSize = model.pose == .wide ? CGSize(width: 46, height: 69) : CGSize(width: 40, height: 60)
        let posterRadius: CGFloat = model.pose == .wide ? 6 : 5
        let posterShape = RoundedRectangle(cornerRadius: posterRadius)
        let contentOpacity: Double = if !model.inMonth {
            0.35
        } else if model.isPast {
            0.40
        } else {
            1.0
        }
        let leadOpacity = (model.allHeld ? 0.45 : 1.0) * contentOpacity
        // A ghost's posters behind the lead are plain ghosts, not shaded.
        let ghost = redactionReasons.isGhost

        if let leadPoster = model.posters.first {
            let extraPosters = Array(model.posters.dropFirst())
            ZStack {
                ForEach(Array(extraPosters.enumerated().reversed()), id: \.offset) { offset, extraPoster in
                    let step = CGFloat(offset + 1)
                    Picture(extraPoster.poster, .poster, radius: posterRadius, title: extraPoster.title)
                        .frame(width: posterSize.width, height: posterSize.height)
                        .overlay {
                            posterShape
                                .fill(.black.opacity(ghost ? 0 : 0.25 * step))
                                .allowsHitTesting(false)
                        }
                        .offset(x: 8 * step, y: 3 * step)
                        .rotationEffect(.degrees(6 * Double(step)))
                        .opacity((ghost ? 1 : 0.65) * contentOpacity)
                }

                Picture(leadPoster.poster, .poster, radius: posterRadius, title: leadPoster.title)
                    .frame(width: posterSize.width, height: posterSize.height)
                    .modifier(DesaturateModifier(active: model.allHeld))
                    .opacity(leadOpacity)
                    .posterDropShadow(
                        cornerRadius: posterRadius,
                        opacity: 0.85 * contentOpacity,
                        radius: 8,
                        y: 4,
                        backing: leadOpacity
                    )
            }
            .overlay(alignment: .topLeading) {
                if model.hasPremiere || model.hasFinale {
                    Group {
                        if model.hasPremiere {
                            Circle()
                                .fill(Color.pink)
                        } else {
                            Circle()
                                .fill(Self.deepInk)
                                .overlay {
                                    Circle().strokeBorder(Color.cyan, lineWidth: 2.5)
                                }
                        }
                    }
                    .frame(width: 10, height: 10)
                    .overlay {
                        Circle().strokeBorder(Self.deepInk, lineWidth: 1.5)
                    }
                    .opacity(contentOpacity)
                    .offset(x: -3, y: -3)
                }
            }
            .overlay(alignment: .topTrailing) {
                if model.episodeCount > 1 {
                    Text("×\(model.episodeCount)")
                        .kitFont(.overline, tracking: 0)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(model.isPast || !model.inMonth ? 0.6 : 1))
                        .padding(.horizontal, 5)
                        .frame(height: 18)
                        .background(Self.badgeGround, in: .capsule)
                        .overlay {
                            Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                        }
                        .opacity(contentOpacity)
                        .offset(x: 11, y: -5)
                }
            }
            .overlay(alignment: .bottomTrailing) {
                if model.allHeld {
                    ZStack {
                        Circle().fill(Self.badgeGround)
                        Circle().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                        GlyphIcon(glyph: .binge13, size: 11)
                            .foregroundStyle(.white.opacity(0.8))
                    }
                    .frame(width: 18, height: 18)
                    .opacity(contentOpacity)
                    .offset(x: 4, y: 4)
                }
            }
        }
    }
}

private struct DesaturateModifier: ViewModifier {
    let active: Bool

    func body(content: Content) -> some View {
        if active {
            content.saturation(0)
        } else {
            content
        }
    }
}
