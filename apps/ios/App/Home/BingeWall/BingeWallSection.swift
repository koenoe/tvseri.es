import Core
import SwiftUI

/// What to binge (the web's `BingeWall`): a wall of series, each picture as
/// big as the time it takes, that a slider or two fingers scale from a night
/// to a season. A shorter wall lies in the corner of the longer one. A
/// pressed picture grows to the whole wall and says when you'd be done.
struct BingeWallSection: View {
    let walls: [Home.BingeWall]

    @Environment(AppModel.self) private var model: AppModel?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.pose) private var pose
    @Environment(\.today) private var today
    @Environment(\.windowSize) private var windowSize
    @State private var motion: BingeWallMotion
    /// Within a screen of it: its pictures are fetched.
    @State private var isNear = false

    /// `motion` is a test's own, to drive it.
    init(walls: [Home.BingeWall], motion: BingeWallMotion? = nil) {
        self.walls = walls
        _motion = State(initialValue: motion ?? BingeWallMotion(walls.map(\.key)))
    }

    var body: some View {
        let keys = walls.map(\.key)
        let place = BingeWallPlace(country: country, day: WeekBars.key(of: today))
        BingeWallArrangement {
            BingeWallHead(keys: keys, place: place, motion: motion)
            BingeWallSlider(keys: keys, place: place, motion: motion)
            BingeWallStage(walls: walls, place: place, isNear: isNear, motion: motion)
                .frame(height: height)
                // The outer tiles' own gap, so their edges meet the page's margins.
                .padding(.horizontal, -BingeWallZoom.inset)
        }
        .padding(.horizontal, Spacing.page)
        .sensoryFeedback(.selection, trigger: motion.level)
        .onGeometryChange(for: Bool.self) { [screen = windowSize.height] proxy in
            let frame = proxy.frame(in: .global)
            return frame.minY < screen * 2 && frame.maxY > -screen
        } action: { isNear = $0 }
        .onChange(of: keys) { motion.shows(keys) }
        .onChange(of: reduceMotion, initial: true) { motion.reduceMotion = reduceMotion }
        .onAppear {
            #if DEBUG
            BingeWallMotion.latest = motion
            #endif
        }
        .onDisappear { motion.leaves() }
    }

    /// The seasons of the country the member set, else the phone's.
    private var country: String {
        let own = model?.me?.region ?? ""
        return own.isEmpty ? Locale.appRegion : Locale.regionCode(own)
    }

    /// Tall enough for four pictures and, once one is open, its words and
    /// panel; open wide never taller than what the screen shows of the page.
    private var height: CGFloat {
        let base: CGFloat = switch pose {
        case .wide: min(460, max(340, windowSize.height - 120))
        case .tall: 700
        case .closed: min(620, max(520, windowSize.height - 264))
        }
        return typeSize.isAccessibilitySize ? base + 240 : base
    }
}

/// Where and when the viewer is: what the walls' names and the nights go by.
struct BingeWallPlace: Equatable {
    let country: String
    /// `YYYY-MM-DD`, the viewer's own day.
    let day: String
}

/// "What to binge this weekend": the length's own heading.
private struct BingeWallHead: View {
    let keys: [Home.BingeWall.Key]
    let place: BingeWallPlace
    let motion: BingeWallMotion

    var body: some View {
        // As big as the longest of them: a drag changes the words, never
        // where the wall is.
        ZStack(alignment: .topLeading) {
            ForEach(keys, id: \.self) { heading($0).hidden() }
            heading(keys.indices.contains(motion.level) ? keys[motion.level] : .weekend)
        }
    }

    private func heading(_ key: Home.BingeWall.Key) -> some View {
        SectionHeader(verbatim: key.heading(country: place.country, day: place.day), style: .row, lines: 2)
    }
}
