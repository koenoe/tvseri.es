import SwiftUI

/// The welcome card's glass panel and the picks in it: the episode picker
/// (`WelcomeUpToPanel`) and Watched's season picker
/// (`WelcomeSeasonStopPanel`) draw one panel and one chip.
enum WelcomeGlass {
    static let radius: CGFloat = 16
    static let padding = Spacing.s20
    static let chipRadius: CGFloat = 10
    static let chipSpacing = Spacing.s8
    /// A grid past this many rows scrolls.
    static let visibleRows = 4
    /// The scrolling grid's height: four 40 pt rows and a part of the next.
    static let scrollHeight: CGFloat = 196
    static func gridHeight(rows: Int, size: WelcomeChip.Size) -> CGFloat {
        guard rows <= visibleRows else { return scrollHeight }
        return CGFloat(rows) * size.height + CGFloat(rows - 1) * chipSpacing
    }

    /// Every chip's target, whatever it draws (HIG, hit targets).
    static let hitHeight: CGFloat = 44
}

/// The glass panel: the content on the card's material, inside its rim.
struct WelcomeGlassPanel<Content: View>: View {
    var sizing = false
    @ViewBuilder let content: Content

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: WelcomeGlass.radius)
        let panel = content
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(WelcomeGlass.padding)
        if sizing {
            panel
        } else {
            panel
                .background(.ultraThinMaterial, in: shape)
                .background(.white.opacity(0.06), in: shape)
                .overlay {
                    shape.strokeBorder(.white.opacity(0.14), lineWidth: 1)
                }
        }
    }
}

/// One pick in a glass panel (an episode, a season): its label on the
/// chip's fill and rim, by its look.
struct WelcomeChip: View {
    enum Look {
        case open, watched, unaired

        var text: Double {
            switch self {
            case .open: 0.9
            case .watched: 1
            case .unaired: 0.3
            }
        }

        var fill: Double {
            switch self {
            case .open: 0.06
            case .watched: 0.18
            case .unaired: 0.04
            }
        }

        var rim: Double {
            switch self {
            case .open: 0.14
            case .watched: 0.34
            case .unaired: 0.07
            }
        }
    }

    /// The drawn height: an episode 40, a season 44.
    enum Size {
        case episode, season

        var height: CGFloat {
            switch self {
            case .episode: 40
            case .season: 44
            }
        }
    }

    let label: String
    var look = Look.open
    let size: Size

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: WelcomeGlass.chipRadius)
        // A 40 pt episode chip still takes a 44 pt touch, without moving
        // the grid (the band past it draws nothing).
        let reach = max(0, (WelcomeGlass.hitHeight - size.height) / 2)
        Text(verbatim: label)
            .kitFont(.bodySm, weight: .medium)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(look.text))
            .frame(maxWidth: .infinity)
            .frame(height: size.height)
            .background(.white.opacity(look.fill), in: shape)
            .overlay {
                shape.strokeBorder(.white.opacity(look.rim), lineWidth: 1)
            }
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
    }
}

/// A chip still to come: the chip's own box.
struct WelcomeChipGhost: View {
    let size: WelcomeChip.Size

    var body: some View {
        Ghost(shape: RoundedRectangle(cornerRadius: WelcomeGlass.chipRadius))
            .frame(height: size.height)
    }
}

/// The panel's grid of `count` chips in `columns`: as tall as its rows up
/// to `WelcomeGlass.visibleRows`, scrolling past them.
struct WelcomeChipGrid<Content: View>: View {
    let count: Int
    let columns: Int
    @ViewBuilder let content: Content

    var body: some View {
        let items = Array(repeating: GridItem(.flexible(), spacing: WelcomeGlass.chipSpacing), count: columns)
        let rows = max(1, (count + columns - 1) / columns)
        let grid = LazyVGrid(columns: items, spacing: WelcomeGlass.chipSpacing) { content }
        if rows <= WelcomeGlass.visibleRows {
            grid
                .fixedSize(horizontal: false, vertical: true)
        } else {
            ScrollView {
                grid
            }
            .scrollIndicators(.hidden)
            .frame(height: WelcomeGlass.scrollHeight)
        }
    }
}
