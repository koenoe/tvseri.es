import Artwork
import Core
import SwiftUI

/// Duo Board 3-pose Poster-Stack day cell (`Overlays-calendar-day.dc.html`):
/// renders stacked miniature posters (`24×36` Closed, `40×60` Tall, `46×69` Wide)
/// with premiere pink dot / finale cyan ring, held binge state, `×N` badge,
/// today ring, and global frame reporting for half-aware Wide popover anchoring.
struct ProfileCalendarDayCell: View {
    let dayNumber: Int
    let inMonth: Bool
    let isPast: Bool
    let isToday: Bool
    let isOpen: Bool
    let dayData: ProfileCalendar.Day?
    let showsByID: [Int: ProfileCalendar.Show]
    var onSelect: (CGRect) -> Void

    @Environment(\.pose) private var pose
    @State private var cellFrame: CGRect = .zero

    var body: some View {
        let radius: CGFloat = pose == .wide ? 12 : 10
        let cellHeight: CGFloat = switch pose {
        case .closed: 64
        case .tall: 96
        case .wide: 112
        }
        let shape = RoundedRectangle(cornerRadius: radius)

        if let dayData, !dayData.tickets.isEmpty {
            Button {
                onSelect(cellFrame)
            } label: {
                cellSurface(
                    radius: radius,
                    cellHeight: cellHeight,
                    shape: shape,
                    dayData: dayData
                )
            }
            .buttonStyle(.plain)
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { cellFrame = $0 }
            .accessibilityLabel("\(dayData.date), \(dayData.summary)")
        } else {
            cellSurface(
                radius: radius,
                cellHeight: cellHeight,
                shape: shape,
                dayData: nil
            )
            .accessibilityHidden(!inMonth)
        }
    }

    private func cellSurface(
        radius: CGFloat,
        cellHeight: CGFloat,
        shape: RoundedRectangle,
        dayData: ProfileCalendar.Day?
    ) -> some View {
        let fillOpacity: Double = if isOpen {
            0.10
        } else if !inMonth {
            0.015
        } else if isPast {
            0.02
        } else {
            0.04
        }

        let numeralOpacity: Double = if !inMonth {
            0.45
        } else if isPast {
            0.60
        } else {
            0.88
        }

        return ZStack(alignment: .topLeading) {
            Text("\(dayNumber)")
                .kitFont(.meta, weight: isToday ? .bold : .semibold)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(numeralOpacity))
                .padding(.top, pose == .closed ? 5 : Spacing.s8)
                .padding(.leading, pose == .closed ? Spacing.s6 : 10)

            if let dayData {
                posterStack(dayData)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                    .padding(.bottom, pose == .closed ? Spacing.s4 : Spacing.s8)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: cellHeight)
        .background(.white.opacity(fillOpacity), in: shape)
        .overlay {
            if isToday {
                shape.strokeBorder(.white.opacity(0.85), lineWidth: 2)
            } else if isOpen {
                shape.strokeBorder(.white.opacity(0.30), lineWidth: 1)
            }
        }
    }

    @ViewBuilder
    private func posterStack(_ day: ProfileCalendar.Day) -> some View {
        let posterSize: CGSize = switch pose {
        case .closed: CGSize(width: 24, height: 36)
        case .tall: CGSize(width: 40, height: 60)
        case .wide: CGSize(width: 46, height: 69)
        }
        let posterRadius: CGFloat = pose == .wide ? 6 : 5
        let leadTicket = day.tickets[0]
        let leadShow = showsByID[leadTicket.seriesId]
        let extraShows = Array(day.tickets.dropFirst().prefix(2))
        let contentOpacity: Double = if !inMonth {
            0.35
        } else if isPast {
            0.40
        } else {
            1.0
        }

        ZStack {
            ForEach(Array(extraShows.enumerated().reversed()), id: \.offset) { offset, extraTicket in
                let step = CGFloat(offset + 1)
                let backShow = showsByID[extraTicket.seriesId]
                Picture(backShow?.poster ?? "", .poster, radius: posterRadius, title: backShow?.title ?? "")
                    .frame(width: posterSize.width, height: posterSize.height)
                    .brightness(-0.25 * step)
                    .offset(x: pose == .closed ? 5 * step : 8 * step, y: 3 * step)
                    .rotationEffect(.degrees(Double(pose == .closed ? 4 : 6) * Double(step)))
                    .opacity(0.65)
            }

            Picture(leadShow?.poster ?? "", .poster, radius: posterRadius, title: leadShow?.title ?? "")
                .frame(width: posterSize.width, height: posterSize.height)
                .saturation(day.allHeld ? 0 : 1)
                .opacity(day.allHeld ? 0.45 : 1)
                .overlay {
                    RoundedRectangle(cornerRadius: posterRadius)
                        .strokeBorder(.white.opacity(0.12), lineWidth: 0.75)
                }
                .shadow(color: .black.opacity(0.85), radius: 8, y: 4)
        }
        .opacity(contentOpacity)
        .overlay(alignment: .topLeading) {
            if day.hasPremiere || day.hasFinale {
                let markSize: CGFloat = pose == .closed ? 8 : 10
                let ringGround = Color(.sRGB, red: 18 / 255, green: 22 / 255, blue: 22 / 255)
                Group {
                    if day.hasPremiere {
                        Circle()
                            .fill(Color.pink)
                    } else {
                        Circle()
                            .fill(ringGround)
                            .overlay {
                                Circle().strokeBorder(Color.cyan, lineWidth: 2.5)
                            }
                    }
                }
                .frame(width: markSize, height: markSize)
                .overlay {
                    Circle().strokeBorder(ringGround, lineWidth: 1.5)
                }
                .offset(x: -3, y: -3)
            }
        }
        .overlay(alignment: .topTrailing) {
            if day.episodeCount > 1 {
                let badgeBg = Color(.sRGB, red: 14 / 255, green: 17 / 255, blue: 18 / 255)
                Text("×\(day.episodeCount)")
                    .font(Font.custom(KitFont.Face.inter.name, size: pose == .closed ? 10 : 11, relativeTo: .caption2).weight(.semibold))
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(isPast || !inMonth ? 0.6 : 1))
                    .padding(.horizontal, pose == .closed ? 4 : 5)
                    .frame(height: pose == .closed ? 16 : 18)
                    .background(badgeBg, in: .capsule)
                    .overlay {
                        Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                    }
                    .offset(x: pose == .closed ? 7 : 11, y: -5)
            }
        }
        .overlay(alignment: .bottomTrailing) {
            if day.allHeld {
                let badgeBg = Color(.sRGB, red: 14 / 255, green: 17 / 255, blue: 18 / 255)
                let size: CGFloat = pose == .closed ? 15 : 18
                ZStack {
                    Circle().fill(badgeBg)
                    Circle().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                    GlyphIcon(glyph: .binge13, size: pose == .closed ? 9 : 11)
                        .foregroundStyle(.white.opacity(0.8))
                }
                .frame(width: size, height: size)
                .offset(x: 4, y: 4)
            }
        }
    }
}
